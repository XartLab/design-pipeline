"use strict";

/*
 * `audit.keyboard-walk` of a `verify interaction` audit probe. The page is walked with real Tab
 * presses from the top, up to MAX_STOPS stops, and three things are read: every visible interactive
 * element of the declared scope receives focus, each focus stop draws a visible indicator, and the
 * stops follow reading order (top to bottom, then start to end within a row). A walk that cycles
 * among elements, or whose Tab does not move focus, is a keyboard trap.
 *
 * The indicator is read as a change of the focused element's own computed style against its resting
 * style (outline, ring, border, background, text colour and decoration): the contrast of a ring is
 * `audit.state-contrast`'s measurement. An element too small to carry the indicator itself (a
 * visually hidden checkbox whose label draws it) is listed as not measured, never failed.
 *
 * `prepareWalk`, `readStop` and `finishWalk` run inside the page and stay self-contained; the rest
 * is plain Node.
 */

const MAX_STOPS = 80;
const MAX_ITEMS = 100;
const INTERACTIVE = 'a[href], button, input:not([type="hidden"]), select, textarea, [tabindex], summary, [contenteditable]:not([contenteditable="false"])';
const ROW_BAND_MIN_PX = 4;
const ORDER_SLACK_PX = 4;
const FIX = Object.freeze({
  unreachable: "Make the element reachable with Tab: use a native control (a[href], button, input), or give a custom control tabindex=\"0\" and keyboard handlers; remove tabindex=\"-1\" and pointer-only handlers from controls people must operate.",
  invisible: "Give the element a visible :focus-visible indicator (outline: 2px solid <a color against the background>; outline-offset: 2px). Never remove the outline without a replacement.",
  order: "Make the DOM order match the reading order: move the element in the markup instead of reordering it with CSS (order, flex-direction: *-reverse, absolute positions) or a positive tabindex.",
  trap: "Let Tab leave the region: do not cancel the Tab key, do not move focus back from a focus handler, and keep a focus trap to an open modal dialog that Escape closes.",
  noMatch: "Correct the selector so it names the region on the page, or declare keyboard as true for the whole page.",
});

// In the page: blur, scroll to the top, put the sequential-focus starting point at the document start,
// list the visible interactive elements of the scope, and keep their resting boxes and styles.
function prepareWalk(within, interactive) {
  const state = (window.__dpWalk = { targets: [], rest: new Map(), scrolls: new Map(), scroll: [scrollX, scrollY] });
  const selectorOf = (el) => {
    if (el === document.documentElement) return "html";
    if (el === document.body) return "body";
    if (el.id && document.querySelectorAll(`#${CSS.escape(el.id)}`).length === 1) return `#${CSS.escape(el.id)}`;
    const parent = el.parentElement;
    if (!parent) return el.localName;
    const index = [...parent.children].filter((sibling) => sibling.localName === el.localName).indexOf(el) + 1;
    return `${selectorOf(parent)} > ${el.localName}:nth-of-type(${index})`;
  };
  const SIDES = ["Top", "Right", "Bottom", "Left"];
  const look = (el) => {
    const style = getComputedStyle(el);
    return {
      outline: [style.outlineStyle, style.outlineWidth, style.outlineColor, style.outlineOffset].join(" "),
      outlineStyle: style.outlineStyle, outlineWidth: parseFloat(style.outlineWidth), outlineColor: style.outlineColor,
      boxShadow: style.boxShadow,
      border: SIDES.map((side) => [style[`border${side}Style`], style[`border${side}Width`], style[`border${side}Color`]].join(" ")).join("|"),
      background: `${style.backgroundColor} ${style.backgroundImage}`,
      text: `${style.color} ${style.textDecorationLine} ${style.textDecorationColor}`,
    };
  };
  state.selectorOf = selectorOf;
  state.look = look;
  for (const el of document.querySelectorAll("*")) if (el.scrollTop || el.scrollLeft) state.scrolls.set(el, [el.scrollLeft, el.scrollTop]);
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  scrollTo(0, 0);
  // A focus on a node at the very start of the body sets the sequential-focus starting point there;
  // the node is removed at once and the starting point stays where it was.
  const anchor = document.createElement("span");
  anchor.tabIndex = -1;
  document.body.prepend(anchor);
  anchor.focus({ preventScroll: true });
  anchor.remove();

  const roots = within ? [...document.querySelectorAll(within)] : [document.body];
  if (!roots.length) return { noScope: true };
  const modal = document.querySelector("dialog[open]:modal");
  const radios = new Map();
  const tabbable = [];
  // The whole document is listed so a radio group's Tab stop is chosen among all its members; the
  // scope applies after that.
  for (const el of document.querySelectorAll(interactive)) {
    // Chrome reports tabIndex -1 for an editing host without a tabindex, which Tab still reaches.
    const stop = !el.hasAttribute("tabindex") && el.isContentEditable ? 0 : el.tabIndex;
    if (stop < 0 || el.matches(":disabled") || el.closest("[inert]")) continue;
    if (modal && !modal.contains(el)) continue;
    if (!el.checkVisibility({ checkVisibilityCSS: true })) continue;
    if (el.localName === "summary" && !(el.parentElement?.localName === "details" && el.parentElement.querySelector(":scope > summary") === el)) continue;
    if (el.matches('input[type="radio"][name]')) {
      const group = `${el.form ? [...document.forms].indexOf(el.form) : -1}|${el.name}`;
      const members = radios.get(group) || [];
      members.push(el);
      radios.set(group, members);
    }
    tabbable.push(el);
  }
  const skipped = new Set();
  for (const members of radios.values()) {
    const chosen = members.find((radio) => radio.checked) || members[0];
    for (const radio of members) if (radio !== chosen) skipped.add(radio);
  }
  const hidden = (el, box) => box.width < 2 || box.height < 2 || parseFloat(getComputedStyle(el).opacity) === 0;
  state.targets = tabbable.filter((el) => !skipped.has(el) && roots.some((root) => root.contains(el)));
  const targets = state.targets.map((el, index) => {
    const box = el.getBoundingClientRect();
    state.rest.set(el, look(el));
    return {
      index, selector: selectorOf(el), rtl: getComputedStyle(el).direction === "rtl", hidden: hidden(el, box),
      box: { left: box.left, right: box.right, top: box.top, bottom: box.bottom, width: box.width, height: box.height },
    };
  });
  return { noScope: false, targets };
}

