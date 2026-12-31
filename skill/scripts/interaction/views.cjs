"use strict";

/*
 * The view pass of the `verify interaction` audit probe. An audit reads the page as it loads, so
 * whatever sits behind a tab or below a scroll edge is never measured. This pass opens every tab
 * (role="tab", found again after each opening, so nested tabs count) and every declared switch,
 * scrolls every scroll region of what it opened, and reads the overflow checks (VIEW_CODES) again at
 * each stop. It also reads two checks that need a declaration: `audit.blank-area` and
 * `audit.cut-item` over `views.tiles`.
 *
 * It runs on every audit. A page with nothing to open, scroll or fill reports not-applicable. A
 * board (two or more tab lists on one screen) must declare its tiles, or the pass fails.
 *
 * The functions that take one argument and touch `document` run in the page (page.evaluate).
 */

const { fail, isObject, nonEmpty } = require("../contract-utils.cjs");

const SCOPE = "interaction probe";
const VIEW_CODES = Object.freeze(["audit.horizontal-overflow", "audit.viewport-bounds", "audit.content-clipping", "audit.content-overflow"]);
const TILE_CODES = Object.freeze(["audit.blank-area", "audit.cut-item"]);
const REACH_CODES = Object.freeze(["audit.view-unreached", "audit.board-tiles"]);
const ALL_CODES = Object.freeze([...VIEW_CODES, ...TILE_CODES, ...REACH_CODES]);
const PASSING = ["passed", "not-applicable"];
const DEFAULT_MAX_BLANK = 0.25;
const MAX_VIEWS = 150;
const MAX_SCROLL_STOPS = 6;
const MAX_ENTRIES = 20;
const MAX_LISTED = 5; // findings listed per check and stop; the counts stay complete
const QUIET_MS = 80;
const QUIET_CAP_MS = 1500;
const BOARD_TABLISTS = 2;
const UNREACHED_FIX = "Make the control open its view on a normal click: role=\"tab\" must set aria-selected=\"true\" on itself. If it navigates to another page, use a link without role=\"tab\" and audit that page with its own probe.";
const TILES_FIX = "Declare the boxes the board is made of in the audit probe: \"views\": { \"tiles\": [{ \"selector\": \".tile .body\", \"empty\": \".empty-message\", \"items\": [\".card\"] }] }.";

// ---------- contract ----------

function validateViews(views, error) {
  const at = ".views";
  if (!isObject(views)) return error(at, "must be an object: { \"switches\": [selectors], \"tiles\": [{ \"selector\", \"maxBlank\", \"empty\", \"items\" }] }");
  const known = (value, keys, where) => {
    const extra = Object.keys(value).filter((key) => !keys.includes(key));
    if (extra.length) error(where, `has unsupported properties: ${extra.join(", ")}; allowed: ${keys.join(", ")}`);
  };
  const selectors = (value, where) => {
    if (!Array.isArray(value) || !value.length || value.length > MAX_ENTRIES) return error(where, `must be a list of 1 to ${MAX_ENTRIES} selectors`);
    value.forEach((entry, index) => { if (!nonEmpty(entry)) error(`${where}[${index}]`, "must be a non-empty selector"); });
  };
  known(views, ["switches", "tiles"], at);
  if (Object.hasOwn(views, "switches")) selectors(views.switches, `${at}.switches`);
  if (!Object.hasOwn(views, "tiles")) return;
  if (!Array.isArray(views.tiles) || !views.tiles.length || views.tiles.length > MAX_ENTRIES) return error(`${at}.tiles`, `must be a list of 1 to ${MAX_ENTRIES} tiles`);
  views.tiles.forEach((tile, index) => {
    const where = `${at}.tiles[${index}]`;
    if (!isObject(tile)) return error(where, "must be { \"selector\", \"maxBlank\", \"empty\", \"items\" }");
    known(tile, ["selector", "maxBlank", "empty", "items"], where);
    if (!nonEmpty(tile.selector)) error(`${where}.selector`, "must be a non-empty selector");
    if (Object.hasOwn(tile, "maxBlank") && !(typeof tile.maxBlank === "number" && tile.maxBlank > 0 && tile.maxBlank <= 0.5)) error(`${where}.maxBlank`, "must be a share above 0 and at most 0.5");
    if (Object.hasOwn(tile, "empty") && !nonEmpty(tile.empty)) error(`${where}.empty`, "must be a non-empty selector");
    if (Object.hasOwn(tile, "items")) selectors(tile.items, `${where}.items`);
  });
}

