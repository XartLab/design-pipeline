"use strict";

// A sparse seeded scatter of small chart markers: filled squares, outline boxes, crosses, boxed
// crosses, single triangles, triangle pairs pointing at each other, boxes with a centre dot and short
// bars; accent markers (short bars unless `accentKind` names another kind) take the accent role. Positions are drawn over the box widened by the pan range, so
// panning moves the same markers instead of drawing new ones; markers keep a minimum gap. draw()
// returns the markers it placed; lit() redraws chosen ones as lit: a bright filled square inside four
// corner brackets.

const { f1, partOptions } = require("../layout-kit.cjs");
const { hash } = require("./contours.cjs");

const KINDS = ["square", "box", "cross", "boxcross", "tri", "tripair", "dotbox", "bar"];
const params = {
  count: { min: 0, max: 400, default: 12, integer: true },        // expected markers inside the box
  accentCount: { min: 0, max: 100, default: 2, integer: true },   // expected accent bars inside the box
  size: { min: 1, max: 200, default: 15 },                        // px, side of a square marker
  weight: { min: 0.2, max: 12, default: 3 },                      // outline width, px
  gap: { min: 0, max: 40, default: 4 },                           // minimum distance between markers, in sizes
  margin: { min: 0, max: 0.4, default: 0.04 },                    // keep-out at the box edge, share of its short side
  reach: { min: 0, max: 4, default: 1 },                          // pan range the scatter covers, in box sizes
};

