"use strict";

// Reference arithmetic for layout and component checks: the definitions are in
// references/math-first-rules.md. No dependencies. An input outside a function's domain returns its
// neutral value (0, false or null), it never throws.

const finite = (value) => typeof value === "number" && Number.isFinite(value);
const size = (value) => finite(value) && value >= 0;
const point = (value) => value !== null && typeof value === "object" && finite(value.x) && finite(value.y);
const ZERO = Object.freeze({ digits: 0, minus: 0, separators: 0, point: 0 });
const MAX_DECIMALS = 100;

// The largest size among the states a slot can hold; an empty or malformed list reserves nothing.
function reserve(sizes) {
  if (!Array.isArray(sizes) || !sizes.every(size)) return 0;
  return sizes.reduce((largest, value) => Math.max(largest, value), 0);
}

// Digits in the integer part of |value| after rounding half up to `decimals` places. The rounding
// works on the shortest decimal string of the number, which is what Intl.NumberFormat formats, so
// 9.995 at two places carries into a third integer digit exactly as the formatted text does.
function roundedIntegerDigits(value, decimals) {
  const [mantissa, exponent = "0"] = Math.abs(value).toExponential().split("e");
  const digits = mantissa.replace(".", "").replace(/0+$/, "") || "0";
  if (digits === "0") return 1;
  const integer = Number(exponent) + 1; // digits of the integer part; 0 or less for values below 1
  const kept = integer + decimals; // significant digits that survive the rounding
  if (kept < 0) return 1;
  const carries = kept < digits.length && digits[kept] >= "5" && /^9*$/.test(digits.slice(0, kept));
  return Math.max(1, integer + (carries ? 1 : 0));
}

function glyphCounts(value, decimals, grouping) {
  const integer = roundedIntegerDigits(value, decimals);
  return {
    digits: integer + decimals,
    minus: value < 0 || Object.is(value, -0) ? 1 : 0,
    separators: grouping ? Math.floor((integer - 1) / 3) : 0,
    point: decimals > 0 ? 1 : 0,
  };
}

// Glyph counts of the widest text a number column shows between `min` and `max`, per endpoint,
// formatted as en-US with signDisplay "auto". The caller multiplies each count by the measured
// glyph width and takes the larger of the two endpoints.
function digitRoom(min, max, { decimals = 0, grouping = true } = {}) {
  const valid = finite(min) && finite(max) && min <= max
    && Number.isInteger(decimals) && decimals >= 0 && decimals <= MAX_DECIMALS;
  if (!valid) return { low: { ...ZERO }, high: { ...ZERO } };
  const group = grouping !== false;
  return { low: glyphCounts(min, decimals, group), high: glyphCounts(max, decimals, group) };
}

function distanceToSegment(p, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSquared));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

// Ray casting, or within `buffer` px of an edge. A triangle is the three-vertex polygon.
function insidePolygon(p, polygon, buffer = 0.5) {
  if (!point(p) || !Array.isArray(polygon) || polygon.length < 3 || !polygon.every(point) || !size(buffer)) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];
    if (distanceToSegment(p, a, b) <= buffer) return true;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

// Peak overshoot of a damped spring's step response from rest, as a fraction of the step.
function overshoot(zeta) {
  if (!finite(zeta) || zeta < 0 || zeta >= 1) return 0;
  return Math.exp((-Math.PI * zeta) / Math.sqrt(1 - zeta * zeta));
}

