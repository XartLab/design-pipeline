"use strict";

// Route lines through one point and thin links out of it, seeded. A route is a long shallow circle arc
// that passes through the point and runs off the box. Routes alternate bold and hairline; a bold one is
// a bright line on a dark edge with a hairline twin on a wider circle and an arrowhead riding it. A link is a straight hairline from the point
// to a small end marker (triangle or square). Radii and reach are shares of the box's short side;
// weights and marker sizes are canvas pixels.

const { f1, partOptions } = require("../layout-kit.cjs");
const { hash } = require("./contours.cjs");

const params = {
  count: { min: 0, max: 8, default: 2, integer: true },   // routes
  links: { min: 0, max: 16, default: 4, integer: true },
  radiusMin: { min: 0.3, max: 12, default: 1.1 },          // route circle radius, share of the short side
  radiusMax: { min: 0.3, max: 16, default: 2.6 },
  heading: { min: -180, max: 180, default: -42 },          // direction of the first route at the point, degrees
  spread: { min: 0, max: 180, default: 70 },               // how far later routes turn away from the first
  weight: { min: 0.2, max: 16, default: 2.6 },
  hairline: { min: 0.2, max: 8, default: 1.1 },
  edge: { min: 0, max: 12, default: 2.2 },                 // dark edge added on each side of a line, px
  reach: { min: 0.05, max: 3, default: 0.62 },             // longest link, share of the short side
  marker: { min: 0, max: 80, default: 9 },                 // end marker size, px
  arrow: { min: 0, max: 120, default: 22 },                // arrowhead length, px; 0 = none
};

const deg = (a) => (a * Math.PI) / 180;

// Points of a circle arc through (px, py) heading `dir` there, bending to one side, far enough both
// ways to leave a box of diagonal `far`.
function through(px, py, dir, r, side, far) {
  const cx = px + r * Math.cos(dir + (side * Math.PI) / 2); const cy = py + r * Math.sin(dir + (side * Math.PI) / 2);
  const at = Math.atan2(py - cy, px - cx);
  const half = Math.min(Math.PI * 0.95, far / r);
  const n = Math.max(24, Math.ceil((2 * half * r) / 24));
  return { cx, cy, at, half, pts: Array.from({ length: n + 1 }, (_, k) => { const a = at - half + (2 * half * k) / n; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; }) };
}
const line = (pts) => `M${pts.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L")}`;

