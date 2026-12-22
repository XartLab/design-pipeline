"use strict";
const assert = require("node:assert/strict");
const test = require("node:test");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { analyze, report } = require("../skill/scripts/interrupt-core.cjs");
const { resolvePuppeteer } = require("../skill/scripts/film-capture-core.cjs");
const { resolveBrowser } = require("../skill/scripts/browser-locate.cjs");

const repoRoot = path.join(__dirname, "..");
const box = (y, opacity = 1) => ({ x: 40, y, w: 200, h: 120, opacity });
const ramp = (from, to, n) => Array.from({ length: n }, (_, i) => from + ((to - from) * i) / (n - 1));
const start = box(120, 0);
const end = box(80, 1);

test("a reversal that continues from the current value passes", () => {
  const forward = ramp(120, 100, 12).map((y, i) => box(y, i / 24));
  const back = ramp(100, 120, 12).map((y, i) => box(y, 0.5 - i / 24));
  const r = analyze({ start, end, frames: [...forward, ...back], reverseAt: 12 });
  assert.equal(r.status, "passed");
});

test("snapping to the end before reversing is reported with the measured jump", () => {
  const forward = ramp(120, 100, 12).map((y) => box(y, 0.5));
  const back = [box(80, 1), ...ramp(80, 120, 11).map((y) => box(y, 1))];
  const r = analyze({ start, end, frames: [...forward, ...back], reverseAt: 12 });
  assert.equal(r.findings[0].code, "interrupt.snapped-to-end");
  assert.ok(r.findings[0].measured.px > r.findings[0].measured.limitPx);
});

test("finishing early is a snap even under the speed limit, when the uninterrupted run says so", () => {
  const fade = (o) => ({ x: 1127, y: 50, w: 133, h: 214, opacity: o });
  const ops = [0, 0.08, 0.23, 0.39, 0.54, 0.66, 1, 1, 0.97, 0.89, 0.77, 0.62, 0.45, 0.26, 0.05, 0];
  const frames = ops.map(fade), times = ops.map((_, i) => i * 16.7);
  const reference = [0, 0.08, 0.23, 0.39, 0.54, 0.66, 0.76, 0.83, 0.88, 0.92, 0.95, 0.97, 0.99, 1].map((o, i) => ({ t: i * 16.7, s: fade(o) }));
  const args = { start: fade(0), end: fade(1), frames, reverseAt: 6 };
  assert.equal(analyze(args).status, "passed");
  const r = analyze({ ...args, times, reference });
  assert.equal(r.findings[0].code, "interrupt.snapped-to-end");
  assert.equal(r.findings[0].measured.progressAfter, 1);
  assert.ok(r.findings[0].measured.progressUninterrupted < 0.9);
});

test("a reversal at the component's own closing speed is not a jump", () => {
  const forward = ramp(120, 100, 12).map((y) => box(y, 1));
  const back = ramp(100, 120, 4).map((y) => box(y, 1));
  const args = { start: box(120, 1), end: box(80, 1), frames: [...forward, ...back], reverseAt: 12 };
  assert.equal(analyze(args).findings[0].code, "interrupt.jump");
  assert.equal(analyze({ ...args, exit: ramp(80, 120, 6).map((y) => box(y, 1)) }).status, "passed");
});

test("a rotating element's growing box is not progress; the arc its corner travels is", () => {
  const { geoStep } = require("../skill/scripts/interrupt-core.cjs");
  const at = (a, w, h) => ({ x: 100 - w / 2, y: 100 - h / 2, w, h, a, opacity: 1 });
  assert.ok(Math.abs(geoStep(at(0, 40, 12), at(90, 12, 40)) - Math.PI * 10) < 1e-9);
  assert.equal(geoStep(at(0, 40, 12), at(0, 40, 12)), 0);
  assert.ok(geoStep(at(179, 40, 12), at(-179, 40, 12)) < 1);
});

test("snapping back to the start is reported", () => {
  const forward = ramp(120, 100, 12).map((y) => box(y, 0.5));
  const back = Array.from({ length: 6 }, () => box(120, 0));
  assert.equal(analyze({ start, end, frames: [...forward, ...back], reverseAt: 12 }).findings[0].code, "interrupt.snapped-to-start");
});

test("a reversal that is ignored until the end is reported", () => {
  const frames = ramp(120, 80, 24).map((y) => box(y, 1));
  const r = analyze({ start, end, frames, reverseAt: 12 });
  assert.ok(r.findings.some((f) => f.code === "interrupt.ignored"));
});

test("running on to the end after the reversal, then jumping back in one frame, fails even when the closing run itself jumps", () => {
  const p = (x) => ({ x, y: 0, w: 40, h: 40, opacity: 1 });
  const forward = ramp(0, 151, 24).map(p);
  const runOn = ramp(forward[11].x, 151, 8).slice(1).map(p);
  const frames = [...forward.slice(0, 12), ...runOn, p(151), p(0), p(0), p(0)];
  const exit = [p(151), p(0), p(0)];
  const times = frames.map((_, i) => i * 16.7);
  const reference = forward.map((s, i) => ({ t: i * 16.7, s }));
  const r = analyze({ start: p(0), end: p(151), frames, reverseAt: 12, times, reference, exit });
  assert.equal(r.status, "failed");
  const codes = r.findings.map((f) => f.code);
  assert.ok(codes.includes("interrupt.ignored"), codes.join());
  assert.ok(codes.includes("interrupt.snapped-to-start"), codes.join());
  assert.equal(r.findings.find((f) => f.code === "interrupt.ignored").measured.progressPeak, 1);
  assert.equal(r.findings.find((f) => f.code === "interrupt.snapped-to-start").measured.frames, 1);
});

