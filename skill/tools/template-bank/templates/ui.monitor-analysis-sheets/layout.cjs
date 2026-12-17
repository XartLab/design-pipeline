"use strict";

// ui.monitor-analysis-sheets: one or two orange analysis sheets side by side on a dark ground, each
// with a clipped lower-left corner, a red year above it, a caps header with a dark tag, a key row and
// thirty seeded row bars. The 640 x 370 piece is scaled to fit and centred.

const mon = require("../../monitor-kit.cjs");

module.exports = function layout(d) {
  const { W, H, p } = d;
  const s = Math.min(W / 640, H / 370);
  const ox = (W - 640 * s) / 2;
  const oy = (H - 370 * s) / 2;
  const f = mon.f1;
  if (p.ground !== "none") d.rect(0, 0, W, H, "sheet_ground");
  const lefts = p.sheets === 1 ? [177] : [20, 334];
  lefts.forEach((left, i) => {
    const n = i + 1;
    const x = ox + left * s;
    const y = oy + 34 * s;
    const sw = 286 * s;
    const sh = 300 * s;
    d.poly([[x, y], [x + sw, y], [x + sw, y + sh], [x + sw * 0.14, y + sh], [x, y + sh * 0.88]], "sheet", 'data-part="sheet"');
    const ycap = 26 * mon.CAP * s;
    d.lettering(`year_${n}`, x + 50 * s, oy + 4 * s, ycap, { role: p.year_role, anchor: "start", scaleX: 0.92, track: 0.02, stroke: { width: ycap * 0.035, role: p.year_role } });
    const hcap = 21 * mon.CAP * s;
    d.lettering(`title_${n}`, x + 8 * s, y + 10 * s + (22 * s - hcap) / 2, hcap, { role: "sheet_ink", anchor: "start", scaleX: 0.86, track: -0.01, stroke: { width: hcap * 0.035, role: "sheet_ink" }, box: [x, y, sw, sh] });
    const tcap = 12 * mon.CAP * s;
    const tag = d.value(`tag_${n}`).text;
    const tw = mon.inkWidth(tag, tcap, 0.92) + 10 * s;
    d.rect(x + sw - 8 * s - tw, y + 13 * s, tw, 16 * s, "sheet_ink", 'data-part="tag-plate"');
    d.lettering(`tag_${n}`, x + sw - 8 * s - 5 * s, y + 13 * s + (16 * s - tcap) / 2, tcap, { role: "sheet", anchor: "end", scaleX: 0.92, stroke: { width: tcap * 0.035, role: "sheet" }, box: [x, y, sw, sh] });
    const kcap = 10 * mon.CAP * s;
    const ky = y + 38 * s;
    d.lettering(`key_left_${n}`, x + 10 * s, ky, kcap, { role: "sheet_ink", anchor: "start", scaleX: 0.92, track: 0.03, box: [x, y, sw, sh] });
    d.lettering(`key_right_${n}`, x + sw - 10 * s, ky, kcap, { role: "sheet_ink", anchor: "end", scaleX: 0.92, track: 0.03, box: [x, y, sw, sh] });
    const rnd = mon.seeded(d.seed * 7 + n * 3);
    const bars = [];
    const top = y + 56 * s;
    const iw = sw - 24 * s;
    for (let r = 0; r < p.rows; r += 1) {
      const by = top + r * 7 * s;
      if (by + 5 * s > y + sh * 0.86) break;
      const a = 0.18 + rnd() * 0.3;
      const b = Math.max(a + 0.08, 0.52 + rnd() * 0.4);
      bars.push(`<rect x="${f(x + 12 * s)}" y="${f(by)}" width="${f(iw * a)}" height="${f(5 * s)}"/><rect x="${f(x + 12 * s + iw * (a + 0.06))}" y="${f(by)}" width="${f(iw * (b - a - 0.06))}" height="${f(5 * s)}"/>`);
    }
    d.raw(`<g fill="${d.pal.sheet_rule}" fill-opacity="0.55" data-role="sheet_rule" data-part="row-bars">${bars.join("")}</g>`);
  });
};
