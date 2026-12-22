"use strict";

// ui.monitor-label: one boxed monitor label. title: a caps line over a condensed sub-line; counter: a
// small caption over a tabular figure; status: a small caption over a mint word; alert: a red box with
// red caps, or filled deep red with black caps; off: the blink's dark frame (nothing drawn). The box is
// a 2.5-unit rule padded 0.3 em, never filled except the filled alert; its halo is the glow.

const mon = require("../../monitor-kit.cjs");

const KINDS = {
  title: { lines: [["title", 1], ["sub", 0.44, false]], text: "signal", box: "signal" },
  counter: { lines: [["caption", 0.31, false, 0.04], ["value", 1]], text: "signal", box: "signal" },
  status: { lines: [["status_caption", 0.31, false, 0.04], ["status", 1]], text: "mint", box: "mint" },
  alert: { lines: [["alert", 1]], text: "alert", box: "alert" },
  "alert-filled": { lines: [["alert", 1]], text: "ink", box: "alert", fill: "alert_deep" },
};

module.exports = function layout(d) {
  const { W, H, p } = d;
  const u = H / 240;
  if (p.ground !== "none") d.rect(0, 0, W, H, p.ground);
  if (p.kind === "off") return;
  const k = KINDS[p.kind];
  const em = p.size * Math.min(H, W / 3);
  const lines = k.lines.map(([slot, share, bold, track]) => ({ slot, em: em * share, bold, track: track ?? -0.01 }));
  const pad = 0.3 * em / lines[0].em;
  const margin = 0.1 * H;
  mon.boxLabel(d, p.align === "right" ? W - margin : margin, margin, {
    u, lines, textRole: k.text, boxRole: k.box, kind: k.fill ? "filled" : "frame", fillRole: k.fill, anchor: p.align === "right" ? "end" : "start",
    padX: pad, padTop: 0.12 * em / lines[0].em, padBottom: 0.06 * em / lines[0].em, filter: mon.glow(d, p.glow, 6 * u, "box"),
  });
};
