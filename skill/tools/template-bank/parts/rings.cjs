"use strict";

// Concentric rings laid on a ground plane and projected to the screen: full or segmented rings, dashed
// rings, radial ticks, spokes, small triangles riding a ring and a flat centre mark; floor() draws a
// square grid on the same plane. The plane tilts away from the viewer by `tilt` degrees; `perspective`
// (0 = orthographic) shrinks the far side. With `depth` the rings sit on a bowl: each floats above the
// plane by depth x (its share of the way from `base` to the largest radius) squared, so the widest ring
// hangs highest, its centre parts from the inner rings' on screen and the set reads as sunk. `skew`
// leans the bowl's axis sideways. Spokes, ticks and the floor stay on the plane.
// Radii and lengths are canvas pixels in the plane; stroke widths stay screen pixels.

const { f1, partOptions } = require("../layout-kit.cjs");
const { hash } = require("./contours.cjs");

const params = {
  tilt: { min: 0, max: 80, default: 0 },
  perspective: { min: 0, max: 0.6, default: 0 }, // ref / camera distance; ref is the largest ring radius
  glow: { min: 0, max: 1, default: 0 },          // halo strength around the rings
  glowRadius: { min: 0, max: 40, default: 4 },    // halo blur, px
  depth: { min: 0, max: 4000, default: 0 },      // height of the largest ring above the plane, px
  skew: { min: -70, max: 70, default: 0 },       // sideways lean of the bowl's axis, degrees
};
const MARKS = ["hexagram", "triangle", "dot", "none"];

// (u, v) in the plane and z above it, relative to the centre, to screen (x, y). ref: radius the
// perspective is set for. P.at(r, a) is the point of the ring of radius r at plane angle a, lifted onto
// the bowl; P.on(r, a, ring) puts a point of another radius at the height of `ring`.
function projector({ cx, cy, tilt, perspective, ref, depth = 0, skew = 0, base = 0 }) {
  const t = (tilt * Math.PI) / 180;
  const cos = Math.cos(t); const sin = Math.sin(t);
  const distance = perspective > 0 ? ref / perspective : Infinity;
  const lean = Math.tan((skew * Math.PI) / 180);
  const P = (u, v, z = 0) => {
    const f = Number.isFinite(distance) ? distance / (distance - Math.min(v * sin + z * cos, 0.8 * distance)) : 1;
    return [cx + u * f, cy + (v * cos - z * sin) * f];
  };
  P.lift = (r) => (depth > 0 && ref > base && r > base ? depth * Math.min(1, (r - base) / (ref - base)) ** 2 : 0);
  P.on = (r, a, ring) => { const z = P.lift(ring); return P(r * Math.cos(a) + z * lean, r * Math.sin(a), z); };
  P.at = (r, a) => P.on(r, a, r);
  // the longest radius at plane angle a that stays in front of the viewer
  P.reach = (a, r) => (Number.isFinite(distance) && Math.sin(a) * sin > 1e-9 ? Math.min(r, (0.8 * distance) / (Math.sin(a) * sin)) : r);
  return P;
}

const polyline = (pts, closed) => `M${pts.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L")}${closed ? "Z" : ""}`;
const deg = (a) => (a * Math.PI) / 180;

function arcPoints(P, r, a0, a1) {
  const step = Math.min(deg(2), 3 / Math.max(r, 1));
  const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / step));
  return Array.from({ length: n + 1 }, (_, k) => P.at(r, a0 + ((a1 - a0) * k) / n));
}

// One ring: { r, weight, role, segments (0 = whole), share, phase (deg), dash: [on, off] | null, opacity }
function ringPath(P, ring) {
  if (!ring.segments) return polyline(arcPoints(P, ring.r, 0, 2 * Math.PI).slice(0, -1), true);
  const period = (2 * Math.PI) / ring.segments;
  return Array.from({ length: ring.segments }, (_, k) => {
    const a0 = deg(ring.phase || 0) + k * period;
    return polyline(arcPoints(P, ring.r, a0, a0 + period * ring.share), false);
  }).join("");
}

