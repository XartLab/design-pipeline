"use strict";

// Concentric rings laid on a ground plane and seen through a camera: full or segmented rings, dashed
// rings, radial ticks, spokes, small triangles riding a ring and a flat centre mark; floor() draws a
// square grid on the same plane. `tilt` is how far the plane leans back where the camera looks at the
// centre (0 = straight down). `fov` is the lens angle over the short side of the box: 0 is an
// orthographic view; with a lens the camera stands where the centre keeps its size, so near parts
// grow, far parts shrink, the floor runs to a horizon and anything behind the lens is cut off. With
// `depth` the rings sit on a bowl: each floats above the plane by depth x (its share of the way from
// `base` to the largest radius) squared, so the widest ring hangs highest and nearest the lens, and
// the set reads as sunk. `skew` leans the bowl's axis sideways. Spokes, ticks and the floor stay on
// the plane. Radii and lengths are canvas pixels in the plane; stroke widths stay screen pixels.

const { f1, partOptions } = require("../layout-kit.cjs");
const { hash } = require("./contours.cjs");

const params = {
  tilt: { min: 0, max: 80, default: 0 },
  fov: { min: 0, max: 110, default: 0 },         // lens angle over the short side, degrees; 0 = orthographic
  glow: { min: 0, max: 1, default: 0 },          // halo strength around the rings
  glowRadius: { min: 0, max: 40, default: 4 },    // halo blur, px
  depth: { min: 0, max: 4000, default: 0 },      // height of the largest ring above the plane, px
  skew: { min: -70, max: 70, default: 0 },       // sideways lean of the bowl's axis, degrees
};
const MARKS = ["hexagram", "triangle", "dot", "none"];

// The view of the plane. Points are [u, v, z]: u right and v towards the viewer in the plane, z above
// it, all relative to the centre, which lands on screen at (cx, cy). The optical axis runs through
// the middle of the box, so a centre set off the middle is seen off-axis, as a lens would see it.
// P.point(p) is the screen point, or null behind the lens; P.path(points, closed) is path data with
// the part behind the lens cut off; P.ring(r, a, ring = r) is the point of radius r at plane angle a,
// lifted to the height of `ring` on the bowl.
function projector({ cx, cy, tilt, fov = 0, ref, depth = 0, skew = 0, base = 0, box }) {
  const el = ((90 - tilt) * Math.PI) / 180; // elevation of the ray to the centre over the plane
  const se = Math.sin(el); const ce = Math.cos(el);
  const lean = Math.tan((skew * Math.PI) / 180);
  let space; let screen; let near;
  if (fov > 0) {
    const [bx, by, bw, bh] = box;
    const mx = bx + bw / 2; const my = by + bh / 2;
    const f = Math.min(bw, bh) / 2 / Math.tan((fov * Math.PI) / 360);
    const px = (cx - mx) / f; const py = (cy - my) / f;
    const n = Math.hypot(px, py, 1);
    const distance = f * n; // the centre sits at depth f along the axis, so it keeps its size
    // the smallest turn that takes the optical axis to the ray through the centre's pixel
    const sin = Math.hypot(px, py) / n; const cos = 1 / n;
    const k = sin > 1e-12 ? [-py / n / sin, px / n / sin] : [1, 0];
    space = ([u, v, z]) => {
      const x = u; const y = v * se - z * ce; const w = distance - v * ce - z * se;
      const dot = k[0] * x + k[1] * y;
      return [x * cos + k[1] * w * sin + k[0] * dot * (1 - cos), y * cos - k[0] * w * sin + k[1] * dot * (1 - cos), w * cos + (k[0] * y - k[1] * x) * sin];
    };
    screen = ([x, y, w]) => [mx + (f * x) / w, my + (f * y) / w];
    near = 0.12 * f;
  } else {
    space = ([u, v, z]) => [u, v * se - z * ce, 1];
    screen = ([x, y]) => [cx + x, cy + y];
    near = 0;
  }
  const P = {};
  P.point = (p) => { const c = space(p); return c[2] > near ? screen(c) : null; };
  P.path = (points, closed) => {
    const cam = points.map(space);
    if (closed && cam.every((c) => c[2] > near)) return `M${cam.map((c) => { const [x, y] = screen(c); return `${f1(x)} ${f1(y)}`; }).join("L")}Z`;
    if (closed) cam.push(cam[0]);
    const cross = (a, b) => { const t = (near * 1.0001 - a[2]) / (b[2] - a[2]); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, near * 1.0001]; };
    const runs = []; let run = null;
    for (let i = 0; i < cam.length; i += 1) {
      const c = cam[i]; const prev = cam[i - 1];
      if (c[2] > near) {
        if (!run) { run = prev ? [cross(prev, c)] : []; runs.push(run); }
        run.push(c);
      } else if (run) { run.push(cross(prev, c)); run = null; }
    }
    return runs.filter((r) => r.length > 1).map((r) => `M${r.map((c) => { const [x, y] = screen(c); return `${f1(x)} ${f1(y)}`; }).join("L")}`).join("");
  };
  P.lift = (r) => (depth > 0 && ref > base && r > base ? depth * Math.min(1, (r - base) / (ref - base)) ** 2 : 0);
  P.ring = (r, a, ring = r) => { const z = P.lift(ring); return [r * Math.cos(a) + z * lean, r * Math.sin(a), z]; };
  // screen box of a circle of radius r lying on the plane: { x, y, rx, ry }, or null when none of it shows
  P.disc = (r) => {
    const pts = Array.from({ length: 48 }, (_, i) => P.point([r * Math.cos((i / 24) * Math.PI), r * Math.sin((i / 24) * Math.PI), 0])).filter(Boolean);
    if (pts.length < 8) return null;
    const xs = pts.map((p) => p[0]); const ys = pts.map((p) => p[1]);
    return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2, rx: (Math.max(...xs) - Math.min(...xs)) / 2, ry: (Math.max(...ys) - Math.min(...ys)) / 2 };
  };
  return P;
}

