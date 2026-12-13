"use strict";

// type.eva-segment-readout: seven-segment digits drawn from bars, lit ones in one colour and, when
// ghost is above 0, the unlit ones behind them at low opacity. The digit height is a share of the
// 16:9 frame that fits the canvas (min(height, 9/16 width)).

module.exports = function layout(d) {
  const { W, H, p } = d;
  const basis = Math.min(H, (W * 9) / 16);
  const height = p.height * basis;
  if (p.ground !== "none") d.rect(0, 0, W, H, p.ground);
  d.lettering("line", W / 2 + p.x * W, H / 2 + p.y * H - height / 2, height, {
    role: p.ink_role, anchor: "middle", width: p.width, stem: p.stem, bar: p.bar, gap: p.gap, space: p.space, slant: p.slant, ghost: p.ghost,
  });
};