function viewOptions(probe) {
  const views = isObject(probe?.views) ? probe.views : {};
  return {
    switches: [...(Array.isArray(views.switches) ? views.switches : [])],
    tiles: (Array.isArray(views.tiles) ? views.tiles : []).map(({ selector, maxBlank, empty, items }) => ({ selector, maxBlank: maxBlank ?? DEFAULT_MAX_BLANK, empty: empty ?? null, items: [...(items || [])] })),
  };
}

// ---------- in the page ----------

// Every visible, enabled tab and declared switch, with what is needed to find it again. `depth`
// counts the tab panels around it: the deepest are opened first, while their outer view is still up.
function findControls({ switches, tiles }) {
  const contractErrors = [];
  for (const [label, selector] of [
    ...switches.map((value, index) => [`views.switches[${index}]`, value]),
    ...tiles.flatMap((tile, index) => [[`views.tiles[${index}].selector`, tile.selector], ...(tile.empty ? [[`views.tiles[${index}].empty`, tile.empty]] : []), ...tile.items.map((value, at) => [`views.tiles[${index}].items[${at}]`, value])]),
  ]) {
    try { document.querySelector(selector); } catch (error) { contractErrors.push(`${label} ${JSON.stringify(selector)} is not a selector this page accepts (${error.message})`); }
  }
  if (contractErrors.length) return { contractErrors, controls: [], tablists: 0, unmatched: [] };
  const selectorOf = (el) => {
    if (el === document.documentElement) return "html";
    if (el === document.body) return "body";
    if (el.id && document.querySelectorAll(`#${CSS.escape(el.id)}`).length === 1) return `#${CSS.escape(el.id)}`;
    const parent = el.parentElement;
    if (!parent) return el.localName;
    const index = [...parent.children].filter((sibling) => sibling.localName === el.localName).indexOf(el) + 1;
    return `${selectorOf(parent)} > ${el.localName}:nth-of-type(${index})`;
  };
  const usable = (el) => {
    const box = el.getBoundingClientRect();
    return el.checkVisibility({ checkVisibilityCSS: true }) && box.width > 0 && box.height > 0 && !el.closest('[inert], :disabled, [aria-disabled="true"]');
  };
  const depthOf = (el) => { let depth = 0; for (let node = el.parentElement; node; node = node.parentElement) if (node.getAttribute("role") === "tabpanel") depth += 1; return depth; };
  const controls = [];
  const seen = new Set();
  const lists = new Map();
  const add = (el, group, kind) => {
    if (seen.has(el) || !usable(el)) return;
    seen.add(el);
    const text = (el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40);
    const selected = kind === "tab" ? el.getAttribute("aria-selected") === "true" : false;
    controls.push({ selector: selectorOf(el), text, name: text.replace(/[\d.,:%+\-\u2212\s]+/g, "#"), group, kind, depth: depthOf(el), selected });
  };
  for (const el of document.querySelectorAll('[role="tab"]')) {
    const list = el.closest('[role="tablist"]') || el.parentElement;
    if (usable(el)) lists.set(list, (lists.get(list) || 0) + 1);
    add(el, selectorOf(list), "tab");
  }
  switches.forEach((selector, index) => { for (const el of document.querySelectorAll(selector)) add(el, `switch ${index}`, "switch"); });
  // Tab lists a reader sees side by side: in the same panel (tabs inside a tab are one path, not two
  // tiles) and close enough to be on one screen together.
  const panels = new Map();
  for (const [list, count] of lists) {
    if (count < 2) continue;
    const panel = list.parentElement?.closest('[role="tabpanel"]') ?? null;
    panels.set(panel, [...(panels.get(panel) || []), list.getBoundingClientRect()]);
  }
  const together = [...panels.values()].flatMap((boxes) => boxes.map((first) => boxes.filter((box) => box.top >= first.top && box.bottom <= first.top + window.innerHeight).length));
  return {
    contractErrors, controls,
    tablists: Math.max(0, ...together),
    unmatched: switches.filter((selector) => !document.querySelector(selector)),
  };
}

