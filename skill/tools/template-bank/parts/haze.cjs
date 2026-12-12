"use strict";

// A dark smoky relief torn into vertical streaks, as a screen shows a noisy depth scan: seeded cloud
// noise, displaced column by column, thresholded into soft light patches over the ground. The whole
// layer is one filtered rectangle. `scale` is the cloud size and `tear` the streak length, both shares
// of the box's short side; `drift` slides the clouds sideways (the motion parameter).

const { f1, partOptions } = require("../layout-kit.cjs");

const params = {
  amount: { min: 0, max: 1, default: 0.6 },     // brightness of the clouds
  cover: { min: 0.05, max: 0.95, default: 0.5 }, // share of the box the clouds reach
  scale: { min: 0.05, max: 2, default: 0.45 },
  tear: { min: 0, max: 1, default: 0.3 },
  drift: { min: -4, max: 4, default: 0 },
  blur: { min: 0, max: 30, default: 4 },         // px across; the blur down the streaks is five times this
};

function draw(d, box, opts = {}) {
  const o = partOptions("haze", params, opts);
  if (o.amount <= 0) return o;
  const role = opts.role || "mark";
  if (!d.pal[role]) throw Object.assign(new Error(`haze: palette role ${role} is not declared`), { code: "OPTION_VALUE_INVALID" });
  const [bx, by, bw, bh] = box;
  const S = Math.min(bw, bh);
  const seed = Math.abs(Math.round(opts.seed ?? 1)) % 9973;
  const id = `haze-${d.m.id.replace(/[^a-z0-9]+/gi, "-")}`;
  const f = 1 / (o.scale * S);
  const full = `x="${f1(bx)}" y="${f1(by)}" width="${f1(bw)}" height="${f1(bh)}"`;
  // noise sits near 0.5 with a small spread: a slope of 7 around the cover level makes soft-edged patches
  const cut = (0.5 + (0.5 - o.cover) * 0.36) * 7;
  d.def(`<filter id="${id}" ${full} filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">`
    + `<feTurbulence type="fractalNoise" baseFrequency="${(f * 0.8).toFixed(5)} ${f.toFixed(5)}" numOctaves="4" seed="${seed}" result="cloud"/>`
    + `<feOffset in="cloud" dx="${f1(o.drift * S)}" result="moved"/>`
    // columns change fast across and slowly down, so each column slides by its own amount
    + `<feTurbulence type="fractalNoise" baseFrequency="${(16 / S).toFixed(5)} ${(0.3 / S).toFixed(5)}" numOctaves="2" seed="${seed + 5}" result="columns"/>`
    + '<feColorMatrix in="columns" type="matrix" values="1 0 0 0 0 0 0 0 0 0.5 0 0 0 0 0.5 0 0 0 0 1" result="slide"/>'
    + `<feDisplacementMap in="${o.drift ? "moved" : "cloud"}" in2="slide" scale="${f1(o.tear * S)}" xChannelSelector="G" yChannelSelector="R" result="torn"/>`
    + `<feColorMatrix in="torn" type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 7 0 0 0 ${(-cut).toFixed(3)}" result="mask"/>`
    + `<feGaussianBlur in="mask" stdDeviation="${f1(o.blur)} ${f1(o.blur * 5)}" result="soft"/>`
    + '<feComposite in="SourceGraphic" in2="soft" operator="in"/></filter>');
  d.raw(`<rect ${full} fill="${d.pal[role]}" opacity="${o.amount.toFixed(2)}" filter="url(#${id})" data-role="${role}" data-part="haze"/>`);
  return o;
}

module.exports = { params, draw };
