"use strict";

// Contour lines from a seeded height field. The field is summed value-noise octaves on a hashed
// integer lattice (the seed is the only source of variation), optionally domain-warped so lines
// wander, and stretched along an angle so they can run near-parallel. Lines are traced with marching
// squares at evenly spaced levels of the field's range, joined into polylines, simplified and drawn
// as smoothed paths, one <path> per level. Coordinates are in canvas pixels; `offset` pans the field.

const { f1, partOptions } = require("../layout-kit.cjs");

const params = {
  levels: { min: 2, max: 80, default: 14, integer: true },  // iso-levels across the field's range
  scale: { min: 0.03, max: 3, default: 0.5 },                // feature size, share of the box's short side
  octaves: { min: 1, max: 6, default: 4, integer: true },
  roughness: { min: 0.2, max: 0.8, default: 0.5 },           // amplitude kept from one octave to the next
  warp: { min: 0, max: 2, default: 0.4 },                    // domain warp, in feature sizes
  stretch: { min: 1, max: 6, default: 1 },                   // feature length along `angle` over across it
  angle: { min: -180, max: 180, default: 0 },                // degrees, direction of the stretch
  weight: { min: 0.2, max: 12, default: 2 },                 // line width, px
  indexEvery: { min: 0, max: 20, default: 0, integer: true }, // every n-th level heavier; 0 = none
  indexWeight: { min: 1, max: 4, default: 2 },               // index line width over `weight`
  progress: { min: 0, max: 1, default: 1 },                  // share of each line drawn
  opacity: { min: 0, max: 1, default: 1 },
  cell: { min: 1.5, max: 24, default: 4 },                   // sampling step, px
};

