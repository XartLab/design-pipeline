"use strict";

// Chart ground: a dark field with a fine dot grid, faint contours, a square line grid with crosses on
// its intersections, a few long thin arcs and a sparse scatter of chart markers. Lengths are shares of
// the short side S; weights and marker sizes are px at a 1080 short side. pan_x / pan_y move every
// layer together, so a drift is one parameter per frame. The filmed-screen finish (bloom, soft edges,
// colour fringe, scan lines, dust, vignette) wraps every layer; finish 0 leaves the clean drawing.
// layers(d, p) draws the ground without the finish, for a component that lays more on top of it.

const contours = require("../../parts/contours.cjs");
const grid = require("../../parts/grid.cjs");
const arcs = require("../../parts/arcs.cjs");
const markers = require("../../parts/markers.cjs");
const finish = require("../../parts/finish.cjs");
const light = require("../../parts/light.cjs");

const KINDS = { chart: ["square", "square", "box", "box", "cross", "tripair", "boxcross"], sparse: ["dotbox", "tri", "cross"] };
const ACCENT = { chart: "bar", sparse: "tri" };

function layers(d, p) {
  const { W, H } = d;
  const S = Math.min(W, H);
  const u = S / 1080;
  const box = [0, 0, W, H];
  const pan = [p.pan_x * S, p.pan_y * S];
  if (p.ground !== "none") d.rect(0, 0, W, H, p.ground);
  if (p.contours) {
    contours.draw(d, box, { seed: d.seed, role: "line", levels: p.contour_levels, scale: p.contour_scale, warp: 0.35, roughness: 0.5, weight: 2 * u, opacity: p.contour_opacity, offset: pan, cell: Math.max(1.5, 4 * u) });
  }
  grid.draw(d, box, {
    role: "grid", offset: pan, pitch: p.grid_pitch * S, weight: p.grid_weight * u,
    columns: p.grid, rows: p.grid && p.grid_rows, opacity: p.grid ? 1 : 0,
    cross: p.cross * u, crossWeight: Math.max(0.2, 3 * u),
    dotPitch: p.dots ? p.dot_pitch * S : 0, dotSize: Math.max(0.5, p.dot_size * u), dotOpacity: p.dot_opacity,
  });
  if (p.arcs > 0) {
    arcs.draw(d, box, { seed: d.seed, role: "arc", faintRole: "line", count: p.arcs, solidShare: p.arc_solid, dashedShare: Math.min(p.arc_dashed, 1 - p.arc_solid), weight: p.arc_weight * u, hairline: Math.max(0.2, 1.2 * u), dash: Math.max(1, 14 * u), radiusMin: 0.9, radiusMax: 2.4, spanMin: 25, spanMax: 70, offset: pan });
  }
  if (p.markers + p.accent_marks > 0) {
    markers.draw(d, box, { seed: d.seed, role: "mark", accentRole: "signal", kinds: KINDS[p.marker_kinds], accentKind: ACCENT[p.marker_kinds], count: p.markers, accentCount: p.accent_marks, size: p.marker_size * u, weight: Math.max(0.2, 3 * u), offset: pan, reach: 1 });
  }
}

module.exports = function layout(d) {
  const { W, H, p } = d;
  const u = Math.min(W, H) / 1080;
  finish.draw(d, [0, 0, W, H], { amount: p.finish, unit: u, seed: d.seed }, () => {
    layers(d, p);
    if (p.ground !== "none") light.draw(d, [0, 0, W, H], { mottle: 0.7 * p.finish, unit: u, seed: d.seed });
  });
};
module.exports.layers = layers;
