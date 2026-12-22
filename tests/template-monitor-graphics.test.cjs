"use strict";

// The monitor-graphics style pack: the reusable pieces of examples/monitor-taste-canvas as screen
// components. Checks the pack and its components, the measured geometry that must not drift (hollow
// double crosses, ruler ticks 4 units off the base line), the key-frame states, and that no work is named.
// The generic component sweep (sizes, states, parameter ends, repeatability) is template-components.

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const bank = require("../skill/tools/template-bank/bank.cjs");
const mon = require("../skill/tools/template-bank/monitor-kit.cjs");

const IDS = [
  "banner.monitor-emergency-band", "card.monitor-stamp-plate", "hud.monitor-aiming-reticle", "hud.monitor-cross-grid",
  "hud.monitor-crosshair-field", "hud.monitor-neural-map", "hud.monitor-sector-dial", "hud.monitor-tick-ruler",
  "texture.monitor-channel-traces", "texture.monitor-distortion-contours", "texture.monitor-hex-fill",
  "ui.monitor-analysis-sheets", "ui.monitor-decision-board", "ui.monitor-label", "ui.monitor-sync-bars", "ui.monitor-voice-monoliths",
];

test("the monitor-graphics pack holds its sixteen components and the canvas's measured palette", () => {
  const ids = bank.templateIds().filter((id) => bank.loadManifest(id).style === "monitor-graphics");
  assert.deepEqual(ids, IDS);
  for (const id of ids) assert.ok(bank.isComponent(bank.loadManifest(id)), `${id} is a component`);
  const style = bank.loadStyle("monitor-graphics");
  for (const [role, value] of [["ground", "#000000"], ["signal", "#F5991B"], ["phosphor", "#77B688"], ["mint", "#31F7A8"], ["alert", "#E52D27"], ["blood", "#3B0201"], ["ruler", "#F8A215"], ["amber", "#F2A21E"], ["red", "#E0302A"]]) {
    assert.equal(style.palette[role].value, value, role);
  }
  assert.deepEqual(Object.keys(style.fonts.roles), ["label", "data", "head", "caps"]);
});

test("a double cross is two strokes each way with the crossing square left empty", () => {
  const d = mon.doubleCrossPath(100, 100, 40, 30, 6);
  const segments = [...d.matchAll(/M([\d.]+) ([\d.]+)([VH])([\d.]+)/g)].map((m) => m.slice(1).map(Number));
  assert.equal(segments.length, 8);
  for (const [x, y, , end] of segments) {
    // no stroke enters the 6 x 6 square at the centre
    const inside = (v) => v > 97 + 1e-9 && v < 103 - 1e-9;
    assert.ok(!(inside(x) && inside(y)) && !inside(end), `segment from ${x},${y} to ${end} stays out of the hollow centre`);
  }
  const svg = bank.render("hud.monitor-crosshair-field").svg;
  assert.match(svg, /data-part="crosses"/);
});