// ---------- nested corners ----------
// Source: Haz (@diegohaz), "Your nested corners look off, and the fix isn't just padding
// subtraction", 2026-11-30, https://x.com/diegohaz/status/2127073853612462480, in three steps:
// "Share the center" (outer radius - padding = inner radius), "Count the border" (outer - border -
// padding), and "The exception": past half the outer radius the inner corner keeps "half the card's
// radius", then "as the edges move apart" turns into "the button's own radius" "at twice the card's
// radius". The video's chart, drawn with the button's own radius equal to the card's, holds half the
// radius up to 1.25 times the radius and rises in a straight line to twice the radius: the ramp
// own * (inset - outer / 2) / (1.5 * outer), held at or above the floor.
// Ours, not the source's: below half the outer radius the floor is the control's own radius, so the
// curve stays continuous; an outer radius of 0 gives the control's own radius; `min` is the 4px floor
// of vibedesign note V-04c.
// `inset` is the distance between the two edges: the outer surface's border plus its padding.
function nestedRadius(outer, inset, own, min = 0) {
  if (!size(outer) || !size(inset) || !size(own) || !size(min)) return 0;
  const ramp = outer === 0 ? 1 : Math.min(1, Math.max(0, (inset - outer / 2) / (1.5 * outer)));
  return Math.max(outer - inset, Math.min(outer / 2, own), own * ramp, min);
}

// ---------- rounded ends: what a corner takes from the content beside it ----------
// Source: Haz (@diegohaz), "You (and Claude) have been styling pill buttons wrong all along",
// 2026-11-28, https://x.com/diegohaz/status/2126399656791822658. The video's final CSS:
// ".label { --edge: calc(var(--r) * (1 - pi / 4) * var(--r) / var(--pill)) }",
// "--pill: calc(var(--py) + 0.5lh)", "--r: var(--pill)",
// "gap: max(var(--py), var(--px) - (1lh - 1cap) / 2)", ".icon { --edge: calc(var(--py) - var(--px)) }",
// applied as margin-inline-start on the first child and margin-inline-end on the last.
// Undecided in the source: a label of more than one line (halfHeight is then not py + lh / 2), an
// icon whose drawing does not fill its 1lh box, and unequal corner radii.

// The mean width that the two corners of one end take from the content beside them, averaged over
// the height 2 * halfHeight: each corner of radius r cuts r^2 (1 - pi/4) from its r-by-r square.
// A radius above halfHeight is read as halfHeight, which is what CSS leaves of `999px` on a box
// wider than tall.
function cornerLoss(radius, halfHeight) {
  if (!size(radius) || !finite(halfHeight) || halfHeight <= 0) return 0;
  const r = Math.min(radius, halfHeight);
  return (r * r * (1 - Math.PI / 4)) / halfHeight;
}

// Insets of a one-line button with padding py (block) and px (inline). `radius` defaults to the
// source's full pill. labelEdge is the extra margin on the outer side of a label at an end, so the
// mean space beside it is px; iconEdge is the margin on the outer side of a 1lh icon at an end, so
// the icon sits py from the top, the bottom and the end; gap separates icon and label.
const PILL_NEUTRAL = Object.freeze({ halfHeight: 0, radius: 0, labelEdge: 0, iconEdge: 0, gap: 0 });
function pillInsets(input) {
  const { py, px, lineHeight, capHeight, radius } = input !== null && typeof input === "object" ? input : {};
  const valid = size(py) && size(px) && finite(lineHeight) && lineHeight > 0
    && size(capHeight) && capHeight <= lineHeight && (radius === undefined || size(radius));
  if (!valid) return { ...PILL_NEUTRAL };
  const halfHeight = py + lineHeight / 2;
  const r = Math.min(radius ?? halfHeight, halfHeight);
  return {
    halfHeight,
    radius: r,
    labelEdge: cornerLoss(r, halfHeight),
    iconEdge: py - px,
    gap: Math.max(py, px - (lineHeight - capHeight) / 2),
  };
}

