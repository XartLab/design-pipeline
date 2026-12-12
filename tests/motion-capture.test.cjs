"use strict";
const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { analyze, viewer } = require("../skill/scripts/lapse-core.cjs");
const perf = require("../skill/scripts/motion-perf-core.cjs");
const { resolvePuppeteer } = require("../skill/scripts/film-capture-core.cjs");
const { resolveBrowser } = require("../skill/scripts/browser-locate.cjs");

const repoRoot = path.join(__dirname, "..");
const STEP = 1000 / 60;
const box = (y, opacity = 1) => ({ x: 40, y, w: 200, h: 120, opacity });
const frames = (ys, opacity = () => 1) => ys.map((y, i) => ({ t: i * STEP, els: [box(y, opacity(i))] }));
const curve = (ease, n) => Array.from({ length: n }, (_, i) => 200 - 100 * ease(i / (n - 1)));

test("an ease-out is recognised: peak at the start, fitted curve, times to 90 and 99 percent", () => {
  const out = analyze({ stepMs: STEP, frames: frames(curve((t) => 1 - (1 - t) ** 3, 16)) });
  const r = out.results[0];
  assert.equal(r.status, "measured");
  assert.equal(r.peak.atMs, Number(STEP.toFixed(1)));
  assert.equal(r.fit.ease, "out-cubic");
  assert.ok(r.reaches90Ms < r.activeMs);
  assert.deepEqual(r.findings.filter((f) => f.code === "lapse.arrives-at-full-speed"), []);
});

test("an ease-in that stops at full speed, an overshoot, a stall and an over-budget run are each reported with numbers", () => {
  const easeIn = analyze({ stepMs: STEP, frames: frames(curve((t) => t ** 3, 16)) }).results[0];
  assert.ok(easeIn.findings.some((f) => f.code === "lapse.arrives-at-full-speed"));
  const spring = analyze({ stepMs: STEP, frames: frames(curve((t) => 1 - Math.cos(t * 6) * Math.exp(-3 * t), 24)) }).results[0];
  assert.ok(spring.findings.some((f) => f.code === "lapse.overshoot"));
  const stalled = analyze({ stepMs: STEP, frames: frames([200, 190, 180, 170, 165, 165, 165, 165, 165, 150, 120, 100]) }).results[0];
  assert.ok(stalled.findings.some((f) => f.code === "lapse.stall"));
  const slow = analyze({ stepMs: STEP, frames: frames(curve((t) => t, 30)) }).results[0];
  assert.ok(slow.findings.some((f) => f.code === "lapse.over-budget" && f.measured.activeMs > 300));
});

test("one frame that travels far beyond its neighbours is a spike; an element that does not change is static", () => {
  const ys = [200, 198, 196, 194, 192, 150, 148, 146, 144, 142, 140, 138];
  assert.ok(analyze({ stepMs: STEP, frames: frames(ys) }).results[0].findings.some((f) => f.code === "lapse.spike"));
  assert.equal(analyze({ stepMs: STEP, frames: frames([80, 80, 80, 80]) }).results[0].status, "static");
});

test("an opacity-only change is measured on its own channel", () => {
  const r = analyze({ stepMs: STEP, frames: frames(Array(12).fill(80), (i) => i / 11) }).results[0];
  assert.equal(r.channel, "opacity");
  assert.equal(r.travel.opacity, 1);
});

