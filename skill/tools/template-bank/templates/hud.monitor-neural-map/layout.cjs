"use strict";

// hud.monitor-neural-map: the signature screen. A field of small green crosses on a 132 x 98 step,
// three tall lines with double-tick crosses, a numbered bar ruler along the bottom, a boxed title with
// its sub-line top left, a boxed unit label top right, two red alert boxes on the right edge and an
// optional mint sweep line. alert and sweep are the key frames (alerts blink 1 frame on, 1 off).
// Positions follow the 900 x 660 piece stretched to the canvas; sizes scale with the shorter fit.

const mon = require("../../monitor-kit.cjs");

const COLS = [100, 232, 364, 496, 628, 760];
const ROWS = [72, 170, 268, 366, 464, 562];
const TALL = [232, 496, 760];

module.exports = function layout(d) {
  const { W, H, p } = d;
  const sx = W / 900;
  const sy = H / 660;
  const s = Math.min(sx, sy);
  const f = mon.f1;
  if (p.ground !== "none") d.rect(0, 0, W, H, p.ground);
  const ph = mon.glow(d, p.glow, 2.2 * s);
  const paths = TALL.map((x) => `M${f(x * sx)} 0V${f(600 * sy)}`);
  for (const x of COLS) for (const y of ROWS) {
    const X = x * sx;
    const Y = y * sy;
    paths.push(TALL.includes(x)
      ? [-10, -5, 5, 10].map((dx) => `M${f(X + dx * s)} ${f(Y - 8 * s)}v${f(16 * s)}`).join("") + `M${f(X - 14 * s)} ${f(Y)}h${f(28 * s)}`
      : mon.crossPath(X, Y, 7 * s));
  }
  d.raw(`<path d="${paths.join("")}" ${mon.stroke(d, "phosphor", 1.6 * s, ` data-part="field"${ph}`)}/>`);
  if (p.sweep_on) d.raw(`<path d="M${f(p.sweep * W)} 0V${f(600 * sy)}" ${mon.stroke(d, "mint", 2 * s, ` data-part="sweep"${ph}`)}/>`);
  mon.ruler(d, { u: s, scale: "large", from: 5, to: 105, step: 0.5, major: 4, label: 20, start: 0, length: W, at: 604 * sy, side: "down", role: "ruler", filter: ph });
  const box = { u: s, textRole: "signal", boxRole: "signal", plateRole: "ground", filter: mon.glow(d, p.glow, 6 * s, "box") };
  const t = mon.boxLabel(d, -6 * s, 22 * sy, { ...box, lines: [{ slot: "title", em: 34 * s }] });
  const subCap = 21 * mon.CAP * s;
  d.lettering("sub", 30 * s, t.y + t.h + 8 * s, subCap, { role: "signal", anchor: "start", scaleX: 0.92, stroke: { width: subCap * 0.035, role: "signal" } });
  const r = mon.boxLabel(d, W + 6 * s, 22 * sy, { ...box, anchor: "end", lines: [{ slot: "unit", em: 34 * s }] });
  const unitCap = 15 * mon.CAP * s;
  d.lettering("unit_sub", W - 12 * s, r.y + r.h + 8 * s, unitCap, { role: "signal", anchor: "end", scaleX: 0.92, stroke: { width: unitCap * 0.035, role: "signal" } });
  if (p.alert) {
    const al = { u: s, textRole: "alert", boxRole: "alert", plateRole: "ground", anchor: "end", padX: 0.3, filter: mon.glow(d, p.glow, 8 * s, "alert") };
    mon.boxLabel(d, W + 6 * s, 392 * sy, { ...al, lines: [{ slot: "alert_1", em: 40 * s }] });
    mon.boxLabel(d, W + 6 * s, 458 * sy, { ...al, lines: [{ slot: "alert_2", em: 40 * s }] });
  }
};
