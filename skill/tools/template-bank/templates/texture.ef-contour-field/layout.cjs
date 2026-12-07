"use strict";

// texture.ef-contour-field: closed wobbly contour lines over a flat ground, with an optional thin
// square grid above them. Every length scales with the short side, so any size in the aspect range
// shows the same field at its own extent. The filmed-screen finish wraps the field and the grid;
// finish 0 leaves the clean drawing.

const contours = require("../../parts/contours.cjs");
const grid = require("../../parts/grid.cjs");
const finish = require("../../parts/finish.cjs");

module.exports = function layout(d) {
  const { W, H, p } = d;
  const S = Math.min(W, H);
  const u = S / 1080;
  const pan = [p.pan_x * S, p.pan_y * S];
  finish.draw(d, [0, 0, W, H], { amount: p.finish, unit: u, seed: d.seed }, () => {
    if (p.ground !== "none") d.rect(0, 0, W, H, p.ground);
    contours.draw(d, [0, 0, W, H], {
      seed: d.seed, role: p.line_role, levels: p.levels, scale: p.scale, warp: p.wobble, roughness: p.roughness,
      stretch: p.stretch, angle: p.angle, weight: p.weight * u, indexEvery: p.index_every, indexWeight: p.index_weight,
      progress: p.progress, offset: pan, cell: Math.max(1.5, 4 * u),
    });
    if (p.grid) grid.draw(d, [0, 0, W, H], { pitch: p.grid_pitch * S, weight: p.grid_weight * u, role: p.grid_role, offset: pan });
  });
};
