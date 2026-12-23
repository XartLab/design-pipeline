"use strict";

// A terrain under the camera of camera.cjs, built from the seeded height field of
// parts/contours.cjs: low ground stays nearly level, high ground rises into massifs with creased
// flanks, and an optional channel keeps a valley open (the caller gives its course). surface()
// samples the land once and answers how high a plane point stands, where it lands on screen and
// whether the land in front hides it, so every part drawn on the same surface describes one terrain.
//
// shade() draws the ground lit from one side: the ground colour where the light falls, sinking
// towards the shadow colour on slopes turned away, as a white relief model reads. The shading is a
// small greyscale raster, its bytes fixed by the parameters alone, used as the mask of the ground
// colour over the shadow colour. strata() draws the land's level lines through the same camera: they
// bunch on steep ground and leave level ground clean, which is the fine creasing of such a model.
// Lengths are canvas pixels in the plane.

const { f1, partOptions } = require("../layout-kit.cjs");
const { heightField, trace, simplify } = require("./contours.cjs");
const camera = require("../camera.cjs");

const params = {
  relief: { min: 0, max: 0.8, default: 0.16 },      // height of the high ground over the low, share of the short side
  scale: { min: 0.05, max: 3, default: 0.6 },        // size of a massif, share of the short side
  roughness: { min: 0.2, max: 0.8, default: 0.5 },   // small-scale detail kept per octave
  warp: { min: 0, max: 2, default: 0.35 },
  crags: { min: 0, max: 1, default: 0.5 },           // creased detail on the flanks of the high ground
  valley: { min: 0, max: 3, default: 1 },            // how firmly the channel keeps the ground low
  shade: { min: 0, max: 1, default: 1 },             // strength of the shading
  level: { min: 0.3, max: 1, default: 0.79 },        // share of the ground colour that level ground shows
  ambient: { min: 0, max: 1, default: 0.78 },        // share of level ground's light left where the light only grazes a slope
  azimuth: { min: 0, max: 360, default: 225 },       // where the light comes from in the plane, degrees, y down
  elevation: { min: 5, max: 85, default: 40 },       // height of the light over the plane, degrees
  detail: { min: 64, max: 960, default: 480, integer: true }, // long side of the shading raster, px
  strata: { min: 0, max: 200, default: 0, integer: true },    // level lines across the relief; 0 = none
  strataWeight: { min: 0.2, max: 6, default: 1 },    // their width, px
  strataOpacity: { min: 0, max: 1, default: 0.22 },
  bleed: { min: 0, max: 64, default: 0 },            // px past the box that draw() paints the ground
};

const GRID = 420; // samples of the height field along the longer side of the ground in view
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

// The ground in view: where the lines of sight through the box meet the plane, capped at a distance.
function groundBounds(P, box, lift) {
  const [bx, by, bw, bh] = box;
  const cap = 6 * Math.max(bw, bh);
  let u0 = Infinity; let v0 = Infinity; let u1 = -Infinity; let v1 = -Infinity;
  for (let j = 0; j <= 8; j += 1) for (let i = 0; i <= 8; i += 1) {
    const { origin, dir } = P.ray(bx + (bw * i) / 8, by + (bh * j) / 8);
    for (const z of [0, lift]) {
      const t = dir[2] < -1e-9 ? (z - origin[2]) / dir[2] : Infinity;
      let u = origin[0] + dir[0] * t; let v = origin[1] + dir[1] * t;
      if (!(t > 0) || !Number.isFinite(t) || Math.hypot(u, v) > cap) {
        const h = Math.hypot(dir[0], dir[1]) || 1; // above the horizon or too far: stop at the cap
        u = (dir[0] / h) * cap; v = (dir[1] / h) * cap;
      }
      if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v;
    }
  }
  const pad = 0.04 * Math.max(u1 - u0, v1 - v0) + 2;
  return [u0 - pad, v0 - pad, u1 + pad, v1 + pad];
}

