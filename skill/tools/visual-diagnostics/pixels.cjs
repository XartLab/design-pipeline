"use strict";

// Pixel-exact measurements on decoded RGB pixels: no resampling, no averaging across neighbours.
// A still and a tracked video frame go through the same functions. Images are
// { width, height, data } with 3 bytes per pixel. The numbers describe pixels; what an element
// is, and whether a rebuild is acceptable, stay with the reader.
const { fail } = require("../../scripts/contract-utils.cjs");
const SCOPE = "pixel measure";

const luma = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const hex = (r, g, b) => `#${[r, g, b].map(value => Math.round(value).toString(16).padStart(2, "0")).join("")}`;

function validateImage(image) {
  if (!image || !Number.isInteger(image.width) || !Number.isInteger(image.height) || image.width < 1 || image.height < 1 || !Buffer.isBuffer(image.data) || image.data.length !== image.width * image.height * 3) fail(SCOPE, "image must be { width, height, data } with 3 bytes per pixel");
}

// "x,y,w,h" in image pixels. A 1x1 region is a pixel, height 1 a row, width 1 a column.
function parseRegion(text, width, height, label = "--region") {
  const parts = String(text).split(",").map(Number);
  if (parts.length !== 4 || parts.some(value => !Number.isInteger(value)) || parts[0] < 0 || parts[1] < 0 || parts[2] < 1 || parts[3] < 1) fail(SCOPE, `${label} must be x,y,w,h in whole pixels, got ${text}`, { code: "OPTION_VALUE_INVALID" });
  const [x, y, w, h] = parts;
  if (x + w > width || y + h > height) fail(SCOPE, `${label} ${text} leaves the ${width}x${height} frame`, { code: "OPTION_VALUE_INVALID" });
  return { x, y, width: w, height: h };
}

// What counts as ink: luma at or above a threshold, at or below it (dark), or within an RGB
// distance of one colour. One rule per measurement, stated in the output.
function inkRule({ threshold = 96, dark = false, color = null, tolerance = 48 } = {}) {
  if (color !== null) {
    const match = /^#?([0-9a-f]{6})$/i.exec(String(color));
    if (!match) fail(SCOPE, `--ink-color must be a six-digit hex colour, got ${color}`, { code: "OPTION_VALUE_INVALID" });
    if (!(tolerance >= 0 && tolerance <= 442)) fail(SCOPE, "--ink-tolerance must be an RGB distance from 0 to 442", { code: "OPTION_VALUE_INVALID" });
    if (dark) fail(SCOPE, "--dark-ink applies to the luma rule, not to --ink-color", { code: "OPTION_VALUE_INVALID" });
    const value = Number.parseInt(match[1], 16), cr = value >> 16, cg = value >> 8 & 255, cb = value & 255, limit = tolerance * tolerance;
    return { kind: "colour", color: `#${match[1].toLowerCase()}`, tolerance, test: (r, g, b) => (r - cr) ** 2 + (g - cg) ** 2 + (b - cb) ** 2 <= limit };
  }
  if (!(threshold >= 0 && threshold <= 255)) fail(SCOPE, "--ink must be a luma level from 0 to 255", { code: "OPTION_VALUE_INVALID" });
  return dark
    ? { kind: "luma-at-most", threshold, test: (r, g, b) => luma(r, g, b) <= threshold }
    : { kind: "luma-at-least", threshold, test: (r, g, b) => luma(r, g, b) >= threshold };
}

function describeRule(rule) {
  const { test, ...rest } = rule;
  return rest;
}

