"use strict";

// banner.monitor-emergency-band: a band of red and black -45-degree hazard stripes across the screen
// with a black plate in the middle carrying squeezed kanji and condensed caps in red. on is the blink
// key frame: off leaves the stripes dark red and keeps the plate.

const mon = require("../../monitor-kit.cjs");

module.exports = function layout(d) {
  const { W, H, p } = d;
  const f = mon.f1;
  if (p.ground !== "none") d.rect(0, 0, W, H, p.ground);
  const bh = p.band * H;
  const by = (H - bh) / 2;
  const pitch = p.stripe * H * 2;
  const id = `mon-band-${d.m.id.replace(/[^a-z0-9]+/gi, "-")}`;
  d.def(`<pattern id="${id}" width="${f(pitch)}" height="${f(pitch)}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${f(pitch)}" height="${f(pitch)}" fill="${d.pal.ground}"/><rect width="${f(pitch / 2)}" height="${f(pitch)}" fill="${d.pal[p.on ? "red" : "red_ground"]}"/></pattern>`);
  d.raw(`<rect x="0" y="${f(by)}" width="${f(W)}" height="${f(bh)}" fill="url(#${id})" data-role="${p.on ? "red" : "red_ground"}" data-part="stripes"/>`);
  // The plate shrinks as one piece when the words would push it past the canvas.
  const natural = [...d.value("word_cjk").text].length * 44 * 0.62 + mon.inkWidth(d.value("word").text, 34 * 0.72, 0.62, 0.04) + 50;
  const s = Math.min(H / 160, (W * 0.96) / natural);
  const size = 44 * s;
  const kw = [...d.value("word_cjk").text].length * size * 0.62;
  const cap = 34 * 0.72 * s;
  const lw = mon.inkWidth(d.value("word").text, cap, 0.62, 0.04);
  const pw = kw + 14 * s + lw + 36 * s;
  const ph = 56 * s;
  const x0 = (W - pw) / 2;
  const y0 = (H - ph) / 2;
  d.raw(`<rect x="${f(x0)}" y="${f(y0)}" width="${f(pw)}" height="${f(ph)}" fill="${d.pal.ground}" stroke="${d.pal.red}" stroke-width="${f(2 * s)}" data-role="ground" data-part="plate"/>`);
  const box = [x0, y0, pw, ph];
  d.text("word_cjk", x0 + 18 * s, y0 + ph / 2 + size * 0.36, size, { role: "red", family: "head", compress: 0.62, box });
  d.lettering("word", x0 + 18 * s + kw + 14 * s, y0 + (ph - cap) / 2, cap, { role: "red", anchor: "start", scaleX: 0.62, track: 0.04, stroke: { width: cap * 0.035, role: "red" }, box });
};
