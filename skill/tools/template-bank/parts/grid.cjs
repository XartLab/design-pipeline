"use strict";

// A square line grid over a box (rows, columns or both, at one pitch), small crosses on its
// intersections, and an optional fine dot grid drawn as a pattern. Lines pass through the box centre,
// so the grid sits symmetric at any size. Pitch, weights and sizes are canvas pixels; `offset` pans
// the grid (it wraps at the pitch).

const { f1, partOptions } = require("../layout-kit.cjs");

const params = {
  pitch: { min: 4, max: 4000, default: 300 },
  weight: { min: 0.2, max: 12, default: 2 },
  cross: { min: 0, max: 200, default: 0 },      // half-length of an intersection cross, px; 0 = none
  crossWeight: { min: 0.2, max: 16, default: 3 },
  opacity: { min: 0, max: 1, default: 1 },
  dotPitch: { min: 0, max: 400, default: 0 },   // fine dot grid; 0 = none
  dotSize: { min: 0.5, max: 12, default: 2 },
  dotOpacity: { min: 0, max: 1, default: 0.5 },
};

const wrap = (value, pitch) => ((value % pitch) + pitch) % pitch;

function draw(d, box, opts = {}) {
  const o = partOptions("grid", params, opts);
  const [bx, by, bw, bh] = box;
  const role = opts.role || "grid";
  const offset = [(opts.offset || [0, 0])[0] + bw / 2, (opts.offset || [0, 0])[1] + bh / 2];
  for (const r of [role, opts.dotRole || role]) if (!d.pal[r]) throw Object.assign(new Error(`grid: palette role ${r} is not declared`), { code: "OPTION_VALUE_INVALID" });
  const out = { columns: [], rows: [] };
  if (o.dotPitch > 0 && o.dotOpacity > 0) {
    const id = `dots-${d.m.id.replace(/[^a-z0-9]+/gi, "-")}-${Math.round(o.dotPitch * 10)}`;
    const p = o.dotPitch; const s = o.dotSize;
    d.def(`<pattern id="${id}" width="${f1(p)}" height="${f1(p)}" patternUnits="userSpaceOnUse" patternTransform="translate(${f1(bx + wrap(offset[0], p))} ${f1(by + wrap(offset[1], p))})"><rect x="${f1(-s / 2)}" y="${f1(-s / 2)}" width="${f1(s)}" height="${f1(s)}" fill="${d.pal[opts.dotRole || role]}"/><rect x="${f1(p - s / 2)}" y="${f1(-s / 2)}" width="${f1(s)}" height="${f1(s)}" fill="${d.pal[opts.dotRole || role]}"/><rect x="${f1(-s / 2)}" y="${f1(p - s / 2)}" width="${f1(s)}" height="${f1(s)}" fill="${d.pal[opts.dotRole || role]}"/><rect x="${f1(p - s / 2)}" y="${f1(p - s / 2)}" width="${f1(s)}" height="${f1(s)}" fill="${d.pal[opts.dotRole || role]}"/></pattern>`);
    d.raw(`<rect x="${f1(bx)}" y="${f1(by)}" width="${f1(bw)}" height="${f1(bh)}" fill="url(#${id})" opacity="${o.dotOpacity.toFixed(2)}" data-part="dot-grid"/>`);
  }
  const columns = opts.columns !== false; const rows = opts.rows !== false;
  if (o.opacity <= 0 || (!columns && !rows)) return out;
  const segs = [];
  if (columns) for (let x = bx + wrap(offset[0], o.pitch); x <= bx + bw + 1e-6; x += o.pitch) { out.columns.push(x); segs.push(`M${f1(x)} ${f1(by)}V${f1(by + bh)}`); }
  if (rows) for (let y = by + wrap(offset[1], o.pitch); y <= by + bh + 1e-6; y += o.pitch) { out.rows.push(y); segs.push(`M${f1(bx)} ${f1(y)}H${f1(bx + bw)}`); }
  const alpha = o.opacity < 1 ? ` stroke-opacity="${o.opacity.toFixed(2)}"` : "";
  if (segs.length) d.raw(`<path d="${segs.join("")}" fill="none" stroke="${d.pal[role]}" stroke-width="${f1(o.weight)}"${alpha} data-role="${role}" data-part="grid"/>`);
  if (o.cross > 0 && columns && rows) {
    const c = o.cross;
    const marks = out.columns.flatMap((x) => out.rows.map((y) => `M${f1(x - c)} ${f1(y)}H${f1(x + c)}M${f1(x)} ${f1(y - c)}V${f1(y + c)}`));
    if (marks.length) d.raw(`<path d="${marks.join("")}" fill="none" stroke="${d.pal[role]}" stroke-width="${f1(o.crossWeight)}"${alpha} data-role="${role}" data-part="grid-cross"/>`);
  }
  return out;
}

module.exports = { params, draw };
