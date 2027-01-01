"use strict";

// Pure analysis for `verify shift`: layout-shift entries plus the facts recorded around each one
// (content inserted above, images loaded without reserved size, fonts swapped) become a score
// and a cause per shift. capture-shift.cjs records the facts.

const MAX_CLS = 0;
const GAP_MS = 1000;
const WINDOW_MS = 5000;
const NEAR_MS = 150;
const INSERT_MS = 500;
const EVENT_THRESHOLD_MS = 16;

// A session total of 0.001 or more fails by default; pass maxCls 0.1 for Web Vitals' "good".
// Web Vitals CLS: the largest session window; a window ends after a 1 s gap or at 5 s long.
function cls(shifts) {
  let best = 0, sum = 0, first = -Infinity, prev = -Infinity;
  for (const s of [...shifts].filter((x) => !x.input).sort((a, b) => a.t - b.t)) {
    if (s.t - prev >= GAP_MS || s.t - first >= WINDOW_MS) { sum = 0; first = s.t; }
    sum += s.value; prev = s.t;
    best = Math.max(best, sum);
  }
  return best;
}

// Latest qualifying fact before the shift wins; images and fonts are matched tightly, insertions
// over a longer window because frameworks commit a frame or two after the DOM change.
function cause(shift) {
  const near = (list, ms) => (list || []).filter((f) => f.t <= shift.t + 16 && shift.t - f.t <= ms).sort((a, b) => b.t - a.t)[0];
  const img = near(shift.images, NEAR_MS);
  if (img) return { code: "shift.image-no-size", element: img.sel, ms: Math.round(shift.t - img.t) };
  const ins = near(shift.inserted, INSERT_MS);
  if (ins) return { code: "shift.content-above", element: ins.sel, ms: Math.round(shift.t - ins.t) };
  const font = near(shift.fonts, NEAR_MS);
  if (font) return { code: "shift.font-swap", element: font.family || null, ms: Math.round(shift.t - font.t) };
  return { code: "shift.unknown", element: null };
}

const FIX = {
  "shift.image-no-size": "Reserve the image's box: width and height attributes, or aspect-ratio in CSS.",
  "shift.content-above": "Reserve the slot's final size before the content arrives (min-height or a same-size skeleton), or put late content below or over the page instead of above it.",
  "shift.font-swap": "Match the fallback font's metrics (size-adjust, ascent-override on the fallback @font-face), or preload the font, or use font-display: optional.",
  "shift.font-bytes": "Subset the fonts to the characters the page renders (a Latin subset, or unicode-range per script), serve woff2, and drop the weights and families it does not use.",
  "shift.unknown": "No insertion, image or font explains it; look at the before and after frames.",
};

// The last largest-contentful-paint entry is the page's LCP (later entries replace earlier ones until
// input). null when the browser reported none. Gated only when the caller names maxLcp (ms; Web Vitals'
// "good" is 2500); without it LCP is reported, never judged.
function lcp(entries) {
  const list = (entries || []).filter((e) => Number.isFinite(e.t) && e.t >= 0);
  if (!list.length) return null;
  const last = list.reduce((a, b) => (b.t >= a.t ? b : a));
  return { ms: Math.round(last.t), element: last.sel || null, size: Number.isFinite(last.size) ? Math.round(last.size) : null };
}

// INP from Event Timing entries: one interaction per interactionId at its longest event; with fewer
// than 50 interactions INP is the slowest one. null when nothing was interacted with. Gated only when
// the caller names maxInp (ms; Web Vitals' "good" is 200).
function inp(events) {
  // The longest event of an interaction may carry no target (Chrome reports pointerdown without one);
  // its element is taken from any event of the same interaction that has one.
  const byId = new Map();
  for (const e of events || []) {
    if (!(e.id > 0) || !Number.isFinite(e.d)) continue;
    const kept = byId.get(e.id);
    const sel = e.sel || kept?.sel || null;
    byId.set(e.id, !kept || e.d > kept.d ? { ...e, sel } : { ...kept, sel });
  }
  if (!byId.size) return null;
  const list = [...byId.values()].sort((a, b) => b.d - a.d);
  const worst = list[Math.min(list.length - 1, Math.floor(list.length / 50))];
  return { ms: Math.round(worst.d), element: worst.sel || null, event: worst.name || null, interactions: list.length };
}

