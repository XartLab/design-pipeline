"use strict";

// Reads a TrueType-outline font (WOFF1 or plain TTF) and sets text as SVG path data: no <text>, no
// font file needed where the SVG is shown, and the same bytes every time. Only what setting caps and
// digits needs: head, hhea, hmtx, maxp, cmap (formats 4 and 12), loca, glyf (simple and composite),
// OS/2 cap and x heights, and the format-0 kern table when the font has one.

const fs = require("node:fs");
const zlib = require("node:zlib");
const invalid = (message) => Object.assign(new Error(message), { code: "OPTION_VALUE_INVALID" });

function sfnt(buf) {
  const sig = buf.toString("latin1", 0, 4);
  const tables = {};
  if (sig === "wOFF") {
    const n = buf.readUInt16BE(12);
    for (let i = 0; i < n; i += 1) {
      const e = 44 + i * 20;
      const tag = buf.toString("latin1", e, e + 4);
      const off = buf.readUInt32BE(e + 4); const comp = buf.readUInt32BE(e + 8); const orig = buf.readUInt32BE(e + 12);
      const raw = buf.subarray(off, off + comp);
      tables[tag] = comp < orig ? zlib.inflateSync(raw) : raw;
    }
  } else if (buf.readUInt32BE(0) === 0x00010000 || sig === "true") {
    const n = buf.readUInt16BE(4);
    for (let i = 0; i < n; i += 1) {
      const e = 12 + i * 16;
      tables[buf.toString("latin1", e, e + 4)] = buf.subarray(buf.readUInt32BE(e + 8), buf.readUInt32BE(e + 8) + buf.readUInt32BE(e + 12));
    }
  } else {
    throw invalid(`font file is not WOFF or TrueType (starts with ${JSON.stringify(sig)}). Fix: use a .woff or .ttf with TrueType outlines`);
  }
  return tables;
}

function cmap(t) {
  const n = t.readUInt16BE(2);
  let chosen = null;
  for (let i = 0; i < n; i += 1) {
    const platform = t.readUInt16BE(4 + i * 8); const enc = t.readUInt16BE(6 + i * 8); const off = t.readUInt32BE(8 + i * 8);
    const format = t.readUInt16BE(off);
    if ((platform === 3 && enc === 10 && format === 12) || (!chosen && ((platform === 3 && enc === 1) || platform === 0) && (format === 4 || format === 12))) chosen = off;
  }
  if (chosen === null) throw invalid("font has no Unicode cmap of format 4 or 12");
  const map = new Map();
  const format = t.readUInt16BE(chosen);
  if (format === 4) {
    const segs = t.readUInt16BE(chosen + 6) / 2;
    const end = chosen + 14; const start = end + segs * 2 + 2; const delta = start + segs * 2; const range = delta + segs * 2;
    for (let s = 0; s < segs; s += 1) {
      const e = t.readUInt16BE(end + s * 2); const b = t.readUInt16BE(start + s * 2); const dl = t.readInt16BE(delta + s * 2); const ro = t.readUInt16BE(range + s * 2);
      for (let c = b; c <= e && c !== 0xffff; c += 1) {
        let g;
        if (ro === 0) g = (c + dl) & 0xffff;
        else { const at = range + s * 2 + ro + (c - b) * 2; g = t.readUInt16BE(at); if (g !== 0) g = (g + dl) & 0xffff; }
        if (g) map.set(c, g);
      }
    }
  } else {
    const groups = t.readUInt32BE(chosen + 12);
    for (let g = 0; g < groups; g += 1) {
      const at = chosen + 16 + g * 12;
      const b = t.readUInt32BE(at); const e = t.readUInt32BE(at + 4); const id = t.readUInt32BE(at + 8);
      for (let c = b; c <= e; c += 1) map.set(c, id + (c - b));
    }
  }
  return map;
}

function kern(t) {
  const pairs = new Map();
  if (!t) return pairs;
  const version = t.readUInt16BE(0);
  if (version !== 0) return pairs;
  let at = 4;
  for (let i = 0; i < t.readUInt16BE(2); i += 1) {
    const length = t.readUInt16BE(at + 2); const coverage = t.readUInt16BE(at + 4);
    if ((coverage >> 8) === 0 && (coverage & 1)) {
      const n = t.readUInt16BE(at + 6);
      for (let k = 0; k < n; k += 1) pairs.set(t.readUInt16BE(at + 14 + k * 6) * 65536 + t.readUInt16BE(at + 16 + k * 6), t.readInt16BE(at + 18 + k * 6));
    }
    at += length;
  }
  return pairs;
}