// The event order of a real press, because a tab may act on pointerdown, mousedown, focus or click.
// Answers why it could not be pressed, or null. Numbers in the label may change between the scan and
// the press (a live count), so the label is compared without them.
function pressControl({ selector, name }) {
  const el = document.querySelector(selector);
  const label = el ? (el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40).replace(/[\d.,:%+\-\u2212\s]+/g, "#") : null;
  if (!el || label !== name || !el.checkVisibility({ checkVisibilityCSS: true })) return "it was gone or renamed when it was to be pressed";
  // A link nobody handled would load another page and end the audit; a router that handles its own
  // links has cancelled the event before it reaches the window.
  let left = false;
  const stay = (event) => {
    const link = event.target.closest?.("a[href]");
    if (!link || event.defaultPrevented || !/^(https?|file):$/.test(link.protocol) || link.href.split("#")[0] === location.href.split("#")[0]) return;
    event.preventDefault();
    left = true;
  };
  window.addEventListener("click", stay);
  const init = { bubbles: true, cancelable: true, composed: true, button: 0, view: window };
  el.dispatchEvent(new PointerEvent("pointerdown", { ...init, pointerId: 1, isPrimary: true, buttons: 1 }));
  el.dispatchEvent(new MouseEvent("mousedown", { ...init, buttons: 1 }));
  el.focus({ preventScroll: true });
  el.dispatchEvent(new PointerEvent("pointerup", { ...init, pointerId: 1, isPrimary: true }));
  el.dispatchEvent(new MouseEvent("mouseup", init));
  el.click();
  window.removeEventListener("click", stay);
  return left ? "it is a link to another page" : null;
}

// Whether a pressed tab says it is open, and the panel it names (null: read the whole page).
function openedPanel({ selector, kind }) {
  const el = document.querySelector(selector);
  const panel = el?.getAttribute("aria-controls");
  return { open: kind === "switch" || el?.getAttribute("aria-selected") === "true", panel: kind === "tab" && panel && document.getElementById(panel) ? panel : null };
}

// Wait until nothing changes and every finite animation has ended, or for the cap on a page that
// never rests. Animations run out instead of being finished early: a page may measure itself while
// one runs, and jumping to its end leaves a layout no visitor sees.
async function waitForQuiet({ quietMs, capMs }) {
  const start = performance.now();
  let last = start;
  const observer = new MutationObserver(() => { last = performance.now(); });
  observer.observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
  const animating = () => document.getAnimations().some((animation) => animation.playState === "running" && animation.effect?.getComputedTiming().endTime !== Infinity);
  while ((performance.now() - last < quietMs || animating()) && performance.now() - start < capMs) await new Promise((resolve) => setTimeout(resolve, 20));
  observer.disconnect();
}

// Scroll every vertical region in the panel to one stop out of `stops`. Stop 0 only counts: the
// answer is how many stops the longest region needs. The last call (`restore`) puts them back.
function scrollRegions({ panel, stop, stops, restore, maxStops }) {
  const scope = (panel && document.getElementById(panel)) || document.body;
  const store = (window.__viewScroll ||= new Map());
  if (restore) {
    for (const [el, top] of store) el.scrollTop = top;
    delete window.__viewScroll;
    return { needed: 0 };
  }
  let needed = 1;
  for (const el of [scope, ...scope.querySelectorAll("*")]) {
    if (el === document.body || !/^(auto|scroll)$/.test(getComputedStyle(el).overflowY) || el.scrollHeight <= el.clientHeight + 4 || el.clientHeight < 1 || !el.checkVisibility()) continue;
    if (!store.has(el)) store.set(el, el.scrollTop);
    needed = Math.max(needed, Math.min(maxStops, Math.ceil(el.scrollHeight / el.clientHeight)));
    if (stop > 0) el.scrollTo({ top: ((el.scrollHeight - el.clientHeight) * stop) / (stops - 1), behavior: "instant" });
  }
  return { needed };
}