// 32-bit integer hash of a lattice point and the seed, as a number in [0, 1).
function hash(ix, iy, seed) {
  let h = Math.imul(ix, 0x27d4eb2d) ^ Math.imul(iy, 0x165667b1) ^ Math.imul(seed + 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

// Gradient noise: a hashed unit gradient at every lattice point (value noise would flatten at the
// lattice points and leave empty patches between the lines).
function gradientNoise(x, y, seed) {
  const ix = Math.floor(x); const iy = Math.floor(y);
  const fx = x - ix; const fy = y - iy;
  const g = (i, j, dx, dy) => { const a = hash(i, j, seed) * 2 * Math.PI; return Math.cos(a) * dx + Math.sin(a) * dy; };
  const sx = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const sy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = g(ix, iy, fx, fy); const b = g(ix + 1, iy, fx - 1, fy);
  const c = g(ix, iy + 1, fx, fy - 1); const d = g(ix + 1, iy + 1, fx - 1, fy - 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function fbm(x, y, seed, octaves, roughness) {
  let sum = 0; let amp = 1; let norm = 0; let f = 1;
  for (let o = 0; o < octaves; o += 1) {
    sum += amp * gradientNoise(x * f + o * 17.31, y * f - o * 9.17, seed + o * 101);
    norm += amp; amp *= roughness; f *= 2.03;
  }
  return sum / norm;
}

// Height at canvas point (x, y), in feature units. Pure: the same seed and options give the same value.
function heightField(o) {
  const a = (o.angle * Math.PI) / 180;
  const ca = Math.cos(a); const sa = Math.sin(a);
  const unit = o.scale * o.short;
  return (x, y) => {
    const px = (x - o.offset[0]) / unit; const py = (y - o.offset[1]) / unit;
    let u = (px * ca + py * sa) / o.stretch; const v = -px * sa + py * ca;
    let w = v;
    if (o.warp > 0) {
      u += o.warp * 2 * fbm(u + 3.7, w - 1.3, o.seed + 7, 2, 0.5);
      w += o.warp * 2 * fbm(u - 5.1, w + 2.9, o.seed + 13, 2, 0.5);
    }
    return fbm(u, w, o.seed, o.octaves, o.roughness);
  };
}

// Marching squares over a sampled grid; returns the polylines of one level.
function trace(grid, nx, ny, step, x0, y0, level) {
  const at = (i, j) => grid[j * nx + i];
  const points = new Map();
  const point = (edge) => {
    if (points.has(edge)) return edge;
    const vertical = edge % 2 === 1; const k = Math.floor(edge / 2);
    const i = k % nx; const j = Math.floor(k / nx);
    const a = at(i, j); const b = vertical ? at(i, j + 1) : at(i + 1, j);
    const t = (level - a) / (b - a);
    points.set(edge, vertical ? [x0 + i * step, y0 + (j + t) * step] : [x0 + (i + t) * step, y0 + j * step]);
    return edge;
  };
  const links = new Map();
  const link = (e1, e2) => {
    for (const [p, q] of [[e1, e2], [e2, e1]]) { if (!links.has(p)) links.set(p, []); links.get(p).push(q); }
  };
  for (let j = 0; j < ny - 1; j += 1) {
    for (let i = 0; i < nx - 1; i += 1) {
      const tl = at(i, j); const tr = at(i + 1, j); const br = at(i + 1, j + 1); const bl = at(i, j + 1);
      const code = (tl > level ? 8 : 0) | (tr > level ? 4 : 0) | (br > level ? 2 : 0) | (bl > level ? 1 : 0);
      if (code === 0 || code === 15) continue;
      const top = point((j * nx + i) * 2); const bottom = point(((j + 1) * nx + i) * 2);
      const left = point((j * nx + i) * 2 + 1); const right = point((j * nx + i + 1) * 2 + 1);
      const centre = (tl + tr + br + bl) / 4 > level;
      switch (code) {
        case 1: case 14: link(left, bottom); break;
        case 2: case 13: link(bottom, right); break;
        case 3: case 12: link(left, right); break;
        case 4: case 11: link(top, right); break;
        case 6: case 9: link(top, bottom); break;
        case 7: case 8: link(left, top); break;
        case 5: if (centre) { link(left, top); link(bottom, right); } else { link(left, bottom); link(top, right); } break;
        case 10: if (centre) { link(top, right); link(left, bottom); } else { link(left, top); link(bottom, right); } break;
        default: break;
      }
    }
  }
  // join: open lines start at an edge with one link, closed loops at any edge left
  const seen = new Set();
  const lines = [];
  const walk = (start) => {
    const line = [start]; seen.add(start);
    let prev = -1; let current = start;
    for (;;) {
      const next = (links.get(current) || []).find((e) => e !== prev && !seen.has(e));
      if (next === undefined) {
        const closes = (links.get(current) || []).includes(start) && line.length > 2;
        return { line: line.map((e) => points.get(e)), closed: closes };
      }
      seen.add(next); line.push(next); prev = current; current = next;
    }
  };
  for (const [edge, list] of links) if (list.length === 1 && !seen.has(edge)) lines.push(walk(edge));
  for (const edge of links.keys()) if (!seen.has(edge)) lines.push(walk(edge));
  return lines;
}

// Ramer-Douglas-Peucker on a polyline.
function simplify(pts, tolerance) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = 1; keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pts[a]; const [bx, by] = pts[b];
    const dx = bx - ax; const dy = by - ay; const len = Math.hypot(dx, dy) || 1;
    let worst = -1; let at = -1;
    for (let k = a + 1; k < b; k += 1) {
      const dist = Math.abs((pts[k][0] - ax) * dy - (pts[k][1] - ay) * dx) / len;
      if (dist > worst) { worst = dist; at = k; }
    }
    if (worst > tolerance) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  return pts.filter((_, k) => keep[k]);
}

function truncate(pts, share) {
  if (share >= 1) return pts;
  const lengths = [0];
  for (let k = 1; k < pts.length; k += 1) lengths.push(lengths[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
  const target = lengths.at(-1) * share;
  const out = [pts[0]];
  for (let k = 1; k < pts.length; k += 1) {
    if (lengths[k] <= target) { out.push(pts[k]); continue; }
    const t = (target - lengths[k - 1]) / Math.max(1e-9, lengths[k] - lengths[k - 1]);
    out.push([pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * t, pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * t]);
    break;
  }
  return out;
}

// Smoothed path data: quadratic curves through segment midpoints, every value at one decimal.
function smoothPath(pts, closed) {
  const r = pts.map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  if (r.length < 3) return `M${r.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L")}`;
  if (closed) {
    const start = mid(r.at(-1), r[0]);
    let d = `M${f1(start[0])} ${f1(start[1])}`;
    for (let k = 0; k < r.length; k += 1) { const m = mid(r[k], r[(k + 1) % r.length]); d += `Q${f1(r[k][0])} ${f1(r[k][1])} ${f1(m[0])} ${f1(m[1])}`; }
    return `${d}Z`;
  }
  let d = `M${f1(r[0][0])} ${f1(r[0][1])}`;
  for (let k = 1; k < r.length - 1; k += 1) { const m = mid(r[k], r[k + 1]); d += `Q${f1(r[k][0])} ${f1(r[k][1])} ${f1(m[0])} ${f1(m[1])}`; }
  return `${d}L${f1(r.at(-1)[0])} ${f1(r.at(-1)[1])}`;
}

// The polylines of every level, without drawing: [{ level, index, lines: [{ points, closed }] }].
function lines(box, opts) {
  const o = partOptions("contours", params, opts);
  const [bx, by, bw, bh] = box;
  const field = heightField({ ...o, seed: o.seed ?? 1, offset: o.offset || [0, 0], short: Math.min(bw, bh) });
  const step = o.cell;
  const nx = Math.ceil(bw / step) + 1; const ny = Math.ceil(bh / step) + 1;
  const grid = new Float64Array(nx * ny);
  let lo = Infinity; let hi = -Infinity;
  for (let j = 0; j < ny; j += 1) for (let i = 0; i < nx; i += 1) {
    const v = field(bx + i * step, by + j * step);
    grid[j * nx + i] = v; if (v < lo) lo = v; if (v > hi) hi = v;
  }
  const out = [];
  for (let k = 0; k < o.levels; k += 1) {
    const level = lo + ((k + 0.5) / o.levels) * (hi - lo);
    const traced = trace(grid, nx, ny, step, bx, by, level)
      .map(({ line, closed }) => ({ points: simplify(truncate(line, o.progress), Math.min(0.6, step * 0.15)), closed: closed && o.progress >= 1 }))
      .filter(({ points }) => points.length >= 2);
    out.push({ level: k, index: o.indexEvery > 0 && (k + 1) % o.indexEvery === 0, lines: traced });
  }
  return out;
}

// Draw into a template Doc: one stroked <path> per level, coloured by palette role.
function draw(d, box, opts = {}) {
  const o = partOptions("contours", params, opts);
  const role = opts.role || "line";
  if (!d.pal[role]) throw Object.assign(new Error(`contours: palette role ${role} is not declared`), { code: "OPTION_VALUE_INVALID" });
  if (o.progress <= 0 || o.opacity <= 0) return { levels: 0, lines: 0 };
  let count = 0;
  for (const level of lines(box, opts)) {
    if (!level.lines.length) continue;
    const width = o.weight * (level.index ? o.indexWeight : 1);
    const data = level.lines.map(({ points, closed }) => smoothPath(points, closed)).join("");
    count += level.lines.length;
    d.raw(`<path d="${data}" fill="none" stroke="${d.pal[role]}" stroke-width="${f1(width)}" stroke-linejoin="round" stroke-linecap="round"${o.opacity < 1 ? ` stroke-opacity="${o.opacity.toFixed(2)}"` : ""} data-role="${role}" data-part="contours"/>`);
  }
  return { levels: o.levels, lines: count };
}

module.exports = { params, draw, lines, heightField, hash, trace, simplify };