// one glyph outline as contours of { x, y, on } points in font units
function outline(font, gid, depth = 0) {
  const { glyf, loca, long } = font;
  const a = long ? loca.readUInt32BE(gid * 4) : loca.readUInt16BE(gid * 2) * 2;
  const b = long ? loca.readUInt32BE(gid * 4 + 4) : loca.readUInt16BE(gid * 2 + 2) * 2;
  if (a === b) return [];
  const g = glyf.subarray(a, b);
  const nc = g.readInt16BE(0);
  if (nc >= 0) {
    const ends = []; for (let i = 0; i < nc; i += 1) ends.push(g.readUInt16BE(10 + i * 2));
    const count = nc ? ends[nc - 1] + 1 : 0;
    let p = 10 + nc * 2; p += 2 + g.readUInt16BE(p);
    const flags = [];
    while (flags.length < count) { const f = g[p]; p += 1; flags.push(f); if (f & 8) { let r = g[p]; p += 1; while (r--) flags.push(f); } }
    const xs = []; const ys = []; let v = 0;
    for (const f of flags) { if (f & 2) { const d = g[p]; p += 1; v += f & 16 ? d : -d; } else if (!(f & 16)) { v += g.readInt16BE(p); p += 2; } xs.push(v); }
    v = 0;
    for (const f of flags) { if (f & 4) { const d = g[p]; p += 1; v += f & 32 ? d : -d; } else if (!(f & 32)) { v += g.readInt16BE(p); p += 2; } ys.push(v); }
    const out = []; let s = 0;
    for (const e of ends) { const c = []; for (let i = s; i <= e; i += 1) c.push({ x: xs[i], y: ys[i], on: !!(flags[i] & 1) }); out.push(c); s = e + 1; }
    return out;
  }
  if (depth > 4) return [];
  const out = []; let p = 10; let more = true;
  while (more) {
    const flag = g.readUInt16BE(p); const sub = g.readUInt16BE(p + 2); p += 4;
    let dx; let dy;
    if (flag & 1) { dx = g.readInt16BE(p); dy = g.readInt16BE(p + 2); p += 4; } else { dx = g.readInt8(p); dy = g.readInt8(p + 1); p += 2; }
    if (!(flag & 2)) { dx = 0; dy = 0; }
    let a11 = 1; let a12 = 0; let a21 = 0; let a22 = 1;
    const f2 = (o) => g.readInt16BE(o) / 16384;
    if (flag & 8) { a11 = f2(p); a22 = a11; p += 2; } else if (flag & 0x40) { a11 = f2(p); a22 = f2(p + 2); p += 4; } else if (flag & 0x80) { a11 = f2(p); a12 = f2(p + 2); a21 = f2(p + 4); a22 = f2(p + 6); p += 8; }
    for (const c of outline(font, sub, depth + 1)) out.push(c.map((q) => ({ x: a11 * q.x + a21 * q.y + dx, y: a12 * q.x + a22 * q.y + dy, on: q.on })));
    more = !!(flag & 0x20);
  }
  return out;
}

function load(file) {
  const t = sfnt(fs.readFileSync(file));
  for (const tag of ["head", "hhea", "hmtx", "maxp", "cmap", "loca", "glyf"]) if (!t[tag]) throw invalid(`${file} has no ${tag} table. Fix: use a font with TrueType outlines`);
  const upem = t.head.readUInt16BE(18);
  const hm = t.hhea.readUInt16BE(34);
  const os2 = t["OS/2"];
  const font = {
    glyf: t.glyf, loca: t.loca, long: t.head.readInt16BE(50) === 1, upem,
    map: cmap(t.cmap), kern: kern(t.kern), hm, hmtx: t.hmtx,
    cap: os2 && os2.length >= 90 && os2.readInt16BE(88) > 0 ? os2.readInt16BE(88) : null,
    xHeight: os2 && os2.length >= 88 && os2.readInt16BE(86) > 0 ? os2.readInt16BE(86) : null,
    cache: new Map(),
  };
  return font;
}

const advance = (font, gid) => font.hmtx.readUInt16BE(Math.min(gid, font.hm - 1) * 4);
const lsb = (font, gid) => (gid < font.hm ? font.hmtx.readInt16BE(gid * 4 + 2) : font.hmtx.readInt16BE(font.hm * 4 + (gid - font.hm) * 2));