// ---------- driver ----------

const keyOf = (control) => `${control.selector}|${control.name}`;
const PAGE_LEFT = /Execution context was destroyed|Cannot find (execution )?context|detached/i;

// Whether the page as it stands is its only view: no tab or declared switch to open and no region to
// scroll. Then the view pass presses and scrolls nothing, so it can read the page already loaded.
async function hasSingleView(page, options) {
  const found = await page.evaluate(findControls, options);
  if (found.contractErrors.length || found.controls.length) return false;
  const { needed } = await page.evaluate(scrollRegions, { panel: null, stop: 0, stops: 1, restore: false, maxStops: MAX_SCROLL_STOPS });
  await page.evaluate(scrollRegions, { panel: null, stop: 0, stops: 1, restore: true, maxStops: MAX_SCROLL_STOPS });
  return needed === 1;
}

// `measure(tiles)` runs the audit's view pass; it comes from interaction-capture-core.cjs, which owns
// the page. The result is evidence only.
async function recordViews(page, options, { measure, assertLocalTarget }) {
  const record = { opened: [], unreached: [], unmatched: [], tablists: 0, stops: [] };
  const quiet = async () => { await page.evaluate(waitForQuiet, { quietMs: QUIET_MS, capMs: QUIET_CAP_MS }); assertLocalTarget(); };
  const known = new Map();
  const done = new Set();
  const route = new Map(); // group -> the control last opened in it, in the order they were opened
  const scan = async () => {
    const found = await page.evaluate(findControls, options);
    if (found.contractErrors.length) return found;
    record.tablists = Math.max(record.tablists, found.tablists);
    for (const control of found.controls) {
      const key = keyOf(control);
      if (!known.has(key)) known.set(key, { ...control, route: [...route.values()] });
      // What the page opened by itself is measured with the view it came up in.
      if (control.selected) done.add(key);
    }
    return found;
  };
  const read = async (name, panel) => {
    const first = await page.evaluate(scrollRegions, { panel, stop: 0, stops: 1, restore: false, maxStops: MAX_SCROLL_STOPS });
    for (let stop = 0; stop < first.needed; stop += 1) {
      if (stop > 0) { await page.evaluate(scrollRegions, { panel, stop, stops: first.needed, restore: false, maxStops: MAX_SCROLL_STOPS }); await page.evaluate(waitForQuiet, { quietMs: QUIET_MS, capMs: QUIET_CAP_MS }); }
      record.stops.push({ view: name, stop: stop + 1, of: first.needed, result: await measure(stop === 0 ? options.tiles : []) });
      assertLocalTarget();
    }
    await page.evaluate(scrollRegions, { panel, stop: 0, stops: 1, restore: true, maxStops: MAX_SCROLL_STOPS });
  };
  const open = async (control) => {
    const refused = await page.evaluate(pressControl, control);
    if (refused) return { refused };
    assertLocalTarget();
    await quiet();
    const opened = await page.evaluate(openedPanel, control);
    if (!opened.open) return { refused: "pressing it did not open it" };
    route.delete(control.group);
    route.set(control.group, control);
    return opened;
  };

  const start = await scan();
  if (start.contractErrors.length) return { contractErrors: start.contractErrors };
  record.unmatched = start.unmatched;
  await read(null, null);
  for (;;) {
    const pending = [...known.values()].filter((control) => !done.has(keyOf(control)));
    if (!pending.length) break;
    // Every attempt counts, so a page that keeps renaming its tabs ends too.
    if (record.opened.length + record.unreached.length >= MAX_VIEWS) { record.unreached.push(...pending.slice(0, MAX_LISTED).map(({ selector, text }) => ({ selector, text, reason: `over the ${MAX_VIEWS} views one audit opens` }))); break; }
    const visible = new Set((await scan()).controls.map(keyOf));
    // Tabs before switches and inner tabs before outer ones, so a view is finished before it is left.
    const here = pending.filter((control) => visible.has(keyOf(control))).sort((a, b) => (a.kind === "switch") - (b.kind === "switch") || b.depth - a.depth);
    const next = here[0] ?? pending[0];
    done.add(keyOf(next));
    try {
      if (!here.length) for (const step of next.route) await open(step);
      const opened = await open(next);
      if (opened.refused) { record.unreached.push({ selector: next.selector, text: next.text, reason: opened.refused }); continue; }
      record.opened.push(next.text || next.selector);
      await read(next.text || next.selector, opened.panel);
      await scan();
    } catch (error) {
      // A script sent the browser elsewhere: nothing more can be read here, and the pass fails.
      if (!PAGE_LEFT.test(error.message)) throw error;
      record.unreached.push({ selector: next.selector, text: next.text, reason: "pressing it left the page, so the views after it were not measured either" });
      break;
    }
  }
  return record;
}

