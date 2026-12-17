"use strict";

// card.monitor-stamp-plate: a bilingual stamp plate: heavy kanji squeezed to 0.62 over condensed caps
// in a thin ruled frame, in amber (with a red hazard-stripe tag at the upper right) or red (no tag).

const mon = require("../../monitor-kit.cjs");

module.exports = function layout(d) {
  const { W, H, p } = d;
  const u = H / 170;
  const f = mon.f1;
  const role = p.tone;
  if (p.ground !== "none") d.rect(0, 0, W, H, p.ground);
  const size = p.size * H;
  const cap = size * 0.32 * mon.CAP;
  const kanji = d.value("stamp").text;
  const kw = [...kanji].length * size * 0.62;
  const lw = mon.inkWidth(d.value("latin").text, cap, 0.8);
  const hz = p.hazard ? [size * 0.72, size * 1.1] : [0, 0];
  const pad = 12 * u;
  const bw = Math.max(kw, lw) + 2 * pad + (p.hazard ? hz[0] + 10 * u : 0);
  const bh = size * 0.97 + cap * 1.9 + 2 * pad;
  const x0 = (W - bw) / 2;
  const y0 = (H - bh) / 2;
  d.raw(`<rect x="${f(x0)}" y="${f(y0)}" width="${f(bw)}" height="${f(bh)}" ${mon.stroke(d, role, 1.5 * u, ` data-part="plate"${mon.glow(d, p.glow, 4 * u, "plate")}`)}/>`);
  if (p.hazard) {
    const id = `mon-hazard-${d.m.id.replace(/[^a-z0-9]+/gi, "-")}`;
    const pitch = 18 * u;
    d.def(`<pattern id="${id}" width="${f(pitch)}" height="${f(pitch)}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${f(pitch / 2)}" height="${f(pitch)}" fill="${d.pal.red}"/></pattern>`);
    d.raw(`<rect x="${f(x0 + bw - 8 * u - hz[0])}" y="${f(y0 + 8 * u)}" width="${f(hz[0])}" height="${f(hz[1])}" fill="url(#${id})" data-role="red" data-part="hazard-tag"/>`);
  }
  const top = y0 + pad;
  d.text("stamp", x0 + pad, top + size * 0.86, size, { role, family: "head", compress: 0.62, box: [x0, y0, bw, bh] });
  d.lettering("latin", x0 + pad, top + size * 0.97 + cap * 0.45, cap, { role, anchor: "start", scaleX: 0.8, stroke: { width: cap * 0.035, role }, box: [x0, y0, bw, bh] });
};
