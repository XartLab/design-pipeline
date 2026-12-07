"use strict";

// Halftone band: square dots on a rotated lattice, full size along the band's centre line and
// shrinking towards its edges and towards one end. Cell size is a share of the short side S.

const halftone = require("../../parts/halftone.cjs");

module.exports = function layout(d) {
  const { W, H, p } = d;
  const S = Math.min(W, H);
  if (p.ground !== "none") d.rect(0, 0, W, H, p.ground);
  halftone.draw(d, [0, 0, W, H], {
    role: p.dot_role, shape: p.shape, cell: Math.max(3, p.cell * S), angle: p.angle, lattice: p.lattice,
    cover: p.cover, falloff: p.falloff, width: p.width, position: p.position, from: p.from, to: p.to,
    minDot: Math.max(0.1, 0.8 * (S / 1080)),
  });
};
