"use strict";

// Seven-segment digits drawn from rectangles: no font. Each segment is a square-cut bar; a gap keeps
// neighbouring bars apart; the whole glyph can lean (shear about the baseline). set() returns the
// lit segments as one path, and the unlit ones as another for a dim ghost behind them.
//
//   a        a: top bar, b/c: right verticals, d: bottom bar,
//  f b       e/f: left verticals, g: middle bar
//   g
//  e c       lengths below are shares of the digit height H
//   d

const { partOptions } = require("./layout-kit.cjs");

const SEGMENTS = { 0: "abcdef", 1: "bc", 2: "abged", 3: "abgcd", 4: "fgbc", 5: "afgcd", 6: "afgedc", 7: "abc", 8: "abcdefg", 9: "abcdfg", "-": "g", " ": "", _: "d" };
const CHARACTERS = [...Object.keys(SEGMENTS), ":", "."].join("");

const params = {
  width: { min: 0.2, max: 1.5, default: 0.6 },    // digit width / H
  stem: { min: 0.03, max: 0.4, default: 0.14 },   // thickness of the vertical segments / H
  bar: { min: 0.03, max: 0.4, default: 0.11 },    // thickness of the horizontal segments / H
  gap: { min: 0, max: 0.1, default: 0.02 },       // space between neighbouring segments / H
  slant: { min: -0.5, max: 0.5, default: 0 },     // tan of the lean, positive leans right
  space: { min: 0, max: 1.5, default: 0.1 },      // empty space between digits / H (the ink gap)
  dot: { min: 0.03, max: 0.4, default: 0.13 },    // side of a colon or point dot / H
};

function boxes(w, o) {
  const { stem, bar, gap } = o;
  const mid = 0.5;
  const upper = [gap, mid - gap / 2]; const lower = [mid + gap / 2, 1 - gap];
  return {
    a: [stem + gap, 0, w - stem - gap, bar],
    g: [stem + gap, mid - bar / 2, w - stem - gap, mid + bar / 2],
    d: [stem + gap, 1 - bar, w - stem - gap, 1],
    f: [0, upper[0], stem, upper[1]], b: [w - stem, upper[0], w, upper[1]],
    e: [0, lower[0], stem, lower[1]], c: [w - stem, lower[0], w, lower[1]],
  };
}

// set(str, { x, y, height, anchor, ...params }) -> { lit, off, width, ink }
//   x, y    left (or middle / right) edge and the baseline in px
function set(str, opts) {
  const { x = 0, y = 0, height, anchor = "start" } = opts;
  const o = partOptions("segments", params, opts);
  const w = o.width;
  const lean = (px, py) => px + (1 - py) * o.slant;     // py: 0 top .. 1 baseline
  const items = [];
  let pen = 0;
  for (const ch of str) {
    if (ch === ":" || ch === ".") {
      const s = o.dot;
      const ys = ch === ":" ? [[1 / 3 - s / 2, 1 / 3 + s / 2], [2 / 3 - s / 2, 2 / 3 + s / 2]] : [[1 - s, 1]];
      for (const [t, b] of ys) items.push({ pen, box: [0, t, s, b], lit: true });
      pen += s + o.space;
      continue;
    }
    if (!Object.hasOwn(SEGMENTS, ch)) throw Object.assign(new Error(`segments: no seven-segment glyph for ${JSON.stringify(ch)}. Fix: use only ${CHARACTERS.split("").join(" ")}`), { code: "OPTION_VALUE_INVALID" });
    const lit = SEGMENTS[ch];
    for (const [name, box] of Object.entries(boxes(w, o))) items.push({ pen, box, lit: lit.includes(name) });
    pen += w + o.space;
  }
  const width = pen - o.space;
  const left = anchor === "start" ? 0 : anchor === "middle" ? -width / 2 : -width;
  const poly = ({ pen: p, box: [x0, y0, x1, y1] }) => {
    const pt = (px, py) => `${(x + (p + left + lean(px, py)) * height).toFixed(1)} ${(y - (1 - py) * height).toFixed(1)}`;
    return `M${pt(x0, y0)}L${pt(x1, y0)}L${pt(x1, y1)}L${pt(x0, y1)}Z`;
  };
  const lit = items.filter((i) => i.lit).map(poly).join("");
  const off = items.filter((i) => !i.lit).map(poly).join("");
  return { lit, off, width: width * height };
}

module.exports = { params, set, CHARACTERS };