// Transferred font bytes at one width, with each file and the distinct characters the page renders,
// so a reader can judge subsetting. The budget applies only when maxFontKb is given.
function fontReport({ files = [], characters = 0 }, maxFontKb = null) {
  const bytes = files.reduce((sum, file) => sum + file.bytes, 0);
  const kb = +(bytes / 1024).toFixed(1);
  const over = maxFontKb !== null && bytes / 1024 > maxFontKb;
  return {
    bytes, kb, characters, files: files.map(({ url, bytes: size }) => ({ url, bytes: size })),
    ...(maxFontKb !== null ? { limitKb: maxFontKb, status: over ? "failed" : "passed" } : {}),
    ...(over ? { fix: FIX["shift.font-bytes"] } : {}),
  };
}

const BLANK_REASON = "The page painted no content: no largest or first contentful paint and no visible characters (a page made only of a frame or a CSS background also reads this way). See errors, fix the page, then retry.";

function analyzeWidth({ width, shifts, maxCls = MAX_CLS, paints = [], bytes = null, maxLcp = null, events = null, maxInp = null, clicked = 0, fonts = null, maxFontKb = null, fcp = null, errors = [] }) {
  const score = cls(shifts);
  // Apply the noise floor to the session. Preserve the small contributions when they add up.
  const over = maxCls === 0 ? score >= 0.001 : score > maxCls;
  const list = shifts.filter((s) => !s.input && s.value > 0 && (over || s.value >= 0.001)).map((s) => {
    const c = cause(s);
    return { t: Math.round(s.t), value: +s.value.toFixed(4), moved: (s.sources || []).map((x) => ({ element: x.sel, dy: Math.round(x.curr.y - x.prev.y), dx: Math.round(x.curr.x - x.prev.x) })), cause: c, fix: FIX[c.code] };
  });
  const largest = lcp(paints);
  const slow = maxLcp !== null && (largest === null || largest.ms > maxLcp);
  // Event Timing reports only events of 16 ms or more: clicks that all stayed under it leave no entry.
  const responsive = events === null ? null : inp(events) ?? (clicked > 0 ? { ms: null, belowMs: EVENT_THRESHOLD_MS, element: null, event: null, interactions: 0 } : null);
  const sluggish = maxInp !== null && events !== null && responsive !== null && responsive.ms !== null && responsive.ms > maxInp;
  const font = fonts ? fontReport(fonts, maxFontKb) : null;
  // Nothing painted, so nothing could move: a score of 0 here says nothing about the page. A canvas
  // produces no largest-contentful-paint entry, so first-contentful-paint counts as content too.
  const blank = largest === null && fcp === null && fonts?.characters === 0;
  return { width, cls: +score.toFixed(4), lcp: largest, inp: responsive, transferBytes: Number.isFinite(bytes) ? bytes : null, status: blank ? "unmeasured" : over || slow || sluggish || font?.status === "failed" ? "failed" : "passed", ...(blank ? { reason: BLANK_REASON } : {}), errors, lcpOver: maxLcp === null ? null : slow, inpOver: maxInp === null || events === null ? null : sluggish, shifts: list, ...(font ? { fonts: font } : {}) };
}

function report(widths, maxCls = MAX_CLS, maxLcp = null, maxInp = null, interacted = false, maxFontKb = null) {
  const failed = widths.filter((w) => w.status === "failed");
  const unmeasured = widths.filter((w) => w.status === "unmeasured");
  return {
    schema: "design-pipeline.shift-report.v1",
    status: failed.length ? "failed" : unmeasured.length ? "unmeasured" : "passed",
    ...(unmeasured.length ? { reason: `${unmeasured.map((w) => `${w.width}px`).join(", ")}: ${BLANK_REASON}` } : {}),
    thresholds: { maxCls, maxLcp, maxInp, ...(maxFontKb !== null ? { maxFontKb } : {}), sessionGapMs: GAP_MS, sessionWindowMs: WINDOW_MS },
    notMeasured: interacted ? ["INP from the scripted clicks only, on a 4x slowed CPU; field data covers real users"] : ["INP: pass --inp auto or a selector to click the controls and measure it"],
    counts: { widths: widths.length, failed: failed.length, unmeasured: unmeasured.length, shifts: widths.reduce((n, w) => n + w.shifts.length, 0) },
    widths,
  };
}

module.exports = { cls, cause, lcp, inp, analyzeWidth, report, FIX, MAX_CLS };
