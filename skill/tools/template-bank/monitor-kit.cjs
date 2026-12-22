"use strict";

// Monitor-graphics primitives (style monitor-graphics): crosses and cross fields, tick rulers, boxed
// labels, hexagon grids, seeded traces and a phosphor glow. Geometry follows the taste canvas
// examples/monitor-taste-canvas and the KatanaUI instrument geometry (#493): double crosses with a
// hollow centre, ruler ticks 4 px off the base line. Lengths are px at a 1080 short side times `u`.

const faces = require("./faces.cjs");

const f1 = (v) => Number(v).toFixed(1);
const LATIN = "oswald-regular";

const unit = (d) => Math.min(d.W, d.H) / 1080;

// A phosphor glow filter (blur merged under the source); "" when amount is 0.
function glow(d, amount, radius, key = "ph") {
  if (!(amount > 0) || !(radius > 0)) return "";
  const id = `mon-${key}-${d.m.id.replace(/[^a-z0-9]+/gi, "-")}`;
  if (!d.defs.some((m) => m.includes(`id="${id}"`))) {
    d.def(`<filter id="${id}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${f1(radius)}" result="b"/><feComponentTransfer in="b" result="g"><feFuncA type="linear" slope="${Number(amount.toFixed(3))}"/></feComponentTransfer><feMerge><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`);
  }
  return ` filter="url(#${id})"`;
}

const stroke = (d, role, w, extra = "") => `fill="none" stroke="${d.pal[role]}" stroke-width="${f1(w)}" data-role="${role}"${extra}`;

function crossPath(x, y, arm) { return `M${f1(x - arm)} ${f1(y)}H${f1(x + arm)}M${f1(x)} ${f1(y - arm)}V${f1(y + arm)}`; }

// Two strokes each way, gap apart; the square where they cross stays empty (a hollow plus).
function doubleCrossPath(x, y, armX, armY, gap) {
  const h = gap / 2;
  const v = (cx) => `M${f1(cx)} ${f1(y - armY)}V${f1(y - h)}M${f1(cx)} ${f1(y + h)}V${f1(y + armY)}`;
  const w = (cy) => `M${f1(x - armX)} ${f1(cy)}H${f1(x - h)}M${f1(x + h)} ${f1(cy)}H${f1(x + armX)}`;
  return v(x - h) + v(x + h) + w(y - h) + w(y + h);
}

// A cross on a tall line: a short stroke each side of the line and one across (s = u).
function tallCrossPath(x, y, s) { return `M${f1(x - 6 * s)} ${f1(y - 10 * s)}V${f1(y + 10 * s)}M${f1(x + 6 * s)} ${f1(y - 10 * s)}V${f1(y + 10 * s)}M${f1(x - 16 * s)} ${f1(y)}H${f1(x + 16 * s)}`; }

const DOUBLE_ARM_X = 0.24;
const DOUBLE_ARM_Y = 0.6;
const DOUBLE_ROW_SPAN = 0.85;

// rows x cols crosses in a box; odd rows shift by stagger column pitches. double: rows gathered in the
// middle; grid: full, a tall line through every other column.
function crossField({ x0 = 0, y0 = 0, width, height, rows, cols, stagger, variant, arm = 7 }) {
  const r = Math.max(1, Math.round(rows));
  const c = Math.max(1, Math.round(cols));
  const colPitch = width / c;
  const rowPitch = variant === "double" ? height / (r + DOUBLE_ROW_SPAN) : height / r;
  const top = variant === "double" ? (height - (r - 1) * rowPitch) / 2 : rowPitch / 2;
  const armX = variant === "double" ? DOUBLE_ARM_X * colPitch : arm;
  const armY = variant === "double" ? DOUBLE_ARM_Y * rowPitch : arm;
  const shift = stagger - Math.floor(stagger);
  const crosses = [];
  const tallColumns = [];
  if (variant === "grid") for (let k = 1; k < c; k += 2) tallColumns.push(x0 + (k + 0.5) * colPitch);
  for (let row = 0; row < r; row += 1) {
    const offset = row % 2 === 1 ? shift * colPitch : 0;
    const y = y0 + top + row * rowPitch;
    for (let k = -1; k <= c; k += 1) {
      const x = (k + 0.5) * colPitch + offset;
      if (x - armX < 0 || x + armX > width) continue;
      const column = Math.floor((x - width / 2) / colPitch + 1e-9);
      crosses.push({ x: x0 + x, y, row, column, tall: variant === "grid" && offset === 0 && k % 2 === 1 && k < c });
    }
  }
  return { crosses, colPitch, rowPitch, armX, armY, tallColumns };
}