function draw(d, box, opts = {}) {
  const o = partOptions("markers", params, opts);
  const kinds = opts.kinds || ["square", "box", "tripair", "boxcross"];
  const accentKind = opts.accentKind || "bar";
  for (const kind of [...kinds, accentKind]) if (!KINDS.includes(kind)) throw Object.assign(new Error(`markers: unknown kind ${kind}. Fix: use ${KINDS.join(", ")}`), { code: "OPTION_VALUE_INVALID" });
  const role = opts.role || "mark"; const accent = opts.accentRole || role;
  for (const r of [role, accent]) if (!d.pal[r]) throw Object.assign(new Error(`markers: palette role ${r} is not declared`), { code: "OPTION_VALUE_INVALID" });
  const seed = opts.seed ?? 1;
  const [bx, by, bw, bh] = box;
  const [ox, oy] = opts.offset || [0, 0];
  const m = o.margin * Math.min(bw, bh);
  // world area: the box widened by `reach` box sizes each way, with the same density
  const wx = bx - o.reach * bw; const wy = by - o.reach * bh; const ww = bw * (1 + 2 * o.reach); const wh = bh * (1 + 2 * o.reach);
  const areaFactor = (ww * wh) / (bw * bh);
  const placed = [];
  const out = [];
  const s = o.size;
  const tries = Math.round((o.count + o.accentCount) * areaFactor * 6);
  const want = Math.round(o.count * areaFactor); const wantAccent = Math.round(o.accentCount * areaFactor);
  let made = 0; let madeAccent = 0;
  for (let k = 0; k < tries && (made < want || madeAccent < wantAccent); k += 1) {
    const isAccent = madeAccent < wantAccent && (made >= want || hash(k, 3, seed) < wantAccent / (want + wantAccent));
    const x = wx + hash(k, 1, seed) * ww; const y = wy + hash(k, 2, seed) * wh;
    const r = (isAccent ? 1.2 : kinds.includes("tripair") ? 3 : 1) * s;
    if (placed.some(([px, py, pr]) => Math.hypot(px - x, py - y) < (pr + r) * (1 + o.gap / 2))) continue;
    placed.push([x, y, r]);
    if (isAccent) madeAccent += 1; else made += 1;
    const X = x + ox; const Y = y + oy;
    if (X < bx + m || X > bx + bw - m || Y < by + m || Y > by + bh - m) continue;
    const kind = isAccent ? accentKind : kinds[Math.floor(hash(k, 4, seed) * kinds.length)];
    out.push({ kind, x: X, y: Y, role: isAccent ? accent : role, flip: hash(k, 5, seed) < 0.5 });
  }
  const filled = {}; const stroked = {};
  const add = (bag, r, path) => { (bag[r] ||= []).push(path); };
  const sq = (x, y, w) => `M${f1(x - w / 2)} ${f1(y - w / 2)}h${f1(w)}v${f1(w)}h${f1(-w)}Z`;
  const tri = (x, y, w, h, dir) => `M${f1(x - (dir * w) / 2)} ${f1(y - h / 2)}L${f1(x + (dir * w) / 2)} ${f1(y)}L${f1(x - (dir * w) / 2)} ${f1(y + h / 2)}Z`;
  for (const mk of out) {
    const { x, y } = mk;
    if (mk.kind === "square") add(filled, mk.role, sq(x, y, s));
    if (mk.kind === "box") add(stroked, mk.role, sq(x, y, s * 1.1));
    if (mk.kind === "cross") add(stroked, mk.role, `M${f1(x - s * 0.8)} ${f1(y)}h${f1(s * 1.6)}M${f1(x)} ${f1(y - s * 0.8)}v${f1(s * 1.6)}`);
    if (mk.kind === "boxcross") { add(stroked, mk.role, sq(x, y, s * 3.6)); add(stroked, mk.role, `M${f1(x - s * 0.85)} ${f1(y)}h${f1(s * 1.7)}M${f1(x)} ${f1(y - s * 0.85)}v${f1(s * 1.7)}`); }
    if (mk.kind === "tri") add(filled, mk.role, tri(x, y, s * 1.5, s * 1.7, mk.flip ? -1 : 1));
    if (mk.kind === "tripair") { add(filled, mk.role, tri(x - s * 2.6, y, s * 1.5, s * 2.7, 1)); add(filled, mk.role, tri(x + s * 2.6, y, s * 1.5, s * 2.7, -1)); }
    if (mk.kind === "dotbox") { add(stroked, mk.role, sq(x, y, s * 0.8)); add(filled, mk.role, sq(x, y, s * 0.3)); }
    if (mk.kind === "bar") add(filled, mk.role, `M${f1(x - s * 0.75)} ${f1(y - s * 0.2)}h${f1(s * 1.5)}v${f1(s * 0.4)}h${f1(-s * 1.5)}Z`);
  }
  for (const [r, paths] of Object.entries(stroked)) d.raw(`<path d="${paths.join("")}" fill="none" stroke="${d.pal[r]}" stroke-width="${f1(o.weight)}" data-role="${r}" data-part="markers"/>`);
  for (const [r, paths] of Object.entries(filled)) d.raw(`<path d="${paths.join("")}" fill="${d.pal[r]}" data-role="${r}" data-part="markers"/>`);
  return out;
}

// Lit markers at points [{ x, y }]: opts { size, weight, role }.
function lit(d, points, opts = {}) {
  const role = opts.role || "white";
  if (!d.pal[role]) throw Object.assign(new Error(`markers: palette role ${role} is not declared`), { code: "OPTION_VALUE_INVALID" });
  if (!points.length) return;
  const s = opts.size ?? params.size.default;
  const h = s * 1.15; const c = s * 0.42;
  const squares = points.map(({ x, y }) => `M${f1(x - s / 2)} ${f1(y - s / 2)}h${f1(s)}v${f1(s)}h${f1(-s)}Z`).join("");
  const brackets = points.map(({ x, y }) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => `M${f1(x + sx * h)} ${f1(y + sy * (h - c))}V${f1(y + sy * h)}H${f1(x + sx * (h - c))}`).join("")).join("");
  d.raw(`<path d="${squares}" fill="${d.pal[role]}" data-role="${role}" data-part="lit-marker"/>`);
  d.raw(`<path d="${brackets}" fill="none" stroke="${d.pal[role]}" stroke-width="${f1(opts.weight ?? 2)}" data-role="${role}" data-part="lit-marker"/>`);
}

module.exports = { params, draw, lit, KINDS };
