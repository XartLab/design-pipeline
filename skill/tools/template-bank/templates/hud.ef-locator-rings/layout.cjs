"use strict";

// Locator rings: a thin outer ring with bold segments, a white inner ring, a broken ring and a dashed
// ring between them, small triangles riding a ring, a centre mark and, when tilted onto the ground,
// spokes, radial ticks and a wide range ring. Every radius is a share of the outer radius R, which is a
// share of the short side S; weights are px at a 1080 short side. spin and progress are the motion.

const rings = require("../../parts/rings.cjs");

module.exports = function layout(d) {
  const { W, H, p } = d;
  const S = Math.min(W, H);
  const u = S / 1080;
  const R = p.radius * S;
  const cx = p.cx * W;
  const cy = p.cy * H;
  if (p.ground !== "none") d.rect(0, 0, W, H, p.ground);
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
    cx, cy, ref: Math.max(R, p.range * R), tilt: p.tilt, perspective: p.perspective, glow: p.glow, glowRadius: Math.max(0, 10 * u),
    rings: ringSet,
    spokes: p.spokes > 0 ? { count: p.spokes, r0: p.inner * R, r1: p.spoke_length * R, weight: Math.max(0.2, 1.4 * u), role: p.line_role, phase: p.spin, opacity: 0.85 } : null,
    ticks: p.ticks > 0 ? { count: p.ticks, r: p.tick_r * R, length: p.tick_length * R, weight: Math.max(0.2, 2 * u), role: p.line_role, phase: p.spin } : null,
    triangles: p.triangles > 0 ? { r: p.triangle_r * R, count: p.triangles, size: 0.11 * R, role: p.ring_role, phase: 55 + p.spin } : null,
    mark: { kind: p.mark, size: p.mark_size * R, spin: p.mark_spin, role: p.ring_role, outlineRole: p.ring_role, weight: Math.max(0.2, 2.5 * u) },
  });
  const label = d.value("label").text;
  if (label) {
    const a = (-40 * Math.PI) / 180;
    const [x0, y0] = [cx + R * Math.cos(a), cy + R * Math.sin(a) * Math.cos((p.tilt * Math.PI) / 180)];
    const [x1, y1] = [x0 + 0.35 * R, y0 - 0.35 * R];
    d.raw(`<path d="M${x0.toFixed(1)} ${y0.toFixed(1)}L${x1.toFixed(1)} ${y1.toFixed(1)}H${(x1 + 0.12 * R).toFixed(1)}" fill="none" stroke="${d.pal[p.inner_role]}" stroke-width="${Math.max(0.2, 1.5 * u).toFixed(1)}" data-role="${p.inner_role}" data-part="label-leader"/>`);
    d.text("label", x1 + 0.16 * R, y1 + 0.012 * S, 0.026 * S, { role: p.inner_role, tracking: 80 });
  }
};