const formatOffset = (value, pad = 0) => {
  const body = String(Math.abs(value)).padStart(pad, "0");
  if (Number(body) === 0) return `±${body}`;
  return value > 0 ? `+${body}` : `-${body}`;
};

const crossLabel = (row, column) => `${"ABCDEFGHIJKL"[row % 12]}${formatOffset(column, 2)}`;

// Ticks from `from` to `to` every `step`; long every `major` steps, a numeral every `label` steps (0: none).
function tickMarks({ from, to, step, major, label }) {
  const span = to - from;
  if (!(step > 0) || span < 0) return [];
  const count = Math.floor(span / step + 1e-9);
  return Array.from({ length: count + 1 }, (_, i) => {
    const value = from + i * step;
    const k = Math.round(value / step);
    return { value, at: span ? (i * step) / span : 0, major: k % Math.max(1, major) === 0, label: label > 0 && k % label === 0 ? formatOffset(value) : null };
  });
}

// Drawn numerals and marks: outline glyphs that are no text slot (decor, like segment digits).
function outline(text, x, y, h, fill, anchor = "start") {
  return faces.set(LATIN, String(text), x, y, h, { fill, anchor }).svg;
}

const RULER_SCALES = {
  regular: { line: 2, offset: 4, minor: 5, major: 9, tick: 1.4, gap: 3, font: 14 },
  large: { line: 4, offset: 0, minor: 5, major: 9, tick: 1.4, gap: 8, font: 22 },
};

function rulerDepth(scale, labelled, numeralWidth = 0) {
  const R = RULER_SCALES[scale];
  return R.line + R.offset + R.major + (labelled ? R.gap + Math.max(R.font, numeralWidth) : 0);
}

// Widest numeral of a ruler, in ruler units: what a vertical ruler must reserve across its depth.
function numeralWidth(o) {
  const R = RULER_SCALES[o.scale || "regular"];
  const cap = R.font * 0.72;
  return Math.max(0, ...tickMarks(o).filter((t) => t.label).map((t) => faces.set(LATIN, t.label, 0, 0, cap, { fill: "#000" }).visibleWidth));
}

