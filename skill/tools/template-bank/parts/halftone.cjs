"use strict";

// A band of halftone dots on a rotated lattice. Dot size falls from the band's centre line to its
// edges (`falloff` is the exponent) and along the band, from full size at `from` to nothing at `to`
// (shares of the box's extent along `angle`, which points to where dots shrink). Dots are squares
// aligned with the lattice, diamonds or circles, all in one filled path.

const { f1, partOptions } = require("../layout-kit.cjs");

const SHAPES = ["square", "diamond", "circle"];
const params = {
  cell: { min: 3, max: 400, default: 45 },          // lattice pitch, px
  angle: { min: 0, max: 360, default: 245 },        // direction the dots shrink towards, degrees (y down)
  lattice: { min: 0, max: 90, default: 28 },        // lattice rotation, degrees
  cover: { min: 0.05, max: 1, default: 0.62 },      // largest dot side over the pitch
  falloff: { min: 0, max: 4, default: 0.6 },        // exponent of the shrink from centre line to edge
  width: { min: 0.02, max: 1.5, default: 0.31 },    // band width, share of the box's extent across the band
  position: { min: -0.5, max: 1.5, default: 0.43 }, // centre line across the band, 0..1 spans the box
  from: { min: 0, max: 1, default: 0.27 },          // along the band: full size until here
  to: { min: 0, max: 1.5, default: 0.7 },           // and nothing from here
  minDot: { min: 0.1, max: 20, default: 0.8 },      // dots smaller than this, px, are left out
};

function draw(d, box, opts = {}) {
  const o = partOptions("halftone", params, opts);
  const shape = opts.shape || "square";
  if (!SHAPES.includes(shape)) throw Object.assign(new Error(`halftone: unknown shape ${shape}. Fix: use ${SHAPES.join(", ")}`), { code: "OPTION_VALUE_INVALID" });
  if (o.to <= o.from) throw Object.assign(new Error(`halftone: to (${o.to}) must be above from (${o.from})`), { code: "OPTION_VALUE_INVALID" });
  const role = opts.role || "ink";
  if (!d.pal[role]) throw Object.assign(new Error(`halftone: palette role ${role} is not declared`), { code: "OPTION_VALUE_INVALID" });
  const [bx, by, bw, bh] = box;
  const cx = bx + bw / 2; const cy = by + bh / 2;
  const a = (o.angle * Math.PI) / 180;
  const u = [Math.cos(a), Math.sin(a)]; const n = [-u[1], u[0]];
  const extentU = Math.abs(bw * u[0]) + Math.abs(bh * u[1]);
  const extentN = Math.abs(bw * n[0]) + Math.abs(bh * n[1]);
  const centreN = (o.position - 0.5) * extentN; const half = (o.width * extentN) / 2;
  const g = (o.lattice * Math.PI) / 180;
  const e1 = [Math.cos(g) * o.cell, Math.sin(g) * o.cell]; const e2 = [-Math.sin(g) * o.cell, Math.cos(g) * o.cell];
  const reach = Math.ceil(Math.hypot(bw, bh) / 2 / o.cell) + 1;
  const parts = [];
  let dots = 0;
  for (let j = -reach; j <= reach; j += 1) {
    for (let i = -reach; i <= reach; i += 1) {
      const x = cx + i * e1[0] + j * e2[0]; const y = cy + i * e1[1] + j * e2[1];
      if (x < bx - o.cell || x > bx + bw + o.cell || y < by - o.cell || y > by + bh + o.cell) continue;
      const along = ((x - cx) * u[0] + (y - cy) * u[1]) / extentU + 0.5;
      const across = Math.abs((x - cx) * n[0] + (y - cy) * n[1] - centreN) / half;
      if (across >= 1 || along >= o.to) continue;
      const fade = along <= o.from ? 1 : 1 - (along - o.from) / (o.to - o.from);
      const side = o.cell * o.cover * fade * (1 - across) ** o.falloff;
      if (side < o.minDot) continue;
      dots += 1;
      const h = side / 2;
      if (shape === "circle") { parts.push(`M${f1(x - h)} ${f1(y)}a${f1(h)} ${f1(h)} 0 1 0 ${f1(side)} 0a${f1(h)} ${f1(h)} 0 1 0 ${f1(-side)} 0Z`); continue; }
      const t = shape === "diamond" ? g + Math.PI / 4 : g;
      const c = Math.cos(t) * h; const s = Math.sin(t) * h;
      const pts = [[x - c + s, y - s - c], [x + c + s, y + s - c], [x + c - s, y + s + c], [x - c - s, y - s + c]];
      parts.push(`M${pts.map(([px, py]) => `${f1(px)} ${f1(py)}`).join("L")}Z`);
    }
  }
  if (parts.length) d.raw(`<path d="${parts.join("")}" fill="${d.pal[role]}" data-role="${role}" data-part="halftone"/>`);
  return { dots };
}

module.exports = { params, draw, SHAPES };