test("the viewer is one self-contained page: no network, every frame listed", () => {
  const html = viewer({ title: "t </script>", stepMs: STEP, frameFiles: ["frames/0000.png", "frames/0001.png"], progress: [0, 1], labels: ["start", ""] });
  assert.ok(!/https?:\/\//.test(html));
  assert.ok(html.includes("frames/0001.png"));
  assert.ok(!html.includes("t </script>"));
});

test("properties are put in their render tier and each non-composite one carries a fix", () => {
  assert.equal(perf.tierOf("transform"), "composite");
  assert.equal(perf.tierOf("margin-left"), "layout");
  assert.equal(perf.tierOf("box-shadow"), "paint");
  assert.equal(perf.tierOf("filter"), "paint-engine-dependent");
  const out = perf.analyze({ properties: ["opacity", "width", "box-shadow"], stamps: Array.from({ length: 20 }, (_, i) => i * 16.7), cpu: 4 });
  assert.equal(out.status, "failed");
  assert.deepEqual(out.findings.map((f) => f.code), ["perf.layout-property", "perf.paint-property"]);
  assert.ok(out.findings.every((f) => f.fix.length > 0));
});

test("frame pacing counts the frames lost in late gaps and flags a run that loses more than a tenth", () => {
  const even = Array.from({ length: 30 }, (_, i) => i * 16.7);
  assert.equal(perf.analyze({ properties: ["transform"], stamps: even, cpu: 1 }).status, "passed");
  const late = even.map((t, i) => (i >= 15 ? t + 66.8 : t));
  const out = perf.analyze({ properties: ["transform"], stamps: late, cpu: 4 });
  assert.equal(out.frames.framesLost, 4);
  assert.equal(out.frames.longerThan50Ms, 1);
  assert.equal(out.findings[0].code, "perf.dropped-frames");
  assert.equal(perf.pacing([0, 16, 32]).status, "unmeasured");
});

const tools = (() => {
  try {
    resolvePuppeteer(repoRoot, require.resolve("puppeteer-core", { paths: [repoRoot] }));
    resolveBrowser();
    return { skip: false };
  } catch (error) {
    return { skip: `no browser for capture-motion (${error.message})` };
  }
})();

const kernel = (args) => spawnSync(process.execPath, [path.join(repoRoot, "skill/scripts/capture-motion.cjs"), ...args], { cwd: repoRoot, encoding: "utf8", timeout: 120000 });

test("in a browser: lapse writes frames, report and a slow-motion viewer; a width transition is a layout finding under perf", { skip: tools.skip }, () => {
  const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "lapse-")), "out");
  const run = kernel(["lapse", "--url", "tests/fixtures/motion/good.html", "--selector", "#b", "--output", dir]);
  assert.equal(run.status, 0, run.stderr);
  const report = JSON.parse(fs.readFileSync(path.join(dir, "lapse.json"), "utf8"));
  assert.equal(report.declared[0].duration, 240);
  assert.equal(report.frames.length, report.frameValues.length);
  assert.ok(fs.existsSync(path.join(dir, report.frames[3])));
  assert.ok(fs.existsSync(path.join(dir, "lapse.html")));
  assert.equal(kernel(["lapse", "--url", "tests/fixtures/motion/good.html", "--selector", "#b", "--output", dir]).status, 1);
  const layout = kernel(["perf", "--url", "tests/fixtures/motion/layout.html", "--selector", "#b", "--runs", "1"]);
  assert.equal(layout.status, 2, layout.stderr);
  assert.equal(JSON.parse(layout.stdout).results[0].findings[0].code, "perf.layout-property");
});

test("several elements are summarised as one sequence: order, steps between starts, end, distinct curves", () => {
  const els = (a, b) => [box(a), box(b)];
  const rows = Array.from({ length: 16 }, (_, i) => ({ t: i * STEP, els: els(200 - 100 * Math.min(1, i / 8), 200 - 100 * Math.min(1, Math.max(0, i - 4) / 8)) }));
  const declared = [{ element: 0, easing: "ease-out", duration: 130, endTime: 130 }, { element: 1, easing: "ease-out", duration: 130, endTime: 200 }];
  const out = analyze({ stepMs: STEP, frames: rows, declared });
  assert.deepEqual(out.sequence.order, [0, 1]);
  assert.equal(out.sequence.stepsMs[0], Number((4 * STEP).toFixed(1)));
  assert.deepEqual(out.sequence.distinctEasings, ["ease-out"]);
});