// A tick ruler along an edge. side "down": the base line at `at`, ticks and numerals below it (a ruler
// on top of a field); "up": the reverse. Horizontal unless vertical; then "down" means to the right.
// reveal (0-1) draws the first share of the ticks; cursor (0-1, or null) a marker riding the ticks.
function ruler(d, o) {
  const R = RULER_SCALES[o.scale || "regular"];
  const u = o.u;
  const ticks = tickMarks(o);
  const shown = Math.round(ticks.length * (o.reveal ?? 1));
  const sign = o.side === "up" ? -1 : 1;
  const fill = d.pal[o.role];
  const parts = [];
  const along = (at) => o.start + R.tick * u / 2 + at * Math.max(0, o.length - R.tick * u);
  const base = o.side === "up" ? o.at - R.line * u : o.at;
  const lineAt = (dist) => o.at + sign * dist * u;
  if (o.vertical) parts.push(`<rect x="${f1(base)}" y="${f1(o.start)}" width="${f1(R.line * u)}" height="${f1(o.length)}"/>`);
  else parts.push(`<rect x="${f1(o.start)}" y="${f1(base)}" width="${f1(o.length)}" height="${f1(R.line * u)}"/>`);
  const labels = [];
  for (const tick of ticks.slice(0, shown)) {
    const p = along(tick.at);
    const len = (tick.major ? R.major : R.minor) * u;
    const a = lineAt(R.line + R.offset);
    const lo = sign > 0 ? a : a - len;
    if (o.vertical) parts.push(`<rect x="${f1(lo)}" y="${f1(p - R.tick * u / 2)}" width="${f1(len)}" height="${f1(R.tick * u)}"/>`);
    else parts.push(`<rect x="${f1(p - R.tick * u / 2)}" y="${f1(lo)}" width="${f1(R.tick * u)}" height="${f1(len)}"/>`);
    if (tick.label && o.numerals !== false) {
      const cap = R.font * 0.72 * u;
      const edge = lineAt(R.line + R.offset + R.major + R.gap);
      if (o.vertical) labels.push(outline(tick.label, edge, Math.min(Math.max(p - cap / 2, o.start), o.start + o.length - cap), cap, fill, sign > 0 ? "start" : "end"));
      else {
        const half = faces.set(LATIN, tick.label, 0, 0, cap, { fill }).visibleWidth / 2;
        const px = Math.min(Math.max(p, o.start + half), o.start + o.length - half);
        labels.push(outline(tick.label, px, sign > 0 ? edge + (R.font - R.font * 0.72) * 0.5 * u : edge - cap - (R.font - R.font * 0.72) * 0.5 * u, cap, fill, "middle"));
      }
    }
  }
  if (o.cursor !== null && o.cursor !== undefined) {
    const p = along(o.cursor);
    const a = lineAt(R.line + R.offset);
    const b = lineAt(R.line + R.offset + R.major);
    parts.push(o.vertical ? `<path d="M${f1(b)} ${f1(p - 5 * u)}L${f1(b)} ${f1(p + 5 * u)}L${f1(a)} ${f1(p)}Z"/>` : `<path d="M${f1(p - 5 * u)} ${f1(b)}L${f1(p + 5 * u)} ${f1(b)}L${f1(p)} ${f1(a)}Z"/>`);
  }
  d.raw(`<g fill="${fill}" data-role="${o.role}" data-part="tick-ruler"${o.filter || ""}>${parts.join("")}</g>`);
  if (labels.length) d.raw(`<g data-part="ruler-numerals">${labels.join("")}</g>`);
}

const CAP = 0.72; // cap height of the label face per em

// A boxed label: one or more lettering lines inside a rectangle. kind: frame (outlined) or filled (box
// filled with fillRole). lines: [{ slot, em, role? }] top to bottom; the box grows to the widest line.
// (x, y) is the box's top-left, or its top-right when anchor is "end". Returns the box.
function boxLabel(d, x, y, o) {
  const u = o.u;
  const line = (o.line ?? 2.5) * u;
  const em0 = o.lines[0].em;
  const padX = (o.padX ?? 0.3) * em0;
  const set = o.lines.map((l) => {
    const cap = l.em * CAP;
    const scaleX = l.scaleX ?? 0.92;
    const text = d.value(l.slot).text;
    const m = faces.set(LATIN, text, 0, 0, cap, { fill: "#000", scaleX, track: l.track ?? 0 });
    return { ...l, cap, scaleX, width: m.visibleWidth, left: m.left };
  });
  const widest = Math.max(...set.map((l) => l.width));
  const w = widest + 2 * padX + 2 * line;
  let cursor = y + line + (o.padTop ?? 0.14) * em0;
  const tops = set.map((l) => { const top = cursor + (l.em - l.cap) * 0.5; cursor += l.em * (l.leading ?? 1.02); return top; });
  const h = cursor - y + (o.padBottom ?? 0.08) * em0 + line;
  const bx = o.anchor === "end" ? x - w : x;
  if (o.plateRole) d.rect(bx, y, w, h, o.plateRole, 'data-part="label-plate"');
  if (o.kind === "filled") d.raw(`<rect x="${f1(bx + line / 2)}" y="${f1(y + line / 2)}" width="${f1(w - line)}" height="${f1(h - line)}" fill="${d.pal[o.fillRole]}" stroke="${d.pal[o.boxRole]}" stroke-width="${f1(line)}" data-role="${o.fillRole}" data-part="label-box"${o.filter || ""}/>`);
  else if (o.boxRole) d.raw(`<rect x="${f1(bx + line / 2)}" y="${f1(y + line / 2)}" width="${f1(w - line)}" height="${f1(h - line)}" ${stroke(d, o.boxRole, line, ` data-part="label-box"${o.filter || ""}`)}/>`);
  set.forEach((l, i) => {
    const role = l.role || o.textRole;
    d.lettering(l.slot, bx + line + padX - l.left, tops[i], l.cap, { role, anchor: "start", track: l.track ?? 0, scaleX: l.scaleX, box: [bx, y, w, h], ...(l.bold === false ? {} : { stroke: { width: l.cap * 0.035, role } }) });
  });
  return { x: bx, y, w, h };
}

