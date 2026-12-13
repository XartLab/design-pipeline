"use strict";

// Pure analysis for `verify shift`: layout-shift entries plus the facts recorded around each one
// (content inserted above, images loaded without reserved size, fonts swapped) become a score
// and a cause per shift. capture-shift.cjs records the facts.

const MAX_CLS = 0;
const GAP_MS = 1000;
const WINDOW_MS = 5000;
const NEAR_MS = 150;
const INSERT_MS = 500;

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
  "shift.unknown": "No insertion, image or font explains it; look at the before and after frames.",
};

function analyzeWidth({ width, shifts, maxCls = MAX_CLS }) {
  const score = cls(shifts);
  // Apply the noise floor to the session. Preserve the small contributions when they add up.
  const over = maxCls === 0 ? score >= 0.001 : score > maxCls;
  const list = shifts.filter((s) => !s.input && s.value > 0 && (over || s.value >= 0.001)).map((s) => {
    const c = cause(s);
    return { t: Math.round(s.t), value: +s.value.toFixed(4), moved: (s.sources || []).map((x) => ({ element: x.sel, dy: Math.round(x.curr.y - x.prev.y), dx: Math.round(x.curr.x - x.prev.x) })), cause: c, fix: FIX[c.code] };
  });
  return { width, cls: +score.toFixed(4), status: over ? "failed" : "passed", shifts: list };
}

function report(widths, maxCls = MAX_CLS) {
  const failed = widths.filter((w) => w.status === "failed");
  return {
    schema: "design-pipeline.shift-report.v1",
    status: failed.length ? "failed" : "passed",
    thresholds: { maxCls, sessionGapMs: GAP_MS, sessionWindowMs: WINDOW_MS },
    counts: { widths: widths.length, failed: failed.length, shifts: widths.reduce((n, w) => n + w.shifts.length, 0) },
    widths,
  };
}

module.exports = { cls, cause, analyzeWidth, report, FIX, MAX_CLS };
