// Generated from skill/tools/room-model and skill/tools/rule-model by scripts/build-commands.cjs.
const GuideRules = (() => {
  const modules = {};
  const load = (name, body) => {
    const module = { exports: {} };
    body(module, module.exports, (id) => modules[/([a-z-]+)\.cjs$/.exec(id)[1]]);
    modules[name] = module.exports;
  };
  load("room-model", function (module, exports, require) {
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

  });
  load("rule-model", function (module, exports, require) {
"use strict";

// Selection and intent rules as pure functions. Each one answers from a few inputs and names the
// rule that produced the answer. No dependencies beyond room-model; an input outside a function's
// domain returns its neutral value ({ kind: null, rule: "none" }, null delays, null rect), never
// throws, and never guesses. A number is copied from the cited note, with the sentence it comes from
// quoted in a comment. "Undecided" lists what the note leaves open: those inputs return the neutral
// value or are marked as an overridable default; they are not resolved silently.
// Definitions and result classes: skill/references/math-first-rules.md.

const { insidePolygon } = require("../room-model/room-model.cjs");

const finite = (value) => typeof value === "number" && Number.isFinite(value);
const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const oneOf = (value, list) => typeof value === "string" && list.includes(value);
const yes = (value) => value === true;
const point = (value) => isObject(value) && finite(value.x) && finite(value.y);
const rect = (value) => isObject(value) && finite(value.x) && finite(value.y) && finite(value.width) && finite(value.height) && value.width >= 0 && value.height >= 0;
const nothing = (extra = {}) => ({ kind: null, rule: "none", ...extra });

// ---------------------------------------------------------------------------------------------
// chooseOverlay(input): which floating surface. Source: 009-overlays.md.
//   { about: "info", target: "element" | "area", needsClick, touch }
//   { about: "action", reversible, scope: "item" | "large", anchored }
//   { about: "form", length: "short" | "long", needsPage, wantsWidth, mainTask, ownUrl }
// Result { kind, rule }; an info result also carries trigger "hover" | "tap" | "click".
// scope "large" stands for the note's "large impact, other people, a bulk selection, or a decision
// still to make": the note gives them one answer, so the input does not tell them apart.
// Undecided: the design lists "interruption level" and "trigger source" as axes; note 009 has
// neither, only the questions above, so they are not inputs. Not decided by the note: an irreversible
// single item with no button to anchor to; a form that is short but wants width, or that is both
// short and a main task; a touch tap on a popover (it is a click already).
function chooseOverlay(input) {
  if (!isObject(input)) return nothing();
  if (input.about === "info") {
    // "One element: tooltip. An area: tooltip that follows the pointer."
    if (!oneOf(input.target, ["element", "area"])) return nothing();
    // "Does it need anything to click? Then it is a popover."
    if (yes(input.needsClick)) return { kind: "popover", rule: "009.needs-click", trigger: "click" };
    // "On touch screens there is no hover: anything shown on hover must also be reachable by a tap."
    const trigger = yes(input.touch) ? "tap" : "hover";
    return input.target === "element" ? { kind: "tooltip", rule: "009.one-element", trigger } : { kind: "cursor-tip", rule: "009.area", trigger };
  }
  if (input.about === "action") {
    if (typeof input.reversible !== "boolean") return nothing();
    // "Can the action be undone? Then don't confirm: do it at once and offer Undo."
    if (input.reversible) return { kind: "direct-undo", rule: "009.reversible" };
    if (!oneOf(input.scope, ["item", "large"])) return nothing();
    if (input.scope === "large") return { kind: "dialog", rule: "009.large-impact" };
    // "One item of the user's own, with a button to anchor to? Popconfirm."
    return yes(input.anchored) ? { kind: "popconfirm", rule: "009.item-anchored" } : nothing();
  }
  if (input.about === "form") {
    if (input.length !== undefined && !oneOf(input.length, ["short", "long"])) return nothing();
    // "The main task, or needs its own URL: a page."
    const page = yes(input.mainTask) || yes(input.ownUrl);
    // "Long, needs the page in view, or wants the width: drawer."
    const drawer = input.length === "long" || yes(input.needsPage) || yes(input.wantsWidth);
    // "Short, and nothing on the page is needed for reference: dialog."
    const dialog = input.length === "short" && !yes(input.needsPage);
    const hits = [page && ["page", "009.form-page"], drawer && ["drawer", "009.form-drawer"], dialog && ["dialog", "009.form-dialog"]].filter(Boolean);
    return hits.length === 1 ? { kind: hits[0][0], rule: hits[0][1] } : nothing();
  }
  return nothing();
}

// ---------------------------------------------------------------------------------------------
// chooseFeedback(input): toast, notification or neither. Source: 016-toast-or-notification.md.
//   { cause: "own-now" | "other" | "system" | "own-earlier", need: "none" | "step" | "decision" | "fix",
//     irreversible, running, fieldError, lookOnly, matters }
// Result { kind, rule, dismiss }: kind "toast-status" | "toast-action" | "toast-progress" |
// "notification" | "inline" (neither: next to the field or on the item) | "confirm-before" | "badge".
// dismiss is { minMs, maxMs } for a toast and null otherwise; maxMs null is "no upper limit".
// Undecided: a toast cause with a real decision to make ("own-now" + "decision"): question 1 says
// toast, question 2 says notification. Someone else's news that would not matter if missed
// (matters === false): question 1 says notification, the "would it matter" question says toast.
// Both return none. How long a notification stays is "until handled": dismiss null.
function chooseFeedback(input) {
  const result = (kind, rule, dismiss = null) => ({ kind, rule, dismiss });
  if (!isObject(input)) return nothing({ dismiss: null });
  const none = () => nothing({ dismiss: null });
  if (!oneOf(input.cause, ["own-now", "other", "system", "own-earlier"])) return none();
  if (input.need !== undefined && !oneOf(input.need, ["none", "step", "decision", "fix"])) return none();
  const need = input.need ?? "none";
  // "A form error or a problem with one field: show it next to the field."
  if (yes(input.fieldError)) return result("inline", "016.field-error");
  // "A badge, a dot or a change of state in place, with no message at all."
  if (yes(input.lookOnly)) return result("badge", "016.look-only");
  // "An action that cannot be undone: ask before doing it."
  if (yes(input.irreversible) && input.cause === "own-now") return result("confirm-before", "016.irreversible");
  // "Keep it on the item, with a way to fix it, until it is fixed."
  if (need === "fix") return result("inline", "016.fix-on-item");
  if (input.cause === "own-now") {
    // "Status ... 3 to 5 seconds"; "an action toast at least 5 seconds"; progress "then 3 seconds".
    if (yes(input.running)) return need === "none" ? result("toast-progress", "016.own-progress", { minMs: 3000, maxMs: 3000 }) : none();
    if (need === "none") return result("toast-status", "016.own-status", { minMs: 3000, maxMs: 5000 });
    if (need === "step") return result("toast-action", "016.own-action", { minMs: 5000, maxMs: null });
    return none();
  }
  // "Someone else, the system, or the person a while ago in another place: notification."
  if (input.matters === false) return none();
  return result("notification", "016.not-own-now");
}

// ---------------------------------------------------------------------------------------------
// chooseWait(input): which loading state. Source: 017-loading-states.md.
//   { shape: "action" | "content" | "stream" | "hidden", durationMs, layoutKnown, hasData,
//     iconMeansAction, highSuccess, easyToReverse, highCost, countable }
// Result { kind, rule, timing }: kind "none" | "spinner" | "skeleton" | "progress" | "optimistic" |
// "ai-answer" | "background" | "keep-previous". timing is { showAfterMs, minShownMs } for a spinner
// or skeleton and null otherwise.
// Undecided: whether a duration of exactly 300 ms shows a loader (the prose says "under 300ms",
// the summary table "within 300ms"; here 300 shows it, as in "about 0.3 to 3s"); how a counted
// job between 0.3 and 3 s is told from a short action (the note shows progress after 300 to 500 ms
// and also "over about 3s"; here progress starts above 3000 ms); a content wait whose layout is not
// known (none); the show delay of a progress indicator (null).
function chooseWait(input) {
  const result = (kind, rule, timing = null) => ({ kind, rule, timing });
  const none = () => nothing({ timing: null });
  if (!isObject(input)) return none();
  // "Never block the page for them."
  if (input.shape === "hidden") return result("background", "017.hidden");
  // "First say what it is doing, as steps ... then write the answer as the words arrive."
  if (input.shape === "stream") return result("ai-answer", "017.stream");
  if (input.shape !== "action" && input.shape !== "content") return none();
  const d = input.durationMs;
  const waits = { showAfterMs: 300, minShownMs: 500 }; // "what appears after 300ms stays at least 500ms"
  if (input.shape === "action") {
    // "Not for payments, deleting for good, sending something to other people."
    if (yes(input.highSuccess) && yes(input.easyToReverse) && !yes(input.highCost)) return result("optimistic", "017.optimistic");
    if (!finite(d) || d < 0) return none();
    if (d < 300) return yes(input.iconMeansAction) ? result("spinner", "017.icon-turns") : result("none", "017.under-300");
    if (d <= 3000) return result("spinner", "017.short-action", waits);
    return result("progress", yes(input.countable) ? "017.progress-counted" : "017.progress-stage");
  }
  // content: "Keep what is known: ... keep showing the old data with a quiet refresh state".
  if (yes(input.hasData)) return result("keep-previous", "017.keep-known");
  if (!finite(d) || d < 0 || !yes(input.layoutKnown)) return none();
  return d < 300 ? result("none", "017.under-300") : result("skeleton", "017.known-layout", waits);
}

// ---------------------------------------------------------------------------------------------
// chooseChoice(input): which control. Source: 020-choice-controls.md.
//   { question: "toggle", effect: "immediate" | "on-submit", bothSidesNamed, count, short, needsLine, dynamic, huge }
//   { question: "value" }  { question: "action", hasPrimary }  { question: "many-of" }
//   { question: "one-of", count, short, needsLine, dynamic, huge }
// Result { kind, rule }: "switch" | "checkbox" | "select" | "dropdown-menu" | "split-button" |
// "segmented" | "radio"; a select also carries search (true for hundreds of options).
// Undecided: 2 to 5 options that are neither short nor in need of a line; a dynamic list that
// also needs a line (dynamic wins here: the note says "even when there are only a few");
// a survey question with short options (segmented by the count rule, radio by "read before
// answering"); "hundreds" has no number, so the caller says it with huge; tabs against segmented.
function chooseChoice(input) {
  if (!isObject(input)) return nothing();
  switch (input.question) {
    case "toggle": {
      if (yes(input.bothSidesNamed)) return chooseChoice({ ...input, question: "one-of", count: 2 });
      // "Switch: it takes effect the moment it is flipped." "Checkbox: ... when the form is submitted."
      if (input.effect === "immediate") return { kind: "switch", rule: "020.a-immediate" };
      if (input.effect === "on-submit") return { kind: "checkbox", rule: "020.a-on-submit" };
      return nothing();
    }
    case "value": return { kind: "select", rule: "020.b-value", search: false };
    case "action": return yes(input.hasPrimary) ? { kind: "split-button", rule: "020.b-split" } : { kind: "dropdown-menu", rule: "020.b-actions" };
    case "many-of": return { kind: "checkbox", rule: "020.d-many" };
    case "one-of": {
      const { count } = input;
      if (!Number.isInteger(count) || count < 2) return nothing();
      // "A select with a search field at the top of its list" for hundreds.
      if (yes(input.dynamic)) return { kind: "select", rule: "020.c-dynamic", search: yes(input.huge) };
      if (yes(input.huge)) return { kind: "select", rule: "020.c-hundreds", search: true };
      if (count >= 6) return { kind: "select", rule: "020.c-six-or-more", search: false };
      // "2 to 5 options that each need a line: radio buttons"; "2 to 5 short options: segmented control."
      if (yes(input.needsLine)) return { kind: "radio", rule: "020.c-lines" };
      return yes(input.short) ? { kind: "segmented", rule: "020.c-short" } : nothing();
    }
    default: return nothing();
  }
}

// ---------------------------------------------------------------------------------------------
// hoverIntent(input): timing and pointer intent. Sources: 025-hover-timing.md, 002-cascade-menu.md;
// the safe zone from Haz (@diegohaz), 2026-12-03, https://x.com/diegohaz/status/2128298193737965651.
//   { type: "delay", size: "label" | "card" | "preview" | "cascade", warm }
//     -> { openMs, closeMs, rule } plus cooldownMs for a label, dragOpenMs for a cascade.
//   { type: "safe-zone", previous, pointer, popover, restMs } -> { safe, switchNow, rule }.
// Delay numbers: label 500 open and 0 close; "Leaving the group hides it at once." warm label 0.
// Card 700/300 and preview 900/400 are the prompt's defaults ("Opens after 700ms", "300ms grace").
// Cascade 220/360 and 420 ms when dragging an item over a folder.
// Undecided: a warm card or preview ("swaps ... in place", after a 60 ms slow pointer, not a delay:
// none); a touch input; whether a warm label's 400 ms cooldown is inclusive (the caller owns the
// clock; cooldownMs only reports the number); a popover that moves while the pointer travels.
// Safe zone: "Connect the pointer to all 4 corners of the popup. Now each straight path to the popup
// is inside the shape, wherever the popup opens. Draw the shape again on each move, so a pointer that
// turns away is out at once. And when the pointer stops inside, wait 50 ms, then let the item under
// it respond." The shape is the convex hull of the pointer's previous position and the four corners
// ("Track the last two pointermove positions and use the older one as the apex", note 002: a shape
// drawn from the current position always holds it). restMs is the time since the last pointermove.
// 50 ms is under the 55 ms (drag) and 96 ms (tap) that Deber et al. (CHI 2015) found noticeable on
// indirect touch input. "The pointer inside an open submenu ends all protection" (note 002).
// This replaces note 002's triangle to the near edge, its 56-90 px reach and its 1200 ms dwell cap:
// the triangle fails two of the source's three pointer paths (tests/rule-model.test.cjs).
const REST_MS = 50;
function hoverIntent(input) {
  const none = () => ({ openMs: null, closeMs: null, rule: "none" });
  if (!isObject(input)) return none();
  if (input.type === "delay") {
    if (input.warm !== undefined && typeof input.warm !== "boolean") return none();
    switch (input.size) {
      case "label": return { openMs: input.warm ? 0 : 500, closeMs: 0, cooldownMs: 400, rule: input.warm ? "025.label-warm" : "025.label-cold" };
      case "card": return input.warm ? none() : { openMs: 700, closeMs: 300, rule: "025.card" };
      case "preview": return input.warm ? none() : { openMs: 900, closeMs: 400, rule: "025.preview" };
      case "cascade": return { openMs: 220, closeMs: 360, dragOpenMs: 420, rule: "002.cascade" };
      default: return none();
    }
  }
  if (input.type === "safe-zone") return safeZone(input);
  return none();
}

// Andrew's monotone chain, counter-clockwise, collinear points dropped.
function convexHull(points) {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const half = (list) => list.reduce((chain, p) => {
    while (chain.length >= 2 && cross(chain[chain.length - 2], chain[chain.length - 1], p) <= 0) chain.pop();
    chain.push(p);
    return chain;
  }, []);
  const lower = half(sorted);
  const upper = half([...sorted].reverse());
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

function safeZone({ previous, pointer, popover, restMs }) {
  const neutral = { safe: false, switchNow: true, rule: "none" };
  if (!point(previous) || !point(pointer) || !rect(popover) || popover.width <= 0 || popover.height <= 0 || !finite(restMs) || restMs < 0) return neutral;
  const { x, y, width, height } = popover;
  const inPopover = pointer.x >= x && pointer.x <= x + width && pointer.y >= y && pointer.y <= y + height;
  const shape = convexHull([previous, { x, y }, { x: x + width, y }, { x: x + width, y: y + height }, { x, y: y + height }]);
  const safe = !inPopover && insidePolygon(pointer, shape, 0.5);
  const switchNow = !safe || restMs >= REST_MS;
  return { safe, switchNow, rule: safe ? (switchNow ? "H-02.rest" : "H-02.safe-polygon") : "H-02.outside" };
}

// ---------------------------------------------------------------------------------------------
// stagger(n, params): when and how far item n starts. Sources: 006-book-cards.md, 027-elastic-entrances.md.
//   { kind: "book", intensity: "subtle" | "book" | "dramatic" | degrees, pages, closing }
//     layer n = 0 is the cover, 1..pages the pages, pages + 1 the back board (never moves).
//     "angle(n) = A x 0.7^n", "delay(n) = 28ms x n"; A = 24, 42 or 60 degrees;
//     "Close in reverse: the innermost page first, delay = 28ms x (N - n)".
//   { kind: "list", stepMs = 30, cap = 8 }
//     "items rise 8px and fade in, 30ms apart, about eight at most, the rest together".
// Result { delayMs, angleDeg, rule }. Opening delays do not decrease with n; closing delays do not
// increase with n (reverse order). Neutral value { delayMs: 0, angleDeg: 0, rule: "none" }.
// Undecided: "the rest together" (here the items past the cap share the last staggered delay, which
// keeps the order; the note could also mean no delay); "about eight" (cap is a named default);
// the back board's own delay (it does not move, so its delay only continues the series);
// a closing delay of the back board (clamped to 0, the formula gives a negative number);
// the spring and CSS-transition variants of the book fan.
function stagger(n, params) {
  const none = { delayMs: 0, angleDeg: 0, rule: "none" };
  if (!Number.isInteger(n) || n < 0 || !isObject(params)) return none;
  if (params.kind === "book") {
    const named = { subtle: 24, book: 42, dramatic: 60 };
    const A = typeof params.intensity === "number" ? params.intensity : named[params.intensity ?? "book"];
    const pages = params.pages ?? 4; // "Pages: 2 | 3 | 4* | 6"
    if (!finite(A) || A < 0 || !Number.isInteger(pages) || pages < 1 || n > pages + 1) return none;
    const closing = yes(params.closing);
    const delayMs = closing ? Math.max(0, 28 * (pages - n)) : 28 * n;
    return { delayMs, angleDeg: n === pages + 1 ? 0 : A * 0.7 ** n, rule: closing ? "006.book-close" : "006.book-open" };
  }
  if (params.kind === "list") {
    const step = params.stepMs ?? 30;
    const cap = params.cap ?? 8;
    if (!finite(step) || step < 0 || !Number.isInteger(cap) || cap < 1) return none;
    return { delayMs: step * Math.min(n, cap - 1), angleDeg: 0, rule: "027.list" };
  }
  return none;
}

// ---------------------------------------------------------------------------------------------
// placeOverlay(anchor, overlay, viewport, { stickyTop, stickyBottom, gap, edge, side, align }): where a
// menu-like overlay lands. Source: 026-overlay-avoidance.md. anchor is { x, y, width, height },
// overlay { width, height }, viewport { width, height }, all in px.
// The room is the viewport less 16 px on every side ("Every overlay stays inside the window less 16px
// on each side"), and also less the sticky bars ("In the page, also less the sticky header and any
// fixed bottom bar"): top = edge + stickyTop, bottom = height - edge - stickyBottom. The gap to the
// trigger is 8 ("8px from the trigger"). Order: flip, then shift, then limit height ("flip to the
// other side, then shift along it into the room"; "cap it to the room and let it scroll inside").
// Result { rect, side, steps: { flipped, shifted, limited }, hidden, rule }; rect is null when no
// rect exists (bad input, the overlay is wider than the room, or no room on the chosen side).
// hidden is true when the anchor lies wholly under the sticky top bar or the sticky bottom bar
// ("An overlay whose trigger scrolls under the header hides with it").
// Undecided: when neither side fits, the note does not say which to take (here the preferred side
// stays and its height is limited); the alignment along the anchor (align defaults to "start", an
// overridable default); "wholly" against "partly" under the bar; a sideways flip for a submenu;
// the Toast's 16 px above a bottom bar; a dialog's fixed header and footer.
function placeOverlay(anchor, overlay, viewport, options = {}) {
  const none = { rect: null, side: null, steps: { flipped: false, shifted: false, limited: false }, hidden: false, rule: "none" };
  const opts = isObject(options) ? options : null;
  if (!opts || !rect(anchor) || !isObject(overlay) || !finite(overlay.width) || !finite(overlay.height) || overlay.width < 0 || overlay.height < 0) return none;
  if (!isObject(viewport) || !finite(viewport.width) || !finite(viewport.height)) return none;
  const { stickyTop = 0, stickyBottom = 0, gap = 8, edge = 16, side: preferred = "bottom", align = "start" } = opts;
  if (![stickyTop, stickyBottom, gap, edge].every((v) => finite(v) && v >= 0) || !oneOf(preferred, ["bottom", "top"]) || !oneOf(align, ["start", "center"])) return none;
  const room = { left: edge, right: viewport.width - edge, top: edge + stickyTop, bottom: viewport.height - edge - stickyBottom };
  if (room.right - room.left < overlay.width || room.bottom <= room.top) return none;

  // The side's room starts at the gap from the trigger, and never outside the room itself.
  const start = Math.max(anchor.y + anchor.height + gap, room.top);
  const end = Math.min(anchor.y - gap, room.bottom);
  const space = { bottom: room.bottom - start, top: end - room.top };
  const other = preferred === "bottom" ? "top" : "bottom";
  // Flip only when the preferred side cannot hold the overlay and the other side can.
  const flipped = space[preferred] < overlay.height && space[other] >= overlay.height;
  const side = flipped ? other : preferred;

  const wanted = align === "center" ? anchor.x + anchor.width / 2 - overlay.width / 2 : anchor.x;
  const x = Math.min(Math.max(wanted, room.left), room.right - overlay.width);
  const shifted = x !== wanted;

  const available = space[side];
  if (available <= 0) return none;
  const limited = overlay.height > available;
  const height = limited ? available : overlay.height;
  const y = side === "bottom" ? start : end - height;

  const underTop = stickyTop > 0 && anchor.y + anchor.height <= stickyTop;
  const underBottom = stickyBottom > 0 && anchor.y >= viewport.height - stickyBottom;
  const hidden = underTop || underBottom;
  return { rect: { x, y, width: overlay.width, height }, side, steps: { flipped, shifted, limited }, hidden, rule: "026.flip-shift-limit" };
}

// ---------------------------------------------------------------------------------------------
// insertionIndex(itemRects, pointer, axis, { dragIndex }): the gap a dragged item would land in.
// Source: 005-drag-ripple.md (V-05b). itemRects are the items' rects in order along the axis
// ("x" for a row, "y" for a list), without the dragged item's own gap closed up; pointer is { x, y }.
// "A faint, thin line in the gap where it will land (vertical in a row, horizontal in a list)".
// Gap g lies before item g: gap 0 is the first item's start edge, gap n the last item's end edge, an
// inner gap the midpoint between the end of the item before and the start of the item after. The
// pointer takes the gap whose line is nearest (the lower gap on a tie).
// Result { index, line, own, rule }: line is the coordinate on the axis. "No line over the item's own
// slot": own is true when dragIndex is given and the gap is dragIndex or dragIndex + 1 (the caller
// then draws no line). Neutral { index: null, line: null, own: false, rule: "none" } for no items,
// a bad axis or pointer, or items that overlap or run backwards.
// Undecided: the note does not say how the pointer picks the gap (nearest line is used here); how
// the line moves between gaps (it "glides", no distance rule); a pointer far outside the list (the
// end gap is taken).
function insertionIndex(itemRects, pointer, axis, options = {}) {
  const none = { index: null, line: null, own: false, rule: "none" };
  if (!Array.isArray(itemRects) || itemRects.length === 0 || !itemRects.every(rect) || !point(pointer) || !oneOf(axis, ["x", "y"]) || !isObject(options)) return none;
  const { dragIndex } = options;
  if (dragIndex !== undefined && !(Number.isInteger(dragIndex) && dragIndex >= 0 && dragIndex < itemRects.length)) return none;
  const x = axis === "x";
  const startOf = (r) => (x ? r.x : r.y);
  const endOf = (r) => (x ? r.x + r.width : r.y + r.height);
  for (let i = 1; i < itemRects.length; i++) if (startOf(itemRects[i]) < endOf(itemRects[i - 1])) return none;
  const lines = [startOf(itemRects[0])];
  for (let i = 1; i < itemRects.length; i++) lines.push((endOf(itemRects[i - 1]) + startOf(itemRects[i])) / 2);
  lines.push(endOf(itemRects[itemRects.length - 1]));
  const at = x ? pointer.x : pointer.y;
  let index = 0;
  for (let g = 1; g < lines.length; g++) if (Math.abs(lines[g] - at) < Math.abs(lines[index] - at)) index = g;
  const own = dragIndex !== undefined && (index === dragIndex || index === dragIndex + 1);
  return { index, line: lines[index], own, rule: "005.insertion-line" };
}

// ---------------------------------------------------------------------------------------------
// neighbourShift(index, insertAt, count, amplitude): how far item `index` leans away from the
// insertion line, and when it starts. Source: 005-drag-ripple.md (V-05c).
// "item n moves A x 0.7^n (A is about 10px for icons, 8px for cards) and starts 24ms x n later"
// n counts from the line, 0 for the item touching it. insertAt is the gap from insertionIndex (0..count),
// so item i is on the left of the line when i < insertAt (n = insertAt - 1 - i, it moves toward the
// start: negative) and on the right when i >= insertAt (n = i - insertAt, positive). Both sides use
// the same numbers. amplitude (A) has no default: the note gives 10 for icons and 8 for cards and
// the caller says which; without it the answer is the neutral value.
// Result { shiftPx, delayMs, layer, rule }; neutral { shiftPx: 0, delayMs: 0, layer: null, rule: "none" }.
// Undecided: how far the ripple reaches (no n cutoff in the note: every item leans); which indices
// the caller passes once the dragged item's slot has closed ("Its old slot closes up": the caller
// counts after closing); the sign convention (here away from the line = outward along the axis);
// the spring that carries the move ("a quick spring that barely overshoots").
function neighbourShift(index, insertAt, count, amplitude) {
  const none = { shiftPx: 0, delayMs: 0, layer: null, rule: "none" };
  if (!Number.isInteger(count) || count < 1 || !Number.isInteger(index) || index < 0 || index >= count) return none;
  if (!Number.isInteger(insertAt) || insertAt < 0 || insertAt > count || !finite(amplitude) || amplitude < 0) return none;
  const left = index < insertAt;
  const layer = left ? insertAt - 1 - index : index - insertAt;
  const magnitude = amplitude * 0.7 ** layer;
  return { shiftPx: left ? -magnitude : magnitude, delayMs: 24 * layer, layer, rule: "005.ripple" };
}

// ---------------------------------------------------------------------------------------------
// tilt(pointer, rect, maxDeg): card rotation toward the pointer. Source: 018-holo-card.md (V-18a).
// "With the pointer at (fx, fy) in 0..1 across the card, nx = fx * 2 - 1 and ny = fy * 2 - 1"
// "the target is rotateY = nx * 12deg and rotateX = -ny * 12deg."
// maxDeg defaults to the note's 12 (its Quiet preset is 6 and Lively 16, so the caller may pass them).
// Result { rotateX, rotateY, rule } in degrees; both lie within [-maxDeg, maxDeg]. A pointer to the
// right turns rotateY positive, one below the centre turns rotateX negative.
// Undecided: a pointer off the card (the note says only that the card springs back with "a little
// overshoot": the target here is the neutral 0, 0, not an extrapolation); the spring itself
// (acceleration = 140 * (target - angle) - 15 * velocity is a motion, not a target); the idle sway.
function tilt(pointer, box, maxDeg = 12) {
  const none = { rotateX: 0, rotateY: 0, rule: "none" };
  if (!point(pointer) || !rect(box) || box.width <= 0 || box.height <= 0 || !finite(maxDeg) || maxDeg < 0) return none;
  const fx = (pointer.x - box.x) / box.width;
  const fy = (pointer.y - box.y) / box.height;
  if (fx < 0 || fx > 1 || fy < 0 || fy > 1) return none;
  return { rotateX: -(fy * 2 - 1) * maxDeg + 0, rotateY: (fx * 2 - 1) * maxDeg + 0, rule: "018.tilt" };
}

// ---------------------------------------------------------------------------------------------
// reverseCurvature(radius, inside): the signed curvature c of the ring. Source: 021-ring-cards.md (V-21a).
// "One signed curvature c = bend / R places every card" with "bend = 1 is Inside" and bend = -1 Outside,
// so c is 1 / radius inside and -1 / radius outside: the same magnitude, the opposite sign.
// Neutral value 0 (the note's straight row, "for c = 0, x = s") for a radius that is not a positive
// finite number or an inside that is not a boolean.
// Undecided: the eased bend between the two (a 1100 ms curve, not a value of this function); the
// radius itself (R = N * step / (2 * PI) is the note's formula for a closed ring; the caller gives it).
function reverseCurvature(radius, inside) {
  if (!finite(radius) || radius <= 0 || typeof inside !== "boolean") return 0;
  return (inside ? 1 : -1) / radius;
}

// ---------------------------------------------------------------------------------------------
// placeTooltip(anchor, size, viewport, { gap, hysteresis, preferred, previous, edge }): one of eight
// placements. Source: 026-overlay-avoidance.md (V-26c). anchor { x, y, width, height } is the trigger
// (a zero-size rect for the pointer), size { width, height } the tooltip, viewport { width, height }.
// "Choose among 8 placements": top, bottom, left, right, top-left, top-right, bottom-left, bottom-right.
// A side placement is centred on the anchor; a corner placement hangs from the anchor's corner (the
// pointer-following default is "bottom-right": below and right, clear of the cursor).
// The room is the viewport less edge (16: "Every overlay stays inside the window less 16px on each
// side"). A side placement that sticks out along the edge is shifted back ("shift along it"), a
// corner is not. Candidates are tried in this order: preferred, its left-right mirror, its top-bottom
// mirror, both mirrored, then the rest in the list above; the first that fits whole wins.
// Hysteresis: "comes back only once the pointer is 24px further in". With `previous` given, a
// previous placement that still fits is kept, and the preferred one is taken back only when its rect
// grown by hysteresis on its outer sides (the right of a right placement, the top of a top one) also
// fits. gap and hysteresis have no default (the note's 24 is the caller's value; it gives no gap for a
// tooltip): without them, or with bad input, or when nothing fits, the answer is the neutral value.
// Result { rect, placement, shifted, rule }; neutral { rect: null, placement: null, shifted: false, rule: "none" }.
// Undecided: the order of candidates beyond the mirror (the note says "by the room on each side"
// without a formula); the arrow ("pointing at the trigger" has no geometry here); the gap to the
// trigger; whether the 24 px applies to a vertical flip too (here it does, on the axis of the flip);
// a tooltip taller or wider than the room.
const PLACEMENTS = ["top", "bottom", "left", "right", "top-left", "top-right", "bottom-left", "bottom-right"];
const mirrorH = (p) => p.replace(/left|right/, (m) => (m === "left" ? "right" : "left"));
const mirrorV = (p) => p.replace(/top|bottom/, (m) => (m === "top" ? "bottom" : "top"));
function tooltipRect(anchor, size, p, gap, bounds) {
  const cx = anchor.x + anchor.width / 2 - size.width / 2;
  const cy = anchor.y + anchor.height / 2 - size.height / 2;
  const above = anchor.y - gap - size.height;
  const below = anchor.y + anchor.height + gap;
  const before = anchor.x - gap - size.width;
  const after = anchor.x + anchor.width + gap;
  const at = { top: [cx, above], bottom: [cx, below], left: [before, cy], right: [after, cy], "top-left": [before, above], "top-right": [after, above], "bottom-left": [before, below], "bottom-right": [after, below] }[p];
  let [x, y] = at;
  if (p === "top" || p === "bottom") x = Math.min(Math.max(x, bounds.left), bounds.right - size.width);
  if (p === "left" || p === "right") y = Math.min(Math.max(y, bounds.top), bounds.bottom - size.height);
  return { x, y, width: size.width, height: size.height, shifted: x !== at[0] || y !== at[1] };
}
function placeTooltip(anchor, size, viewport, options) {
  const none = { rect: null, placement: null, shifted: false, rule: "none" };
  if (!rect(anchor) || !isObject(size) || !finite(size.width) || !finite(size.height) || size.width < 0 || size.height < 0 || !isObject(viewport) || !finite(viewport.width) || !finite(viewport.height) || !isObject(options)) return none;
  const { gap, hysteresis, preferred = "bottom-right", previous, edge = 16 } = options;
  if (!finite(gap) || gap < 0 || !finite(hysteresis) || hysteresis < 0 || !finite(edge) || edge < 0 || !oneOf(preferred, PLACEMENTS)) return none;
  if (previous !== undefined && !oneOf(previous, PLACEMENTS)) return none;
  const bounds = { left: edge, right: viewport.width - edge, top: edge, bottom: viewport.height - edge };
  const fits = (r, grow = {}) => r.x - (grow.left ?? 0) >= bounds.left && r.x + r.width + (grow.right ?? 0) <= bounds.right && r.y - (grow.top ?? 0) >= bounds.top && r.y + r.height + (grow.bottom ?? 0) <= bounds.bottom;
  const at = (p) => tooltipRect(anchor, size, p, gap, bounds);
  const outer = (p) => ({ left: p.includes("left") ? hysteresis : 0, right: p.includes("right") ? hysteresis : 0, top: p.includes("top") ? hysteresis : 0, bottom: p.includes("bottom") ? hysteresis : 0 });
  const order = [...new Set([preferred, mirrorH(preferred), mirrorV(preferred), mirrorV(mirrorH(preferred)), ...PLACEMENTS])];
  const pick = (p) => { const r = at(p); return { rect: { x: r.x, y: r.y, width: r.width, height: r.height }, placement: p, shifted: r.shifted, rule: "026.tooltip-eight" }; };
  if (previous !== undefined && previous !== preferred && fits(at(previous)) && !fits(at(preferred), outer(preferred))) return pick(previous);
  const first = order.find((p) => fits(at(p)));
  return first ? pick(first) : none;
}

// ---------------------------------------------------------------------------------------------
// countRing(length, limit): the character-count ring. Source: docs/research/ianneo-decomposition.md, row 11 (I-11).
// "超出数 = 长度 − 上限，标记范围精确可算" (over = length - limit; the marked range is exact)
// and "超出的尾部标淡红底": the tail past the limit is the marked part.
// Result { filled, over, overRatio, mark, rule }: filled = min(length, limit); over = max(0, length -
// limit); overRatio = over / limit; mark = { start, end } is the range of characters past the limit
// (start = limit, end = length; empty when over is 0).
// Neutral { filled: 0, over: 0, overRatio: 0, mark: null, rule: "none" } for a length that is not a
// whole number >= 0 or a limit that is not a whole number > 0.
// Undecided: what overRatio is divided by (the limit is used; the note gives no formula for the ring's
// sweep); whether a negative remaining count shows as -over (the note says the ring "显示负数" but gives
// no arithmetic beyond over); where the ring turns red (anything over 0 is used, no threshold is given).
function countRing(length, limit) {
  const none = { filled: 0, over: 0, overRatio: 0, mark: null, rule: "none" };
  if (!Number.isInteger(length) || length < 0 || !Number.isInteger(limit) || limit <= 0) return none;
  const over = Math.max(0, length - limit);
  return { filled: Math.min(length, limit), over, overRatio: over / limit, mark: over > 0 ? { start: limit, end: length } : null, rule: "I-11.count-ring" };
}

// ---------------------------------------------------------------------------------------------
// freshness({ ageMs, maxAgeMs, connected, retries, maxRetries }): data state. Source: none (G-02 in
// docs/research/problem-matrix.md has no vibedesign note), so this function holds no number of its
// own: every threshold is the caller's and none has a default.
// connected true: "stale" when ageMs > maxAgeMs, else "live". connected false: "reconnecting" while
// retries < maxRetries, else "offline" (a disconnect decides over age).
// Returns null for a missing or invalid threshold (maxAgeMs and maxRetries are both required, whole
// maxRetries), for ageMs that is not a number >= 0, for a connected that is not a boolean, and for
// missing retries when not connected.
// Undecided: that is the whole rule set, none of it from a source: the strict ">" at the threshold (the
// matrix says "exceeds"), what an offline state does with age, and whether retries reset on reconnect.
function freshness(input) {
  if (!isObject(input)) return null;
  const { ageMs, maxAgeMs, connected, retries, maxRetries } = input;
  if (!finite(maxAgeMs) || maxAgeMs < 0 || !Number.isInteger(maxRetries) || maxRetries < 0) return null;
  if (!finite(ageMs) || ageMs < 0 || typeof connected !== "boolean") return null;
  if (connected) return ageMs > maxAgeMs ? "stale" : "live";
  if (!Number.isInteger(retries) || retries < 0) return null;
  return retries < maxRetries ? "reconnecting" : "offline";
}

module.exports = { chooseOverlay, chooseFeedback, chooseWait, chooseChoice, hoverIntent, stagger, placeOverlay, insertionIndex, neighbourShift, tilt, reverseCurvature, placeTooltip, countRing, freshness };

  });
  return { ...modules["room-model"], ...modules["rule-model"] };
})();