// ---------- even insets: a box whose space looks the same on every side ----------
// Sources: Haz (@diegohaz), "CSS 🤝 Math: How to get even margins without ignoring line-height",
// 2026-01-17 (x.com/diegohaz/status/2012202785551327265) and its CodePen "CSS 🤝🏽 Math":
// "--px: calc(var(--py) + (1lh - 1cap)/2)", ".icon { width: 1lh; height: 1lh; margin-inline:
// calc(var(--py) - var(--px)) }", "gap: var(--px)"; "Fixing a button with CSS and Math", 2026-11-23
// (x.com/diegohaz/status/2124543392705364262); and "Stop centering icons with align-items: center",
// 2026-11-25 (x.com/diegohaz/status/2125355755851153836): "align-items: start", ".icon {
// margin-block: calc((1lh - var(--size)) / 2); margin-inline: calc((1cap - var(--size)) / 2) }".
// The model is the source's: the caps sit in the middle of the line box, so the text shows
// (lineHeight - capHeight) / 2 more space above it than its padding.
// Undecided in the source: an icon drawing that does not fill its box, a font whose caps are not
// centred in the line box.
const BOX_NEUTRAL = Object.freeze({ px: 0, gap: 0, iconMarginBlock: 0, iconMarginInline: 0 });
function boxInsets(input) {
  const { py, lineHeight, capHeight, iconSize = lineHeight } = input !== null && typeof input === "object" ? input : {};
  const valid = size(py) && finite(lineHeight) && lineHeight > 0 && size(capHeight) && capHeight <= lineHeight
    && finite(iconSize) && iconSize > 0;
  if (!valid) return { ...BOX_NEUTRAL };
  const px = py + (lineHeight - capHeight) / 2;
  return { px, gap: px, iconMarginBlock: (lineHeight - iconSize) / 2, iconMarginInline: (capHeight - iconSize) / 2 };
}

// ---------- a check in a notched corner ----------
// Haz (@diegohaz), checkbox cards, 2026-12-10 (x.com/diegohaz/status/2130820943236730979):
// r = check/2 + gap, c = r·√2, border-shape: polygon(round r, 0 c, c 2c, 2c c, c 0, …). With c = r√2
// the rounding of the two inner vertices is not clamped and both arcs are centred on the check, so
// the cut stays `gap` from it. offset is c: the check's centre sits c from both edges of the corner.
const NOTCH_NEUTRAL = Object.freeze({ radius: 0, offset: 0 });
function checkNotch(input) {
  const { check, gap } = input !== null && typeof input === "object" ? input : {};
  if (!(finite(check) && check > 0 && size(gap))) return { ...NOTCH_NEUTRAL };
  const radius = check / 2 + gap;
  return { radius, offset: radius * Math.SQRT2 };
}

// ---------- pressed: 1px in on every axis ----------
// Haz, 2025-09-08 (x.com/diegohaz/status/2097278674626031885): scale: calc(100% - 1px), so a
// pressed control of any size comes 1px in. Per axis: scale = (size - inset) / size.
const PRESS_NEUTRAL = Object.freeze({ scaleX: 1, scaleY: 1 });
function pressScale(input) {
  const { width, height, inset = 1 } = input !== null && typeof input === "object" ? input : {};
  if (!(finite(width) && finite(height) && finite(inset) && inset > 0 && width > inset && height > inset)) return { ...PRESS_NEUTRAL };
  return { scaleX: (width - inset) / width, scaleY: (height - inset) / height };
}

