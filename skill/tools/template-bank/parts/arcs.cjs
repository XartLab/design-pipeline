"use strict";

// Long thin circle arcs across a box, seeded: each arc passes through a point inside the box, with a
// radius drawn from a range (share of the box's short side) and a span in degrees. Arcs come in three
// strokes: bright solid, faint hairline and dashed. `offset` pans every arc with the ground.

const { f1, partOptions } = require("../layout-kit.cjs");
const { hash } = require("./contours.cjs");

const params = {
  count: { min: 0, max: 24, default: 4, integer: true },
  radiusMin: { min: 0.2, max: 6, default: 0.8 },   // share of the box's short side
  radiusMax: { min: 0.2, max: 8, default: 2 },
  spanMin: { min: 5, max: 360, default: 30 },      // degrees
  spanMax: { min: 5, max: 360, default: 80 },
  solidShare: { min: 0, max: 1, default: 0.4 },    // share of arcs drawn bright and solid
  dashedShare: { min: 0, max: 1, default: 0.3 },   // share drawn dashed; the rest are hairlines
  weight: { min: 0.2, max: 12, default: 2.5 },     // solid arc, px
  hairline: { min: 0.2, max: 6, default: 1 },      // hairline and dashed arcs, px
  dash: { min: 1, max: 200, default: 14 },         // dash length, px (the gap is 0.8 of it)
};

function arcPath(cx, cy, r, a0, a1) {
  const p = (a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  const span = a1 - a0;
  // split spans over 180 degrees so each piece is a plain arc command
  const pieces = Math.max(1, Math.ceil(Math.abs(span) / Math.PI));
  let [x, y] = p(a0);
  let d = `M${f1(x)} ${f1(y)}`;
  for (let k = 1; k <= pieces; k += 1) {
    [x, y] = p(a0 + (span * k) / pieces);
    d += `A${f1(r)} ${f1(r)} 0 0 ${span > 0 ? 1 : 0} ${f1(x)} ${f1(y)}`;
  }
  return d;
}

function draw(d, box, opts = {}) {
  const o = partOptions("arcs", params, opts);
  if (o.radiusMax < o.radiusMin || o.spanMax < o.spanMin) throw Object.assign(new Error("arcs: radiusMax and spanMax must not be below radiusMin and spanMin"), { code: "OPTION_VALUE_INVALID" });
  const role = opts.role || "arc"; const faint = opts.faintRole || role;
  for (const r of [role, faint]) if (!d.pal[r]) throw Object.assign(new Error(`arcs: palette role ${r} is not declared`), { code: "OPTION_VALUE_INVALID" });
  const seed = (opts.seed ?? 1) + 7919;
  const [bx, by, bw, bh] = box;
  const [ox, oy] = opts.offset || [0, 0];
  const S = Math.min(bw, bh);
  const groups = { solid: [], hair: [], dashed: [] };
  for (let k = 0; k < o.count; k += 1) {
    const ax = bx + (0.1 + 0.8 * hash(k, 11, seed)) * bw + ox; const ay = by + (0.1 + 0.8 * hash(k, 12, seed)) * bh + oy;
    const r = (o.radiusMin + (o.radiusMax - o.radiusMin) * hash(k, 13, seed)) * S;
    const towards = hash(k, 14, seed) * 2 * Math.PI; // direction from the anchor to the centre
    const cx = ax + r * Math.cos(towards); const cy = ay + r * Math.sin(towards);
    const span = ((o.spanMin + (o.spanMax - o.spanMin) * hash(k, 15, seed)) * Math.PI) / 180;
    const at = towards + Math.PI; // the anchor's angle seen from the centre
    const pick = hash(k, 16, seed);
    const kind = pick < o.solidShare ? "solid" : pick < o.solidShare + o.dashedShare ? "dashed" : "hair";
    groups[kind].push(arcPath(cx, cy, r, at - span / 2, at + span / 2));
  }
  const dash = `${f1(o.dash)} ${f1(o.dash * 0.8)}`;
  if (groups.solid.length) d.raw(`<path d="${groups.solid.join("")}" fill="none" stroke="${d.pal[role]}" stroke-width="${f1(o.weight)}" stroke-linecap="round" data-role="${role}" data-part="arcs"/>`);
  if (groups.hair.length) d.raw(`<path d="${groups.hair.join("")}" fill="none" stroke="${d.pal[faint]}" stroke-width="${f1(o.hairline)}" data-role="${faint}" data-part="arcs"/>`);
  if (groups.dashed.length) d.raw(`<path d="${groups.dashed.join("")}" fill="none" stroke="${d.pal[role]}" stroke-width="${f1(o.hairline * 1.5)}" stroke-dasharray="${dash}" data-role="${role}" data-part="arcs"/>`);
  return groups;
}

module.exports = { params, draw, arcPath };