function stroke(d, path, { role, weight, dash, opacity }, part) {
  if (!d.pal[role]) throw Object.assign(new Error(`rings: palette role ${role} is not declared`), { code: "OPTION_VALUE_INVALID" });
  d.raw(`<path d="${path}" fill="none" stroke="${d.pal[role]}" stroke-width="${f1(weight)}"${dash ? ` stroke-dasharray="${dash.map(f1).join(" ")}"` : ""}${opacity !== undefined && opacity < 1 ? ` stroke-opacity="${opacity.toFixed(2)}"` : ""} stroke-linecap="butt" data-role="${role}" data-part="${part}"/>`);
}

// Radial ticks: { r, count, length, weight, role, phase }
function ticksPath(P, t) {
  return Array.from({ length: t.count }, (_, k) => {
    const a = deg((t.phase || 0) + (k * 360) / t.count);
    return polyline([P(t.r * Math.cos(a), t.r * Math.sin(a)), P((t.r + t.length) * Math.cos(a), (t.r + t.length) * Math.sin(a))], false);
  }).join("");
}

// Spokes from r0 to r1: { count, r0, r1, weight, role, phase, jitter, seed }. With jitter the set turns
// irregular: some spokes drop out, the rest shift off the even spacing, shorten, and a few go heavy.
// Returns { thin, heavy } path data.
function spokesPaths(P, s) {
  const j = Math.max(0, Math.min(1, s.jitter || 0));
  const seed = (s.seed ?? 1) + 977;
  const out = { thin: [], heavy: [] };
  for (let k = 0; k < s.count; k += 1) {
    if (j > 0 && hash(k, 41, seed) < 0.55 * j) continue;
    const a = deg((s.phase || 0) + ((k + (hash(k, 42, seed) - 0.5) * 0.9 * j) * 360) / s.count);
    const r1 = P.reach(a, s.r1 * (1 - 0.45 * j * hash(k, 43, seed)));
    const path = polyline([P(s.r0 * Math.cos(a), s.r0 * Math.sin(a)), P(r1 * Math.cos(a), r1 * Math.sin(a))], false);
    (j > 0 && hash(k, 44, seed) < 0.3 ? out.heavy : out.thin).push(path);
  }
  return out;
}

