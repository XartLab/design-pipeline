"use strict";

// hud.monitor-sector-dial: concentric green rings, gridded orange sectors pointing out from a boxed
// centre node, mint dashes scattered around the edge and four boxed corner tags (a scan title, a
// running counter, a sector number, an elapsed time). rotation turns the sectors (3 degrees per
// 125 ms frame): the running key frames. The 680 x 440 piece is scaled to fit and centred.

const mon = require("../../monitor-kit.cjs");

module.exports = function layout(d) {
  const { W, H, p } = d;
  const s = Math.min(W / 680, H / 440);
  const ox = (W - 680 * s) / 2;
  const oy = (H - 440 * s) / 2;
  const C = [ox + 340 * s, oy + 220 * s];
  const f = mon.f1;
  if (p.ground !== "none") d.rect(0, 0, W, H, p.ground);
  const rings = [];
  for (let r = 24; r <= 200; r += 17) rings.push(`<circle cx="${f(C[0])}" cy="${f(C[1])}" r="${f(r * s)}"/>`);
  d.raw(`<g ${mon.stroke(d, "phosphor_dim", 1.4 * s, ' data-part="rings"')}>${rings.join("")}</g>`);
  if (p.dashes) {
    const rnd = mon.seeded(d.seed + 10);
    const dash = [];
    for (let i = 0; i < 90; i += 1) {
      const a = rnd() * Math.PI * 2;
      const r = 210 + rnd() * 140;
      const x = 340 + Math.cos(a) * r * 1.3;
      const y = 220 + Math.sin(a) * r * 0.75;
      if (x < 0 || x > 680 || y < 0 || y > 440) continue;
      const da = a + Math.PI / 2.4;
      dash.push(`M${f(ox + x * s)} ${f(oy + y * s)}l${f(Math.cos(da) * 7 * s)} ${f(Math.sin(da) * 13 * s)}`);
    }
    d.raw(`<path d="${dash.join("")}" ${mon.stroke(d, "mint", 3 * s, ' data-part="edge-dashes"')}/>`);
  }
  const ph = mon.glow(d, p.glow, 2 * s);
  const w = 22;
  const L = 190;
  for (let i = 0; i < p.sectors; i += 1) {
    const angle = -100 + (i * 360) / p.sectors + p.rotation;
    const g = `translate(${f(C[0])} ${f(C[1])}) rotate(${f(angle)}) scale(${Number(s.toFixed(4))})`;
    const rungs = [];
    for (let k = 1; k < 7; k += 1) { const x = 30 + (k * (L - 30)) / 7; const hw = w * 0.6 + w * 1.3 * (k / 7); rungs.push(`M${f(x)} ${f(-hw)}V${f(hw)}`); }
    // the name sits on a blood plate over the rungs, so it reads on one flat ground
    const nameW = p.names ? mon.inkWidth(d.value(`sector_${i + 1}`).text, 14 * mon.CAP) : 0;
    const plate = p.names ? `<rect x="55" y="-9" width="${f(nameW + 10)}" height="18" fill="${d.pal.blood}" stroke="none"/>` : "";
    d.raw(`<g transform="${g}" data-part="sector"${ph}><polygon points="30,${f(-w * 0.6)} ${L},${f(-w * 1.9)} ${L},${f(w * 1.9)} 30,${f(w * 0.6)}" fill="${d.pal.blood}" stroke="${d.pal.signal}" stroke-width="2"/><path d="${rungs.join("")}" fill="none" stroke="${d.pal.signal}" stroke-width="1.2"/><path d="M30 0H${L}M${(30 + L) / 2} ${f(-w * 1.25)}L${L} ${f(-w * 1.9)}" fill="none" stroke="${d.pal.signal}" stroke-width="1.2" stroke-opacity="0.7"/>${plate}</g>`);
    if (p.names) {
      const a = (angle * Math.PI) / 180;
      const lx = C[0] + Math.cos(a) * 60 * s - Math.sin(a) * 6 * s;
      const ly = C[1] + Math.sin(a) * 60 * s + Math.cos(a) * 6 * s;
      const cap = 14 * mon.CAP * s;
      d.lettering(`sector_${i + 1}`, lx, ly - cap, cap, { role: "signal", anchor: "start", scaleX: 0.92, stroke: { width: cap * 0.035, role: "signal" }, transform: `rotate(${f(angle)} ${f(lx)} ${f(ly)})` });
    }
  }
  d.raw(`<rect x="${f(C[0] - 28 * s)}" y="${f(C[1] - 20 * s)}" width="${f(56 * s)}" height="${f(40 * s)}" fill="${d.pal.ground}" stroke="${d.pal.signal}" stroke-width="${f(2 * s)}" data-role="ground" data-part="node-box"/>`);
  const ncap = 17 * mon.CAP * s;
  d.lettering("node", C[0], C[1] - ncap / 2, ncap, { role: "signal", anchor: "middle", scaleX: 0.92, stroke: { width: ncap * 0.035, role: "signal" }, box: [C[0] - 28 * s, C[1] - 20 * s, 56 * s, 40 * s] });
  if (p.tags) {
    const box = { u: s, textRole: "signal", boxRole: "signal", plateRole: "ground", padX: 0.32, filter: mon.glow(d, p.glow, 6 * s, "box") };
    const small = (slot) => ({ slot, em: 9 * s, bold: false, track: 0.04 });
    mon.boxLabel(d, ox + 10 * s, oy + 12 * s, { ...box, lines: [{ slot: "scan_title", em: 24 * s }, small("scan_sub")] });
    mon.boxLabel(d, ox + 670 * s, oy + 12 * s, { ...box, anchor: "end", padX: 0.9, lines: [small("counter_caption"), { slot: "counter", em: 26 * s }] });
    const bl = 24 * s * 1.3;
    mon.boxLabel(d, ox + 10 * s, oy + 406 * s - bl, { ...box, lines: [{ slot: "sector_no", em: 24 * s }] });
    mon.boxLabel(d, ox + 670 * s, oy + 406 * s - 26 * s * 1.6, { ...box, anchor: "end", padX: 0.9, lines: [small("elapsed_caption"), { slot: "elapsed", em: 26 * s }] });
  }
};
