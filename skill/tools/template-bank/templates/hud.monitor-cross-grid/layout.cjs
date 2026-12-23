"use strict";

// hud.monitor-cross-grid: an overlay for any picture. A 5 x 4 grid of thin black crosses with one larger
// centre cross, a double-ruled label box at the lower right with a kanji caption, and a traced
// reconstruction outline (a light hexagon with an amber halo). ground: a flat two-band stand-in for the
// picture, black, or none to lay the overlay over the caller's picture. reveal (crosses appearing one per
// 3 frames), trace (the outline drawn in 6 steps) and label are the key frames of the lock-on shot.

const mon = require("../../monitor-kit.cjs");

const OUTLINE = [[0.469, 0.125], [0.734, 0.229], [0.781, 0.625], [0.484, 0.917], [0.234, 0.729], [0.25, 0.333]];

module.exports = function layout(d) {
  const { W, H, p } = d;
  const u = H / 300;
  const f = mon.f1;
  if (p.ground === "sky") { d.rect(0, 0, W, H, "sky"); d.rect(0, 0, W, H / 2, "sky_hi", 'fill-opacity="0.5" data-part="sky-band"'); }
  else if (p.ground === "ground") d.rect(0, 0, W, H, "ground");
  const ink = p.ground === "ground" ? "hairline" : "cross";
  const arm = p.arm * H;
  // the label box (lower right) keeps the crosses out of it
  const size = 0.1 * H;
  const bw = Math.max(d.value("label").text.length * size + 0.06 * H, 0.2 * H);
  const bh = 0.167 * H;
  const x0 = W - 0.04 * W - bw;
  const y0 = H - 0.047 * H - bh;
  const crosses = [];
  for (let r = 0; r < 4; r += 1) for (let c = 0; c < 5; c += 1) {
    const x = W * (0.1125 + c * 0.194);
    const y = H * (0.073 + r * 0.25);
    if (p.label && x + arm > x0 && y + arm > y0) continue;
    // nor does the centre cross share its arms with a grid cross
    if (p.reveal >= 1 && Math.abs(x - W / 2) < arm * 2.6 + arm && Math.abs(y - H / 2) < arm * 2.6 + arm) continue;
    crosses.push(mon.crossPath(x, y, arm));
  }
  const shown = crosses.slice(0, Math.round(crosses.length * p.reveal));
  if (shown.length) d.raw(`<path d="${shown.join("")}" ${mon.stroke(d, ink, 1.2 * u, ' data-part="crosses"')}/>`);
  if (p.reveal >= 1) d.raw(`<path d="${mon.crossPath(W / 2, H / 2, arm * 2.6)}" ${mon.stroke(d, ink, 1.6 * u, ' data-part="centre-cross"')}/>`);
  if (p.trace > 0) {
    const pts = OUTLINE.map(([x, y]) => [x * W, y * H]);
    const ring = [...pts, pts[0]];
    const lens = ring.slice(1).map((q, i) => Math.hypot(q[0] - ring[i][0], q[1] - ring[i][1]));
    let left = lens.reduce((a, b) => a + b, 0) * p.trace;
    const path = [ring[0]];
    for (let i = 0; i < lens.length && left > 0; i += 1) {
      const t = Math.min(1, left / lens[i]);
      path.push([ring[i][0] + (ring[i + 1][0] - ring[i][0]) * t, ring[i][1] + (ring[i + 1][1] - ring[i][1]) * t]);
      left -= lens[i];
    }
    const id = `mon-halo-${d.m.id.replace(/[^a-z0-9]+/gi, "-")}`;
    d.def(`<filter id="${id}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${f(4 * u * p.halo + 0.01)}" result="b"/><feFlood flood-color="${d.pal.amber_glow}" flood-opacity="${Number((0.85 * p.halo).toFixed(3))}"/><feComposite in2="b" operator="in"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>`);
    d.raw(`<path d="${mon.polyline(path)}${p.trace >= 1 ? "Z" : ""}" ${mon.stroke(d, "hairline", 4 * u, ` stroke-linecap="square" stroke-linejoin="miter" data-part="trace" filter="url(#${id})"`)}/>`);
  }
  if (p.label) {
    d.raw(`<rect x="${f(x0)}" y="${f(y0)}" width="${f(bw)}" height="${f(bh)}" ${mon.stroke(d, ink, 2.2 * u)}/><rect x="${f(x0 + 4.5 * u)}" y="${f(y0 + 4.5 * u)}" width="${f(bw - 9 * u)}" height="${f(bh - 9 * u)}" ${mon.stroke(d, ink, u)}/>`);
    d.text("label", x0 + bw / 2, y0 + bh * 0.72, size, { role: ink, family: "head", anchor: "middle", box: [x0, y0, bw, bh] });
  }
};
