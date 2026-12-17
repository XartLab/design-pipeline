"use strict";

// texture.monitor-hex-fill: a pointy-top hexagon tiling that lights cell by cell. fill mode: orange
// cells push in from the left with a ragged front (or out from the centre), unlit cells absent; alarm
// mode: every cell is drawn, unlit ones dark red, lit ones red, spreading ring by ring from the centre
// (or the left). fill is the key frame: the share of the lighting order reached. An optional stamp
// (kanji over caps) sits on a black plate in the middle.

const mon = require("../../monitor-kit.cjs");

module.exports = function layout(d) {
  const { W, H, p } = d;
  const S = Math.min(W, H);
  const u = S / 300;
  const R = p.radius * S;
  const w = Math.sqrt(3) * R;
  if (p.ground !== "none") d.rect(0, 0, W, H, p.ground);
  const rnd = mon.seeded(d.seed + 4);
  const cells = mon.hexGrid(8 * u, 10 * u, W, H, R).map((c) => {
    const jitter = rnd();
    const order = p.origin === "left" ? Math.floor((c.x - 8 * u) / w + jitter * 4) : Math.floor(Math.hypot(c.x - W / 2, c.y - H / 2) / w + jitter * (p.mode === "alarm" ? 0 : 1.5));
    return { ...c, order };
  });
  const last = Math.max(...cells.map((c) => c.order));
  const reach = p.fill * (last + 1);
  const gap = p.mode === "alarm" ? Math.max(1.5 * u, R * 0.08) : 1.6 * u;
  const lit = [];
  const dark = [];
  for (const c of cells) {
    const pts = mon.hexPoints(c.x, c.y, R - gap).map(([x, y]) => `${mon.f1(x)},${mon.f1(y)}`).join(" ");
    (c.order < reach ? lit : dark).push(`<polygon points="${pts}"/>`);
  }
  if (p.mode === "alarm") {
    if (dark.length) d.raw(`<g fill="${d.pal.red_ground}" stroke="${d.pal.red}" stroke-width="${mon.f1(Math.max(1, 1.5 * u))}" data-role="red_ground" data-part="cells-unlit">${dark.join("")}</g>`);
    if (lit.length) d.raw(`<g fill="${d.pal.red}" stroke="${d.pal.red}" stroke-width="${mon.f1(Math.max(1, 1.5 * u))}" data-role="red" data-part="cells-lit">${lit.join("")}</g>`);
  } else if (lit.length) {
    d.raw(`<g fill="${d.pal.hex}" stroke="${d.pal.hex_rule}" stroke-width="${mon.f1(0.8 * u)}" data-role="hex" data-part="cells-lit">${lit.join("")}</g>`);
  }
  const stamp = d.values.stamp !== undefined;
  const latin = d.values.stamp_latin !== undefined;
  if (stamp || latin) {
    const size = 0.16 * H;
    const cap = 0.045 * H;
    const k = stamp ? d.value("stamp").text.length : 0;
    const pw = Math.max(stamp ? k * size * 0.62 : 0, latin ? mon.inkWidth(d.value("stamp_latin").text, cap, 0.62) : 0) + 0.08 * H;
    const ph = (stamp ? size * 1.1 : 0) + (latin ? cap * 1.8 : 0) + 0.06 * H;
    const x0 = W / 2 - pw / 2;
    const y0 = H / 2 - ph / 2;
    d.rect(x0, y0, pw, ph, "ground", 'data-part="stamp-plate"');
    d.raw(`<rect x="${mon.f1(x0 + 3 * u)}" y="${mon.f1(y0 + 3 * u)}" width="${mon.f1(pw - 6 * u)}" height="${mon.f1(ph - 6 * u)}" ${mon.stroke(d, "red", 1.5 * u)}/>`);
    let y = y0 + 0.03 * H;
    if (stamp) { d.text("stamp", W / 2, y + size * 0.88, size, { role: "red", family: "head", anchor: "middle", compress: 0.62, box: [x0, y0, pw, ph] }); y += size * 1.1; }
    if (latin) d.lettering("stamp_latin", W / 2, y + cap * 0.3, cap, { role: "red", anchor: "middle", scaleX: 0.62, stroke: { width: cap * 0.035, role: "red" }, box: [x0, y0, pw, ph] });
  }
};