// Mean colour, luma range and the ink bounding box of one region. Coordinates are image pixels;
// right and bottom are the last inked column and row, so a width is right - left + 1.
function measureRegion(image, region, rule) {
  const { width, data } = image;
  let sr = 0, sg = 0, sb = 0, min = 255, max = 0, ink = 0, left = Infinity, right = -1, top = Infinity, bottom = -1;
  for (let y = region.y; y < region.y + region.height; y += 1) {
    let offset = (y * width + region.x) * 3;
    for (let x = region.x; x < region.x + region.width; x += 1, offset += 3) {
      const r = data[offset], g = data[offset + 1], b = data[offset + 2], level = luma(r, g, b);
      sr += r; sg += g; sb += b;
      if (level < min) min = level;
      if (level > max) max = level;
      if (rule.test(r, g, b)) { ink += 1; if (x < left) left = x; if (x > right) right = x; if (y < top) top = y; if (y > bottom) bottom = y; }
    }
  }
  const pixels = region.width * region.height, mean = [sr / pixels, sg / pixels, sb / pixels];
  return {
    pixels, color: hex(...mean), luma: Number(luma(...mean).toFixed(2)), lumaMin: Number(min.toFixed(1)), lumaMax: Number(max.toFixed(1)),
    inkPixels: ink, inkShare: Number((ink / pixels).toFixed(5)),
    inkLeft: ink ? left : null, inkRight: ink ? right : null, inkTop: ink ? top : null, inkBottom: ink ? bottom : null,
  };
}

// Runs of inked columns and rows inside a region: bar widths, stroke thickness, line pitch.
// A run ends at `gap` or more consecutive empty columns (rows). gapBefore is the empty span
// since the previous run, null for the first.
function inkRuns(image, region, rule, { gap = 1, limit = 400 } = {}) {
  if (!Number.isInteger(gap) || gap < 1) fail(SCOPE, "--gap must be a whole number of pixels, at least 1", { code: "OPTION_VALUE_INVALID" });
  const { width, data } = image, columns = new Uint8Array(region.width), rows = new Uint8Array(region.height);
  for (let y = 0; y < region.height; y += 1) {
    let offset = ((region.y + y) * width + region.x) * 3;
    for (let x = 0; x < region.width; x += 1, offset += 3) if (rule.test(data[offset], data[offset + 1], data[offset + 2])) { columns[x] = 1; rows[y] = 1; }
  }
  const runs = (marks, origin) => {
    const list = [];
    let start = -1, end = -1;
    const close = () => { if (start >= 0) list.push({ start: start + origin, end: end + origin, length: end - start + 1, gapBefore: list.length ? start + origin - list.at(-1).end - 1 : null }); start = -1; };
    for (let i = 0; i < marks.length; i += 1) {
      if (marks[i]) { if (start < 0) start = i; end = i; }
      else if (start >= 0 && i - end >= gap) close();
    }
    close();
    return { count: list.length, runs: list.slice(0, limit), ...(list.length > limit ? { truncated: true } : {}) };
  };
  return { gap, columns: runs(columns, region.x), rows: runs(rows, region.y) };
}

function packed(image, region) {
  const { width, data } = image, values = new Uint32Array(region.width * region.height);
  let n = 0;
  for (let y = region.y; y < region.y + region.height; y += 1) {
    let offset = (y * width + region.x) * 3;
    for (let x = 0; x < region.width; x += 1, offset += 3) values[n++] = data[offset] << 16 | data[offset + 1] << 8 | data[offset + 2];
  }
  return values;
}

// The most frequent exact colours of a region, unaveraged: a 1 px line keeps its own colour.
function exactColors(image, region, { top = 8 } = {}) {
  const values = packed(image, region).sort(), counts = [];
  for (let i = 0, start = 0; i <= values.length; i += 1) if (i === values.length || values[i] !== values[start]) { counts.push([values[start], i - start]); start = i; }
  counts.sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  return { distinct: counts.length, colors: counts.slice(0, top).map(([value, count]) => ({ color: hex(value >> 16, value >> 8 & 255, value & 255), pixels: count, share: Number((count / values.length).toFixed(6)) })) };
}