const polyline = (pts, closed) => `M${pts.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L")}${closed ? "Z" : ""}`; // flat, on the screen
const deg = (a) => (a * Math.PI) / 180;

function arcPoints(P, r, a0, a1) {
  const step = Math.min(deg(2), 3 / Math.max(r, 1));
  const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / step));
  return Array.from({ length: n + 1 }, (_, k) => P.ring(r, a0 + ((a1 - a0) * k) / n));
}

// One ring: { r, weight, role, segments (0 = whole), share, phase (deg), dash: [on, off] | null, opacity }
function ringPath(P, ring) {
  if (!ring.segments) return P.path(arcPoints(P, ring.r, 0, 2 * Math.PI).slice(0, -1), true);
  const period = (2 * Math.PI) / ring.segments;
  return Array.from({ length: ring.segments }, (_, k) => {
    const a0 = deg(ring.phase || 0) + k * period;
    return P.path(arcPoints(P, ring.r, a0, a0 + period * ring.share), false);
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
    return P.path([[t.r * Math.cos(a), t.r * Math.sin(a), 0], [(t.r + t.length) * Math.cos(a), (t.r + t.length) * Math.sin(a), 0]], false);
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
    const r1 = s.r1 * (1 - 0.45 * j * hash(k, 43, seed));
    const path = P.path([[s.r0 * Math.cos(a), s.r0 * Math.sin(a), 0], [r1 * Math.cos(a), r1 * Math.sin(a), 0]], false);
    if (path) (j > 0 && hash(k, 44, seed) < 0.3 ? out.heavy : out.thin).push(path);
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
  const piece = (a, b) => {
    const r = Math.hypot((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    if (r > f.extent) return;
    out[Math.min(bands - 1, Math.floor((r / f.extent) * bands))].push(P.path([[a[0], a[1], 0], [b[0], b[1], 0]], false));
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
    const path = P.path([P.ring(t.r, tip), P.ring(t.r + t.size * 0.55, back, t.r), P.ring(t.r - t.size * 0.55, back, t.r)], true);
    return path.endsWith("Z") ? path : ""; // a triangle the lens cuts is left out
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

const view = (box, opts, o) => projector({ cx: opts.cx, cy: opts.cy, tilt: o.tilt, fov: o.fov, ref: opts.ref || Math.min(box[2], box[3]) / 4, depth: o.depth, skew: o.skew, base: opts.base || 0, box });

// The floor grid alone, on the plane of the rings drawn with the same opts. opts.floor: see floorPaths.
function floor(d, box, opts = {}) {
  const P = view(box, opts, partOptions("rings", params, opts));
  const bands = floorPaths(P, opts.floor);
  bands.forEach((path, k) => { if (path) stroke(d, path, { role: opts.floor.role, weight: opts.floor.weight, opacity: (opts.floor.opacity ?? 0.7) * (1 - k / bands.length) }, "floor"); });
}

// The whole set. opts: { cx, cy, ref, base, tilt, fov, depth, skew, glow, glowRadius, rings: [...],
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
  const ticks = opts.ticks?.count > 0 ? ticksPath(P, opts.ticks) : "";
  if (ticks) stroke(d, ticks, opts.ticks, "ticks");
  let filter = "";
  if (o.glow > 0 && o.glowRadius > 0) {
    const id = `glow-${d.m.id.replace(/[^a-z0-9]+/gi, "-")}`;
    d.def(`<filter id="${id}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${f1(o.glowRadius)}" result="b"/><feColorMatrix in="b" type="matrix" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 ${o.glow.toFixed(2)} 0" result="h"/><feMerge><feMergeNode in="h"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`);
    filter = ` filter="url(#${id})"`;
  }
  d.raw(`<g data-part="rings"${filter}>`);
  for (const ring of opts.rings || []) {
    if (!(ring.r > 0)) continue;
    const path = ringPath(P, ring);
    if (path) stroke(d, path, ring, "ring");
  }
  for (const t of [].concat(opts.triangles || [])) {
    if (!(t.count > 0) || !(t.r > 0)) continue;
    if (!d.pal[t.role]) throw Object.assign(new Error(`rings: palette role ${t.role} is not declared`), { code: "OPTION_VALUE_INVALID" });
    const path = trianglesPath(P, t);
    if (path) d.raw(`<path d="${path}" fill="${d.pal[t.role]}" data-role="${t.role}" data-part="ring-triangles"/>`);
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
