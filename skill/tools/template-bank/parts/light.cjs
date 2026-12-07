"use strict";

// Lights over a dark ground: everything drawn before this part is shaded down to `ambient`, each
// light opens a soft hole in that shade so the lines under it come back to full brightness, and a
// faint pool of the light's own colour lifts the ground around it. Draw the ground first, then this
// part, then the things that emit (rings, lit markers), so the emitters themselves stay unshaded.
// opts.lights: [{ x, y, r, ry (defaults to r; shorter for a light lying on a tilted plane),
// strength 0..1, role (palette role of the pool) }]. `amount` scales the shade and the pools together,
// so a pulse or a power-on is one parameter per frame.

const { f1, partOptions } = require("../layout-kit.cjs");

const params = {
  amount: { min: 0, max: 1, default: 1 },
  ambient: { min: 0, max: 1, default: 0.5 },   // brightness the unlit ground keeps (1 = no shade)
  pool: { min: 0, max: 1, default: 0.24 },     // opacity of the colour pool at a light's centre
  poolReach: { min: 0.05, max: 2, default: 0.62 }, // pool radius over the light's radius
};

const key = (d) => d.m.id.replace(/[^a-z0-9]+/gi, "-");

function draw(d, box, opts = {}) {
  const o = partOptions("light", params, opts);
  const lights = (opts.lights || []).filter((l) => l.r > 0 && (l.strength ?? 1) > 0);
  if (o.amount <= 0 || !lights.length) return { lights: 0 };
  const shadeRole = opts.shadeRole || "ink";
  for (const role of [shadeRole, ...lights.map((l) => l.role)]) if (!d.pal[role]) throw Object.assign(new Error(`light: palette role ${role} is not declared`), { code: "OPTION_VALUE_INVALID" });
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
  const shade = (1 - o.ambient) * o.amount;
  if (shade > 0) {
    const holes = lights.map((l) => {
      const k = Math.min(1, l.strength ?? 1);
      return shape(l, l.r, l.ry ?? l.r, gradient(`hole${Math.round(k * 100)}`, [[0, "#000000", k], [0.35, "#000000", 0.62 * k], [1, "#000000", 0]]));
    }).join("");
    d.def(`<mask id="shade-${id}" maskUnits="userSpaceOnUse" ${full}><rect ${full} fill="#FFFFFF"/>${holes}</mask>`);
    d.raw(`<rect ${full} fill="${d.pal[shadeRole]}" opacity="${shade.toFixed(3)}" mask="url(#shade-${id})" data-part="light-shade"/>`);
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