// opts: { seed, short, channel: (u, v) => 0..1 or absent, sample: true to sample the land with no relief }
function surface(P, box, opts = {}) {
  const o = partOptions("terrain", params, opts);
  const short = opts.short ?? Math.min(box[2], box[3]);
  const top = o.relief * short; // height of the highest ground, px
  const channel = opts.channel || null;
  if (!(o.relief > 0) && !opts.sample) {
    return { flat: true, bounds: groundBounds(P, box, 0), height: () => 0, z: () => 0, visible: () => true, point: (u, v) => P.point([u, v, 0]), hit: () => null, cell: 1, P };
  }
  const [u0, v0, u1, v1] = groundBounds(P, box, top * 1.2);
  const cs = Math.max(u1 - u0, v1 - v0) / GRID;
  const nx = Math.ceil((u1 - u0) / cs) + 1; const ny = Math.ceil((v1 - v0) / cs) + 1;
  const seed = opts.seed ?? 1;
  const base = heightField({ seed, scale: o.scale, short, octaves: 3, roughness: o.roughness, warp: o.warp, stretch: 1, angle: 0, offset: [0, 0] });
  const fine = heightField({ seed: seed + 211, scale: o.scale / 3.4, short, octaves: 4, roughness: o.roughness, warp: 0.2, stretch: 1, angle: 0, offset: [0, 0] });
  const finer = heightField({ seed: seed + 467, scale: o.scale / 9, short, octaves: 3, roughness: o.roughness, warp: 0, stretch: 1, angle: 0, offset: [0, 0] });
  const Hn = new Float32Array(nx * ny); const Z = new Float32Array(nx * ny);
  let zlo = Infinity; let zhi = -Infinity;
  for (let j = 0; j < ny; j += 1) for (let i = 0; i < nx; i += 1) {
    const u = u0 + i * cs; const v = v0 + j * cs;
    const b = 2.2 * base(u, v); // about -1..1
    const c = channel ? channel(u, v) : 0;
    const land = smooth((b + 0.3 - 1.4 * o.valley * c) / 0.8); // 0 on low ground, 1 on the high ground
    const f = 2.2 * fine(u, v);
    // ridged detail at two sizes: sharp crests with gullies between them, only where the land has risen
    const crease = 0.42 * (0.5 - Math.abs(f)) + (land > 0 ? 0.16 * (0.5 - Math.abs(2.2 * finer(u, v))) : 0);
    const h = land * (0.45 + 0.3 * Math.min(1, Math.max(0, (b + 1) / 2)) + o.crags * crease * land) + (0.02 * f + 0.04 * b) * (1 - land); // low ground rolls gently
    Hn[j * nx + i] = h; Z[j * nx + i] = top * h;
    if (top * h < zlo) zlo = top * h; if (top * h > zhi) zhi = top * h;
  }
  const lookup = (grid) => (u, v) => {
    let x = (u - u0) / cs; let y = (v - v0) / cs;
    x = x < 0 ? 0 : x > nx - 1.001 ? nx - 1.001 : x; y = y < 0 ? 0 : y > ny - 1.001 ? ny - 1.001 : y;
    const i = Math.floor(x); const j = Math.floor(y); const fx = x - i; const fy = y - j; const k = j * nx + i;
    return (grid[k] * (1 - fx) + grid[k + 1] * fx) * (1 - fy) + (grid[k + nx] * (1 - fx) + grid[k + nx + 1] * fx) * fy;
  };
  const z = lookup(Z); const height = lookup(Hn);
  // First point where a line of sight meets the land: t along the ray, or null when it never does.
  const hit = ({ origin, dir }) => {
    if (!(dir[2] < -1e-9)) return null;
    if (zhi - zlo < 1e-9) return (zlo - origin[2]) / dir[2];
    const len = Math.hypot(dir[0], dir[1], dir[2]);
    let t = Math.max(0, (zhi - origin[2]) / dir[2]);
    const end = (zlo - origin[2]) / dir[2];
    let dt = cs / len;
    if ((end - t) / dt > 700) dt = (end - t) / 700;
    let above = t;
    for (; t <= end + dt; t += dt) {
      if (origin[2] + dir[2] * t <= z(origin[0] + dir[0] * t, origin[1] + dir[1] * t)) {
        let lo = above; let hi = t;
        for (let k = 0; k < 6; k += 1) { const m = (lo + hi) / 2; if (origin[2] + dir[2] * m <= z(origin[0] + dir[0] * m, origin[1] + dir[1] * m)) hi = m; else lo = m; }
        return hi;
      }
      above = t;
    }
    return end;
  };
  const point = (u, v) => P.point([u, v, z(u, v)]);
  // Whether the land in front leaves the surface point over (u, v) in sight.
  const visible = (u, v) => {
    const s = point(u, v);
    if (!s) return false;
    const ray = P.ray(s[0], s[1]);
    const d2 = ray.dir[0] ** 2 + ray.dir[1] ** 2 + ray.dir[2] ** 2;
    const tp = ((u - ray.origin[0]) * ray.dir[0] + (v - ray.origin[1]) * ray.dir[1] + (z(u, v) - ray.origin[2]) * ray.dir[2]) / d2;
    const th = hit(ray);
    return th === null || th >= tp - (2.5 * cs) / Math.sqrt(d2);
  };
  return { flat: false, bounds: [u0, v0, u1, v1], grid: { Z, nx, ny, cs, u0, v0, zlo, zhi }, height, z, hit, point, visible, cell: cs, P };
}