test("an underdamped spring that carries on past the reversal, slows and returns smoothly passes", () => {
  const p = (x) => ({ x, y: 0, w: 40, h: 40, opacity: 1 });
  const forward = ramp(0, 100, 11).slice(0, 6).map(p);
  const carry = [58, 65, 70, 72].map(p);
  const back = [70, 63, 54, 44, 34, 24, 15, 8, 3, 0].map(p);
  const frames = [...forward, ...carry, ...back];
  const times = frames.map((_, i) => i * 16.7);
  const reference = ramp(0, 100, 11).map((x, i) => ({ t: i * 16.7, s: p(x) }));
  const r = analyze({ start: p(0), end: p(100), frames, reverseAt: 6, times, reference, exit: ramp(100, 0, 11).map(p) });
  assert.equal(r.progressAtInterrupt, 0.5);
  assert.equal(r.status, "passed", JSON.stringify(r.findings));
});

test("a retarget that carries on a little before turning back still passes", () => {
  const forward = ramp(0, 50, 12).map((x) => ({ x, y: 0, w: 40, h: 40, opacity: 1 }));
  const carry = [53, 54, 54].map((x) => ({ x, y: 0, w: 40, h: 40, opacity: 1 }));
  const back = ramp(52, 0, 12).map((x) => ({ x, y: 0, w: 40, h: 40, opacity: 1 }));
  const r = analyze({ start: forward[0], end: { ...forward[0], x: 100 }, frames: [...forward, ...carry, ...back], reverseAt: 12 });
  assert.equal(r.status, "passed", JSON.stringify(r.findings));
});

test("small jumps under 4 px are not reported, and an element that does not move is static", () => {
  const forward = ramp(120, 119, 12).map((y) => box(y, 1));
  const back = [box(116, 1), ...ramp(116, 120, 5).map((y) => box(y, 1))];
  assert.equal(analyze({ start: box(120, 1), end: box(118, 1), frames: [...forward, ...back], reverseAt: 12 }).findings.filter((f) => f.code !== "interrupt.ignored").length, 0);
  assert.equal(analyze({ start: box(80), end: box(80), frames: [box(80), box(80), box(80)], reverseAt: 1 }).status, "static");
});

test("the report attaches a fix to every finding", () => {
  const frames = ramp(120, 80, 24).map((y) => box(y, 1));
  const out = report([{ trigger: "t", ...analyze({ start, end, frames, reverseAt: 12 }) }]);
  assert.equal(out.status, "failed");
  assert.ok(out.results[0].findings.every((f) => typeof f.fix === "string" && f.fix.length > 0));
});

const tools = (() => {
  try {
    resolvePuppeteer(repoRoot, require.resolve("puppeteer-core", { paths: [repoRoot] }));
    resolveBrowser();
    return { skip: false };
  } catch (error) {
    return { skip: `no browser for verify interrupt (${error.message})` };
  }
})();

const run = (name, ...args) => {
  const child = spawnSync(process.execPath, [path.join(repoRoot, "skill/scripts/designer-pipeline.cjs"), "verify", "interrupt", "--url", `tests/fixtures/interrupt/${name}.html`, ...args], { cwd: repoRoot, encoding: "utf8", timeout: 120000 });
  return { status: child.status, result: JSON.parse(child.stdout) };
};

test("in a browser: a CSS transition passes, keyframes snap to the end, a blocked reversal is ignored", { skip: tools.skip }, () => {
  const good = run("good");
  assert.equal(good.status, 0, JSON.stringify(good.result));
  const keyframes = run("keyframes");
  assert.equal(keyframes.status, 2);
  assert.equal(keyframes.result.results[0].findings[0].code, "interrupt.snapped-to-end");
  const ignored = run("ignored");
  assert.equal(ignored.status, 2);
  assert.ok(ignored.result.results[0].findings.some((f) => f.code === "interrupt.ignored"));
});

test("in a browser: a rotating chevron passes; a right-click menu is found and backed out with Escape", { skip: tools.skip }, () => {
  const rotate = run("rotate");
  assert.equal(rotate.status, 0, JSON.stringify(rotate.result));
  assert.equal(rotate.result.counts.passed, 1);
  const menu = run("contextmenu");
  assert.equal(menu.status, 2);
  assert.equal(menu.result.results[0].action, "contextmenu");
  assert.equal(menu.result.results[0].findings[0].code, "interrupt.snapped-to-end");
});

test("interruption needs at least one measurable reversal", () => {
  assert.equal(report([]).status, "unmeasured");
  assert.equal(report([{status:"static"}, {status:"unmeasured"}]).status, "unmeasured");
  assert.equal(report([{status:"passed"}, {status:"static"}]).status, "passed");
  assert.equal(report([{status:"failed"}, {status:"passed"}]).status, "failed");
});

test("a missing browser target cannot pass an interruption check", { skip: tools.skip }, () => {
  const empty = run("good", "--selector", "#not-present");
  assert.equal(empty.status, 2);
  assert.equal(empty.result.status, "unmeasured");
  assert.match(empty.result.reason, /selector/);
});