// ---------- a keycap from one colour ----------
// Haz, CodePen "A keyboard key in pure CSS" (codepen.io/diegohaz/pen/EamrLez), 2026-12-04:
// --light: clamp(0, (l - 0.65) * 100, 1); --lip: oklch(from var(--face) calc(l - 0.08 - 0.09 *
// var(--light)) c h); --dish: oklch(from var(--face) calc(l + 0.08 - 0.03 * var(--light)) c h);
// --text: contrast-color(var(--face)), fallback oklch(from var(--face) calc(1 - var(--light)) 0 0);
// border-bottom: max(1px, 0.2em); border-radius: 0.27em 0.27em 0.4em 0.4em. Colours are OKLCH with
// l from 0 to 1, clamped as CSS clamps them. text is the one of white and black with the higher WCAG 2
// contrast against the face, clipped to sRGB; the browser's contrast-color() may differ near the tie.
const clamp01 = (value) => Math.min(1, Math.max(0, value));
function relativeLuminance({ l, c, h }) {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const lms = [l + 0.3963377774 * a + 0.2158037573 * b, l - 0.1055613458 * a - 0.0638541728 * b, l - 0.0894841775 * a - 1.291485548 * b].map((v) => v ** 3);
  const rgb = [
    4.0767416621 * lms[0] - 3.3077115913 * lms[1] + 0.2309699292 * lms[2],
    -1.2684380046 * lms[0] + 2.6097574011 * lms[1] - 0.3413193965 * lms[2],
    -0.0041960863 * lms[0] - 0.7034186147 * lms[1] + 1.707614701 * lms[2],
  ].map(clamp01);
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}
function keycap(input) {
  const { face, fontSize } = input !== null && typeof input === "object" ? input : {};
  const valid = face !== null && typeof face === "object" && finite(face.l) && face.l >= 0 && face.l <= 1
    && size(face.c) && finite(face.h) && finite(fontSize) && fontSize > 0;
  if (!valid) return null;
  const { l, c, h } = face;
  const light = clamp01((l - 0.65) * 100);
  const y = relativeLuminance(face);
  return {
    light,
    lip: { l: clamp01(l - 0.08 - 0.09 * light), c, h },
    dish: { l: clamp01(l + 0.08 - 0.03 * light), c, h },
    text: (y + 0.05) / 0.05 > 1.05 / (y + 0.05) ? "black" : "white",
    fallbackText: { l: 1 - light, c: 0, h: 0 },
    edge: Math.max(1, 0.2 * fontSize),
    radius: [0.27, 0.27, 0.4, 0.4].map((k) => k * fontSize),
  };
}

// ---------- paths: transitions measured by seeking ----------
// A path is a list of samples in time order; a sample is a number or a list of numbers (the four
// edges of a box). The distance between two samples is the largest difference of any coordinate.

const sampleOf = (value) => finite(value) || (Array.isArray(value) && value.length > 0 && value.every(finite));
const coordinates = (value) => (Array.isArray(value) ? value : [value]);
const isPath = (list) => Array.isArray(list) && list.length > 0 && list.every(sampleOf)
  && list.every((sample) => coordinates(sample).length === coordinates(list[0]).length);
const distance = (a, b) => coordinates(a).reduce((largest, value, at) => Math.max(largest, Math.abs(value - coordinates(b)[at])), 0);

// The largest step between neighbouring samples of a path, the index of the later sample of that step
// (the first one on a tie), and whether it is within `maxStepPx`. A path of fewer than two samples,
// mixed sample sizes or a bad limit cannot be judged: it does not pass.
function stepContinuity(samples, maxStepPx) {
  const neutral = { ok: false, step: 0, index: -1 };
  if (!isPath(samples) || samples.length < 2 || !size(maxStepPx)) return neutral;
  let step = distance(samples[0], samples[1]);
  let index = 1;
  for (let at = 2; at < samples.length; at += 1) {
    const next = distance(samples[at - 1], samples[at]);
    if (next > step) { step = next; index = at; }
  }
  return { ok: step <= maxStepPx, step, index };
}

// How far the end state sits from the start state: after - before, signed (a height gained is positive).
function endShift(before, after) {
  return finite(before) && finite(after) ? after - before : 0;
}

// Whether a path run backwards is the path run forwards: sample k of `backward` against sample n-1-k of
// `forward`, every coordinate within `tolerancePx`. Both paths must be equally long.
function retraces(forward, backward, tolerancePx) {
  if (!isPath(forward) || !isPath(backward) || forward.length !== backward.length || coordinates(forward[0]).length !== coordinates(backward[0]).length || !size(tolerancePx)) return false;
  return forward.every((sample, at) => distance(sample, backward[forward.length - 1 - at]) <= tolerancePx);
}

// ---------- boxes: one page compared with itself ----------
// A box is { left, top, right, bottom } (what getBoundingClientRect reads) with right >= left and
// bottom >= top; a tolerance is 0 or more and has no default, the caller passes the slack it accepts.

const box = (value) => value !== null && typeof value === "object" && finite(value.left) && finite(value.top) && finite(value.right) && finite(value.bottom) && value.right >= value.left && value.bottom >= value.top;
const EDGES = ["left", "top", "right", "bottom"];

