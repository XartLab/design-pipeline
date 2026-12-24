"use strict";

/*
 * The layout-shift pass of a `verify interaction` audit probe. After the normal audit at a viewport
 * the page is loaded once more, cold: the cache is off and every image, font, media and fetch
 * request is held `holdMs` before it is answered, so the content a slow connection delivers late
 * arrives late here too. A `layout-shift` observer installed before any page script records each
 * shift with the elements that moved; the page then settles for `settleMs`.
 *
 * Why the requests are held rather than the network throttled: a local page is read from disk, and
 * network emulation does not slow file reads. Holding the response is the same moment the bytes
 * would have landed on a slow link, and it is deterministic.
 *
 * Reported as `audit.layout-shift` findings (a finding code of its own, like `external-request`:
 * the audit's fixed check list is unchanged, so a probe without `layoutShift` is measured as
 * before). Each finding names an element, never its text: page text is data.
 *
 * Idea from emilkowalski/skills `fix-layout-shift` at 5feb474 (MIT, Copyright (c) 2026 Emil
 * Kowalski): a cold load with delayed content, one observer for layout-shift entries, the largest
 * session window as the score, and a cause per shift. The code is ours.
 *
 * `observeLayoutShifts` and `collectLayoutShifts` run inside the page and stay self-contained; the
 * rest is plain Node.
 */

const { fail, isObject } = require("../contract-utils.cjs");

const SCOPE = "interaction probe";
const LAYOUT_SHIFT_KEYS = ["settleMs", "holdMs"];
const LAYOUT_SHIFT_DEFAULTS = Object.freeze({ settleMs: 3000, holdMs: 500 });
const MAX_SETTLE_MS = 10000;
const MAX_HOLD_MS = 5000;
// web-vitals "good" bound; a score above it fails the viewport.
const CLS_THRESHOLD = 0.1;
// Below the threshold only a control that moved this far is a finding: a button is small, so its shift
// score stays tiny even when it jumps hundreds of pixels, and the score alone would hide the mis-tap.
const MIN_CONTROL_MOVE_PX = 4;
const HELD_TYPES = Object.freeze(["image", "font", "media", "fetch", "xhr"]);
// What this measurement cannot see; a pass never claims these were measured.
const BLIND = Object.freeze(["cross-origin frame content", "movement by transform", "elements off screen", "growth that moves nothing"]);
const PASSING = ["passed"];

const FIX = Object.freeze({
  "unsized-media": "Give the image or video its size before it loads: width and height attributes, or aspect-ratio in CSS, so the box is reserved.",
  "late-insert": "Reserve the space the late content takes (a fixed-height slot, or a skeleton the size of the content) instead of inserting it above what is already on screen.",
  "pushed": "Something above or beside this element changed size after load; find it in the same report and reserve its final size. This element only moved because of it.",
  "text-resize": "Text changed width or height after load: match the fallback font's metrics to the web font (size-adjust and the override descriptors), use tabular-nums for numbers that update, and reserve room for text that changes.",
  "resized": "Make the final size known before the content arrives: reserved space, explicit dimensions or a placeholder of the same size.",
});

// ---------- probe contract ----------

// Problems with the probe's `layoutShift` field, appended to the audit probe's own error list.
function validateLayoutShift(layoutShift, error) {
  if (!isObject(layoutShift)) return error(".layoutShift", "must be an object, for example {} or { \"settleMs\": 3000 }");
  const extras = Object.keys(layoutShift).filter((key) => !LAYOUT_SHIFT_KEYS.includes(key));
  if (extras.length) error(".layoutShift", `has unsupported properties: ${extras.join(", ")}; allowed: ${LAYOUT_SHIFT_KEYS.join(", ")}`);
  if (Object.hasOwn(layoutShift, "settleMs")) {
    const value = layoutShift.settleMs;
    if (typeof value !== "number" || !Number.isFinite(value) || value <= 0 || value > MAX_SETTLE_MS) error(".layoutShift.settleMs", `must be a positive number of at most ${MAX_SETTLE_MS}`);
  }
  if (Object.hasOwn(layoutShift, "holdMs")) {
    const value = layoutShift.holdMs;
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > MAX_HOLD_MS) error(".layoutShift.holdMs", `must be a number from 0 to ${MAX_HOLD_MS}`);
  }
}

// Plain JSON for the capture, or null when the probe declares no layout-shift pass.
function layoutShiftOptions(probe) {
  if (!isObject(probe?.layoutShift)) return null;
  return {
    settleMs: typeof probe.layoutShift.settleMs === "number" ? probe.layoutShift.settleMs : LAYOUT_SHIFT_DEFAULTS.settleMs,
    holdMs: typeof probe.layoutShift.holdMs === "number" ? probe.layoutShift.holdMs : LAYOUT_SHIFT_DEFAULTS.holdMs,
  };
}

