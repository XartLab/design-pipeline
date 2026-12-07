"use strict";

// The filmed-screen finish over a group of drawn layers: every line spreads a little light around it
// (diffusion, as a lens does), bright strokes bloom, edges soften, red and blue separate sideways, then
// scan lines, dust and a vignette sit on top. draw(d, box, opts, layers)
// calls layers() inside the finished group, so everything it draws gets the finish. `amount`
// scales every effect together (0 = the clean vector drawing, 1 = as measured on the filmed screen).
// Lengths are canvas pixels at a 1080 short side; `unit` is short side / 1080.

const { f1, partOptions } = require("../layout-kit.cjs");

const params = {
  amount: { min: 0, max: 1, default: 1 },
  unit: { min: 0.05, max: 8, default: 1 },
  bloom: { min: 0, max: 2, default: 0.3 },        // strength of the wide halo around bright strokes
  bloomRadius: { min: 1, max: 80, default: 8 },  // blur of the wide halo, px
  soften: { min: 0, max: 6, default: 0.8 },       // blur of every edge, px
  diffusion: { min: 0, max: 4, default: 0.6 },    // light every line spreads around itself
  diffusionRadius: { min: 0.5, max: 40, default: 5 }, // blur of that spread, px
  fringe: { min: 0, max: 12, default: 1.1 },      // sideways split of red and blue, px
  scan: { min: 0, max: 1, default: 0.11 },        // darkness of the scan lines
  scanPitch: { min: 2, max: 80, default: 11 },    // px between scan lines
  contrast: { min: 0, max: 1, default: 0.3 },     // pulls dark ground down and lines up, about a dark pivot
  vignette: { min: 0, max: 1, default: 0.6 },    // darkness of the corners
  dust: { min: 0, max: 1, default: 0.085 },        // brightness of the dust patches and grain
};

const key = (d) => d.m.id.replace(/[^a-z0-9]+/gi, "-");

function open(d, box, opts = {}) {
  const o = partOptions("finish", params, opts);
  const a = o.amount;
  if (a <= 0) { d.raw('<g data-part="finish">'); return o; }
  const [bx, by, bw, bh] = box;
  const u = o.unit;
  const id = `finish-${key(d)}`;
  const region = `x="${f1(bx)}" y="${f1(by)}" width="${f1(bw)}" height="${f1(bh)}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"`;
  const one = (row) => `<feColorMatrix in="s" type="matrix" values="${row === 0 ? "1 0 0 0 0" : "0 0 0 0 0"} ${row === 1 ? "0 1 0 0 0" : "0 0 0 0 0"} ${row === 2 ? "0 0 1 0 0" : "0 0 0 0 0"} 0 0 0 1 0"`;
  const shift = o.fringe * a * u;
  // Only strokes brighter than the grid survive the threshold, so the ground and the contours stay flat.
  const bright = '<feComponentTransfer in="c" result="hi"><feFuncR type="linear" slope="2.2" intercept="-1"/><feFuncG type="linear" slope="2.2" intercept="-1"/><feFuncB type="linear" slope="2.2" intercept="-1"/></feComponentTransfer><feColorMatrix in="hi" type="matrix" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0.4 0.5 0.1 0 0" result="hl"/>';
  const halo = (name, radius, gain) => `<feGaussianBlur in="hl" stdDeviation="${f1(radius)}" result="${name}b"/><feColorMatrix in="${name}b" type="matrix" values="${gain} 0 0 0 0 0 ${gain} 0 0 0 0 0 ${gain} 0 0 0 0 0 ${gain} 0" result="${name}"/>`;
  d.def(`<filter id="${id}" ${region}>`
    + `<feGaussianBlur in="SourceGraphic" stdDeviation="${(o.soften * a * u).toFixed(2)}" result="s"/>`
    + `${one(0)} result="r"/><feOffset in="r" dx="${(-shift).toFixed(2)}" result="ro"/>${one(1)} result="g"/>${one(2)} result="b"/><feOffset in="b" dx="${shift.toFixed(2)}" result="bo"/>`
    // screen adds the three single-channel copies and keeps the union of their alphas
    + '<feBlend in="ro" in2="g" mode="screen" result="rg"/><feBlend in="rg" in2="bo" mode="screen" result="c"/>'
    + bright
    + halo("wide", o.bloomRadius * u, (o.bloom * a).toFixed(2))
    + halo("tight", Math.max(0.5, 0.2 * o.bloomRadius * u), (0.6 * o.bloom * a).toFixed(2))
    // diffusion: what is brighter than the ground spreads a soft light around itself
    + '<feComponentTransfer in="c" result="dh"><feFuncR type="linear" slope="1.3" intercept="-0.17"/><feFuncG type="linear" slope="1.3" intercept="-0.17"/><feFuncB type="linear" slope="1.3" intercept="-0.17"/></feComponentTransfer><feColorMatrix in="dh" type="matrix" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 1.2 1.5 0.3 0 0" result="dl"/>'
    + `<feGaussianBlur in="dl" stdDeviation="${f1(o.diffusionRadius * u)}" result="db"/><feComposite in="db" in2="c" operator="arithmetic" k2="${(o.diffusion * a).toFixed(2)}" k3="1" result="cd"/>`
    + '<feComposite in="wide" in2="cd" operator="arithmetic" k2="1" k3="1" result="w"/><feComposite in="tight" in2="w" operator="arithmetic" k2="1" k3="1" result="lit"/>'
    // contrast about a pivot a little above the ground tone: the ground sinks, the lines rise
    + `<feComponentTransfer in="lit">${["R", "G", "B"].map((ch) => `<feFunc${ch} type="linear" slope="${(1 + o.contrast * a).toFixed(3)}" intercept="${(-0.15 * o.contrast * a).toFixed(4)}"/>`).join("")}</feComponentTransfer>`
    + "</filter>");
  d.raw(`<g data-part="finish" filter="url(#${id})">`);
  return o;
}

