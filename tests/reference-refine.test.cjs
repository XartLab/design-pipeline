"use strict";

// `reference refine` (OpenSpec change reference-refine-rounds): a render against its reference still,
// recorded in rounds. The comparison and stop rules are tested on measurements; the CLI round runs on
// stills made by ffmpeg and skips when ffmpeg is absent.

const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const core = require("../skill/scripts/reference-refine-core.cjs");

const cli = path.resolve(__dirname, "../skill/scripts/designer-pipeline.cjs");
const base = () => ({
  features: { ground_L: 0.9, ground_C: 0.01, accent_share: 0.05, neutral_share: 0.9, hue_spread: 10, weight_off: 0.05, lr_symmetry: 0.8, quiet_share: 0.5 },
  palette: [{ hex: "#f5f5f5", L: 0.97, C: 0, hue: 0, share: 0.7 }, { hex: "#2255cc", L: 0.5, C: 0.18, hue: 262, share: 0.1 }, { hex: "#000000", L: 0, C: 0, hue: 0, share: 0.01 }],
});

test("a render equal to its reference has every delta within tolerance", () => {
  const deltas = core.compareMeasures(base(), base());
  assert.ok(deltas.length >= 9);
  assert.ok(deltas.every((item) => item.within));
  assert.ok(!deltas.some((item) => item.property === "palette #000000"), "a colour under 5% share is not asked for");
});

test("a darker render names the property, both values, the tolerance and what to change", () => {
  const render = base();
  render.features.ground_L = 0.6;
  const item = core.compareMeasures(base(), render).find((entry) => entry.property === "ground_L");
  assert.equal(item.within, false);
  assert.equal(item.reference, 0.9);
  assert.equal(item.render, 0.6);
  assert.equal(item.tolerance, core.FEATURE_TOLERANCE.ground_L);
  assert.match(item.hint, /darker/);
});

test("a missing reference colour is reported against the nearest render colour", () => {
  const render = base();
  render.palette = [render.palette[0]];
  const item = core.compareMeasures(base(), render).find((entry) => entry.property === "palette #2255cc");
  assert.equal(item.within, false);
  assert.ok(item.delta > core.PALETTE_TOLERANCE);
  assert.equal(item.render, "#f5f5f5");
});

test("stop rules: converged, round limit, stall and continue", () => {
  const round = (outside, excess) => ({ outside, excess });
  assert.equal(core.decide([round(3, 5), round(0, 0)], 8).status, "converged");
  assert.equal(core.decide([round(3, 5), round(2, 3)], 8).status, "continue");
  assert.equal(core.decide([round(3, 5), round(3, 4), round(2, 3)], 3).status, "round-limit");
  assert.equal(core.decide([round(3, 5), round(3, 5), round(3, 5)], 8).status, "stalled");
  assert.equal(core.decide([round(3, 5), round(3, 6), round(3, 4)], 8).status, "continue");
});

test("a changed reference marks earlier rounds stale and restarts the count", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "refine-core-"));
  try {
    const ref = path.join(dir, "ref.bin"), render = path.join(dir, "render.bin");
    fs.writeFileSync(ref, "one"); fs.writeFileSync(render, "r");
    const args = { dir: path.join(dir, "out"), referenceFile: ref, renderFile: render, reference: base(), render: base() };
    assert.equal(core.recordRound(args).entry.round, 1);
    const worse = base(); worse.features.ground_L = 0.2;
    assert.equal(core.recordRound({ ...args, render: worse }).entry.round, 2);
    fs.writeFileSync(ref, "two");
    const third = core.recordRound(args);
    assert.equal(third.entry.round, 1);
    assert.equal(third.staleRounds, 2);
    assert.equal(third.restarted, true);
    assert.throws(() => core.recordRound({ ...args, maxRounds: 0 }), /max-rounds/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

const ffmpeg = spawnSync("ffmpeg", ["-version"], { encoding: "utf8" });

test("reference refine records a round from two stills and claims no acceptance", { skip: ffmpeg.status !== 0 && "ffmpeg is not installed" }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "refine-cli-"));
  try {
    const still = (name, colour) => assert.equal(spawnSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", `color=c=${colour}:s=160x90`, "-frames:v", "1", path.join(dir, name)], { encoding: "utf8" }).status, 0);
    still("ref.png", "white"); still("dark.png", "0x303030");
    const run = (render, extra = []) => {
      const child = spawnSync(process.execPath, [cli, "reference", "refine", "--image", "ref.png", "--render", render, ...extra, "--root", dir, "--json"], { encoding: "utf8" });
      return { status: child.status, value: JSON.parse(child.stdout) };
    };
    const first = run("dark.png");
    assert.equal(first.status, 0);
    assert.equal(first.value.status, "continue");
    assert.equal(first.value.round, 1);
    assert.ok(first.value.deltas.some((item) => item.property === "ground_L"));
    assert.equal(first.value.visualAcceptance, "not-assessed");
    const second = run("ref.png");
    assert.equal(second.value.status, "converged");
    assert.equal(second.value.round, 2);
    assert.ok(fs.existsSync(path.join(dir, second.value.record)));
    assert.notEqual(run("dark.png", ["--max-rounds", "0"]).status, 0);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("the default output cannot leave the project through a symlinked .design-pipeline", { skip: ffmpeg.status !== 0 && "ffmpeg is not installed" }, (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "refine-link-"));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), "refine-outside-"));
  try {
    try { fs.symlinkSync(outside, path.join(dir, ".design-pipeline"), "junction"); } catch { return t.skip("symlinks are not available"); }
    assert.equal(spawnSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "color=c=white:s=160x90", "-frames:v", "1", path.join(dir, "ref.png")], { encoding: "utf8" }).status, 0);
    const child = spawnSync(process.execPath, [cli, "reference", "refine", "--image", "ref.png", "--render", "ref.png", "--root", dir, "--json"], { encoding: "utf8" });
    assert.notEqual(child.status, 0);
    assert.deepEqual(fs.readdirSync(outside), [], "nothing was written outside the root");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  }
});