// Whether every edge of `b` is within `tol` of the same edge of `a`. A bad box or tolerance is false.
function rectsEqual(a, b, tol) {
  if (!box(a) || !box(b) || !size(tol)) return false;
  return EDGES.every((edge) => Math.abs(a[edge] - b[edge]) <= tol);
}

// The area of the intersection of two boxes; 0 when they are apart or only touch, and for a bad box.
function overlapArea(a, b) {
  if (!box(a) || !box(b)) return 0;
  const width = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const height = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return width > 0 && height > 0 ? width * height : 0;
}

// Whether `inner` lies inside `outer` grown by `tol` on every edge. A bad box or tolerance is false.
function containsRect(outer, inner, tol) {
  if (!box(outer) || !box(inner) || !size(tol)) return false;
  return inner.left >= outer.left - tol && inner.top >= outer.top - tol && inner.right <= outer.right + tol && inner.bottom <= outer.bottom + tol;
}

// Whether the values never fall more than `tol` below the largest value before them (the running
// maximum, so a slow drift of many small drops is not forgiven). One value is ordered; an empty
// list, a value that is not finite or a bad tolerance is false.
function orderedNonDecreasing(values, tol) {
  if (!Array.isArray(values) || !values.length || !values.every(finite) || !size(tol)) return false;
  let largest = values[0];
  for (const next of values) {
    if (next < largest - tol) return false;
    if (next > largest) largest = next;
  }
  return true;
}

const KEYWORDS = Object.freeze({
  linear: [0, 0, 1, 1],
  ease: [0.25, 0.1, 0.25, 1],
  "ease-in": [0.42, 0, 1, 1],
  "ease-out": [0, 0, 0.58, 1],
  "ease-in-out": [0.42, 0, 0.58, 1],
});
const NUMBER = "[-+]?(?:\\d+\\.?\\d*|\\.\\d+)(?:e[-+]?\\d+)?";
const BEZIER = new RegExp(`^cubic-bezier\\(\\s*(${NUMBER})\\s*,\\s*(${NUMBER})\\s*,\\s*(${NUMBER})\\s*,\\s*(${NUMBER})\\s*\\)$`, "i");

// dy/dx of the curve as t approaches an end, from the first control-point difference that is not zero.
function endSlope(differences) {
  const [x, y] = differences.find(([dx, dy]) => dx !== 0 || dy !== 0);
  return x === 0 ? (y > 0 ? Infinity : -Infinity) : y / x;
}

// Whether a CSS timing function starts faster than it ends: the speed (progress per unit of time) at
// time 0 is above the speed at time 1, from the slopes of the first and last control-point legs of
// its cubic-bezier. `ease`, `ease-out` and bezier curves written so qualify; `linear`, `ease-in`, a
// symmetric `ease-in-out`, steps, `linear()` and anything not read are false.
function easesOut(timingFunction) {
  if (typeof timingFunction !== "string") return false;
  const text = timingFunction.trim().toLowerCase();
  const points = KEYWORDS[text] || (BEZIER.exec(text) || []).slice(1).map(Number);
  if (points.length !== 4 || !points.every(finite) || points[0] < 0 || points[0] > 1 || points[2] < 0 || points[2] > 1) return false;
  const [x1, y1, x2, y2] = points;
  const start = endSlope([[x1, y1], [x2 - x1, y2 - y1], [1 - x2, 1 - y2]]);
  const end = endSlope([[1 - x2, 1 - y2], [x2 - x1, y2 - y1], [x1, y1]]);
  if (start === end) return false;
  if (!Number.isFinite(start) || !Number.isFinite(end)) return start > end;
  return start - end > 1e-9 * Math.max(1, Math.abs(start), Math.abs(end));
}

module.exports = { reserve, digitRoom, insidePolygon, overshoot, nestedRadius, cornerLoss, pillInsets, boxInsets, checkNotch, pressScale, keycap, stepContinuity, endShift, retraces, easesOut, rectsEqual, overlapArea, containsRect, orderedNonDecreasing };
