"use strict";

// Reference arithmetic for scales: the definitions are in references/math-first-rules.md.
// No dependencies; each function is written from its formula. An input outside a function's domain
// returns its neutral value ([] for a scale, the zero fluid size, null for snap), it never throws.
// Choosing the ratio or the grid is the owner's: nothing here applies a preset
// (references/scales.json lists options a caller names itself).

const given = (input) => (input !== null && typeof input === "object" ? input : {});
const finite = (value) => typeof value === "number" && Number.isFinite(value);
const positive = (value) => finite(value) && value > 0;
const count = (value, max) => Number.isInteger(value) && value >= 0 && value <= max;
const MAX_STEPS = 64; // steps either side of the base, and the length of a step list
const MAX_DECIMALS = 10;
const NONE = Object.freeze({ slope: 0, intercept: 0, css: "" });

const rounded = (value, decimals) => {
  const factor = 10 ** decimals;
  const result = Math.round(value * factor) / factor;
  return Object.is(result, -0) ? 0 : result;
};
// Ascending and without repeats: rounding or clamping may land two steps on one value.
const ascending = (values) => [...new Set(values)].sort((a, b) => a - b);

// base * ratio^n for n from -below to above, rounded to `round` decimal places (default 2).
// below and above default to 0, so no count given is the base alone. Two steps that rounding lands on
// one value are listed once, which keeps the list strictly ascending.
function modularScale(input) {
  const { base, ratio, below = 0, above = 0, round = 2 } = given(input);
  if (!positive(base) || !finite(ratio) || ratio <= 1 || !count(below, MAX_STEPS) || !count(above, MAX_STEPS) || !count(round, MAX_DECIMALS)) return [];
  const values = [];
  for (let n = -below; n <= above; n += 1) values.push(rounded(base * ratio ** n, round));
  return values.every((value) => finite(value) && value > 0) ? ascending(values) : [];
}

// unit * step for each step; steps are non-negative numbers (0.5 is half a unit).
function gridScale(input) {
  const { unit, steps } = given(input);
  if (!positive(unit) || !Array.isArray(steps) || !steps.length || steps.length > MAX_STEPS || !steps.every((step) => finite(step) && step >= 0)) return [];
  const values = steps.map((step) => unit * step);
  return values.every(finite) ? ascending(values) : [];
}

// A size that grows linearly from `min` at `minViewport` to `max` at `maxViewport` (px, min <= max):
//   size(w) = clamp(min, intercept + slope * w, max), slope = (max - min) / (maxViewport - minViewport),
//   intercept = min - slope * minViewport.
// `css` is that clamp() with the slope in vw (slope * 100) at four decimals.
function fluidScale(input) {
  const { minViewport, maxViewport, min, max } = given(input);
  const valid = [minViewport, maxViewport, min, max].every((value) => finite(value) && value >= 0) && maxViewport > minViewport && min <= max;
  if (!valid) return { ...NONE };
  const slope = (max - min) / (maxViewport - minViewport);
  const intercept = min - slope * minViewport;
  if (!finite(slope) || !finite(intercept)) return { ...NONE };
  const css = `clamp(${rounded(min, 4)}px, ${rounded(intercept, 4)}px + ${rounded(slope * 100, 4)}vw, ${rounded(max, 4)}px)`;
  return { slope, intercept, css };
}

// base * ratio^n for n from 0 to steps - 1, in whole milliseconds, each held to [floor, ceiling].
// floor defaults to 0 and ceiling to none. Steps that clamping lands on one value are listed once.
function durationScale(input) {
  const { base, ratio, steps, floor = 0, ceiling = Infinity } = given(input);
  const valid = positive(base) && finite(ratio) && ratio > 1 && Number.isInteger(steps) && steps >= 1 && steps <= MAX_STEPS
    && finite(floor) && floor >= 0 && typeof ceiling === "number" && !Number.isNaN(ceiling) && ceiling >= floor;
  if (!valid) return [];
  const values = [];
  for (let n = 0; n < steps; n += 1) values.push(Math.min(ceiling, Math.max(floor, Math.round(base * ratio ** n))));
  return values.every(finite) ? ascending(values) : [];
}

const usable = (scale) => Array.isArray(scale) && scale.length > 0 && scale.every(finite);

