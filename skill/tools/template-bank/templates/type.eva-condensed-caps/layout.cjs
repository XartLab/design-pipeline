"use strict";

// type.eva-condensed-caps: one line of heavy condensed capitals, set from League Gothic as outlines.
// The cap height is a share of the 16:9 frame that fits the canvas (min(height, 9/16 width)), so the
// same card holds its look at any size in the aspect range; the line is placed by its ink.

module.exports = function layout(d) {
  const { W, H, p } = d;
  const basis = Math.min(H, (W * 9) / 16);
  const cap = p.cap * basis;
  if (p.ground !== "none") d.rect(0, 0, W, H, p.ground);
  d.lettering("line", W / 2, H / 2 + p.y * H - cap / 2, cap, { role: p.fill_role, anchor: "middle", track: p.track, scaleX: p.scalex, fit: p.fit * W });
};
