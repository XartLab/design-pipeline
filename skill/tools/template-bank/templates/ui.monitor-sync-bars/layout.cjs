"use strict";

// ui.monitor-sync-bars: columns of slanted mint bars stacking upward in steps over thin orange circuit
// lines, with small boxed SYNC tags. Three front columns of 14 bars, two back ones of 8 (higher, at
// 0.55 opacity). lit is the key frame: the first share of the bars in stacking order is drawn (two bars
// per 83 ms frame, a 16-frame hold when full). The piece keeps its 560 x 420 proportions, centred.

const mon = require("../../monitor-kit.cjs");

const COLS = [[30, 14], [110, 14], [190, 14], [340, 8], [420, 8]];
const TAGS = [[270, 353], [346, 353], [480, 150], [480, 230]];

module.exports = function layout(d) {
  const { W, H, p } = d;
  const s = Math.min(W / 560, H / 420);
  const ox = (W - 560 * s) / 2;
  const oy = (H - 420 * s) / 2;
  const X = (x) => ox + x * s;
  const Y = (y) => oy + y * s;
  if (p.ground !== "none") d.rect(0, 0, W, H, p.ground);
  if (p.circuit) d.raw(`<path d="M${X(60)} ${Y(400)}V${Y(360)}H${X(200)}V${Y(330)}H${X(330)}M${X(330)} ${Y(330)}V${Y(300)}H${X(420)}M${X(240)} ${Y(400)}V${Y(370)}H${X(460)}" ${mon.stroke(d, "circuit", 2 * s, ' data-part="circuit"')}/>`);
  const bars = [];
  COLS.forEach(([x, n], c) => {
    for (let i = 0; i < n; i += 1) {
      const y = 380 - i * 27 - (c > 2 ? 110 : 0);
      const w = c > 2 ? 52 : 62;
      bars.push({ back: c > 2, pts: [[x, y], [x + w, y - 40], [x + w, y - 26], [x, y + 14]] });
    }
  });
  const shown = Math.round(bars.length * p.lit);
  const ph = mon.glow(d, p.glow, 2.5 * s);
  for (const back of [false, true]) {
    const polys = bars.slice(0, shown).filter((b) => b.back === back).map((b) => `<polygon points="${b.pts.map(([x, y]) => `${mon.f1(X(x))},${mon.f1(Y(y))}`).join(" ")}"/>`);
    if (polys.length) d.raw(`<g fill="${d.pal.mint}" data-role="mint" data-part="${back ? "back-bars" : "bars"}"${back ? ' fill-opacity="0.55"' : ""}${ph}>${polys.join("")}</g>`);
  }
  if (p.tags) TAGS.forEach(([x, y], i) => mon.boxLabel(d, X(x - 4), Y(y - 15), { u: s, line: 1.5, lines: [{ slot: `tag_${i + 1}`, em: 15 * s, bold: true }], textRole: "mint", boxRole: "mint", plateRole: "ground", padX: 0.27, padTop: 0.06, padBottom: 0.04 }));
};