// A square grid on the plane around the centre: { pitch, extent, weight, role, opacity, bands }. Lines
// fade outwards in `bands` steps of opacity, so the floor thins towards the horizon. Returns one path
// per band, nearest first.
function floorPaths(P, f) {
  const bands = Math.max(1, f.bands || 4);
  const out = Array.from({ length: bands }, () => []);
  const n = Math.floor(f.extent / f.pitch);
  const step = f.pitch / 2;
  const far = P.reach(Math.PI / 2, f.extent); // how far towards the viewer the plane stays in front
  const piece = (a, b) => {
    const r = Math.hypot((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    if (r > f.extent || Math.max(a[1], b[1]) > far) return;
    out[Math.min(bands - 1, Math.floor((r / f.extent) * bands))].push(polyline([P(a[0], a[1]), P(b[0], b[1])], false));
  };
  for (let i = -n; i <= n; i += 1) {
    for (let t = -f.extent; t < f.extent - 1e-6; t += step) {
      piece([i * f.pitch, t], [i * f.pitch, t + step]);
      piece([t, i * f.pitch], [t + step, i * f.pitch]);
    }
  }
  return out.map((paths) => paths.join(""));
}

// Filled triangles riding a ring and pointing along it: { r, count, size, role, phase }
function trianglesPath(P, t) {
  return Array.from({ length: t.count }, (_, k) => {
    const a = deg((t.phase || 0) + (k * 360) / t.count);
    const tip = a + t.size / 2 / t.r; const back = a - t.size / 2 / t.r;
    const pts = [P.at(t.r, tip), P.on(t.r + t.size * 0.55, back, t.r), P.on(t.r - t.size * 0.55, back, t.r)];
    return polyline(pts, true);
  }).join("");
}

// Flat centre mark in screen space: a filled triangle, with an outline triangle over it for the hexagram.
function markPaths(cx, cy, { kind, size, spin }) {
  const tri = (r, turn) => Array.from({ length: 3 }, (_, k) => { const a = deg(turn + 90 + k * 120); return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
  if (kind === "none") return {};
  if (kind === "dot") return { fill: `M${f1(cx - size * 0.35)} ${f1(cy)}a${f1(size * 0.35)} ${f1(size * 0.35)} 0 1 0 ${f1(size * 0.7)} 0a${f1(size * 0.35)} ${f1(size * 0.35)} 0 1 0 ${f1(-size * 0.7)} 0Z` };
  const fill = polyline(tri(size * 0.55, spin), true);
  return kind === "hexagram" ? { fill, outline: polyline(tri(size * 0.75, spin + 180), true) } : { fill };
}

const view = (box, opts, o) => projector({ cx: opts.cx, cy: opts.cy, tilt: o.tilt, perspective: o.perspective, ref: opts.ref || Math.min(box[2], box[3]) / 4, depth: o.depth, skew: o.skew, base: opts.base || 0 });

// The floor grid alone, on the plane of the rings drawn with the same opts. opts.floor: see floorPaths.
function floor(d, box, opts = {}) {
  const P = view(box, opts, partOptions("rings", params, opts));
  const bands = floorPaths(P, opts.floor);
  bands.forEach((path, k) => { if (path) stroke(d, path, { role: opts.floor.role, weight: opts.floor.weight, opacity: (opts.floor.opacity ?? 0.7) * (1 - k / bands.length) }, "floor"); });
}

// The whole set. opts: { cx, cy, ref, base, tilt, perspective, depth, skew, glow, glowRadius, rings: [...],
// ticks, spokes, triangles, mark: { kind, size, spin, role, outlineRole, weight } }. base: the radius
// the bowl starts to rise from (the inner ring).
function draw(d, box, opts = {}) {
  const o = partOptions("rings", params, opts);
  const P = view(box, opts, o);
  if (opts.spokes?.count > 0) {
    const { thin, heavy } = spokesPaths(P, opts.spokes);
    if (thin.length) stroke(d, thin.join(""), opts.spokes, "spokes");
    if (heavy.length) stroke(d, heavy.join(""), { ...opts.spokes, weight: opts.spokes.weight * 2.2, opacity: 1 }, "spokes");
  }
  if (opts.ticks?.count > 0) stroke(d, ticksPath(P, opts.ticks), opts.ticks, "ticks");
  let filter = "";
  if (o.glow > 0 && o.glowRadius > 0) {
    const id = `glow-${d.m.id.replace(/[^a-z0-9]+/gi, "-")}`;
    d.def(`<filter id="${id}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${f1(o.glowRadius)}" result="b"/><feColorMatrix in="b" type="matrix" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 ${o.glow.toFixed(2)} 0" result="h"/><feMerge><feMergeNode in="h"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`);
    filter = ` filter="url(#${id})"`;
  }
  d.raw(`<g data-part="rings"${filter}>`);
  for (const ring of opts.rings || []) {
    if (!(ring.r > 0)) continue;
    stroke(d, ringPath(P, ring), ring, "ring");
  }
  for (const t of [].concat(opts.triangles || [])) {
    if (!(t.count > 0) || !(t.r > 0)) continue;
    if (!d.pal[t.role]) throw Object.assign(new Error(`rings: palette role ${t.role} is not declared`), { code: "OPTION_VALUE_INVALID" });
    d.raw(`<path d="${trianglesPath(P, t)}" fill="${d.pal[t.role]}" data-role="${t.role}" data-part="ring-triangles"/>`);
  }
  if (opts.mark && opts.mark.kind && !MARKS.includes(opts.mark.kind)) throw Object.assign(new Error(`rings: unknown mark ${opts.mark.kind}. Fix: use ${MARKS.join(", ")}`), { code: "OPTION_VALUE_INVALID" });
  if (opts.mark && opts.mark.kind !== "none") {
    const m = markPaths(opts.cx, opts.cy, opts.mark);
    if (m.outline) stroke(d, m.outline, { role: opts.mark.outlineRole || opts.mark.role, weight: opts.mark.weight }, "mark");
    if (m.fill) d.raw(`<path d="${m.fill}" fill="${d.pal[opts.mark.role]}" data-role="${opts.mark.role}" data-part="mark"/>`);
  }
  d.raw("</g>");
  return { project: P };
}

module.exports = { params, draw, floor, projector, MARKS };
