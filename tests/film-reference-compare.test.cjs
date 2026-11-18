"use strict";

// verify film-render against storyboard.referenceAnalysis (film-gate-reference-compare): cut
// alignment, per-shot motion, sound-event sync and frame pairs, all structural only.

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { spawnSync } = require("node:child_process");
const { evaluateFilmRender, motionProfile, soundEvents } = require("../skill/scripts/film-core.cjs");
const { STATEMENT, pairCuts } = require("../skill/scripts/film-reference-core.cjs");

const CLI = path.join(__dirname, "..", "skill", "scripts", "designer-pipeline.cjs");
const hasFfmpeg = spawnSync("ffmpeg", ["-version"], { windowsHide: true }).status === 0 && spawnSync("ffprobe", ["-version"], { windowsHide: true }).status === 0;
const skip = !hasFfmpeg && "ffmpeg not installed";
const TOOLS = { ffmpeg: "ffmpeg", ffprobe: "ffprobe" };
const COLORS = ["red", "blue", "green", "yellow", "purple"];
const hash = (file) => crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");

// 12 s at 30 fps, 160x90: one flat colour per shot with a moving box, clicks on the given times.
function synthesize(file, { cuts = [3, 6, 9], clicks = cuts } = {}) {
  const bounds = [0, ...cuts, 12];
  const inputs = [];
  for (let index = 0; index < bounds.length - 1; index += 1) {
    const d = bounds[index + 1] - bounds[index];
    inputs.push("-f", "lavfi", "-i", `color=c=${COLORS[index]}:s=160x90:r=30:d=${d}[bg];color=c=white:s=20x20:r=30:d=${d}[b];[bg][b]overlay=x='mod(t*60,140)':y=30`);
  }
  const n = bounds.length - 1;
  const tones = clicks.map((at) => `between(t,${at},${at + 0.03})*0.9*sin(2*PI*1000*t)`).join("+") || "0";
  inputs.push("-f", "lavfi", "-i", `aevalsrc='0.01*sin(2*PI*220*t)+${tones}':s=8000:d=12`);
  const graph = `${Array.from({ length: n }, (_, i) => `[${i}:v]`).join("")}concat=n=${n}:v=1:a=0[v]`;
  const result = spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...inputs, "-filter_complex", graph, "-map", "[v]", "-map", `${n}:a`, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", file], { windowsHide: true, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  return file;
}

// A `reference analyze-video --shots`-shaped report measured with the same helpers the analyzer uses.
function analysis(dir, source, cuts, edit = (report) => report) {
  const motion = motionProfile(source, TOOLS);
  const sound = soundEvents(source, TOOLS, { local: true });
  const bounds = [0, ...cuts, 12];
  const segments = bounds.slice(0, -1).map((startSec, index) => {
    const endSec = bounds[index + 1];
    const rows = motion.filter((row) => row.atSec - 0.1 >= startSec - 1e-6 && row.atSec < endSec - 1e-6);
    return {
      id: `shot-${String(index + 1).padStart(3, "0")}`, startSec, endSec, reason: "detected-shot", frameIds: [],
      motion: { meanShare: Number((rows.reduce((sum, row) => sum + row.share, 0) / rows.length).toFixed(4)), peakShare: 0 },
      soundEvents: sound.onsets.filter((onset) => onset.atSec >= startSec && onset.atSec < endSec),
      silences: [],
    };
  });
  const report = edit({
    source: { path: path.basename(source), kind: "video", width: 160, height: 90, sha256: hash(source) },
    durationSec: 12, nominalFps: 30, timeOriginSec: 0, sampling: { startSec: 0, endSec: 12 }, segments,
  });
  const file = path.join(dir, "reference-shots.json");
  fs.writeFileSync(file, JSON.stringify(report, null, 2));
  return { path: "reference-shots.json", sha256: hash(file) };
}