// The ink width of a line of the label face at cap height `cap` (for laying out before drawing).
function inkWidth(text, cap, scaleX = 0.92, track = 0) {
  return faces.set(LATIN, String(text), 0, 0, cap, { fill: "#000", scaleX, track }).visibleWidth;
}

// Pointy-top hexagon corners, first at 30 degrees.
function hexPoints(x, y, r) {
  return Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i + Math.PI / 6;
    return [x + r * Math.cos(a), y + r * Math.sin(a)];
  });
}

function hexGrid(x0, y0, width, height, radius) {
  const w = Math.sqrt(3) * radius;
  const out = [];
  const rows = Math.ceil(height / (1.5 * radius)) + 1;
  const cols = Math.ceil(width / w) + 1;
  for (let row = 0; row < rows; row += 1) for (let col = 0; col < cols; col += 1) out.push({ x: x0 + col * w + (row % 2 ? w / 2 : 0), y: y0 + row * 1.5 * radius, row, col });
  return out;
}

function seeded(seed) {
  let s = Math.floor(seed) >>> 0 || 0x9e3779b9;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hashNoise = (x) => { const s = Math.sin(x * 12.9898) * 43758.5453; return s - Math.floor(s); };
const smoothNoise = (x) => { const i = Math.floor(x); const f = x - i; const k = f * f * (3 - 2 * f); return hashNoise(i) * (1 - k) + hashNoise(i + 1) * k - 0.5; };

const TRACE_REACH = 0.42;
// Sideways offset of a trace at height share v, in column widths (|value| <= TRACE_REACH).
function traceOffset(kind, v, seed) {
  if (kind === "wave") return Math.sin(v * 12 + seed) * 0.2;
  const fine = smoothNoise(v * 90 + seed * 7.1) * 0.12;
  if (kind === "jitter") return fine + smoothNoise(v * 12 + seed) * 0.1;
  const phase = v * 0.8 + seed * 0.37;
  const burst = Math.exp(-(((phase - Math.floor(phase) - 0.5) * 7) ** 2));
  const spike = (hashNoise(Math.floor(v * 260) + seed * 17) - 0.5) * 0.7 * burst;
  return Math.max(-TRACE_REACH, Math.min(TRACE_REACH, fine * (1 + burst) + spike));
}

const polyline = (pts) => pts.map(([x, y], i) => `${i ? "L" : "M"}${f1(x)} ${f1(y)}`).join("");

module.exports = { f1, LATIN, CAP, unit, glow, stroke, crossPath, doubleCrossPath, tallCrossPath, crossField, crossLabel, formatOffset, tickMarks, outline, RULER_SCALES, rulerDepth, numeralWidth, ruler, boxLabel, inkWidth, hexPoints, hexGrid, seeded, traceOffset, polyline };
