"use strict";
const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const core = require("../skill/tools/rive-scene/rive-core.cjs");
const { measure } = require("../skill/tools/rive-scene/capture-rive.cjs");
const { AUDIT_DEFAULTS } = require("../skill/scripts/interaction-audit.cjs");
const { snap } = require("../skill/tools/scale-model/scale-model.cjs");

const FIX = path.join(__dirname, "fixtures", "rive");
let runtime = null;
try { runtime = path.dirname(require.resolve("@rive-app/canvas-advanced/package.json", { paths: [path.join(__dirname, "..")] })); } catch { /* skipped below */ }
const live = { skip: runtime ? false : "@rive-app/canvas-advanced is not installed (npm ci)" };

function probe(obj) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "rive-probe-"));
  const file = path.join(dir, "probe.json");
  fs.writeFileSync(file, JSON.stringify({ ...obj, file: path.join(FIX, obj.file) }));
  return file;
}
const run = (obj) => measure({ probe: probe(obj) });

test("regions labels 4-connected cells and regionRect covers whole cells", () => {
  const g = Uint8Array.from([1, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1]);
  const r = core.regions(g, 4, 3);
  assert.equal(r.length, 2);
  assert.deepEqual(core.regionRect(r[0], { x: 10, y: 0 }, 2), { left: 10, top: 0, right: 14, bottom: 4 });
  assert.equal(r[1].cells, 2);
});

test("edgeDistance is the DOM audit's gap: side by side, stacked, diagonal and overlapping", () => {
  const box = (l, t, r, b) => ({ left: l, top: t, right: r, bottom: b });
  assert.equal(core.edgeDistance(box(0, 0, 10, 10), box(15, 0, 20, 10)), 5);
  assert.equal(core.edgeDistance(box(0, 0, 10, 10), box(0, 13, 10, 20)), 3);
  assert.equal(core.edgeDistance(box(0, 0, 10, 10), box(13, 14, 20, 20)), 5);
  assert.equal(core.edgeDistance(box(0, 0, 10, 10), box(8, 0, 20, 10)), -2);
});

test("target checks read their thresholds from the interaction audit defaults", () => {
  assert.deepEqual(core.thresholdsOf(), { minTargetPx: AUDIT_DEFAULTS.minTargetPx, minControlGapPx: AUDIT_DEFAULTS.minControlGapPx });
  const t = (x) => ({ id: `t${x}`, rect: { left: x, top: 0, right: x + AUDIT_DEFAULTS.minTargetPx, bottom: AUDIT_DEFAULTS.minTargetPx } });
  assert.equal(core.checkTargets([t(0), t(AUDIT_DEFAULTS.minTargetPx + AUDIT_DEFAULTS.minControlGapPx)]).status, "passed");
  const close = core.checkTargets([t(0), t(AUDIT_DEFAULTS.minTargetPx + AUDIT_DEFAULTS.minControlGapPx - 1)]);
  assert.deepEqual(close.findings.map((f) => f.code), ["audit.control-gap"]);
});

test("nodeSample maps a declared local box through world and layout, and reads rotation", () => {
  const world = { xx: 0, xy: 1, yx: -1, yy: 0, tx: 100, ty: 50 };
  const view = { xx: 0.5, xy: 0, yx: 0, yy: 0.5, tx: 10, ty: 0 };
  const s = core.nodeSample(world, view, [-10, -4, 10, 4]);
  assert.deepEqual({ x: s.x, y: s.y, w: s.w, h: s.h }, { x: 58, y: 20, w: 4, h: 10 });
  assert.equal(Math.round(s.a), 90);
});

test("a duration is judged by scale-model onScale with half a frame of tolerance", () => {
  const r = core.checkDuration(366.67, { values: [200, 400, 800] }, 1000 / 60);
  assert.equal(r.status, "failed");
  assert.equal(r.nearest, snap(366.67, [200, 400, 800]));
  assert.equal(core.checkDuration(395, { base: 100, ratio: 2, steps: 4 }, 1000 / 60).status, "passed");
  assert.equal(core.checkDuration(400, undefined, 16).status, "not-declared");
});

