"use strict";

// texture.monitor-distortion-contours: horizontal contour lines that warp around pits, cold above the
// zero line and warm below it, a white axis with a tick per 10 on the left and eight-digit counters in
// the corners on ground plates. phase moves the pits (one breath per 1.0): the running key frames.

const mon = require("../../monitor-kit.cjs");

const PITS = [[0.52, 0.82, 70, 50, 1], [0.78, 1.2, 40, 40, -1], [0.3, 1.15, 0, 30, 1]];

module.exports = function layout(d) {
  const { W, H, p } = d;
  const u = Math.min(W, H) / 420;
  if (p.ground !== "none") d.rect(0, 0, W, H, p.ground);
  const x0 = p.axis ? 46 * u : 0;
  const mid = H / 2;
  const k = 0.5 + 0.5 * Math.sin(p.phase * Math.PI * 2);
  const pits = PITS.slice(0, p.pits).map(([fx, fy, a0, a1, s]) => [W * fx, mid * fy, (a0 + a1 * (s > 0 ? k : 1 - k)) * p.depth * u]);
  const half = Math.floor(p.lines / 2);
  const groups = { contour_deep: [], contour_pale: [], contour_warm: [], contour_hot: [] };
  for (let j = -half; j <= half; j += 1) {
    const y0 = mid + j * ((H * 0.45) / half);
    const role = j < 0 ? (j < -half * 0.56 ? "contour_deep" : "contour_pale") : j > half * 0.56 ? "contour_hot" : "contour_warm";
    const pts = [];
    for (let x = x0; x <= W + 0.1; x += 4 * u) {
      let dy = 0;
      for (const [px, py, a] of pits) dy += a * Math.exp(-((x - px) ** 2) / (4000 * u * u) - ((y0 - py) ** 2) / (2400 * u * u)) * Math.sign(y0 - py || 1);
      pts.push([x, y0 + dy]);
    }
    groups[role].push(mon.polyline(pts));
  }
  for (const [role, paths] of Object.entries(groups)) if (paths.length) d.raw(`<path d="${paths.join("")}" ${mon.stroke(d, role, 1.3 * u, ` stroke-opacity="${role.startsWith("contour_deep") || role === "contour_pale" ? 0.9 : 0.85}" data-part="contours"`)}/>`);
  if (p.axis) {
    const cap = 10 * mon.CAP * u;
    const parts = [`<path d="M${mon.f1(x0)} ${mon.f1(10 * u)}V${mon.f1(H - 10 * u)}M0 ${mon.f1(mid)}H${mon.f1(x0 + 30 * u)}" ${mon.stroke(d, "axis", 1.5 * u)}/>`];
    const nums = [];
    for (let i = -9; i <= 9; i += 1) {
      const y = mid - i * ((H * 0.45) / 9);
      parts.push(`<rect x="${mon.f1(x0 - 6 * u)}" y="${mon.f1(y)}" width="${mon.f1(6 * u)}" height="${mon.f1(u)}" fill="${d.pal.axis}"/>`);
      if (i) nums.push(mon.outline(String(i * 10), 14 * u, y - cap / 2, cap, d.pal.axis));
    }
    d.raw(`<g data-part="axis">${parts.join("")}${nums.join("")}</g>`);
  }
  if (p.counters) {
    const cap = 28 * mon.CAP * u;
    // at 0.48 and 0.75 of the width, pulled left where a narrow canvas would push them off its edge
    const widths = [1, 2, 3, 4].map((n) => mon.inkWidth(d.value(`counter_${n}`).text, cap, 1));
    [[1, 2, 34 * u - cap], [3, 4, H - 14 * u - cap]].forEach(([a, b, y]) => {
      const xb = Math.min(0.75 * W, W - widths[b - 1] - 12 * u);
      const xa = Math.min(0.48 * W, xb - widths[a - 1] - 24 * u);
      for (const [n, x] of [[a, xa], [b, xb]]) {
        d.rect(x - 6 * u, y - 6 * u, widths[n - 1] + 12 * u, cap + 12 * u, "ground", 'data-part="counter-plate"');
        d.lettering(`counter_${n}`, x, y, cap, { role: "axis", anchor: "start", scaleX: 1 });
      }
    });
  }
};