// ---------- in-page ----------

// Installed before any page script (evaluateOnNewDocument). Buffers every layout-shift entry with
// the elements that moved, by selector path (tag, id, first classes, data-testid; never text).
function observeLayoutShifts() {
  const store = { entries: [] };
  window.__designPipelineLayoutShift = store;
  const round = (value) => Math.round(value * 10) / 10;
  const rect = (r) => ({ x: round(r.x), y: round(r.y), width: round(r.width), height: round(r.height) });
  const part = (el) => {
    const id = el.id ? `#${CSS.escape(el.id)}` : "";
    const classes = typeof el.className === "string" ? el.className.trim().split(/\s+/).filter(Boolean).slice(0, 3).map((name) => `.${CSS.escape(name)}`).join("") : "";
    const test = el.getAttribute?.("data-testid") ? `[data-testid="${String(el.getAttribute("data-testid")).replace(/["\\]/g, "")}"]` : "";
    return `${el.localName}${id}${classes}${test}`;
  };
  const path = (el) => {
    const parts = [];
    for (let node = el, depth = 0; node && node.nodeType === 1 && depth < 3; node = node.parentElement, depth += 1) {
      parts.unshift(part(node));
      if (node.id) break;
    }
    return parts.join(" > ");
  };
  const MEDIA = new Set(["IMG", "VIDEO", "IFRAME", "CANVAS", "SVG", "PICTURE", "EMBED", "OBJECT"]);
  const cause = (el, before, after) => {
    if (before.width === 0 && before.height === 0) return "late-insert";
    const dw = Math.abs(after.width - before.width);
    const dh = Math.abs(after.height - before.height);
    if (dw < 1 && dh < 1) return "pushed";
    if (MEDIA.has(el.tagName.toUpperCase()) && !(el.getAttribute("width") && el.getAttribute("height")) && getComputedStyle(el).aspectRatio === "auto") return "unsized-media";
    // An element that travelled further than it grew was pushed by something else, even if its own
    // text also changed width when the web font arrived.
    if (Math.max(Math.abs(after.x - before.x), Math.abs(after.y - before.y)) > dw + dh) return "pushed";
    if ((el.textContent || "").trim().length > 0) return "text-resize";
    return "resized";
  };
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        store.entries.push({
          t: Math.round(entry.startTime),
          value: entry.value,
          afterInput: Boolean(entry.hadRecentInput),
          sources: (entry.sources || []).map((source) => {
            const el = source.node && source.node.nodeType === 1 ? source.node : source.node?.parentElement;
            const from = rect(source.previousRect);
            const to = rect(source.currentRect);
            if (!el) return { selector: "(removed element)", interactive: false, cause: "resized", from, to };
            return {
              selector: path(el),
              interactive: Boolean(el.closest("a, button, input, select, textarea, summary, [role=button], [role=link], [role=tab]")),
              cause: cause(el, from, to),
              from,
              to,
            };
          }),
        });
      }
    }).observe({ type: "layout-shift", buffered: true });
  } catch {
    store.unsupported = true;
  }
}

// Runs in the page after the settle window: what the observer buffered, plus the frames it cannot see into.
function collectLayoutShifts() {
  const store = window.__designPipelineLayoutShift;
  if (!store) return { installed: false, entries: [], crossOriginFrames: 0 };
  let crossOriginFrames = 0;
  for (const frame of document.querySelectorAll("iframe")) {
    try { if (!frame.contentDocument) crossOriginFrames += 1; } catch { crossOriginFrames += 1; }
  }
  return { installed: true, unsupported: Boolean(store.unsupported), entries: store.entries, crossOriginFrames };
}

// ---------- summary ----------

// Chrome's score: the largest window of shifts without recent input, each less than 1 s after the
// previous one and the window at most 5 s long.
function sessionCls(entries) {
  let best = 0;
  let sum = 0;
  let first = 0;
  let last = 0;
  for (const entry of entries.filter((item) => !item.afterInput).sort((a, b) => a.t - b.t)) {
    if (sum > 0 && entry.t - last < 1000 && entry.t - first < 5000) sum += entry.value;
    else { sum = entry.value; first = entry.t; }
    last = entry.t;
    best = Math.max(best, sum);
  }
  return Math.round(best * 10000) / 10000;
}

const px = (value) => Math.round(value * 10) / 10;