// The step nearest to `value`; on a tie the lower step. null when the value or the scale is unusable.
function snap(value, scale) {
  if (!finite(value) || !usable(scale)) return null;
  let nearest = null;
  for (const step of ascending(scale)) {
    // Ascending order: the first step at the least distance is the lower one of a tie.
    if (nearest === null || Math.abs(value - step) < Math.abs(value - nearest)) nearest = step;
  }
  return nearest;
}

// Whether `value` lies within `tolerance` (default 0) of a step, which step is nearest, and by how much.
function onScale(value, scale, tolerance = 0) {
  const nearest = snap(value, scale);
  if (nearest === null || !finite(tolerance) || tolerance < 0) return { on: false, nearest: null, deviation: null };
  const deviation = Math.abs(value - nearest);
  return { on: deviation <= tolerance, nearest, deviation };
}

// Tracking (letter-spacing, em) that tightens as the size grows: a + b * e^(c * size), size in px,
// with b >= 0 and c < 0 so the curve never rises. The form is rsms's Inter Dynamic Metrics; the three
// numbers belong to a family and are the caller's. `floor` (em) holds the result up, for scripts that
// must not tighten (CJK: 0). Four decimals. null outside the domain.
function tracking(size, input) {
  const { a, b, c, floor = -Infinity } = given(input);
  if (!positive(size) || !finite(a) || !finite(b) || b < 0 || !finite(c) || c >= 0 || typeof floor !== "number" || Number.isNaN(floor) || floor === Infinity) return null;
  const value = Math.max(floor, a + b * Math.exp(c * size));
  return finite(value) ? rounded(value, 4) : null;
}

// Line height (unitless ratio) that tightens from the body to the display size: `body` and `display`
// are { size, ratio } with display.size > body.size and display.ratio <= body.ratio. Linear in size
// between them, held at each end outside. Three decimals. null outside the domain.
function leading(size, input) {
  const { body, display } = given(input);
  const point = (p) => p !== null && typeof p === "object" && positive(p.size) && positive(p.ratio);
  if (!positive(size) || !point(body) || !point(display) || display.size <= body.size || display.ratio > body.ratio) return null;
  const t = Math.min(1, Math.max(0, (size - body.size) / (display.size - body.size)));
  return rounded(body.ratio + t * (display.ratio - body.ratio), 3);
}

// Elevation steps from one light: level n (1..levels) sits base * ratio^(n-1) px above the page.
// The shadow falls at `angle` degrees (0 = right, 90 = down, CSS axes) for every level. Two layers per
// level: a key shadow offset by the height with blur = blurRatio * height, and an ambient one offset by
// half the height with twice that blur. Alphas are the caller's and the same at every level.
// Two decimals. [] outside the domain.
function elevation(input) {
  const { levels, base, ratio = 1.5, angle = 90, blurRatio = 2, keyAlpha = 0.12, ambientAlpha = 0.08 } = given(input);
  const alpha = (value) => finite(value) && value >= 0 && value <= 1;
  if (!Number.isInteger(levels) || levels < 1 || levels > 12 || !positive(base) || !finite(ratio) || ratio < 1 || !finite(angle) || !positive(blurRatio) || !alpha(keyAlpha) || !alpha(ambientAlpha)) return [];
  const radians = (angle * Math.PI) / 180;
  const dx = Math.cos(radians), dy = Math.sin(radians);
  const layer = (offset, blur, a) => ({ x: rounded(dx * offset, 2), y: rounded(dy * offset, 2), blur: rounded(blur, 2), alpha: a });
  const out = [];
  for (let n = 1; n <= levels; n += 1) {
    const height = base * ratio ** (n - 1);
    if (!finite(height) || height > 1e6) return [];
    const key = layer(height, blurRatio * height, keyAlpha);
    const ambient = layer(height / 2, 2 * blurRatio * height, ambientAlpha);
    const css = [key, ambient].map((l) => `${l.x}px ${l.y}px ${l.blur}px rgb(0 0 0 / ${l.alpha})`).join(", ");
    out.push({ level: n, height: rounded(height, 2), key, ambient, css });
  }
  return out;
}

module.exports = { modularScale, gridScale, fluidScale, durationScale, snap, onScale, tracking, leading, elevation };