// Saturated colours counted at full resolution in 5-bit bins, so an accent under 1% of the frame
// is not averaged into its surroundings. Each entry names the bin's most frequent exact colour.
function accentColors(image, region, { top = 6, minChroma = 64 } = {}) {
  const values = packed(image, region), bins = new Uint32Array(32768);
  const bin = value => (value >> 19 & 31) << 10 | (value >> 11 & 31) << 5 | value >> 3 & 31;
  for (const value of values) {
    const r = value >> 16, g = value >> 8 & 255, b = value & 255;
    if (Math.max(r, g, b) - Math.min(r, g, b) >= minChroma) bins[bin(value)] += 1;
  }
  const order = [...bins.keys()].filter(key => bins[key]).sort((a, b) => bins[b] - bins[a] || a - b).slice(0, top);
  const modes = new Map(order.map(key => [key, new Map()]));
  for (const value of values) { const own = modes.get(bin(value)); if (own) own.set(value, (own.get(value) || 0) + 1); }
  return order.map(key => {
    const [value] = [...modes.get(key)].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
    return { color: hex(value >> 16, value >> 8 & 255, value & 255), pixels: bins[key], share: Number((bins[key] / values.length).toFixed(6)) };
  });
}

const EASES = {
  linear: t => t,
  "in-quad": t => t * t,
  "in-cubic": t => t ** 3,
  "out-quad": t => 1 - (1 - t) ** 2,
  "out-cubic": t => 1 - (1 - t) ** 3,
  "out-quart": t => 1 - (1 - t) ** 4,
  "out-expo": t => t >= 1 ? 1 : 1 - 2 ** (-10 * t),
  "in-out-quad": t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2,
  "in-out-cubic": t => t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2,
};

// Which standard easing and length describe a change best. An ease-out moves less than a pixel
// per frame near its end, so the frame where the value stops changing comes before the end of
// the authored curve; the fit recovers that length from the whole curve. It describes the
// samples and does not prove how the source was authored.
function fitEase(values, start, arrive, to, tolerance, limit) {
  const from = values[start], span = to - from, observed = arrive - start;
  if (observed < 6 || Math.abs(span) < 4 * tolerance) return null;
  const last = Math.min(limit, arrive + observed);
  const samples = [];
  for (let i = start; i <= last && values[i] !== null; i += 1) samples.push([i - start, values[i]]);
  if (samples.length < 6) return null;
  const fits = [];
  for (const [name, ease] of Object.entries(EASES)) {
    let best = null;
    for (let length = Math.max(2, Math.floor(observed * .6)); length <= Math.ceil(observed * 2); length += .5) {
      let sum = 0;
      for (const [t, value] of samples) sum += (from + span * ease(Math.min(1, t / length)) - value) ** 2;
      if (!best || sum < best.sum) best = { sum, length };
    }
    fits.push({ ease: name, frames: best.length, rmsError: Number(Math.sqrt(best.sum / samples.length).toFixed(2)) });
  }
  fits.sort((a, b) => a.rmsError - b.rmsError);
  // A curve that misses the samples by more than 5% of the change describes nothing.
  return fits[0].rmsError <= Math.max(2 * tolerance, .05 * Math.abs(span)) ? { best: fits[0], next: fits[1] } : null;
}