// One viewport's recording against the contract: the score, the shift list and one finding per
// element that moved when it should not have.
function summarizeLayoutShift(probeId, where, recorded) {
  if (!isObject(recorded) || !Array.isArray(recorded.entries)) fail(SCOPE, `audit ${probeId} at ${where} declares layoutShift but has no layout-shift measurement`);
  if (recorded.installed !== true) fail(SCOPE, `audit ${probeId} at ${where} has a layout-shift measurement whose observer never ran`);
  if (!(recorded.settleMs > 0) || !(recorded.holdMs >= 0)) fail(SCOPE, `audit ${probeId} at ${where} has an incomplete layout-shift record`);
  const unexplained = recorded.entries.filter((entry) => !entry.afterInput);
  const cls = sessionCls(recorded.entries);
  const over = cls > CLS_THRESHOLD;
  const groups = new Map();
  for (const entry of unexplained) {
    for (const source of entry.sources) {
      const group = groups.get(source.selector) || { selector: source.selector, interactive: false, count: 0, max: 0, at: entry.t, distance: 0, cause: source.cause };
      group.count += 1;
      group.interactive ||= source.interactive;
      if (entry.value >= group.max) { group.max = entry.value; group.at = entry.t; group.cause = source.cause; }
      group.distance = Math.max(group.distance, Math.abs(source.to.y - source.from.y), Math.abs(source.to.x - source.from.x));
      groups.set(source.selector, group);
    }
  }
  const findings = [];
  const label = `${where} on a cold load, requests held ${recorded.holdMs}ms`;
  for (const group of [...groups.values()].sort((a, b) => b.max - a.max)) {
    if (!over && !(group.interactive && group.distance >= MIN_CONTROL_MOVE_PX)) continue;
    findings.push({
      code: "audit.layout-shift", severity: "error", probeId, viewport: where, pass: "layout-shift", selector: group.selector,
      expected: "the element keeps its position after it first appears",
      actual: `moved ${group.count} time${group.count === 1 ? "" : "s"}, up to ${px(group.distance)}px, first worst at ${group.at}ms (shift score ${Math.round(group.max * 10000) / 10000}); likely cause: ${group.cause}${group.interactive ? "; it is a control, so a click could land on something else" : ""}`,
      message: `${label}: ${group.interactive ? "a control moved" : "content moved"} with nothing the visitor did to explain it`,
      fix: FIX[group.cause] || FIX.resized,
    });
  }
  // A score above the bound with no element the browser could name is still a failure: the score does
  // not depend on attribution, so the finding is for the document.
  if (over && !findings.length) {
    findings.push({
      code: "audit.layout-shift", severity: "error", probeId, viewport: where, pass: "layout-shift", selector: "document",
      expected: `a layout-shift score of at most ${CLS_THRESHOLD}`, actual: `score ${cls} with no moved element the browser could name`,
      message: `${label}: the layout moved with nothing the visitor did to explain it`,
      fix: FIX.resized,
    });
  }
  if (recorded.unsupported) {
    findings.push({
      code: "audit.layout-shift", severity: "error", probeId, viewport: where, pass: "layout-shift", selector: "document",
      expected: "a browser that reports layout shifts", actual: "the browser has no layout-shift entry type", message: `${label}: layout shifts cannot be measured`,
      fix: "Run the audit with a Chromium-based browser (--chrome) that reports layout-shift entries.",
    });
  }
  return {
    coverage: {
      status: findings.length ? "failed" : "passed",
      cls, threshold: CLS_THRESHOLD, shifts: unexplained.length, afterInput: recorded.entries.length - unexplained.length,
      interactive: [...groups.values()].filter((group) => group.interactive).length, elements: groups.size,
      holdMs: recorded.holdMs, settleMs: recorded.settleMs, held: recorded.held,
      blind: [...BLIND],
      ...(recorded.crossOriginFrames ? { crossOriginFrames: recorded.crossOriginFrames } : {}),
    },
    findings,
  };
}

// Native completion: a probe that declares layoutShift needs a passing record at every viewport.
function layoutShiftCoverageFailure(entry) {
  const record = entry?.layoutShift;
  if (!isObject(record) || !PASSING.includes(record.status)) return "has no passing layout-shift coverage";
  if (!Number.isFinite(record.cls) || record.cls > CLS_THRESHOLD || !Number.isInteger(record.shifts) || !(record.settleMs > 0)) return "has an incomplete layout-shift record";
  if (!Array.isArray(record.blind) || !BLIND.every((name) => record.blind.includes(name))) return "does not name what layout-shift measurement cannot see";
  return null;
}

module.exports = { LAYOUT_SHIFT_DEFAULTS, MAX_SETTLE_MS, MAX_HOLD_MS, CLS_THRESHOLD, HELD_TYPES, BLIND, validateLayoutShift, layoutShiftOptions, observeLayoutShifts, collectLayoutShifts, sessionCls, summarizeLayoutShift, layoutShiftCoverageFailure };