test("checkInterrupt hands interrupt-core the reversed run, and spots a one-way input", () => {
  const p = (x) => ({ x, y: 0, w: 0, h: 0, a: 0, opacity: 1 });
  const ramp = (a, b, n) => Array.from({ length: n }, (_, i) => [p(a + ((b - a) * i) / (n - 1))]);
  const full = [...ramp(0, 100, 11), ...ramp(100, 0, 11)];
  const smooth = core.checkInterrupt({ full, fullEnd: 10, cut: [...ramp(0, 50, 6), ...ramp(50, 0, 6)], reverseAt: 6, frameMs: 16 }, 0);
  assert.equal(smooth.status, "passed");
  const jump = core.checkInterrupt({ full, fullEnd: 10, cut: [...ramp(0, 50, 6), [p(0)], [p(0)], [p(0)]], reverseAt: 6, frameMs: 16 }, 0);
  assert.equal(jump.status, "failed");
  assert.equal(jump.findings[0].code, "interrupt.snapped-to-start");
  const oneWay = core.checkInterrupt({ full: [...ramp(0, 100, 11), ...ramp(100, 200, 11)], fullEnd: 10, cut: ramp(0, 100, 11), reverseAt: 5, frameMs: 16 }, 0);
  assert.equal(oneWay.status, "one-way");
});

test("a node that turns in place leads the reversal and is reversed halfway through its turn", () => {
  const view = { xx: 1, xy: 0, yx: 0, yy: 1, tx: 0, ty: 0 };
  const box = [-10, -10, 10, 10];
  const turn = (deg) => { const r = (deg * Math.PI) / 180; return core.nodeSample({ xx: Math.cos(r), xy: Math.sin(r), yx: -Math.sin(r), yy: Math.cos(r), tx: 100, ty: 100 }, view, box); };
  const slide = (x) => core.nodeSample({ xx: 1, xy: 0, yx: 0, yy: 1, tx: x, ty: 0 }, view, box);
  const reversedAtDeg = (forward) => { const reverse = core.halfway(forward); return forward.findIndex((_, k) => reverse(forward.slice(0, k + 1))) * 10; };
  const spin = Array.from({ length: 19 }, (_, k) => [turn(k * 10)]);
  const round = (s) => [s.x, s.y, s.w, s.h].map((v) => Math.round(v * 1e6) / 1e6);
  assert.deepEqual(round(spin.at(-1)[0]), round(spin[0][0]), "a square's box is the same at 0 and 180 degrees");
  const alone = reversedAtDeg(spin);
  assert.ok(alone >= 60 && alone <= 120, `reversed at ${alone} of 180 degrees`);
  // A second node slides 4px in the first frames: the 180 degree turn travels further, so it leads.
  const withSlide = reversedAtDeg(Array.from({ length: 19 }, (_, k) => [turn(k * 10), slide(Math.min(k, 4))]));
  assert.ok(withSlide >= 60 && withSlide <= 120, `reversed at ${withSlide} of 180 degrees`);
});

test("a probe's fps and targets.step must be positive numbers", async () => {
  const canvas = { width: 600, height: 500 };
  for (const fps of [0, -30, "60", null]) await assert.rejects(run({ file: "switch_event_example.riv", canvas, targets: false, fps }), /probe\.fps must be a positive number/, `fps ${JSON.stringify(fps)}`);
  for (const step of [0, -1, "1", null]) await assert.rejects(run({ file: "switch_event_example.riv", canvas, targets: { step } }), /probe\.targets\.step must be a positive number/, `step ${JSON.stringify(step)}`);
});

test("rating scene: five star hit areas, sized and spaced in canvas px through the layout", live, async () => {
  const at = async (width) => run({ file: "rating_animation.riv", canvas: { width, height: width } });
  const big = await at(250);
  assert.equal(big.scene.layout.matrix.xx, 0.5);
  assert.equal(big.targets.areas.length, 5);
  for (const a of big.targets.areas) assert.deepEqual(a.rect, core.mapRect(big.scene.layout.matrix, a.artboardRect));
  assert.equal(big.targets.status, "passed");
  assert.ok(big.targets.resolutionPx <= 0.5);
  const small = await at(180);
  const codes = small.targets.findings.map((f) => f.code);
  assert.equal(codes.filter((c) => c === "audit.target-size").length, 5);
  assert.equal(codes.filter((c) => c === "audit.control-gap").length, 4, "only neighbouring stars are closer than the gap");
  const strict = await run({ file: "rating_animation.riv", canvas: { width: 250, height: 250 }, thresholds: { minTargetPx: 30 } });
  assert.equal(strict.targets.findings.filter((f) => f.code === "audit.target-size").length, 5);
});