function draw(d, box, opts = {}) {
  const o = partOptions("routes", params, opts);
  if (o.radiusMax < o.radiusMin) throw Object.assign(new Error("routes: radiusMax must not be below radiusMin"), { code: "OPTION_VALUE_INVALID" });
  const role = opts.role || "white"; const faint = opts.faintRole || "arc"; const dark = opts.edgeRole || "ink";
  for (const r of [role, faint, dark]) if (!d.pal[r]) throw Object.assign(new Error(`routes: palette role ${r} is not declared`), { code: "OPTION_VALUE_INVALID" });
  const seed = (opts.seed ?? 1) + 4421;
  const [, , bw, bh] = box;
  const S = Math.min(bw, bh); const far = Math.hypot(bw, bh);
  const { cx: px, cy: py } = opts;
  const bold = []; const hair = []; const heads = []; const ends = { tri: [], box: [] }; const links = []; const points = [];
  for (let k = 0; k < o.count; k += 1) {
    const dir = deg(o.heading + (k === 0 ? 0 : (hash(k, 21, seed) * 2 - 1) * o.spread + 35 * k));
    const r = (o.radiusMin + (o.radiusMax - o.radiusMin) * hash(k, 22, seed)) * S;
    const side = hash(k, 23, seed) < 0.5 ? -1 : 1;
    const main = through(px, py, dir, r, side, far);
    (k % 2 === 0 ? bold : hair).push(line(main.pts));
    // a bold route has a hairline twin on a wider circle, so the two lines part away from the point
    if (k % 2 === 0) hair.push(line(through(px, py, dir + deg(2 + 2.5 * hash(k, 24, seed)) * side, r * (1.5 + hash(k, 25, seed)), side, far).pts));
    if (o.arrow > 0 && k % 2 === 0) {
      const back = main.at - side * Math.min(main.half * 0.8, ((0.34 + 0.2 * hash(k, 26, seed)) * S) / r);
      const tip = [main.cx + r * Math.cos(back), main.cy + r * Math.sin(back)];
      const t = back - (side * Math.PI) / 2; // travel direction, away from the point
      const L = o.arrow; const wing = L * 0.42;
      const base = [tip[0] - L * Math.cos(t), tip[1] - L * Math.sin(t)];
      heads.push(`M${f1(tip[0])} ${f1(tip[1])}L${f1(base[0] - wing * Math.sin(t))} ${f1(base[1] + wing * Math.cos(t))}L${f1(base[0] + L * 0.3 * Math.cos(t))} ${f1(base[1] + L * 0.3 * Math.sin(t))}L${f1(base[0] + wing * Math.sin(t))} ${f1(base[1] - wing * Math.cos(t))}Z`);
    }
  }
  for (let k = 0; k < o.links; k += 1) {
    const a = deg(o.heading + 110 + (360 * (k + hash(k, 31, seed) * 0.7)) / Math.max(o.links, 1) * 0.62);
    const len = (0.28 + 0.72 * hash(k, 32, seed)) * o.reach * S;
    const [x, y] = [px + len * Math.cos(a), py + len * Math.sin(a)];
    links.push(`M${f1(px)} ${f1(py)}L${f1(x)} ${f1(y)}`);
    points.push({ x, y });
    const m = o.marker;
    if (m > 0) {
      if (hash(k, 33, seed) < 0.6) ends.tri.push(`M${f1(x)} ${f1(y - m * 0.7)}L${f1(x + m * 0.62)} ${f1(y + m * 0.45)}L${f1(x - m * 0.62)} ${f1(y + m * 0.45)}Z`);
      else ends.box.push(`M${f1(x - m * 0.6)} ${f1(y - m * 0.6)}h${f1(m * 1.2)}v${f1(m * 1.2)}h${f1(-m * 1.2)}Z`);
    }
  }
  const strokeOf = (paths, colourRole, weight, part, extra = "") => {
    if (!paths.length) return;
    if (o.edge > 0) d.raw(`<path d="${paths.join("")}" fill="none" stroke="${d.pal[dark]}" stroke-width="${f1(weight + 2 * o.edge)}" stroke-opacity="0.75" data-role="${dark}" data-part="${part}-edge"/>`);
    d.raw(`<path d="${paths.join("")}" fill="none" stroke="${d.pal[colourRole]}" stroke-width="${f1(weight)}"${extra} data-role="${colourRole}" data-part="${part}"/>`);
  };
  strokeOf(hair, faint, o.hairline, "route-hairline", ' stroke-opacity="0.7"');
  strokeOf(links, role, o.hairline, "links");
  strokeOf(bold, role, o.weight, "routes");
  if (heads.length) d.raw(`<path d="${heads.join("")}" fill="${d.pal[role]}" stroke="${d.pal[dark]}" stroke-width="${f1(o.edge * 0.6)}" data-role="${role}" data-part="route-arrow"/>`);
  if (ends.tri.length) d.raw(`<path d="${ends.tri.join("")}" fill="${d.pal[role]}" data-role="${role}" data-part="link-end"/>`);
  if (ends.box.length) d.raw(`<path d="${ends.box.join("")}" fill="none" stroke="${d.pal[role]}" stroke-width="${f1(Math.max(0.2, o.marker * 0.22))}" data-role="${role}" data-part="link-end"/>`);
  return { routes: o.count, links: o.links, ends: points };
}

module.exports = { params, draw };
