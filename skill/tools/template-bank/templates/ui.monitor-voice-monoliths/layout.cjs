"use strict";

// ui.monitor-voice-monoliths: dark red monoliths standing in a row in the dark, each a tall slab with a
// red rim and inner glow, a large seat number at the top, VOICE ONLY above the foot and a squeezed
// kanji caption at the foot. Sizes follow the 560 x 340 piece (slab 120 x 270, 26 apart).

const mon = require("../../monitor-kit.cjs");

module.exports = function layout(d) {
  const { W, H, p } = d;
  const s = Math.min(H / 340, W / (p.count * 146 + 14));
  const f = mon.f1;
  if (p.ground !== "none") d.rect(0, 0, W, H, p.ground);
  const mw = 120 * s;
  const mh = 270 * s;
  const gap = 26 * s;
  const total = p.count * mw + (p.count - 1) * gap;
  const x0 = (W - total) / 2;
  const y0 = (H - mh) / 2;
  const id = `mon-rim-${d.m.id.replace(/[^a-z0-9]+/gi, "-")}`;
  if (p.glow > 0) d.def(`<filter id="${id}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${f(11 * s)}"/></filter>`);
  for (let i = 0; i < p.count; i += 1) {
    const x = x0 + i * (mw + gap);
    if (p.glow > 0) d.raw(`<rect x="${f(x)}" y="${f(y0)}" width="${f(mw)}" height="${f(mh)}" fill="${d.pal.red_deep}" fill-opacity="${Number((0.33 * p.glow).toFixed(3))}" filter="url(#${id})" data-part="rim-glow"/>`);
    d.raw(`<rect x="${f(x + s)}" y="${f(y0 + s)}" width="${f(mw - 2 * s)}" height="${f(mh - 2 * s)}" fill="${d.pal.monolith}" stroke="${d.pal.red_deep}" stroke-width="${f(2 * s)}" data-role="monolith" data-part="monolith"/>`);
    const box = [x, y0, mw, mh];
    const ncap = 64 * 0.72 * s;
    d.lettering(`number_${i + 1}`, x + 10 * s, y0 + 12 * s + 6 * s, ncap, { role: "red", anchor: "start", scaleX: 0.8, stroke: { width: ncap * 0.035, role: "red" }, box });
    const vcap = 18 * 0.72 * s;
    d.lettering(`voice_${i + 1}`, x + 10 * s, y0 + mh - 12 * s - 30 * s - 22 * s, vcap, { role: "red", anchor: "start", scaleX: 0.74, track: 0.04, stroke: { width: vcap * 0.035, role: "red" }, box });
    d.text(`caption_${i + 1}`, x + 10 * s, y0 + mh - 14 * s, 22 * s, { role: "red", family: "head", compress: 0.62, box });
  }
};