// Split one per-frame series into holds and the changes between them. A hold is `minHold` or
// more frames whose values stay within `tolerance` (null, "nothing there", only matches null).
// A change runs from the first frame that left a hold (start) to the first frame of the next
// hold (end); frames = end - start, 0 for a step. Indices are positions in `values`.
// A ramp slower than tolerance per minHold frames reads as a chain of holds: raise minHold.
// blips are short plateaus inside a change that stand above or below both neighbours:
// a flash, a one-frame black field, a three-frame band. The holds either side of the change
// are neighbours too, so a flash that interrupts a held value is a blip of a change from
// that value back to itself.
function seriesSegments(values, { tolerance, minHold = 4 } = {}) {
  if (!Array.isArray(values) || !(tolerance >= 0) || !Number.isInteger(minHold) || minHold < 2) fail(SCOPE, "series segments need values, a tolerance and a whole minimum hold of at least 2 frames");
  const same = (a, b) => a === null || b === null ? a === b : Math.abs(a - b) <= tolerance;
  const holds = [];
  for (let i = 0; i < values.length;) {
    let j = i, min = values[i], max = values[i];
    while (j + 1 < values.length) {
      const next = values[j + 1];
      if (next === null || min === null) { if (next !== min) break; }
      else if (Math.max(max, next) - Math.min(min, next) > tolerance) break;
      else { min = Math.min(min, next); max = Math.max(max, next); }
      j += 1;
    }
    if (j - i + 1 >= minHold) {
      const sorted = values.slice(i, j + 1).sort((a, b) => a - b), value = sorted[Math.floor(sorted.length / 2)], last = holds.at(-1);
      // Jitter around one level splits a run: holds at the same level, less than a minimum hold
      // apart, with nothing between them beyond twice the tolerance, are one hold.
      const between = last ? values.slice(last.end + 1, i) : [];
      if (last && value !== null && last.value !== null && same(last.value, value) && between.length < minHold && between.every(item => item !== null && Math.abs(item - value) <= 2 * tolerance)) { last.end = j; last.frames = j - last.start + 1; }
      else holds.push({ kind: "hold", start: i, end: j, frames: j - i + 1, value });
      i = j + 1;
    } else i += 1;
  }
  const blipsIn = (from, to, holdBefore, holdAfter) => {
    const plateaus = [];
    for (let i = from; i < to; i += 1) { const last = plateaus.at(-1); if (last && same(last.value, values[i])) last.end = i; else plateaus.push({ start: i, end: i, value: values[i] }); }
    const numbers = [...values.slice(from, to), ...(holdBefore ? [holdBefore.value] : []), ...(holdAfter ? [holdAfter.value] : [])].filter(value => value !== null), range = numbers.length ? Math.max(...numbers) - Math.min(...numbers) : 0;
    const margin = Math.max(4 * tolerance, range / 4), level = value => value === null ? -Infinity : value;
    return plateaus.filter((plateau, k) => {
      const before = plateaus[k - 1] || holdBefore, after = plateaus[k + 1] || holdAfter;
      if (!before || !after || plateau.value === null) return false;
      const up = plateau.value - level(before.value) >= margin && plateau.value - level(after.value) >= margin;
      const down = before.value !== null && after.value !== null && before.value - plateau.value >= margin && after.value - plateau.value >= margin;
      return up || down;
    }).map(plateau => ({ start: plateau.start, end: plateau.end, frames: plateau.end - plateau.start + 1, value: plateau.value }));
  };
  const segments = [];
  const change = (start, end, from, to, open, limit) => {
    const blips = blipsIn(start, end, open.openStart ? null : { value: from }, open.openEnd ? null : { value: to }), fit = to === null || values[start] === null || open.openEnd ? null : fitEase(values, start, end, to, tolerance, limit);
    segments.push({ kind: "change", start, end, frames: end - start, from, to, ...open, ...(blips.length ? { blips } : {}), ...(fit ? { fit } : {}) });
  };
  if (!holds.length) { if (values.length) change(0, values.length - 1, values[0], values.at(-1), { openStart: true, openEnd: true }, values.length - 1); return segments; }
  if (holds[0].start > 0) change(0, holds[0].start, values[0], holds[0].value, { openStart: true }, holds[0].end);
  holds.forEach((hold, k) => {
    segments.push(hold);
    const next = holds[k + 1];
    if (next) change(hold.end + 1, next.start, hold.value, next.value, {}, next.end);
    else if (hold.end < values.length - 1) change(hold.end + 1, values.length - 1, hold.value, values.at(-1), { openEnd: true }, values.length - 1);
  });
  return segments;
}

module.exports = { accentColors, describeRule, exactColors, fitEase, hex, inkRule, inkRuns, luma, measureRegion, parseRegion, seriesSegments, validateImage };