function beat(id, startSec, endSec, handoff) {
  return { id, startSec, endSec, role: "action", subject: id, productAction: `shows ${id}`, transformation: { kind: "state-change", from: "a", to: "b" }, handoff, motion: ["camera-push"] };
}
function storyboard(extra = {}) {
  return {
    schema: "design-pipeline.film-storyboard.v1", id: "reference-compare", durationSec: 12, fps: 30, grammar: "match-cut-montage",
    benefit: "Remake follows its reference.", proofAction: "Cuts land on the reference cuts.", sound: { mode: "silent", reason: "test fixture" },
    beats: [beat("one", 0, 3, "open"), beat("two", 3, 6, "hard-cut"), beat("three", 6, 9, "hard-cut"), beat("four", 9, 12, "hard-cut")],
    ...extra,
  };
}
const codes = (result) => result.findings.map((finding) => finding.code);

function fixture(t, { referenceCuts = [3, 6, 9], referenceClicks, renderCuts = [3, 6, 9], edit } = {}) {
  const dir = fs.mkdtempSync(path.join(process.env.TEMP || os.tmpdir(), "film-reference-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const reference = synthesize(path.join(dir, "reference.mp4"), { cuts: referenceCuts, clicks: referenceClicks ?? referenceCuts });
  const render = referenceCuts === renderCuts && referenceClicks === undefined ? reference : synthesize(path.join(dir, "render.mp4"), { cuts: renderCuts });
  const referenceAnalysis = analysis(dir, reference, referenceCuts, edit);
  const evaluate = (board, options = {}) => evaluateFilmRender(board, render, { projectRoot: dir, outDir: path.join(dir, "evidence"), filmRhythm: false, ...options });
  return { dir, render, referenceAnalysis, evaluate };
}

test("cut pairing is one-to-one within the tolerance", () => {
  const result = pairCuts([3, 3.03, 6.1], [3, 6], 1 / 30, 30);
  assert.deepEqual(result.pairs, [{ renderSec: 3, referenceSec: 3, offsetFrames: 0 }]);
  assert.deepEqual(result.unpairedRenderSec, [3.03, 6.1]);
  assert.deepEqual(result.unpairedReferenceSec, [6]);
});

test("a render without referenceAnalysis has no reference section", { skip }, (t) => {
  const { evaluate } = fixture(t);
  assert.equal(evaluate(storyboard(), { outDir: undefined }).reference, undefined);
});

test("a faithful render pairs every cut, syncs every event and writes frame pairs", { skip }, (t) => {
  const { dir, referenceAnalysis, evaluate } = fixture(t);
  const result = evaluate(storyboard({ referenceAnalysis }));
  assert.equal(result.status, "passed", JSON.stringify(result.findings, null, 2));
  const reference = result.reference;
  assert.equal(reference.status, "compared");
  assert.equal(reference.statement, STATEMENT);
  assert.equal(reference.creativeAcceptance, "not-assessed");
  assert.deepEqual(reference.alignment.pairs.map((pair) => [pair.renderSec, pair.offsetFrames]), [[3, 0], [6, 0], [9, 0]]);
  assert.deepEqual(reference.alignment.unpairedReferenceSec, []);
  assert.deepEqual(reference.motion.mismatches, []);
  assert.equal(reference.sync.status, "compared");
  assert.deepEqual(reference.sync.unsyncedSec, []);
  // 24 grid times every 0.5 s plus 2 frames either side of each paired cut (the cut frame is on the grid).
  assert.equal(reference.framePairs.count, 36);
  assert.equal(reference.framePairs.worst.length, 5);
  assert.ok(reference.framePairs.pairs.every((pair) => pair.meanDifference < 1), JSON.stringify(reference.framePairs.worst));
  for (const pair of reference.framePairs.pairs.slice(0, 3)) {
    assert.ok(fs.statSync(path.join(dir, "evidence", pair.pair)).size > 0);
    assert.ok(fs.existsSync(path.join(dir, "evidence", pair.difference)));
  }
  const index = fs.readFileSync(path.join(dir, "evidence", "pairs", "index.html"), "utf8");
  assert.ok(index.includes(STATEMENT) && index.includes("Five largest differences"));
});

test("a render with a missing cut reports both counts, warns, and fails under parityStrict", { skip }, (t) => {
  const { referenceAnalysis, evaluate } = fixture(t, { renderCuts: [3, 9] });
  const board = storyboard({ referenceAnalysis, beats: [beat("one", 0, 3, "open"), beat("two", 3, 9, "hard-cut"), beat("four", 9, 12, "hard-cut")] });
  const result = evaluate(board);
  const count = result.findings.find((finding) => finding.code === "reference-cut-count");
  assert.ok(count && count.severity === "warn" && count.message.includes("2 cut(s)") && count.message.includes("3"), JSON.stringify(result.findings));
  const missing = result.findings.find((finding) => finding.code === "reference-cuts-missing");
  assert.ok(missing && missing.message.includes("6s") && missing.fix);
  assert.deepEqual(result.reference.alignment.unpairedReferenceSec, [6]);
  // The worst frame pairs point at the shot that differs (blue where the reference turns green).
  assert.ok(result.reference.framePairs.worst.every((pair) => pair.atSec >= 6 && pair.atSec < 9), JSON.stringify(result.reference.framePairs.worst));
  assert.equal(result.status, "passed");
  const strict = evaluate({ ...board, parityStrict: true });
  assert.equal(strict.status, "failed");
  assert.equal(strict.findings.find((finding) => finding.code === "reference-cuts-missing").severity, "error");
});

test("a sound event the reference cuts on is unsynced when the render does not change there", { skip }, (t) => {
  const { referenceAnalysis, evaluate } = fixture(t, { referenceCuts: [3, 4.5, 6, 9], renderCuts: [3, 6, 9] });
  const result = evaluate(storyboard({ referenceAnalysis }), { framePairs: false });
  assert.ok(codes(result).includes("reference-sound-unsynced"), JSON.stringify(result.reference.sync));
  assert.equal(result.reference.sync.unsyncedSec.length, 1);
  assert.ok(Math.abs(result.reference.sync.unsyncedSec[0] - 4.5) < 0.05);
});

test("a sound event the reference itself shows no change on is not judged", { skip }, (t) => {
  const { referenceAnalysis, evaluate } = fixture(t, { referenceClicks: [3, 4.5, 6, 9] });
  const result = evaluate(storyboard({ referenceAnalysis }), { framePairs: false });
  assert.ok(!codes(result).includes("reference-sound-unsynced"), JSON.stringify(result.reference.sync));
  assert.equal(result.reference.sync.judged, 3);
  assert.ok(result.reference.sync.referenceStillSec.length === 1 && Math.abs(result.reference.sync.referenceStillSec[0] - 4.5) < 0.05);
});

test("without the reference video every sound event is judged", { skip }, (t) => {
  const { referenceAnalysis, evaluate } = fixture(t, { referenceClicks: [3, 4.5, 6, 9], edit: (report) => ({ ...report, source: { ...report.source, path: "missing.mp4" } }) });
  const result = evaluate(storyboard({ referenceAnalysis }), { framePairs: false });
  assert.match(result.reference.sync.basis, /every reference sound event/);
  assert.ok(Math.abs(result.reference.sync.unsyncedSec[0] - 4.5) < 0.05, JSON.stringify(result.reference.sync));
});

test("a shot moving far more or less than the reference is listed with both values", { skip }, (t) => {
  const { referenceAnalysis, evaluate } = fixture(t, { edit: (report) => { report.segments[1].motion.meanShare = 0.5; return report; } });
  const result = evaluate(storyboard({ referenceAnalysis }));
  const finding = result.findings.find((entry) => entry.code === "reference-motion-mismatch");
  assert.ok(finding && finding.message.includes("shot-002") && finding.message.includes("vs reference 0.5"));
  assert.deepEqual(result.reference.motion.mismatches, ["shot-002"]);
});

test("an analysis whose hash changed fails without being compared", { skip }, (t) => {
  const { referenceAnalysis, evaluate } = fixture(t);
  const result = evaluate(storyboard({ referenceAnalysis: { ...referenceAnalysis, sha256: "0".repeat(64) } }));
  assert.equal(result.status, "failed");
  assert.ok(codes(result).includes("reference-analysis-hash-mismatch"));
  assert.equal(result.reference.status, "hash-mismatch");
  assert.equal(result.reference.alignment, undefined);
});

test("an analysis without shots or sound reports those checks unmeasured, not passed", { skip }, (t) => {
  const windows = fixture(t, { edit: (report) => { report.segments = report.segments.map((segment) => ({ ...segment, reason: "ordered-window" })); return report; } });
  const result = windows.evaluate(storyboard({ referenceAnalysis: windows.referenceAnalysis }), { framePairs: false });
  assert.equal(result.reference.alignment.status, "unmeasured");
  assert.equal(result.reference.motion.status, "unmeasured");
  assert.equal(result.reference.sync.status, "unmeasured");
  assert.equal(result.reference.framePairs.status, "unmeasured");
  const silent = fixture(t, { edit: (report) => { report.segments.forEach((segment) => { segment.soundEvents = []; }); return report; } });
  const quiet = silent.evaluate(storyboard({ referenceAnalysis: silent.referenceAnalysis }), { framePairs: false });
  assert.equal(quiet.reference.alignment.status, "compared");
  assert.equal(quiet.reference.sync.status, "unmeasured");
  assert.match(quiet.reference.sync.reason, /no sound events/);
});

test("frame pairs are unmeasured when the source is missing, changed or a different shape", { skip }, (t) => {
  for (const [edit, pattern] of [
    [(report) => ({ ...report, source: { ...report.source, path: "missing.mp4" } }), /not found/],
    [(report) => ({ ...report, source: { ...report.source, sha256: "1".repeat(64) } }), /differs from the sha256/],
    [(report) => ({ ...report, source: { ...report.source, width: 100, height: 100 } }), /aspect ratios differ: render 160x90, reference 100x100/],
  ]) {
    const { referenceAnalysis, evaluate } = fixture(t, { edit });
    const result = evaluate(storyboard({ referenceAnalysis }));
    assert.equal(result.reference.framePairs.status, "unmeasured");
    assert.match(result.reference.framePairs.reason, pattern);
    assert.equal(result.reference.alignment.status, "compared");
  }
});

test("a narrowed range covers only that range and leaves the other checks unchanged", { skip }, (t) => {
  const { referenceAnalysis, evaluate } = fixture(t);
  const board = storyboard({ referenceAnalysis });
  const full = evaluate(board);
  const narrow = evaluate(board, { framePairs: { startSec: 2.9, endSec: 3.1, fps: 30 } });
  assert.deepEqual(narrow.reference.framePairs.pairs.map((pair) => pair.atSec), [2.9, 2.933, 2.967, 3, 3.033, 3.067, 3.1]);
  for (const key of ["alignment", "motion", "sync"]) assert.deepEqual(narrow.reference[key], full.reference[key]);
});

test("over the pair cap the skipped range and a narrower command are named", { skip }, (t) => {
  const { referenceAnalysis, evaluate } = fixture(t);
  const result = evaluate(storyboard({ referenceAnalysis }), { maxFramePairs: 10, framePairCommand: "designer-pipeline verify film-render --storyboard s.json --video v.mp4" });
  const pairs = result.reference.framePairs;
  assert.equal(pairs.count, 10);
  assert.equal(pairs.skipped.pairs, 26);
  assert.match(pairs.skipped.command, /^designer-pipeline verify film-render .* --start [0-9.]+ --end [0-9.]+ --fps \d+$/);
  assert.equal(result.status, "passed");
});

test("verify film-render takes the range flags together and writes the pair sheet", { skip }, (t) => {
  const { dir, referenceAnalysis } = fixture(t);
  fs.writeFileSync(path.join(dir, "storyboard.json"), JSON.stringify(storyboard({ referenceAnalysis })));
  const call = (...args) => spawnSync(process.execPath, [CLI, "verify", "film-render", "--root", dir, "--storyboard", path.join(dir, "storyboard.json"), "--video", path.join(dir, "reference.mp4"), "--output", path.join(dir, "out"), ...args], { encoding: "utf8" });
  const partial = call("--start", "2.9");
  assert.equal(partial.status, 1);
  assert.match(partial.stdout + partial.stderr, /--start, --end and --fps together/);
  const ok = call("--start", "2.9", "--end", "3.1", "--fps", "30");
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  assert.equal(JSON.parse(ok.stdout).reference.framePairs.count, 7);
  assert.ok(fs.existsSync(path.join(dir, "out", "pairs", "index.html")));
});