// path data of one glyph in font units (y up), quadratic curves kept as Q
function glyph(font, gid) {
  if (font.cache.has(gid)) return font.cache.get(gid);
  const cs = outline(font, gid);
  let minX = Infinity; let maxX = -Infinity; let minY = Infinity; let maxY = -Infinity;
  const cmds = [];
  for (const pts of cs) {
    if (pts.length < 2) continue;
    for (const q of pts) { minX = Math.min(minX, q.x); maxX = Math.max(maxX, q.x); minY = Math.min(minY, q.y); maxY = Math.max(maxY, q.y); }
    // start on an on-curve point; if every point is off-curve, start at the midpoint of the first two
    let start = pts.findIndex((q) => q.on);
    let ring = pts;
    if (start < 0) { const m = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2, on: true }; ring = [m, ...pts.slice(1), pts[0]]; start = 0; }
    ring = ring.slice(start).concat(ring.slice(0, start));
    cmds.push(["M", ring[0].x, ring[0].y]);
    let i = 1;
    while (i <= ring.length) {
      const cur = ring[i % ring.length];
      if (cur.on) { if (i < ring.length) cmds.push(["L", cur.x, cur.y]); i += 1; continue; }
      const nxt = ring[(i + 1) % ring.length];
      if (nxt.on) { cmds.push(["Q", cur.x, cur.y, nxt.x, nxt.y]); i += 2; } else { cmds.push(["Q", cur.x, cur.y, (cur.x + nxt.x) / 2, (cur.y + nxt.y) / 2]); i += 1; }
    }
    cmds.push(["Z"]);
  }
  const g = { cmds, adv: advance(font, gid), xMin: minX, xMax: maxX, yMin: minY, yMax: maxY, empty: !cmds.length };
  font.cache.set(gid, g);
  return g;
}

// Which characters of `text` the font cannot set.
function missing(font, text) { return [...new Set([...text].filter((ch) => ch !== " " && !font.map.has(ch.codePointAt(0))))]; }

// text(font, string, { cap, x, y, track, scaleX, slant, anchor, spaceWidth, kern }) -> { d, width, ink }
//   cap     cap height in px (the font's own cap height is scaled to it)
//   x, y    start point and baseline, px
//   track   extra advance after each glyph, in cap heights
//   scaleX  horizontal stretch of every glyph and advance (1 = as drawn)
//   slant   tan of the shear angle, positive leans right
//   anchor  start | middle | end: x is the left edge, middle or right edge of the ink
// `ink` is the width from the first glyph's left edge to the last glyph's right edge.
function text(font, str, o) {
  const { cap, x = 0, y = 0, track = 0, scaleX = 1, slant = 0, anchor = "start", kerning = true } = o;
  const capUnits = font.cap || glyph(font, font.map.get(72)).yMax;
  const k = cap / capUnits;
  const sx = k * scaleX;
  const parts = [];
  let pen = 0; let prev = null; let first = null; let last = 0;
  for (const ch of str) {
    const code = ch.codePointAt(0);
    const gid = ch === " " ? font.map.get(32) : font.map.get(code);
    if (gid === undefined) throw invalid(`the font has no glyph for ${JSON.stringify(ch)}`);
    if (prev !== null && kerning) pen += (font.kern.get(prev * 65536 + gid) || 0);
    const g = glyph(font, gid);
    if (!g.empty) { parts.push({ g, pen }); if (first === null) first = pen + g.xMin; last = pen + g.xMax; }
    pen += g.adv + (track * capUnits) / scaleX;
    prev = gid;
  }
  if (first === null) first = 0;
  const total = (pen - (track * capUnits) / scaleX) * sx;
  const ink = (last - first) * sx;
  const x0 = anchor === "start" ? x - first * sx : anchor === "middle" ? x - ink / 2 - first * sx : x - ink - first * sx;
  const at = (px, py) => `${(x0 + px * sx + (py * k) * -slant).toFixed(1)} ${(y - py * k).toFixed(1)}`;
  let d = "";
  for (const { g, pen: p } of parts) {
    for (const c of g.cmds) {
      if (c[0] === "Z") d += "Z";
      else if (c[0] === "Q") d += `Q${at(p + c[1], c[2])} ${at(p + c[3], c[4])}`;
      else d += `${c[0]}${at(p + c[1], c[2])}`;
    }
  }
  return { d, width: total, ink, inkLeft: x0 + first * sx, inkRight: x0 + first * sx + ink };
}

module.exports = { load, glyph, missing, text, advance, lsb, invalid };