// In the page, after each Tab press: what holds focus, and what its own style now draws.
function readStop() {
  const state = window.__dpWalk;
  let active = document.activeElement;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  if (!active || active === document.body || active === document.documentElement) return { kind: "document" };
  const index = state.targets.indexOf(active);
  const host = (() => { let node = active; while (node.getRootNode() instanceof ShadowRoot) node = node.getRootNode().host; return node; })();
  const stop = { kind: "element", index, selector: state.selectorOf(host), tag: active.localName, key: `${state.selectorOf(host)}${host === active ? "" : " (shadow)"}` };
  const rest = state.rest.get(active);
  if (rest) {
    const now = state.look(active);
    const clear = (color) => /^rgba\(.*,\s*0\)$/.test(color) || color === "transparent";
    const found = [];
    if (now.outlineStyle !== "none" && now.outlineWidth > 0 && (now.outlineStyle === "auto" || !clear(now.outlineColor)) && now.outline !== rest.outline) found.push("outline");
    if (now.boxShadow !== rest.boxShadow && now.boxShadow !== "none") found.push("box-shadow");
    if (now.border !== rest.border) found.push("border");
    if (now.background !== rest.background) found.push("background");
    if (now.text !== rest.text) found.push("text");
    stop.indicator = found.join(", ") || null;
  }
  return stop;
}

// In the page, after the walk: focus and scroll positions are as they were.
function finishWalk() {
  const state = window.__dpWalk;
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  for (const el of document.querySelectorAll("*")) {
    const [left, top] = state.scrolls.get(el) || [0, 0];
    if (el.scrollLeft !== left || el.scrollTop !== top) { el.scrollLeft = left; el.scrollTop = top; }
  }
  scrollTo(...state.scroll);
  delete window.__dpWalk;
}

const round2 = (value) => Math.round(value * 100) / 100;
const place = (box) => `${round2(box.left)},${round2(box.top)}`;

// Two boxes share a row when they overlap vertically by at least half of the shorter one.
function sameRow(first, second) {
  const overlap = Math.min(first.box.bottom, second.box.bottom) - Math.max(first.box.top, second.box.top);
  return overlap >= Math.max(ROW_BAND_MIN_PX, Math.min(first.box.height, second.box.height) / 2);
}

// Whether `next` is before `prev` in reading order: it sits in an earlier row, or in the same row and
// earlier along the inline direction (the end side first in a right-to-left row).
function readsBefore(prev, next) {
  if (!sameRow(prev, next)) return next.box.top + next.box.bottom < prev.box.top + prev.box.bottom;
  return next.rtl ? next.box.right > prev.box.right + ORDER_SLACK_PX : next.box.left < prev.box.left - ORDER_SLACK_PX;
}