function close(d, box, opts = {}) {
  const o = partOptions("finish", params, opts);
  d.raw("</g>");
  const a = o.amount;
  if (a <= 0) return o;
  const [bx, by, bw, bh] = box;
  const u = o.unit;
  const id = key(d);
  const seed = Math.abs(Math.round(opts.seed ?? 1)) % 9973;
  const full = `x="${f1(bx)}" y="${f1(by)}" width="${f1(bw)}" height="${f1(bh)}"`;
  if (o.dust > 0) {
    // sparse soft patches (low frequency, hard threshold) broken up by a fine grain
    const f0 = (0.009 / u).toFixed(5); const f1n = (0.55 / u).toFixed(3);
    d.def(`<filter id="dust-${id}" ${full} filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">`
      + `<feTurbulence type="fractalNoise" baseFrequency="${f0}" numOctaves="3" seed="${seed}" result="low"/>`
      + '<feColorMatrix in="low" type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 14 0 0 0 -9.1" result="patch"/>'
      + `<feTurbulence type="fractalNoise" baseFrequency="${f1n}" numOctaves="2" seed="${seed + 17}" result="fine"/>`
      + '<feColorMatrix in="fine" type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 3.2 0 0 -1.25" result="grain"/>'
      + '<feComposite in="grain" in2="patch" operator="in" result="grit"/>'
      + '<feColorMatrix in="grain" type="matrix" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 0.05 0" result="haze"/>'
      + '<feMerge><feMergeNode in="haze"/><feMergeNode in="grit"/></feMerge></filter>');
    d.raw(`<rect ${full} fill="#FFFFFF" opacity="${(o.dust * a).toFixed(3)}" filter="url(#dust-${id})" data-part="finish-dust"/>`);
  }
  if (o.scan > 0) {
    const pitch = o.scanPitch * u;
    const rows = [];
    for (let y = by + pitch / 2; y < by + bh; y += pitch) rows.push(`M${f1(bx)} ${f1(y)}H${f1(bx + bw)}`);
    d.raw(`<path d="${rows.join("")}" fill="none" stroke="#000000" stroke-width="${f1(pitch * 0.42)}" stroke-opacity="${(o.scan * a).toFixed(3)}" data-part="finish-scan"/>`);
  }
  if (o.vignette > 0) {
    const r = Math.hypot(bw, bh) / 2;
    d.def(`<radialGradient id="vignette-${id}" gradientUnits="userSpaceOnUse" cx="${f1(bx + bw / 2)}" cy="${f1(by + bh / 2)}" r="${f1(r)}"><stop offset="0.5" stop-color="#000000" stop-opacity="0"/><stop offset="0.82" stop-color="#000000" stop-opacity="${(0.36 * o.vignette * a).toFixed(3)}"/><stop offset="1" stop-color="#000000" stop-opacity="${(o.vignette * a).toFixed(3)}"/></radialGradient>`);
    d.raw(`<rect ${full} fill="url(#vignette-${id})" data-part="finish-vignette"/>`);
  }
  return o;
}

function draw(d, box, opts, layers) {
  const o = open(d, box, opts);
  if (layers) layers();
  close(d, box, opts);
  return o;
}

module.exports = { params, draw };
