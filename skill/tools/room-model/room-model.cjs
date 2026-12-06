"use strict";

// Reference arithmetic for layout checks: the definitions are in references/math-first-rules.md.
// No dependencies. An input outside a function's domain returns its neutral value (0 or false),
// it never throws.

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

// The inner corner of a surface inset by `gap` inside a corner of radius `outer`.
function innerRadius(outer, gap, min = 0) {
  if (!size(outer) || !size(gap) || !size(min)) return 0;
  return Math.max(outer - gap, min);
}

module.exports = { reserve, digitRoom, insidePolygon, overshoot, innerRadius };
