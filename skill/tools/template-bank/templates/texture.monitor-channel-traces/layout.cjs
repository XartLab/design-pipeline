"use strict";

// texture.monitor-channel-traces: green signal traces running down black columns, dark blood bars
// between them, a tick ruler on the left and a red cursor line across. Each channel has a kind (jitter,
// burst, jitter, wave, turned by the seed), its name rotated beside the cursor and its number under
// it. phase scrolls the traces (one height per 1.0), the running state.

const mon = require("../../monitor-kit.cjs");

const KINDS = ["jitter", "burst", "jitter", "wave"];

module.exports = function layout(d) {
  const { W, H, p } = d;
  const u = Math.min(W, H) / 420;
  const n = p.channels;
  if (p.ground !== "none") d.rect(0, 0, W, H, p.ground);
  const left = 30 * u;
  const step = (W - left) / (n + 0.2);
  if (p.bars) for (let i = 0; i <= n; i += 1) d.rect(left + i * step - step * 0.12, 0, step * 0.22, H, "blood", 'data-part="blood-bar"');
  if (p.ruler) {
    const ticks = [`<rect x="${mon.f1(28 * u)}" y="0" width="${mon.f1(4 * u)}" height="${mon.f1(H)}"/>`];
    for (let k = 0; k * 9 * u < H; k += 1) ticks.push(`<rect x="${mon.f1(32 * u)}" y="${mon.f1(k * 9 * u)}" width="${mon.f1((k % 5 ? 7 : 13) * u)}" height="${mon.f1(1.3 * u)}"/>`);
    d.raw(`<g fill="${d.pal.trace_rule}" data-role="trace_rule" data-part="side-ruler">${ticks.join("")}</g>`);
  }
  const start = Math.floor(mon.seeded(d.seed)() * KINDS.length);
  const ph = mon.glow(d, p.glow, 2.5 * u);
  const cy = p.cursor * H;
  const paths = [];
  for (let i = 0; i < n; i += 1) {
    const x0 = left + step * (i + 0.55);
    const kind = KINDS[(i + start) % KINDS.length];
    const pts = [];
    for (let y = 0; y <= H + 0.1; y += 2 * u) pts.push([x0 + mon.traceOffset(kind, y / H + p.phase, d.seed * 3 + i) * step, y]);
    paths.push(mon.polyline(pts));
  }
  d.raw(`<path d="${paths.join("")}" ${mon.stroke(d, "phosphor", 1.6 * u, ` stroke-linejoin="round" data-part="traces"${ph}`)}/>`);
  const cap = 15 * mon.CAP * u;
  const numbers = [];
  for (let i = 0; i < n; i += 1) {
    const x0 = left + step * (i + 0.55);
    if (p.names) {
      // a ground plate under the rotated name, so a trace passing behind it never cuts the letters
      const nx = x0 + 26 * u - cap;
      const ny = cy - 8 * u;
      const w = mon.inkWidth(d.value(`name_${i + 1}`).text, cap);
      d.rect(nx - 3 * u, ny - w - 3 * u, cap + 6 * u, w + 6 * u, "ground", 'data-part="name-plate"');
    }
    if (p.names) d.lettering(`name_${i + 1}`, x0 + 26 * u - cap, cy - 8 * u, cap, { role: "signal", anchor: "start", scaleX: 0.92, stroke: { width: cap * 0.035, role: "signal" }, transform: `rotate(-90 ${mon.f1(x0 + 26 * u - cap)} ${mon.f1(cy - 8 * u)})` });
    const num = String(i + 1).padStart(2, "0");
    numbers.push(mon.outline(num, x0 + 18 * u, cy + 9 * u, cap, d.pal.signal), mon.outline(`-${num}`, x0 + 18 * u, H - 16 * u - cap, cap, d.pal.signal));
  }
  d.raw(`<g data-part="channel-numbers">${numbers.join("")}</g>`);
  d.raw(`<rect x="0" y="${mon.f1(cy)}" width="${mon.f1(W)}" height="${mon.f1(2.5 * u)}" fill="${d.pal.alert}" data-role="alert" data-part="cursor-line"${mon.glow(d, p.glow, 4 * u, "cur")}/>`);
};