test("a regular ruler hangs its ticks 4 units off its 2-unit base line; a large one sets them on its bar", () => {
  const svg = bank.render("hud.monitor-tick-ruler", { state: "regular", size: "1920x120" }).svg;
  const group = svg.match(/<g fill="[^"]+" data-role="ruler" data-part="tick-ruler"[^>]*>(.*?)<\/g>/)[1];
  const rects = [...group.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"\/>/g)].map((m) => m.slice(1).map(Number));
  const [line, ...ticks] = rects;
  const u = (120 * 0.8) / mon.rulerDepth("regular", true);
  assert.ok(Math.abs(line[3] - 2 * u) < 0.1, "base line 2 units");
  for (const tick of ticks) assert.ok(Math.abs(tick[1] - (line[1] + line[3] + 4 * u)) < 0.15, "tick starts 4 units below the base line");
  const large = bank.render("hud.monitor-tick-ruler", { state: "large", size: "1920x120" }).svg;
  const lg = large.match(/data-part="tick-ruler"[^>]*>(.*?)<\/g>/)[1];
  const [bar, first] = [...lg.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"\/>/g)].map((m) => m.slice(1).map(Number));
  assert.ok(Math.abs(first[1] - (bar[1] + bar[3])) < 0.15, "large ticks hang from the bar itself");
});

test("states are motion key frames: entrance, blink and lock frames differ from the steady frame", () => {
  const frames = [
    ["hud.monitor-crosshair-field", "double", "double-entering"], ["hud.monitor-crosshair-field", "grid", "grid-entering"],
    ["ui.monitor-label", "alert", "alert-off"], ["hud.monitor-neural-map", "alert-on", "alert-off"],
    ["hud.monitor-aiming-reticle", "locked", "lock-off"], ["banner.monitor-emergency-band", "on", "off"],
    ["texture.monitor-hex-fill", "alarm-on", "alarm-off"], ["ui.monitor-decision-board", "deliberating", "flash"],
    ["hud.monitor-cross-grid", "crosses-half", "reconstruction"], ["ui.monitor-sync-bars", "building", "full"],
  ];
  for (const [id, a, b] of frames) assert.notEqual(bank.render(id, { state: a }).svg, bank.render(id, { state: b }).svg, `${id} ${a} vs ${b}`);
  const entering = bank.render("hud.monitor-crosshair-field", { state: "double-entering" }).svg;
  const full = bank.render("hud.monitor-crosshair-field", { state: "double" }).svg;
  const count = (svg) => (svg.match(/data-part="crosses"[^>]*/) ? svg.match(/<path d="([^"]+)"[^>]*data-part="crosses"/)[1].split("M").length : 0);
  assert.ok(count(entering) < count(full) && count(entering) > 0, "the entering frame draws part of the crosses");
  assert.doesNotMatch(bank.render("ui.monitor-label", { state: "alert-off" }).svg, /data-slot=/, "the blink's dark frame draws no label");
});

test("the TV-set countdown look is a state of the segment readout, not a new template", () => {
  const amber = bank.render("type.eva-segment-readout", { state: "amber" }).svg;
  assert.match(amber, /fill="#F2A21E"/);
  assert.match(bank.render("type.eva-segment-readout", { state: "amber-danger" }).svg, /fill="#E0302A"/);
  assert.ok(!bank.templateIds().some((id) => /monitor-(countdown|title-card|sync-graph|alert-wall)/.test(id)), "existing countdown, title card, sync graph and alert wall are not duplicated");
});

test("no component names a work, and each one's sources point at the canvas pieces", () => {
  for (const id of IDS) {
    const dir = path.join(bank.TEMPLATES_ROOT, id);
    const text = ["manifest.json", "spec.md", "layout.cjs"].map((f) => fs.readFileSync(path.join(dir, f), "utf8")).join("\n");
    assert.doesNotMatch(text, /evangelion|\beva\b|福音|\bnerv\b|ネルフ|\bmagi\b|seele|ramiel|ireul/i, id);
    const manifest = bank.loadManifest(id);
    assert.ok(manifest.provenance.sampleIds.every((s) => s.startsWith("monitor-taste-canvas/")), `${id} cites canvas pieces`);
  }
});

// Bounds of each outlined numeral: its paths use absolute M, L, Q and C commands only.
function outlineBoxes(group) {
  return [...group.matchAll(/<path d="([^"]+)"/g)].map(([, d]) => {
    assert.match(d, /^[MLQCZ\d.\s-]+$/);
    const n = d.match(/-?[\d.]+/g).map(Number);
    const xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2 === 1);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  });
}

test("a vertical ruler keeps every numeral on the canvas, also when edge is left at its default", () => {
  const run = (edge, state, params) => {
    const { svg } = bank.render("hud.monitor-tick-ruler", { size: "120x1080", state, params: { ...params, ...(edge ? { edge } : {}) } });
    const group = svg.slice(svg.indexOf('data-part="ruler-numerals"'));
    const boxes = outlineBoxes(group);
    assert.ok(boxes.length > 1);
    for (const [x0, y0, x1, y1] of boxes) assert.ok(x0 >= -0.6 && y0 >= -0.6 && x1 <= 120.6 && y1 <= 1080.6, `${edge || "default"} ${state}: ${[x0, y0, x1, y1]}`);
  };
  for (const edge of [null, "left", "right"]) for (const state of ["regular", "large"]) { run(edge, state, {}); run(edge, state, { from: -500, to: 500, step: 50, label: 1 }); }
});

test("the smallest declared size and the parameter ends stay readable, and a full band plate stays on the canvas", () => {
  for (const id of ["ui.monitor-label", "ui.monitor-decision-board", "card.monitor-stamp-plate", "texture.monitor-channel-traces"]) {
    const m = bank.loadManifest(id);
    const ends = Object.entries(m.params).filter(([k]) => ["size", "scale", "cursor"].includes(k)).map(([k, p]) => ({ [k]: p.min }));
    for (const size of [...m.sizes, m.minSize]) for (const state of [null, ...Object.keys(m.states || {})]) for (const params of [{}, ...ends]) {
      assert.equal(bank.check(bank.render(id, { size, state, params }).svg).status, "passed", `${id} ${size} ${state} ${JSON.stringify(params)}`);
    }
  }
  const full = bank.render("banner.monitor-emergency-band", { size: "960x480", set: { word: "W".repeat(14), word_cjk: "緊急事態" } });
  assert.equal(bank.check(full.svg).status, "passed");
});
