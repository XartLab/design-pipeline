"use strict";

// Locator rings: a thin outer ring with bold segments, a white inner ring, a broken ring and a dashed
// ring between them, small triangles riding a ring, a centre mark and, when tilted onto the ground,
// spokes, radial ticks and a wide range ring. Every radius is a share of the outer radius R, which is a
// share of the short side S; weights are px at a 1080 short side. spin and progress are the motion.
// Under the rings sits a backdrop (the chart ground, a floor grid on the rings' own plane, a torn haze,
// or nothing). The rings are a light: the backdrop is shaded towards black and comes back to full
// brightness in a wide soft pool around them. Then come route lines through the centre and links out
// to small end markers; the filmed-screen finish wraps all of it. Tilted, the set is seen through a
// lens (fov), and with depth the rings sit on a bowl, the widest floating highest and nearest the
// lens, so the set reads as sunk into the ground.

const rings = require("../../parts/rings.cjs");
const routes = require("../../parts/routes.cjs");
const haze = require("../../parts/haze.cjs");
const light = require("../../parts/light.cjs");
const finish = require("../../parts/finish.cjs");
const chart = require("../texture.ef-chart-ground/layout.cjs");
const chartParams = require("../texture.ef-chart-ground/manifest.json").params;

const CHART = Object.fromEntries(Object.entries(chartParams).map(([name, spec]) => [name, spec.default]));

module.exports = function layout(d) {
  const { W, H, p } = d;
  const S = Math.min(W, H);
  const u = S / 1080;
  const R = p.radius * S;
  const cx = p.cx * W;
  const cy = p.cy * H;
  const box = [0, 0, W, H];
  const view = { cx, cy, ref: Math.max(R, p.range * R), base: p.inner * R, tilt: p.tilt, fov: p.fov, depth: p.depth * R, skew: p.skew };
  const P = rings.projector({ ...view, box });
  finish.draw(d, box, { amount: p.finish, unit: u, seed: d.seed }, () => {
  if (p.backdrop === "chart") {
    // the grid passes through the canvas centre; pan it so the rings sit off the crossing, as filmed
    chart.layers(d, { ...CHART, ground: p.ground, arcs: 1, arc_solid: 0, pan_x: (p.cx - 0.5) * (W / S) - 0.11, pan_y: (p.cy - 0.5) * (H / S) - 0.19 });
  } else {
    if (p.ground !== "none") d.rect(0, 0, W, H, p.ground);
    if (p.backdrop === "haze") haze.draw(d, box, { seed: d.seed, role: "mark", amount: 0.4, cover: 0.48, scale: 0.6, tear: 0.12, blur: 4 * u });
    if (p.backdrop === "floor") rings.floor(d, box, { ...view, floor: { pitch: p.floor_pitch * R, extent: 11 * R, weight: Math.max(0.2, 1.4 * u), role: "grid", opacity: 0.75, bands: 5 } });
  }
  // the rings' light: a disc of light_reach R on the plane, as the camera sees it
  const pool = p.light > 0 ? P.disc(p.light_reach * R) : null;
  if (p.ground !== "none") light.draw(d, box, { amount: p.light, ambient: p.ambient, mottle: 0.7 * p.finish, unit: u, seed: d.seed, lights: pool ? [{ x: pool.x, y: pool.y, r: pool.rx, ry: pool.ry, strength: 1, role: p.ring_role }] : [] });
  if (p.routes + p.links > 0) {
    routes.draw(d, box, { seed: d.seed, cx, cy, count: p.routes, links: p.links, heading: p.route_heading, radiusMin: 2.4, radiusMax: 4.2, weight: 2.6 * u, hairline: Math.max(0.2, 1.1 * u), edge: 2.2 * u, marker: 9 * u, arrow: 22 * u });
  }
  const reveal = (share) => share * p.progress;
  const whole = (r, weight, role, extra = {}) => (p.progress < 1 ? { r, weight, role, segments: 1, share: p.progress, phase: p.spin - 90, ...extra } : { r, weight, role, ...extra });
  const ringSet = [
    whole(R, p.ring_weight * u, p.ring_role),
    ...(p.segments > 0 ? [{ r: R, weight: p.bold_weight * u, role: p.ring_role, segments: p.segments, share: reveal(p.segment_share), phase: p.segment_phase + p.spin }] : []),
    ...(p.range > 0 ? [whole(p.range * R, p.ring_weight * u, p.ring_role, { opacity: 0.8 })] : []),
    ...(p.dashed > 0 ? [whole(p.dashed * R, Math.max(0.2, 1.5 * u), p.ring_role, { dash: [10 * u, 8 * u] })] : []),
    ...(p.broken > 0 && p.broken_count > 0 ? [{ r: p.broken * R, weight: p.bold_weight * 0.8 * u, role: p.ring_role, segments: p.broken_count, share: reveal(0.62), phase: 15 + p.spin }] : []),
    whole(p.inner * R, p.inner_weight * u, p.inner_role),
  ];
  rings.draw(d, [0, 0, W, H], {
    ...view, glow: p.glow, glowRadius: Math.max(0, 3.5 * u),
    rings: ringSet,
    spokes: p.spokes > 0 ? { count: p.spokes, r0: p.inner * R, r1: p.spoke_length * R, weight: Math.max(0.2, 1.4 * u), role: p.line_role, phase: p.spin, opacity: 0.85, jitter: p.spoke_jitter, seed: d.seed } : null,
    ticks: p.ticks > 0 ? { count: p.ticks, r: p.tick_r * R, length: p.tick_length * R, weight: Math.max(0.2, 2 * u), role: p.line_role, phase: p.spin } : null,
    triangles: p.triangles > 0 ? { r: p.triangle_r * R, count: p.triangles, size: 0.11 * R, role: p.ring_role, phase: 55 + p.spin } : null,
    mark: { kind: p.mark, size: p.mark_size * R, spin: p.mark_spin, role: p.ring_role, outlineRole: p.ring_role, weight: Math.max(0.2, 2.5 * u) },
  });
  const label = d.value("label").text;
  if (label) {
    const a = (-40 * Math.PI) / 180;
    const [x0, y0] = P.point(P.ring(R, a)) || [cx, cy];
    const [x1, y1] = [x0 + 0.35 * R, y0 - 0.35 * R];
    d.raw(`<path d="M${x0.toFixed(1)} ${y0.toFixed(1)}L${x1.toFixed(1)} ${y1.toFixed(1)}H${(x1 + 0.12 * R).toFixed(1)}" fill="none" stroke="${d.pal[p.inner_role]}" stroke-width="${Math.max(0.2, 1.5 * u).toFixed(1)}" data-role="${p.inner_role}" data-part="label-leader"/>`);
    const size = 0.026 * S;
    const from = d.body.length;
    const { width } = d.text("label", x1 + 0.16 * R, y1 + 0.012 * S, size, { role: p.inner_role, tracking: 80 });
    if (p.ground === "none") {
      // on a transparent ground the label carries its own dark plate, so it reads over any picture
      const drawn = d.body.splice(from);
      d.rect(x1 + 0.16 * R - 0.5 * size, y1 + 0.012 * S - 1.15 * size, width + size, 1.6 * size, "ink");
      d.body.push(...drawn);
    }
  }
  });
};
