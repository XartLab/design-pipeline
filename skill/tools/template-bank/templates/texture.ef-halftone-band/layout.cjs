"use strict";

// Halftone band: square dots on a rotated lattice laid over a relief seen through a lens. The band
// marks a valley of the terrain: dots are full size along its centre line, shrink towards its edges
// and towards one end, thin out where the ground rises, lean with the slope and vanish behind a
// ridge. The ground is the same terrain lit from one side, with its level lines as fine creases.
// With no relief, no tilt and follow 0 the band is the flat printed screen. Cell size and relief are
// shares of the short side S.

const camera = require("../../camera.cjs");
const terrain = require("../../parts/terrain.cjs");
const halftone = require("../../parts/halftone.cjs");
const finish = require("../../parts/finish.cjs");

const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

module.exports = function layout(d) {
  const { W, H, p } = d;
  const S = Math.min(W, H);
  const u = S / 1080;
  const box = [0, 0, W, H];
  const P = camera.projector({ cx: W / 2, cy: H / 2, tilt: p.tilt, fov: p.fov, box });
  const course = { angle: p.angle, width: p.width, position: p.position };
  const B = halftone.band(box, course);
  const land = {
    seed: d.seed, short: S, relief: p.relief, scale: p.terrain_scale, roughness: p.roughness, crags: p.crags, valley: p.valley,
    shade: p.shade, strata: p.strata, strataWeight: u, sample: p.follow > 0,
    // the valley is a little wider than the band, so the dots end on its floor and the flanks rise beside them
    channel: (x, y) => smooth(1.25 - B.across(x, y)),
  };
  const T = terrain.surface(P, box, land);
  // the look of this shot is a soft, slightly fringed image on a bright ground: no scan lines, bloom or dark corners
  // the ground is painted a little past the frame, so the fringe has colour to pull in at the edges
  const BLUR = 4.5; // px at a 1080 short side where the picture is fully out of focus
  const bleed = p.finish > 0 ? Math.min(64, Math.ceil((6 + 3 * BLUR) * u)) : 0;
  finish.draw(d, box, { amount: p.finish, unit: u, seed: d.seed, bleed, focus: p.focus, focusBlur: BLUR, focusReach: 0.5, soften: 0.6, fringe: 1.4, bloom: 0, diffusion: 0, contrast: 0, scan: 0, vignette: 0, dust: 0 }, () => {
    if (p.ground !== "none") terrain.draw(d, box, { ...land, surface: T, bleed, role: p.ground, shadow: p.shadow_role, lineRole: p.shadow_role });
    halftone.draw(d, box, {
      ...course, role: p.dot_role, shape: p.shape, cell: Math.max(3, p.cell * S), lattice: p.lattice,
      cover: p.cover, falloff: p.falloff, from: p.from, to: p.to, follow: p.follow, surface: T,
      minDot: Math.max(0.1, 0.8 * u),
    });
  });
};
