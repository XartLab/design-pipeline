"use strict";

// type.ef-segment-counter: leaning seven-segment digits behind horizontal louvre slats, emissive on
// a dark ground. The slats are a clip made of horizontal bands over the digit height; the finish adds
// the bloom and soft edges of a filmed screen. The digit height is a share of the 16:9 frame that fits
// the canvas (min(height, 9/16 width)).

const finish = require("../../parts/finish.cjs");

module.exports = function layout(d) {
  const { W, H, p } = d;
  const S = Math.min(W, H);
  const basis = Math.min(H, (W * 9) / 16);
  const height = p.height * basis;
  const top = H / 2 + p.y * H - height / 2;
  finish.draw(d, [0, 0, W, H], { amount: p.finish, unit: S / 1080, seed: d.seed, bloom: 0.6, bloomRadius: 14, soften: 0.6, fringe: 1.2, scan: 0, vignette: 0, dust: 0, contrast: 0 }, () => {
    if (p.ground !== "none") d.rect(0, 0, W, H, p.ground);
    let open = "";
    if (p.slats > 0) {
      const band = height / p.slats;
      const cover = band * p.slat_gap;
      const strips = [];
      for (let i = 0; i < p.slats; i += 1) strips.push(`<rect x="0" y="${(top + i * band + cover / 2).toFixed(1)}" width="${W}" height="${(band - cover).toFixed(1)}"/>`);
      const id = `slats-${d.m.id.replace(/[^a-z0-9]+/gi, "-")}`;
      d.def(`<clipPath id="${id}">${strips.join("")}</clipPath>`);
      open = `<g clip-path="url(#${id})">`;
    }
    if (open) d.raw(open);
    d.lettering("line", W / 2 + p.x * W, top, height, {
      role: p.ink_role, anchor: "middle", width: p.width, stem: p.stem, bar: p.bar, gap: p.gap, space: p.space, slant: p.slant, ghost: p.ghost,
    });
    if (open) d.raw("</g>");
  });
};
