"use strict";

// hud.monitor-aiming-reticle: a green circular reticle (three rings and two axes), small light-green
// crosses round it, four amber corner brackets that step in to a lock, two readout lines at the upper
// left and, once locked, a red kanji lock label with caps at the lower right. bracket and lock are the
// key frames (brackets 150, 120, 92, 70, 52, 40 units, a step per 240 ms; the label blinks once in).

const mon = require("../../monitor-kit.cjs");

module.exports = function layout(d) {
  const { W, H, p } = d;
  const s = Math.min(W, H) / 420;
  const ox = (W - 420 * s) / 2;
  const oy = (H - 420 * s) / 2;
  const X = (x) => ox + x * s;
  const Y = (y) => oy + y * s;
  const f = mon.f1;
  if (p.ground !== "none") d.rect(0, 0, W, H, p.ground);
  const c = [X(210), Y(210)];
  d.raw(`<g ${mon.stroke(d, "bezel", s, ' data-part="reticle"')}>${[170, 110, 50].map((r) => `<circle cx="${f(c[0])}" cy="${f(c[1])}" r="${f(r * s)}"/>`).join("")}<path d="M${f(X(20))} ${f(c[1])}H${f(X(400))}M${f(c[0])} ${f(Y(20))}V${f(Y(400))}"/></g>`);
  const ph = mon.glow(d, p.glow, 2 * s);
  if (p.ticks) d.raw(`<path d="${[[100, 100], [320, 100], [100, 320], [320, 320], [210, 70], [210, 350], [70, 210], [350, 210]].map(([x, y]) => mon.crossPath(X(x), Y(y), 9 * s)).join("")}" ${mon.stroke(d, "lock", 1.5 * s, ` data-part="ticks"${ph}`)}/>`);
  const r = p.bracket;
  const arms = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sy]) => `M${f(X(210 + sx * r))} ${f(Y(210 + sy * (r - 26)))}V${f(Y(210 + sy * r))}H${f(X(210 + sx * (r - 26)))}`);
  d.raw(`<path d="${arms.join("")}" ${mon.stroke(d, "amber", 4 * s, ` stroke-linecap="square" data-part="brackets"${ph}`)}/>`);
  const cap = 14 * mon.CAP * s;
  d.lettering("range", X(24), Y(34) - cap, cap, { role: "amber", anchor: "start", scaleX: 0.78, stroke: { width: cap * 0.035, role: "amber" } });
  d.lettering("elev", X(24), Y(52) - cap, cap, { role: "amber", anchor: "start", scaleX: 0.78, stroke: { width: cap * 0.035, role: "amber" } });
  if (p.lock) {
    d.rect(X(292), Y(356), 122 * s, 58 * s, "ground", 'data-part="lock-plate"');
    d.text("lock_cjk", X(300), Y(392), 34 * s, { role: "red", family: "head", compress: 0.62, box: [X(292), Y(356), 122 * s, 40 * s] });
    d.lettering("lock_latin", X(300), Y(408) - cap, cap, { role: "red", anchor: "start", scaleX: 0.78, stroke: { width: cap * 0.035, role: "red" }, box: [X(292), Y(396), 122 * s, 18 * s] });
  }
};
