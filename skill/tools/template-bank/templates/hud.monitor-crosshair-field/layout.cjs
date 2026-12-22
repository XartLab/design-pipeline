"use strict";

// hud.monitor-crosshair-field: a field of crosses between tick rulers. double: staggered double-stroke
// crosses with a hollow centre and a small row-column code at each upper right, between two thin rulers
// (ticks 4 units off the base line); grid: small crosses on a regular grid with a tall line through
// every other column and a numbered bar ruler under it. reveal is the entrance key frame: rulers first,
// then (grid) the tall lines, then the crosses one by one in row order.

const mon = require("../../monitor-kit.cjs");

const PRESET = {
  double: { scale: "regular", from: 0, to: 100, step: 2, major: 5, label: 0 },
  grid: { scale: "large", from: 5, to: 105, step: 1, major: 2, label: 10 },
};

module.exports = function layout(d) {
  const { W, H, p } = d;
  const u = Math.min(W, H) / 660;
  const double = p.variant === "double";
  const R = PRESET[p.variant];
  const top = p.rulers === "both" || p.rulers === "top";
  const bottom = p.rulers === "both" || p.rulers === "bottom";
  const depth = mon.rulerDepth(R.scale, R.label > 0) * u;
  const gap = 8 * u;
  const y0 = top ? depth + gap : gap;
  const y1 = bottom ? H - depth - gap : H - gap;
  if (p.ground !== "none") d.rect(0, 0, W, H, p.ground);
  const ph = mon.glow(d, p.glow, 2.2 * u);
  const rulerReveal = Math.min(1, p.reveal * 3);
  const ruler = { ...R, u, start: 0, length: W, role: double ? "phosphor" : "ruler", reveal: rulerReveal, filter: ph };
  if (top) mon.ruler(d, { ...ruler, at: 0, side: "down" });
  if (bottom) mon.ruler(d, double ? { ...ruler, at: H, side: "up" } : { ...ruler, at: H - depth, side: "down" });
  const field = mon.crossField({ x0: 0, y0, width: W, height: y1 - y0, rows: p.rows, cols: p.cols, stagger: double ? p.stagger : 0, variant: p.variant, arm: 7 * u });
  const n = field.crosses.length;
  const shown = double ? Math.round(n * p.reveal) : Math.round(n * Math.max(0, (p.reveal - 0.25) / 0.75));
  const w = 1.6 * u;
  const paths = [];
  if (!double) {
    const tall = (y1 - y0) * Math.min(1, p.reveal * 2.5);
    if (tall > 0) for (const x of field.tallColumns) paths.push(`M${mon.f1(x)} ${mon.f1(y0)}V${mon.f1(y0 + tall)}`);
  }
  field.crosses.slice(0, shown).forEach((c) => {
    if (double) paths.push(mon.doubleCrossPath(c.x, c.y, field.armX, field.armY, 5 * u));
    else paths.push(c.tall ? mon.tallCrossPath(c.x, c.y, u) : mon.crossPath(c.x, c.y, 7 * u));
  });
  if (paths.length) d.raw(`<path d="${paths.join("")}" ${mon.stroke(d, double ? "signal" : "phosphor", w, ` data-part="crosses"${ph}`)}/>`);
  if (double && p.codes && field.colPitch >= 64 * u) {
    const cap = 12 * mon.CAP * u;
    const codes = field.crosses.slice(0, p.reveal >= 1 ? shown : Math.max(0, shown - 1)).map((c) => mon.outline(mon.crossLabel(c.row, c.column), c.x + 2.5 * u + 6 * u, c.y - field.armY * 0.68 - cap / 2, cap, double ? d.pal.signal : d.pal.ruler));
    if (codes.length) d.raw(`<g data-part="cross-codes">${codes.join("")}</g>`);
  }
};
