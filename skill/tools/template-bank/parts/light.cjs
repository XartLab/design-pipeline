"use strict";

// Lights over a dark ground: everything drawn before this part is shaded towards black, down to
// `ambient` of its brightness, each light opens a wide soft hole in that shade so the lines under it
// come back to full brightness, and a faint pool of the light's own colour lifts the ground around it.
// `mottle` lays slow uneven patches over the ground, darker and a little lighter, as an unevenly lit
// screen has; it needs no light. Draw the ground first, then this part, then the things that emit, so
// the emitters stay unshaded and unmottled.
// opts.lights: [{ x, y, r, ry (defaults to r; shorter for a light lying on a tilted plane),
// strength 0..1, role (palette role of the pool) }]. `amount` scales the shade and the pools together,
// so a pulse or a power-on is one parameter per frame.

const { f1, partOptions } = require("../layout-kit.cjs");

const params = {
  amount: { min: 0, max: 1, default: 1 },
  ambient: { min: 0, max: 1, default: 0.75 },  // brightness the unlit ground keeps (1 = no shade)
  pool: { min: 0, max: 1, default: 0.05 },     // opacity of the colour pool at a light's centre
  poolReach: { min: 0.05, max: 2, default: 0.4 }, // pool radius over the light's radius
  mottle: { min: 0, max: 1, default: 0 },      // strength of the uneven dark and light patches
  unit: { min: 0.05, max: 8, default: 1 },     // short side / 1080; sizes the patches
};

const key = (d) => d.m.id.replace(/[^a-z0-9]+/gi, "-");

function draw(d, box, opts = {}) {
  const o = partOptions("light", params, opts);
  const lights = o.amount > 0 ? (opts.lights || []).filter((l) => l.r > 0 && (l.strength ?? 1) > 0) : [];
  for (const role of lights.map((l) => l.role)) if (!d.pal[role]) throw Object.assign(new Error(`light: palette role ${role} is not declared`), { code: "OPTION_VALUE_INVALID" });
  const [bx, by, bw, bh] = box;
  const id = key(d);
  const full = `x="${f1(bx)}" y="${f1(by)}" width="${f1(bw)}" height="${f1(bh)}"`;
  const shape = (l, r, ry, fill, extra = "") => `<ellipse cx="${f1(l.x)}" cy="${f1(l.y)}" rx="${f1(r)}" ry="${f1(ry)}" fill="${fill}"${extra}/>`;
  // one gradient per distinct strength or colour; the bounding-box units stretch it over an ellipse
  const made = new Map();
  const gradient = (name, stops) => {
    if (!made.has(name)) {
      made.set(name, `${name}-${id}`);
      d.def(`<radialGradient id="${name}-${id}" cx="0.5" cy="0.5" r="0.5">${stops.map(([at, colour, alpha]) => `<stop offset="${at}" stop-color="${colour}" stop-opacity="${alpha.toFixed(3)}"/>`).join("")}</radialGradient>`);
    }
    return `url(#${made.get(name)})`;
  };
  const shade = lights.length ? (1 - o.ambient) * o.amount : 0;
  if (shade > 0) {
    const holes = lights.map((l) => {
      const k = Math.min(1, l.strength ?? 1);
      return shape(l, l.r, l.ry ?? l.r, gradient(`hole${Math.round(k * 100)}`, [[0, "#000000", k], [0.3, "#000000", 0.8 * k], [0.65, "#000000", 0.3 * k], [1, "#000000", 0]]));
    }).join("");
    d.def(`<mask id="shade-${id}" maskUnits="userSpaceOnUse" ${full}><rect ${full} fill="#FFFFFF"/>${holes}</mask>`);
    d.raw(`<rect ${full} fill="#000000" opacity="${shade.toFixed(3)}" mask="url(#shade-${id})" data-part="light-shade"/>`);
  }
  if (o.mottle > 0) {
    const seed = Math.abs(Math.round(opts.seed ?? 1)) % 9973;
    const patches = (name, fx, fy, offset, values) => {
      d.def(`<filter id="${name}-${id}" ${full} filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${(fx / o.unit).toFixed(5)} ${(fy / o.unit).toFixed(5)}" numOctaves="3" seed="${seed + offset}"/><feColorMatrix type="matrix" values="${values}"/></filter>`);
      return `filter="url(#${name}-${id})" data-part="light-mottle"`;
    };
    // black whose alpha follows a low-frequency noise, then fainter white patches between
    d.raw(`<rect ${full} fill="#000000" opacity="${o.mottle.toFixed(3)}" ${patches("mottle", 0.0042, 0.0075, 5, "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 5 0 0 0 -2.6")}/>`);
    d.raw(`<rect ${full} fill="#FFFFFF" opacity="${(0.2 * o.mottle).toFixed(3)}" ${patches("lift", 0.0036, 0.0085, 23, "0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 5 0 0 -2.45")}/>`);
  }
  const pool = o.pool * o.amount;
  if (pool > 0) {
    for (const l of lights) {
      const k = Math.min(1, l.strength ?? 1);
      const fill = gradient(`pool-${l.role}-${Math.round(k * 100)}`, [[0, d.pal[l.role], pool * k], [0.5, d.pal[l.role], 0.35 * pool * k], [1, d.pal[l.role], 0]]);
      d.raw(shape(l, l.r * o.poolReach, (l.ry ?? l.r) * o.poolReach, fill, ' data-part="light-pool"'));
    }
  }
  return { lights: lights.length };
}

module.exports = { params, draw };