const CRC = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n += 1) { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return t; })();
const crc32 = (buf) => { let c = -1; for (let i = 0; i < buf.length; i += 1) c = CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8); return (c ^ -1) >>> 0; };

// An 8-bit greyscale PNG with the pixel bytes stored as they are (no compressor in the way, so the
// same pixels are the same file on every machine).
function grayPng(width, height, pixels) {
  const raw = Buffer.alloc((width + 1) * height);
  for (let y = 0; y < height; y += 1) Buffer.from(pixels.buffer, pixels.byteOffset + y * width, width).copy(raw, y * (width + 1) + 1);
  const blocks = [Buffer.from([0x78, 0x01])];
  for (let at = 0; at < raw.length; at += 65535) {
    const part = raw.subarray(at, Math.min(raw.length, at + 65535));
    const head = Buffer.alloc(5);
    head[0] = at + 65535 >= raw.length ? 1 : 0; head.writeUInt16LE(part.length, 1); head.writeUInt16LE(~part.length & 0xffff, 3);
    blocks.push(head, part);
  }
  let a = 1; let b = 0;
  for (let i = 0; i < raw.length; i += 1) { a = (a + raw[i]) % 65521; b = (b + a) % 65521; }
  const adler = Buffer.alloc(4); adler.writeUInt32BE(((b << 16) | a) >>> 0);
  blocks.push(adler);
  const chunk = (type, body) => {
    const typed = Buffer.concat([Buffer.from(type, "latin1"), body]);
    const out = Buffer.alloc(8 + typed.length);
    out.writeUInt32BE(body.length, 0); typed.copy(out, 4); out.writeUInt32BE(crc32(typed), 4 + typed.length);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4); header[8] = 8; // bit depth 8, colour type 0
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", header), chunk("IDAT", Buffer.concat(blocks)), chunk("IEND", Buffer.alloc(0))]);
}

// The share of the ground colour at every raster pixel, row by row.
function illumination(S, box, width, height, o) {
  const [bx, by, bw, bh] = box;
  const { P } = S;
  const az = (o.azimuth * Math.PI) / 180; const el = (o.elevation * Math.PI) / 180;
  const L = [Math.cos(az) * Math.cos(el), Math.sin(az) * Math.cos(el), Math.sin(el)];
  const out = new Uint8Array(width * height);
  const h = S.cell;
  for (let j = 0; j < height; j += 1) for (let i = 0; i < width; i += 1) {
    const ray = P.ray(bx + ((i + 0.5) * bw) / width, by + ((j + 0.5) * bh) / height);
    const t = S.hit(ray);
    let lit = o.level;
    if (t !== null) {
      const u = ray.origin[0] + ray.dir[0] * t; const v = ray.origin[1] + ray.dir[1] * t;
      const gx = (S.z(u + h, v) - S.z(u - h, v)) / (2 * h); const gy = (S.z(u, v + h) - S.z(u, v - h)) / (2 * h);
      // 1 on level ground, 0 where the light grazes the slope, below 0 on slopes turned away from it
      const facing = Math.max(-0.5, (-gx * L[0] - gy * L[1] + L[2]) / Math.hypot(gx, gy, 1) / L[2]);
      // a slope facing the light rises a little over level ground; one turned away sinks to the ambient share
      lit = Math.min(1, o.level * (o.ambient + (1 - o.ambient) * Math.min(facing, 1.12)));
    }
    out[j * width + i] = Math.round(255 * (1 - o.shade * (1 - lit)));
  }
  return out;
}