// Pure: the check of one walk. `stops` are the readStop results in order (document stops excluded),
// `ended` is "document", "wrap", "trap" or "limit", `trap` the description when it ended in one.
function analyzeWalk({ targets, stops, ended, trap = null }) {
  const check = { declared: true, checked: targets.length, failedCount: 0, indeterminateCount: 0, failed: [], indeterminate: [], notMeasured: [] };
  const fail = (item) => {
    check.failedCount += 1;
    if (check.failed.length < MAX_ITEMS) check.failed.push({ code: "audit.keyboard-walk", ...item });
  };
  const note = (selector, actual) => { if (check.notMeasured.length < MAX_ITEMS) check.notMeasured.push({ selector, actual }); };
  const reached = new Set(stops.map((stop) => stop.index).filter((index) => index >= 0));
  const missed = targets.filter((target) => !reached.has(target.index));
  if (trap) {
    fail({ selector: trap.selector, expected: "Tab moves focus on and out of the region", actual: trap.actual, message: "focus is trapped", fix: FIX.trap });
    for (const target of missed) note(target.selector, "not reached: focus is trapped before it");
  } else if (ended === "limit") {
    for (const target of missed) note(target.selector, `not reached in ${MAX_STOPS} Tab presses; the walk stops there`);
  } else {
    for (const target of missed) {
      fail({ selector: target.selector, expected: "reachable with Tab", actual: `never received focus in ${stops.length} Tab press${stops.length === 1 ? "" : "es"}`, message: "the element cannot be reached with the keyboard", fix: FIX.unreachable });
    }
  }
  for (const stop of stops) {
    if (stop.index < 0 || stop.indicator !== null) continue;
    const target = targets[stop.index];
    if (target.hidden) note(stop.selector, "focus indicator not measurable: the element is too small or transparent to draw one itself; its label or a neighbour may");
    else fail({ selector: stop.selector, expected: "a visible focus indicator (outline, ring, border or background change)", actual: "its style does not change when it receives focus", message: "the focused element shows no indicator", fix: FIX.invisible });
  }
  const ordered = stops.filter((stop) => stop.index >= 0).map((stop) => targets[stop.index]);
  for (let at = 1; at < ordered.length; at += 1) {
    const [prev, next] = [ordered[at - 1], ordered[at]];
    if (!readsBefore(prev, next)) continue;
    const where = sameRow(prev, next) ? "before it in its row" : "above";
    fail({
      selector: next.selector, related: prev.selector,
      expected: "focus order follows reading order: top to bottom, then start to end within a row",
      actual: `${next.selector} (${place(next.box)}) receives focus after ${prev.selector} (${place(prev.box)}) but sits ${where}`,
      message: `focus moves from ${prev.selector} to an element ${where}`, fix: FIX.order,
    });
  }
  return check;
}

// The driver: real Tab presses on the loaded page, then the analysis. Focus and scroll are put back.
async function recordKeyboardWalk(page, keyboard, assertLocalTarget) {
  const prepared = await page.evaluate(prepareWalk, keyboard.within, INTERACTIVE);
  assertLocalTarget();
  if (prepared.noScope) {
    const check = { declared: true, checked: 0, failedCount: 1, indeterminateCount: 0, failed: [], indeterminate: [], notMeasured: [] };
    check.failed.push({ code: "audit.keyboard-walk", selector: keyboard.within, expected: "declare.keyboard.within to match at least one element", actual: "no element matches", message: `declare.keyboard.within ${keyboard.within} matches no element on the page`, fix: FIX.noMatch });
    await page.evaluate(finishWalk);
    return check;
  }
  // Tab past the last element hands focus to the browser; with focus emulation the page keeps it, so
  // the later passes and the next load still receive focus events.
  const session = await page.createCDPSession();
  await session.send("Emulation.setFocusEmulationEnabled", { enabled: true });
  const stops = [];
  const seen = new Map();
  let ended = "limit";
  let trap = null;
  try {
    for (let press = 0; press < MAX_STOPS; press += 1) {
      await page.keyboard.press("Tab");
      const stop = await page.evaluate(readStop);
      assertLocalTarget();
      if (stop.kind === "document") { ended = "document"; break; }
      const last = stops.at(-1);
      if (last && last.key === stop.key) {
        // Focus moving through an iframe's controls leaves the iframe active in this document: one stop.
        if (stop.tag === "iframe") continue;
        ended = "trap";
        trap = { selector: stop.selector, actual: `Tab pressed on ${stop.selector} leaves focus on it` };
        break;
      }
      if (seen.has(stop.key)) {
        if (seen.get(stop.key) === 0) { ended = "wrap"; break; }
        ended = "trap";
        const loop = stops.slice(seen.get(stop.key)).map((item) => item.selector);
        trap = { selector: stop.selector, actual: `Tab cycles among ${loop.length} elements (${loop.slice(0, 4).join(", ")}${loop.length > 4 ? ", ..." : ""}) and never leaves them` };
        break;
      }
      seen.set(stop.key, stops.length);
      stops.push(stop);
    }
  } finally {
    await page.evaluate(finishWalk);
    await session.send("Emulation.setFocusEmulationEnabled", { enabled: false }).catch(() => {});
    await session.detach().catch(() => {});
    await page.bringToFront();
  }
  return analyzeWalk({ targets: prepared.targets, stops, ended, trap });
}

module.exports = { recordKeyboardWalk, analyzeWalk, readsBefore, MAX_STOPS };
