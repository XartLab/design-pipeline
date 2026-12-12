"use strict";

// A band of halftone dots on a rotated lattice. Dot size falls from the band's centre line to its
// edges (`falloff` is the exponent) and along the band, from full size at `from` to nothing at `to`
// (shares of the box's extent along `angle`, which points to where dots shrink). Dots are squares
// aligned with the lattice, diamonds or circles, all in one filled path.
//
// The lattice lies on the ground plane, in pixels from the middle of the box. Drawn flat, plane and
// screen are the same. Given a `surface` (parts/terrain.cjs), every dot is laid on the land: its
// corners stand at the land's height and go through the camera, so dots lean with the slope, shrink
// with distance and vanish behind a ridge; with `follow`, a dot also grows on low ground and shrinks
// on high ground, so the band's edge runs along the relief.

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
  follow: { min: 0, max: 8, default: 0 },           // how much a dot shrinks as the land rises; needs a surface
  minDot: { min: 0.1, max: 20, default: 0.8 },      // dots smaller than this on screen, px, are left out
};

// The band on the plane: along(u, v) runs 0..1 over the box's extent along `angle`, across(u, v) is
// the distance from the centre line in half band widths (1 = the band's edge).
function band(box, opts = {}) {
  const o = partOptions("halftone", params, opts);
  const [, , bw, bh] = box;
  const a = (o.angle * Math.PI) / 180;
  const u = [Math.cos(a), Math.sin(a)]; const n = [-u[1], u[0]];
  const extentU = Math.abs(bw * u[0]) + Math.abs(bh * u[1]);
  const extentN = Math.abs(bw * n[0]) + Math.abs(bh * n[1]);
  const centreN = (o.position - 0.5) * extentN; const half = (o.width * extentN) / 2;
  return {
    along: (x, y) => (x * u[0] + y * u[1]) / extentU + 0.5,
    across: (x, y) => Math.abs(x * n[0] + y * n[1] - centreN) / half,
  };
}

function draw(d, box, opts = {}) {
  const o = partOptions("halftone", params, opts);
  const shape = opts.shape || "square";
  if (!SHAPES.includes(shape)) throw Object.assign(new Error(`halftone: unknown shape ${shape}. Fix: use ${SHAPES.join(", ")}`), { code: "OPTION_VALUE_INVALID" });
  if (o.to <= o.from) throw Object.assign(new Error(`halftone: to (${o.to}) must be above from (${o.from})`), { code: "OPTION_VALUE_INVALID" });
  const role = opts.role || "ink";
  if (!d.pal[role]) throw Object.assign(new Error(`halftone: palette role ${role} is not declared`), { code: "OPTION_VALUE_INVALID" });
  const surface = opts.surface || null;
  if (o.follow > 0 && !surface) throw Object.assign(new Error("halftone: follow needs a surface. Fix: pass surface from parts/terrain.cjs, or set follow to 0"), { code: "OPTION_VALUE_INVALID" });
  const [bx, by, bw, bh] = box;
  const cx = bx + bw / 2; const cy = by + bh / 2;
  const { along, across } = band(box, opts);
  const g = (o.lattice * Math.PI) / 180;
  const e1 = [Math.cos(g) * o.cell, Math.sin(g) * o.cell]; const e2 = [-Math.sin(g) * o.cell, Math.cos(g) * o.cell];
  // the plane in view: the box itself when flat, the ground the camera sees otherwise
  const [u0, v0, u1, v1] = surface ? surface.bounds : [-bw / 2, -bh / 2, bw / 2, bh / 2];
  const reach = Math.min(700, Math.ceil(Math.max(Math.hypot(u0, v0), Math.hypot(u1, v0), Math.hypot(u0, v1), Math.hypot(u1, v1)) / o.cell) + 1);
  const place = surface ? (x, y) => surface.point(x, y) : (x, y) => [cx + x, cy + y];
  const t = shape === "diamond" ? g + Math.PI / 4 : g;
  const turns = shape === "circle" ? Array.from({ length: 16 }, (_, k) => (k / 8) * Math.PI) : [-0.75, -0.25, 0.25, 0.75].map((q) => t + q * Math.PI);
  const parts = [];
  let dots = 0;
  for (let j = -reach; j <= reach; j += 1) {
    for (let i = -reach; i <= reach; i += 1) {
      const x = i * e1[0] + j * e2[0]; const y = i * e1[1] + j * e2[1];
      if (x < u0 - o.cell || x > u1 + o.cell || y < v0 - o.cell || y > v1 + o.cell) continue;
      const run = along(x, y);
      if (run >= o.to) continue;
      const wet = 1 - across(x, y) - (o.follow > 0 ? o.follow * surface.height(x, y) : 0);
      if (wet <= 0) continue;
      const fade = run <= o.from ? 1 : 1 - (run - o.from) / (o.to - o.from);
      const side = o.cell * o.cover * fade * Math.min(1, wet) ** o.falloff;
      if (side < 0.05) continue;
      // a square of this side has its corners side / sqrt(2) from the centre; a circle has radius side / 2
      const r = shape === "circle" ? side / 2 : side / Math.SQRT2;
      const pts = turns.map((turn) => place(x + r * Math.cos(turn), y + r * Math.sin(turn)));
      if (pts.some((p) => !p)) continue;
      let area = 0; let inside = false;
      for (let k = 0; k < pts.length; k += 1) {
        const p = pts[k]; const q = pts[(k + 1) % pts.length];
        area += p[0] * q[1] - q[0] * p[1];
        if (p[0] >= bx && p[0] <= bx + bw && p[1] >= by && p[1] <= by + bh) inside = true;
      }
      if (!inside || Math.sqrt(Math.abs(area) / 2) < o.minDot) continue;
      if (surface && !surface.visible(x, y)) continue;
      dots += 1;
      parts.push(`M${pts.map(([px, py]) => `${f1(px)} ${f1(py)}`).join("L")}Z`);
    }
  }
  if (parts.length) d.raw(`<path d="${parts.join("")}" fill="${d.pal[role]}" data-role="${role}" data-part="halftone"/>`);
  return { dots };
}

module.exports = { params, draw, band, SHAPES };