// Draw the lit ground over the box. opts: the options surface() took, plus role (ground) and shadow.
function shade(d, box, S, opts = {}) {
  const o = partOptions("terrain", params, opts);
  const role = opts.role || "white"; const shadow = opts.shadow || "ink";
  for (const name of [role, shadow]) if (!d.pal[name]) throw Object.assign(new Error(`terrain: palette role ${name} is not declared`), { code: "OPTION_VALUE_INVALID" });
  const [bx, by, bw, bh] = box;
  const full = `x="${f1(bx)}" y="${f1(by)}" width="${f1(bw)}" height="${f1(bh)}"`;
  if (o.shade <= 0) { d.raw(`<rect ${full} fill="${d.pal[role]}" data-role="${role}" data-part="terrain"/>`); return { raster: null }; }
  d.raw(`<rect ${full} fill="${d.pal[shadow]}" data-role="${shadow}" data-part="terrain-shadow"/>`);
  if (S.flat) { d.raw(`<rect ${full} fill="${d.pal[role]}" fill-opacity="${(1 - o.shade * (1 - o.level)).toFixed(3)}" data-role="${role}" data-part="terrain"/>`); return { raster: null }; }
  const scale = o.detail / Math.max(bw, bh);
  const width = Math.max(2, Math.round(bw * scale)); const height = Math.max(2, Math.round(bh * scale));
  const png = grayPng(width, height, illumination(S, box, width, height, o));
  const id = `terrain-${d.m.id.replace(/[^a-z0-9]+/gi, "-")}`;
  d.def(`<mask id="${id}" maskUnits="userSpaceOnUse" ${full}><image href="data:image/png;base64,${png.toString("base64")}" ${full} preserveAspectRatio="none"/></mask>`);
  d.raw(`<rect ${full} fill="${d.pal[role]}" mask="url(#${id})" data-role="${role}" data-part="terrain"/>`);
  return { raster: [width, height] };
}

// Path data for a polyline in relative steps of a tenth of a pixel (about half the bytes of absolute
// points); each step is measured from the rounded point before it, so the rounding never adds up.
function relative(points) {
  const tenth = (v) => Math.round(v * 10);
  const num = (n) => { const s = String(Math.abs(n) / 10); return (n < 0 ? "-" : "") + (s.startsWith("0.") ? s.slice(1) : s); };
  let x = tenth(points[0][0]); let y = tenth(points[0][1]);
  let out = `M${num(x)} ${num(y)}l`;
  for (let k = 1; k < points.length; k += 1) {
    const nx = tenth(points[k][0]); const ny = tenth(points[k][1]);
    const dy = num(ny - y);
    out += `${k > 1 ? " " : ""}${num(nx - x)}${dy.startsWith("-") ? "" : " "}${dy}`;
    x = nx; y = ny;
  }
  return out;
}

// Level lines of the land, through the camera, with the parts a ridge hides left out.
function strata(d, box, S, opts = {}) {
  const o = partOptions("terrain", params, opts);
  const role = opts.lineRole || "ink";
  if (!d.pal[role]) throw Object.assign(new Error(`terrain: palette role ${role} is not declared`), { code: "OPTION_VALUE_INVALID" });
  if (S.flat || o.strata <= 0 || o.strataOpacity <= 0) return { lines: 0 };
  const { Z, nx, ny, cs, u0, v0, zlo, zhi } = S.grid;
  const [bx, by, bw, bh] = box;
  const data = [];
  let count = 0;
  for (let k = 0; k < o.strata; k += 1) {
    // the lowest tenth is left clean: level ground carries no creases
    const level = zlo + (0.1 + (0.9 * (k + 0.5)) / o.strata) * (zhi - zlo);
    for (const { line } of trace(Z, nx, ny, cs, u0, v0, level)) {
      let run = [];
      const flush = () => {
        const kept = run.length > 1 ? simplify(run, 0.9) : run;
        if (kept.length > 1) { data.push(relative(kept)); count += 1; }
        run = [];
      };
      for (const [u, v] of line) {
        const s = S.P.point([u, v, level]);
        if (!s || s[0] < bx - 40 || s[0] > bx + bw + 40 || s[1] < by - 40 || s[1] > by + bh + 40 || !S.visible(u, v)) { flush(); continue; }
        run.push(s);
      }
      flush();
    }
  }
  if (data.length) d.raw(`<path d="${data.join("")}" fill="none" stroke="${d.pal[role]}" stroke-width="${f1(o.strataWeight)}" stroke-opacity="${o.strataOpacity.toFixed(2)}" stroke-linejoin="round" data-role="${role}" data-part="strata"/>`);
  return { lines: count };
}

// Draw the lit land and its level lines over the box, and return the surface they stand on so other
// parts can be laid on it. opts.surface is a surface() already sampled for this box; without one,
// opts.tilt and opts.fov place the camera over the middle of the box. opts.bleed paints the ground
// that far past the box, for a finish that pulls colour in from outside.
function draw(d, box, opts = {}) {
  const o = partOptions("terrain", params, opts);
  const [bx, by, bw, bh] = box;
  const S = opts.surface || surface(camera.projector({ cx: bx + bw / 2, cy: by + bh / 2, tilt: opts.tilt ?? 0, fov: opts.fov ?? 0, box }), box, opts);
  shade(d, [bx - o.bleed, by - o.bleed, bw + 2 * o.bleed, bh + 2 * o.bleed], S, opts);
  strata(d, box, S, opts);
  return { surface: S };
}

module.exports = { params, draw, surface, shade, strata, grayPng };
