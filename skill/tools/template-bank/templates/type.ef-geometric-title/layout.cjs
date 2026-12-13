"use strict";

// type.ef-geometric-title: a heavy mixed-case line set from Inter ExtraBold as outlines. Treatments, from
// the back: ground, slab, echo copy, keyline, letters. Their lengths are cap heights. The cap is a
// share of the 16:9 frame that fits the canvas (min(height, 9/16 width)).

const faces = require("../../faces.cjs");

module.exports = function layout(d) {
  const { W, H, p } = d;
  const basis = Math.min(H, (W * 9) / 16);
  const cap = p.cap * basis;
  const cx = W / 2 + p.x * W;
  const top = H / 2 + p.y * H - cap / 2;
  if (p.ground !== "none") d.rect(0, 0, W, H, p.ground);
  if (p.slab > 0) {
    // the slab is laid by the line's own ink, so measure the line first
    const { text } = d.value("line");
    const ink = faces.set("inter-extrabold", text, cx, top, cap, { fill: "#000000", anchor: "middle", track: p.track, scaleX: p.scalex });
    const pad = p.slab * cap;
    d.rect(ink.left - pad, top - pad, ink.visibleWidth + 2 * pad, cap + 2 * pad, p.slab_role, "data-part=\"slab\"");
  }
  d.lettering("line", cx, top, cap, {
    role: p.fill_role, anchor: "middle", track: p.track, scaleX: p.scalex,
    ...(p.echo > 0 ? { shadow: { dx: p.echo * cap, dy: p.echo * cap, role: p.echo_role } } : {}),
    ...(p.keyline > 0 ? { stroke: { width: p.keyline * cap, role: p.keyline_role } } : {}),
  });
};