// ---------- summary ----------

const itemKey = (item) => `${item.code}|${item.selector}|${item.actual}`;

// One viewport's views against that viewport's normal audit: an item the audit or an earlier stop
// already reported is not repeated.
function summarizeViews(probeId, where, baseline, views, declared) {
  if (!isObject(views)) fail(SCOPE, `audit ${probeId} at ${where} has no view pass`);
  if (Array.isArray(views.contractErrors) && views.contractErrors.length) return { contractErrors: views.contractErrors };
  if (!Array.isArray(views.stops) || !views.stops.length || !["opened", "unreached", "unmatched"].every((key) => Array.isArray(views[key])) || !Number.isInteger(views.tablists)) fail(SCOPE, `audit ${probeId} at ${where} has an incomplete view record`);
  const totals = Object.fromEntries(ALL_CODES.map((code) => [code, { checked: 0, failed: 0 }]));
  const known = new Set(VIEW_CODES.flatMap((code) => [...baseline[code].failed, ...baseline[code].indeterminate]).map(itemKey));
  const findings = [];
  const base = { severity: "error", probeId, viewport: where, pass: "views" };
  const report = (code, label, items) => {
    const fresh = items.filter((item) => !known.has(itemKey({ ...item, code })));
    totals[code].failed += fresh.length;
    for (const item of fresh) known.add(itemKey({ ...item, code }));
    for (const item of fresh.slice(0, MAX_LISTED)) findings.push({ code, ...base, selector: item.selector, expected: item.expected, actual: item.actual, message: `${label}: ${item.message}${fresh.length > MAX_LISTED && item === fresh[0] ? ` (${fresh.length} like it here)` : ""}`, fix: item.fix, ...(item.related ? { related: item.related } : {}) });
  };
  const matched = new Set();
  for (const stop of views.stops) {
    const result = stop?.result;
    if (!isObject(result?.checks)) fail(SCOPE, `audit ${probeId} at ${where} has a view without its measurement`);
    const label = `${where}${stop.view ? `, "${stop.view}" open` : ""}${stop.stop > 1 ? `, scrolled ${stop.stop} of ${stop.of}` : ""}`;
    for (const code of VIEW_CODES) {
      const check = result.checks[code];
      if (!isObject(check) || !Number.isInteger(check.checked) || !Array.isArray(check.failed)) fail(SCOPE, `audit ${probeId} at ${where} has an incomplete ${code} view check`);
      totals[code].checked += check.checked;
      report(code, label, [...check.failed, ...check.indeterminate]);
    }
    if (!result.tiles) continue;
    for (const [code, check] of [["audit.blank-area", result.tiles.blank], ["audit.cut-item", result.tiles.cutItems]]) {
      totals[code].checked += check.checked + (check.empty || 0);
      report(code, label, check.failed);
    }
    declared.tiles.forEach((tile) => { if (!result.tiles.unmatched.includes(tile.selector)) matched.add(tile.selector); });
  }
  const problem = (code, item) => { totals[code].failed += 1; findings.push({ code, ...base, ...item }); };
  totals["audit.view-unreached"].checked = views.opened.length + views.unreached.length;
  for (const { selector, text, reason } of views.unreached) problem("audit.view-unreached", { selector, expected: "a control that opens its view", actual: reason, message: `${where}: "${text}" was not opened, so what it shows was not measured`, fix: UNREACHED_FIX });
  for (const selector of views.unmatched) problem("audit.view-unreached", { selector, expected: "views.switches to match at least one element", actual: "no element matches", message: `${where}: views.switches ${selector} matches no element on the page`, fix: "Correct the selector so it names elements on the page, or remove the declaration." });
  const board = views.tablists >= BOARD_TABLISTS;
  if (board) totals["audit.board-tiles"].checked = 1;
  if (board && !declared.tiles.length) problem("audit.board-tiles", { selector: "body", expected: "views.tiles in the audit probe of a board", actual: `${views.tablists} tab lists on one screen and no declared tiles`, message: `${where}: this page is a board, and its empty space and cut cards were not measured`, fix: TILES_FIX });
  for (const tile of declared.tiles) if (!matched.has(tile.selector)) problem("audit.board-tiles", { selector: tile.selector, expected: "views.tiles to match at least one element", actual: "no element matches in any view", message: `${where}: views.tiles ${tile.selector} matches no element on the page`, fix: "Correct the selector so it names elements on the page, or remove the declaration." });
  if (matched.size && !totals["audit.blank-area"].checked) problem("audit.board-tiles", { selector: [...matched].join(", "), expected: "tiles of at least 40x40px", actual: "every matched tile is smaller", message: `${where}: views.tiles names no box large enough to be a tile`, fix: "Name the boxes the content sits in, not something inside them." });

  const applicable = views.opened.length > 0 || views.stops.length > 1 || views.unreached.length > 0 || views.unmatched.length > 0 || declared.tiles.length > 0;
  const checks = ALL_CODES.map((code) => ({ code, status: totals[code].failed ? "failed" : applicable && totals[code].checked ? "passed" : "not-applicable", ...totals[code] }));
  const status = checks.some((check) => check.status === "failed") ? "failed" : applicable ? "passed" : "not-applicable";
  return { coverage: { status, opened: [...views.opened], stops: views.stops.length, tablists: views.tablists, checks }, findings };
}

// Native completion: every audit carries a settled view pass at every viewport.
function viewsCoverageFailure(entry, probe) {
  const views = entry?.views;
  if (!isObject(views) || !PASSING.includes(views.status) || !Array.isArray(views.checks) || !Array.isArray(views.opened)) return "has no passing view coverage";
  if (views.checks.map((check) => check?.code).join() !== ALL_CODES.join()) return "does not cover every view check";
  if (views.checks.some((check) => !PASSING.includes(check.status) || check.failed !== 0 || !Number.isInteger(check.checked))) return "has a view check without a passing status";
  const { tiles } = viewOptions(probe);
  if (!Number.isInteger(views.tablists)) return "does not count its tab lists";
  if (views.tablists >= BOARD_TABLISTS && !tiles.length) return "is a board without declared tiles";
  if (tiles.length && !views.checks.find((check) => check.code === "audit.blank-area").checked) return "declares tiles and measured none";
  return null;
}

module.exports = { VIEW_CODES, TILE_CODES, ALL_CODES, DEFAULT_MAX_BLANK, MAX_VIEWS, MAX_SCROLL_STOPS, BOARD_TABLISTS, validateViews, viewOptions, hasSingleView, recordViews, summarizeViews, viewsCoverageFailure };
