"use strict";

// hud.monitor-tick-ruler: one tick ruler along an edge of the canvas. regular: a 2-unit base line with
// the ticks 4 units off it; large: a 4-unit bar with the ticks on it. Ticks every step, long every
// major steps, a +10-style numeral every label steps. The ruler's depth fills `size` of the canvas
// across it; on a canvas taller than wide, edge top means left and bottom means right. reveal draws the first share of the ticks (the entrance); a cursor triangle can ride it.

const mon = require("../../monitor-kit.cjs");

module.exports = function layout(d) {
  const { W, H, p } = d;
  const edge = H > W ? { top: "left", bottom: "right" }[p.edge] || p.edge : p.edge;
  const vertical = edge === "left" || edge === "right";
  const across = vertical ? W : H;
  const along = vertical ? H : W;
  const spec = { scale: p.scale, from: p.from, to: p.to, step: p.step, major: p.major, label: p.label };
  const depthPx = mon.rulerDepth(p.scale, p.label > 0, vertical ? mon.numeralWidth(spec) : 0);
  const u = (across * p.size) / depthPx;
  if (p.ground !== "none") d.rect(0, 0, W, H, p.ground);
  const margin = (across - depthPx * u) / 2;
  const near = edge === "top" || edge === "left";
  mon.ruler(d, {
    u, scale: p.scale, from: p.from, to: p.to, step: p.step, major: p.major, label: p.label,
    start: 0, length: along, vertical, side: near ? "down" : "up", at: near ? margin : across - margin,
    role: "ruler", reveal: p.reveal, cursor: p.cursor_on ? p.cursor : null, filter: mon.glow(d, p.glow, 2.2 * u),
  });
};
