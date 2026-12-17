"use strict";

// ui.monitor-decision-board: three angular panels voting inside an orange frame, blue when a panel
// approves and red when it rejects, with the item in squeezed Mincho and caps at the top left and a
// boxed verdict at the top right. flash is the rejecting panels' blink key frame (deep red; their
// label turns light so it still reads). The 560 x 420 piece is scaled to fit and centred.

const mon = require("../../monitor-kit.cjs");

const PANELS = {
  b: { pts: [[210, 30], [360, 30], [360, 150], [330, 180], [240, 180], [210, 150]], at: [285, 105] },
  a: { pts: [[30, 180], [190, 180], [260, 250], [260, 380], [30, 380]], at: [130, 287] },
  c: { pts: [[300, 250], [370, 180], [530, 180], [530, 380], [300, 380]], at: [420, 287] },
};

module.exports = function layout(d) {
  const { W, H, p } = d;
  const s = Math.min(W / 560, H / 420) * p.scale;
  const ox = (W - 560 * s) / 2;
  const oy = (H - 420 * s) / 2;
  const X = (x) => ox + x * s;
  const Y = (y) => oy + y * s;
  const f = mon.f1;
  if (p.ground !== "none") d.rect(0, 0, W, H, p.ground);
  d.raw(`<rect x="${f(X(8))}" y="${f(Y(8))}" width="${f(544 * s)}" height="${f(404 * s)}" ${mon.stroke(d, "board", 3 * s, ' data-part="frame"')}/>`);
  d.text("item_cjk", X(28), Y(62), 44 * s, { role: "board", family: "head", compress: 0.62, box: [X(20), Y(18), 180 * s, 54 * s] });
  const cap = 15 * mon.CAP * s;
  d.lettering("item_line", X(28), Y(92) - cap, cap, { role: "board", anchor: "start", scaleX: 0.8 });
  d.lettering("quorum", X(28), Y(110) - cap, cap, { role: "board", anchor: "start", scaleX: 0.8 });
  d.raw(`<path d="M${f(X(285))} ${f(Y(180))}v${f(30 * s)}M${f(X(260))} ${f(Y(250))}l${f(25 * s)} ${f(-40 * s)} ${f(15 * s)} ${f(40 * s)}" ${mon.stroke(d, "board", 5 * s, ' data-part="links"')}/>`);
  const ucap = 30 * mon.CAP * s;
  for (const key of ["a", "b", "c"]) {
    const panel = PANELS[key];
    const reject = p[`vote_${key}`] === "reject";
    const fill = reject ? (p.flash ? "red_deep" : "red") : "blue";
    d.poly(panel.pts.map(([x, y]) => [X(x), Y(y)]), fill, `data-part="panel-${key}"`);
    const role = reject && p.flash ? "hairline" : "ink";
    d.lettering(`unit_${key}`, X(panel.at[0]), Y(panel.at[1]), ucap, { role, anchor: "middle", scaleX: 0.78, stroke: { width: ucap * 0.035, role } });
  }
  d.raw(`<rect x="${f(X(392))}" y="${f(Y(48))}" width="${f(130 * s)}" height="${f(52 * s)}" ${mon.stroke(d, "amber", 2 * s, ' data-part="verdict-box"')}/>`);
  d.text("verdict", X(402), Y(90), 44 * s, { role: "amber", family: "head", compress: 0.62, box: [X(392), Y(48), 130 * s, 52 * s] });
};