test("fit and alignment move the hit areas exactly as the runtime's layout matrix says", live, async () => {
  const wide = await run({ file: "rating_animation.riv", canvas: { width: 500, height: 250 }, alignment: "centerLeft" });
  const centred = await run({ file: "rating_animation.riv", canvas: { width: 500, height: 250 } });
  assert.equal(wide.scene.layout.matrix.tx, 0);
  assert.equal(centred.scene.layout.matrix.tx, 125);
  wide.targets.areas.forEach((a, i) => assert.equal(centred.targets.areas[i].rect.left - a.rect.left, 125));
});

test("scene inventory: inputs, state machine, animation timing and the state timeline", live, async () => {
  const out = await run({ file: "switch_event_example.riv", canvas: { width: 600, height: 500 }, targets: false, transitions: [{ input: "Click", to: "fire", back: "fire", nodes: ["Switch 2"], durations: { values: [600, 1200, 2400] } }] });
  assert.equal(out.scene.stateMachine, "Main State Machine");
  assert.deepEqual(out.scene.inputs, [{ name: "Click", kind: "trigger" }, { name: "Hover", kind: "boolean", value: false }]);
  assert.equal(out.scene.animations.find((a) => a.name === "Day to Night").durationS, 1.25);
  const [t] = out.transitions;
  assert.deepEqual(t.states.map((s) => s.state), ["Day to Night", "Night to Day"]);
  assert.ok(t.durationMs > 1100 && t.durationMs <= 1250, `the knob moves for ${t.durationMs}ms of the 1250ms animation`);
  assert.equal(t.duration.nearest, snap(t.durationMs, [600, 1200, 2400]));
  assert.equal(t.duration.status, Math.abs(t.durationMs - 1200) <= 1000 / 120 ? "passed" : "failed");
  assert.equal(out.targets.status, "not-declared");
});

test("switch scene: the knob is reversed halfway and judged by interrupt-core", live, async () => {
  const out = await run({ file: "switch_event_example.riv", canvas: { width: 600, height: 500 }, transitions: [{ input: "Click", to: "fire", back: "fire", nodes: [{ name: "Switch 2", box: [-30, -30, 30, 30] }] }] });
  assert.equal(out.targets.areas.length, 1);
  assert.equal(out.targets.status, "passed");
  const [t] = out.transitions;
  const knob = t.interrupt.nodes[0];
  assert.ok(knob.progressAtInterrupt >= 0.5 && knob.progressAtInterrupt < 0.9, `reversed at ${knob.progressAtInterrupt}`);
  // The knob ignores the reversal, runs on to the end, then the closing transition moves it back in one frame.
  assert.equal(knob.status, "failed");
  const codes = knob.findings.map((f) => f.code);
  assert.ok(codes.includes("interrupt.ignored") && codes.includes("interrupt.snapped-to-start"), codes.join());
  assert.equal(t.interrupt.status, "failed");
  assert.equal(t.duration.status, "not-declared");
});

test("probe mistakes and a missing runtime fail with a fix", live, async () => {
  await assert.rejects(run({ file: "switch_event_example.riv", canvas: { width: 10, height: 10 }, extra: 1 }), /unsupported probe keys: extra/);
  await assert.rejects(run({ file: "switch_event_example.riv", canvas: { width: 600, height: 500 }, targets: false, transitions: [{ input: "Click", to: "fire", back: "fire", nodes: ["Nope"] }] }), /node not found: Nope/);
  await assert.rejects(run({ file: "switch_event_example.riv", canvas: { width: 600, height: 500 }, targets: false, transitions: [{ input: "Nope", to: 1, back: 0, nodes: ["Switch 2"] }] }), /input not found: Nope/);
  await assert.rejects(measure({ probe: probe({ file: "switch_event_example.riv", canvas: { width: 1, height: 1 } }), module: os.tmpdir() }), (e) => e.code === "TOOL_MISSING");
});
