"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { test } = require("node:test");
const { sha256 } = require("../skill/scripts/contract-utils.cjs");
const { decodePng, encodePng } = require("../skill/scripts/png-core.cjs");
const pixels = require("../skill/tools/visual-diagnostics/pixels.cjs");
const { detectShotCuts, measurePixels, trackVideo } = require("../skill/scripts/reference-frames-core.cjs");
const { analyzeVideo, checkVideoAnalysis } = require("../skill/scripts/reference-video-core.cjs");

const available = ["ffmpeg", "ffprobe"].every(bin => spawnSync(bin, ["-version"], { windowsHide: true }).status === 0);
const cli = path.resolve(__dirname, "../skill/scripts/designer-pipeline.cjs");

function workspace(t, name) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `${name}-`));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}

function ffmpeg(args) {
  const made = spawnSync("ffmpeg", ["-v", "error", ...args], { windowsHide: true, encoding: "utf8" });
  assert.equal(made.status, 0, made.stderr);
}

// width x height RGB image filled with one colour, then painted by `paint(set)`.
function rgbImage(width, height, fill, paint) {
  const data = Buffer.alloc(width * height * 3);
  for (let p = 0; p < width * height; p += 1) data.set(fill, p * 3);
  paint((x, y, color) => data.set(color, (y * width + x) * 3));
  return { width, height, data };
}

function writePng(file, image) {
  const data = Buffer.alloc(image.width * image.height * 4, 255);
  for (let p = 0; p < image.width * image.height; p += 1) image.data.copy(data, p * 4, p * 3, p * 3 + 3);
  fs.writeFileSync(file, encodePng({ width: image.width, height: image.height, data }));
}

test("a one-pixel line keeps its colour and a 0.1% accent keeps its share", () => {
  const image = rgbImage(200, 100, [250, 250, 250], set => {
    for (let x = 20; x < 180; x += 1) set(x, 40, [228, 0, 43]);
    for (let n = 0; n < 20; n += 1) set(100 + (n % 5), 70 + Math.floor(n / 5), [255, 245, 0]);
  });
  const whole = pixels.parseRegion("0,0,200,100", 200, 100);
  const exact = pixels.exactColors(image, whole);
  assert.deepEqual(exact.colors.map(entry => entry.color), ["#fafafa", "#e4002b", "#fff500"], "three exact colours, none blended");
  const accents = pixels.accentColors(image, whole);
  assert.deepEqual(accents.map(entry => [entry.color, entry.pixels, entry.share]), [["#e4002b", 160, .008], ["#fff500", 20, .001]]);
  const rule = pixels.inkRule({ dark: true, threshold: 128 });
  const measured = pixels.measureRegion(image, whole, rule);
  assert.deepEqual([measured.inkLeft, measured.inkRight, measured.inkTop, measured.inkBottom], [20, 179, 40, 40]);
  assert.deepEqual(pixels.inkRuns(image, whole, rule).rows.runs, [{ start: 40, end: 40, length: 1, gapBefore: null }]);
  assert.equal(pixels.measureRegion(image, pixels.parseRegion("100,40,1,1", 200, 100), rule).color, "#e4002b", "a single pixel is read unaveraged");
});

test("runs give bar starts, lengths and the gaps between them; ink rules and regions reject bad input", () => {
  const image = rgbImage(120, 10, [0, 0, 0], set => { for (const [from, to] of [[10, 19], [25, 54], [60, 61]]) for (let x = from; x <= to; x += 1) for (let y = 2; y < 8; y += 1) set(x, y, [254, 244, 0]); });
  const row = pixels.parseRegion("0,5,120,1", 120, 10);
  assert.deepEqual(pixels.inkRuns(image, row, pixels.inkRule({ threshold: 96 })).columns.runs, [
    { start: 10, end: 19, length: 10, gapBefore: null }, { start: 25, end: 54, length: 30, gapBefore: 5 }, { start: 60, end: 61, length: 2, gapBefore: 5 },
  ]);
  assert.equal(pixels.inkRuns(image, row, pixels.inkRule({ threshold: 96 }), { gap: 6 }).columns.count, 1, "a larger --gap joins runs");
  assert.equal(pixels.measureRegion(image, row, pixels.inkRule({ color: "#fef400", tolerance: 8 })).inkPixels, 42);
  assert.equal(pixels.measureRegion(image, row, pixels.inkRule({ color: "#ff0000", tolerance: 8 })).inkPixels, 0);
  assert.throws(() => pixels.parseRegion("100,0,30,5", 120, 10), /leaves the 120x10 frame/);
  assert.throws(() => pixels.parseRegion("1,2,3", 120, 10), /x,y,w,h/);
  assert.throws(() => pixels.inkRule({ color: "yellow" }), /six-digit hex/);
  assert.throws(() => pixels.inkRule({ threshold: 300 }), /0 to 255/);
});

test("a series splits into holds and changes; blips and an ease fit are named", () => {
  const fade = [...Array(20).fill(0), ...Array.from({ length: 31 }, (_, i) => Math.round(255 * i / 30)), ...Array(20).fill(255)];
  const [black, ramp, white] = pixels.seriesSegments(fade, { tolerance: 2, minHold: 4 });
  assert.deepEqual([black.kind, black.start, black.end, black.value], ["hold", 0, 20, 0]);
  assert.deepEqual([ramp.kind, ramp.start, ramp.end, ramp.frames, ramp.from, ramp.to], ["change", 21, 50, 29, 0, 255]);
  assert.equal(ramp.fit.best.ease, "linear");
  assert.ok(Math.abs(ramp.fit.best.frames - 30) <= 1.5, JSON.stringify(ramp.fit));
  assert.deepEqual([white.start, white.value], [50, 255]);

  // An ease-out stops moving a pixel long before it ends: the arrival is early, the fit recovers the length.
  const bar = [...Array(10).fill(null), ...Array.from({ length: 88 }, (_, i) => Math.round(245 + 262 * (1 - (1 - i / 87) ** 3))), ...Array(30).fill(507)];
  const growth = pixels.seriesSegments(bar, { tolerance: 1, minHold: 6 }).find(segment => segment.kind === "change");
  assert.deepEqual([growth.start, growth.from], [10, null]);
  assert.ok(growth.frames < 80, `pixel arrival comes early (${growth.frames})`);
  assert.equal(growth.fit.best.ease, "out-cubic");
  assert.ok(Math.abs(growth.fit.best.frames - 87) <= 2, JSON.stringify(growth.fit));

  // 24 fps in 60 fps: a 2-3 stair is one change, and a three-frame flash inside it is a blip.
  const stair = [...Array(12).fill(0)];
  for (let step = 1; step <= 12; step += 1) for (let n = 0; n < (step % 2 ? 2 : 3); n += 1) stair.push(step === 6 ? 240 : step * 10);
  stair.push(...Array(12).fill(120));
  const segments = pixels.seriesSegments(stair, { tolerance: 2, minHold: 6 });
  assert.deepEqual(segments.map(segment => segment.kind), ["hold", "change", "hold"]);
  assert.deepEqual(segments[1].blips, [{ start: 24, end: 26, frames: 3, value: 240 }]);

  const step = pixels.seriesSegments([...Array(8).fill(10), ...Array(8).fill(200)], { tolerance: 2, minHold: 4 });
  assert.deepEqual([step[1].start, step[1].end, step[1].frames], [8, 8, 0], "a cut is a change of 0 frames");
  const jitter = pixels.seriesSegments([506, 506, 507, 507, 506, 506, 508, 508, 506, 506, 507, 506], { tolerance: 1, minHold: 4 });
  assert.equal(jitter.filter(segment => segment.kind === "hold").length, 1, "jitter around one level stays one hold");

  const flash = pixels.seriesSegments([...Array(8).fill(0), 255, 255, 255, ...Array(8).fill(0)], { tolerance: 2, minHold: 4 });
  assert.deepEqual([flash[1].from, flash[1].to, flash[1].frames], [0, 0, 3]);
  assert.deepEqual(flash[1].blips, [{ start: 8, end: 10, frames: 3, value: 255 }], "a flash that interrupts a hold is named");
  const blackField = pixels.seriesSegments([...Array(8).fill(200), 0, ...Array(8).fill(200)], { tolerance: 2, minHold: 4 });
  assert.deepEqual(blackField[1].blips, [{ start: 8, end: 8, frames: 1, value: 0 }], "so is a one-frame black field");
  const plain = pixels.seriesSegments([...Array(8).fill(0), 40, 90, 150, 210, 250, ...Array(8).fill(255)], { tolerance: 2, minHold: 4 });
  assert.equal(plain[1].blips, undefined, "a plain ramp between two holds has no blip");
  assert.throws(() => pixels.seriesSegments([1, 2], { tolerance: 1, minHold: 1 }), /minimum hold/);
});

// A changes record as frameChanges returns it: each frame shows picture A, B or W; `moves` marks
// frames whose content moved inside the same picture.
function syntheticChanges(frames) {
  const count = frames.length, change = new Float32Array(count), layout = new Float32Array(count), hist = new Uint16Array(count * 128);
  const bin = { A: 2, B: 20, W: 31 };
  frames.forEach((frame, i) => {
    for (let q = 0; q < 4; q += 1) hist[i * 128 + q * 32 + bin[frame.picture]] = 1296;
    change[i] = frame.change || 0; layout[i] = frame.layout || 0;
  });
  return { first: 0, count, change, layout, hist };
}

test("cuts stand out from their neighbours; flashes and busy motion do not split a shot", () => {
  const at = index => index / 60;
  const holds = Array.from({ length: 90 }, (_, i) => ({ picture: i < 30 ? "A" : "B", ...(i === 30 ? { change: .5, layout: .9 } : {}) }));
  assert.deepEqual(detectShotCuts(syntheticChanges(holds), at, .18).cuts, [30], "a cut between two holds");

  // Every second frame moves by a similar amount; frame 40 is a little stronger and a layout peak.
  const busy = Array.from({ length: 90 }, (_, i) => ({ picture: "A", ...(i % 2 === 0 && i ? { change: .3, layout: .25 } : {}) }));
  busy[40] = { picture: "A", change: .36, layout: .35 };
  const action = detectShotCuts(syntheticChanges(busy), at, .18);
  assert.deepEqual(action.cuts, [], "a change like its neighbours is not a cut");
  assert.deepEqual(action.unresolved, [40], "the local peak is kept for the reader");

  const flash = Array.from({ length: 90 }, (_, i) => ({ picture: i === 20 ? "W" : "A", ...(i === 20 || i === 21 ? { change: .7, layout: 1 } : {}) }));
  const strobe = detectShotCuts(syntheticChanges(flash), at, .18);
  assert.deepEqual([strobe.cuts, strobe.flashes], [[], [21]], "white for one frame and back is one shot");

  // A wipe: three consecutive changed frames each stand out; the cut is the last of them.
  const wipe = Array.from({ length: 90 }, (_, i) => ({ picture: i < 32 ? "A" : "B", ...(i >= 30 && i <= 32 ? { change: .5, layout: .6 } : {}) }));
  wipe[30].picture = "A"; wipe[31].picture = "A";
  assert.deepEqual(detectShotCuts(syntheticChanges(wipe), at, .18).cuts, [32], "hits of one transition give one cut");
  assert.deepEqual(detectShotCuts(syntheticChanges(holds), at, .6).cuts, [], "below --cut-threshold nothing is a cut");

  // A montage of stills cut every 10 frames: each cut's nearest changed frames are other cuts, which must not hide it.
  const montage = Array.from({ length: 60 }, (_, i) => ({ picture: Math.floor(i / 10) % 2 ? "B" : "A", ...(i && i % 10 === 0 ? { change: .5, layout: 1 } : {}) }));
  assert.deepEqual(detectShotCuts(syntheticChanges(montage), at, .18).cuts, [10, 20, 30, 40, 50], "held pictures either side count as still");
});

test("a 24 fps picture in a 60 fps stream splits only at its cut and reports its cadence", { skip: !available }, t => {
  const root = workspace(t, "reference-pulldown");
  ffmpeg(["-f", "lavfi", "-i", "testsrc2=size=192x108:rate=24:duration=2", "-f", "lavfi", "-i", "mandelbrot=size=192x108:rate=24:end_scale=0.3", "-filter_complex", "[1:v]trim=duration=2,setpts=PTS-STARTPTS,format=yuv420p[b];[0:v]format=yuv420p[a];[a][b]concat=n=2:v=1:a=0,fps=60[v]", "-map", "[v]", "-c:v", "ffv1", path.join(root, "pulldown.mkv")]);
  const report = analyzeVideo(root, { path: "pulldown.mkv", output: "shots", shots: true }).report;
  assert.equal(report.segments.length, 2, JSON.stringify(report.candidateCutsSec));
  assert.ok(Math.abs(report.segments[1].startSec - 2) <= 1 / 24 + 1e-6, `cut at ${report.segments[1].startSec}`);
  const cadence = report.segments[0].cadence;
  assert.deepEqual(Object.keys(cadence.spacing).sort(), ["2", "3"], JSON.stringify(cadence));
  assert.ok(Math.abs(cadence.contentFps - 24) <= 1, `content fps ${cadence.contentFps}`);
  assert.equal(cadence.frames, 120);
  assert.ok(report.segments.every(segment => Array.isArray(segment.unresolvedChangesSec)));

  // One white frame in a continuous shot: no new segment, the flash is listed and sampled.
  ffmpeg(["-f", "lavfi", "-i", "testsrc2=size=192x108:rate=24:duration=3", "-vf", "drawbox=enable='eq(n,30)':color=white:t=fill", "-c:v", "ffv1", path.join(root, "flash.mkv")]);
  const flashed = analyzeVideo(root, { path: "flash.mkv", output: "flash", shots: true }).report;
  assert.equal(flashed.segments.length, 1, JSON.stringify(flashed.candidateCutsSec));
  assert.deepEqual(flashed.segments[0].unresolvedChangesSec.map(at => Math.round(at * 24)), [31], "the return from the flash is kept as an unresolved change");
  assert.ok(flashed.frames.some(frame => frame.sourceFrameIndex === 31), "with a sampled frame on it");
  assert.match(flashed.sampling.limitations.join("\n"), /1 strong change did not split a shot/);

  // A held picture has no cadence.
  ffmpeg(["-f", "lavfi", "-i", "color=c=gray:s=64x48:r=24:d=1", "-c:v", "ffv1", path.join(root, "held.mkv")]);
  const held = analyzeVideo(root, { path: "held.mkv", output: "held", shots: true }).report.segments[0].cadence;
  assert.deepEqual([held.changedFrames, held.contentFps], [0, null]);
});

test("shot budget keeps a frame for every shot, spends the rest on the longest and says what was cut short", { skip: !available }, t => {
  const root = workspace(t, "reference-budget");
  // Shots of 1 s, 2 s and 1 s.
  ffmpeg(["-f", "lavfi", "-i", "color=c=red:s=64x48:r=24:d=1", "-f", "lavfi", "-i", "color=c=white:s=64x48:r=24:d=2", "-f", "lavfi", "-i", "color=c=blue:s=64x48:r=24:d=1", "-filter_complex", "[0:v][1:v][2:v]concat=n=3:v=1:a=0[v]", "-map", "[v]", "-c:v", "ffv1", path.join(root, "input.mkv")]);
  const raised = analyzeVideo(root, { path: "input.mkv", output: "raised", shots: true, maxFrames: 2, sampleFps: 1 }).report;
  assert.equal(raised.sampling.maxFrames, 3, "the budget in force is recorded");
  assert.deepEqual(raised.segments.map(segment => segment.frameIds.length), [1, 1, 1], "every shot keeps its middle frame");
  assert.equal(raised.sampling.budgetLimited, true);
  const lines = raised.sampling.limitations.join("\n");
  assert.match(lines, /frame budget was raised from 2 to 3 so that every detected shot keeps one frame/);
  assert.match(lines, /3 of 3 detected shots kept fewer than their first, middle and last frames \(shot-001 to shot-003\)\. Rerun with --max-frames 9 /);
  assert.equal(raised.sampling.limitations.filter(line => /detected shots kept fewer/.test(line)).length, 1, "one grouped line, not one per shot");

  const ordered = analyzeVideo(root, { path: "input.mkv", output: "ordered", shots: true, maxFrames: 5, sampleFps: 1 }).report;
  assert.deepEqual(ordered.segments.map(segment => segment.frameIds.length), [1, 3, 1], "first and last frames go to the longest shot first");

  const roomy = analyzeVideo(root, { path: "input.mkv", output: "roomy", shots: true }).report;
  assert.equal(roomy.sampling.maxFrames, 160, "the default budget is at least 160");
  assert.ok(roomy.segments.every(segment => segment.frameIds.length >= 3));

  const reportPath = path.join(root, "roomy", "report.json");
  for (const mutate of [
    value => { value.segments[0].unresolvedChangesSec = [3.5]; },
    value => { value.segments[1].unresolvedChangesSec = [1.6, 1.5]; },
    value => { value.segments[0].cadence.changedFrames = 99; },
    value => { value.segments[0].cadence.spacing = { 9: 1 }; },
  ]) {
    const invalid = structuredClone(roomy); mutate(invalid);
    fs.writeFileSync(reportPath, JSON.stringify(invalid));
    assert.throws(() => checkVideoAnalysis(root, { path: "roomy/report.json", sha256: sha256(fs.readFileSync(reportPath)) }, roomy.source), /unresolvedChangesSec|cadence/);
  }
});

// 320x180, 60 fps, limited-range 4:2:0. A block fades from black to white over frames 20-50;
// a 1 px bar on row 100 holds 20 px, then grows by 4 px a frame from frame 10 to frame 70.
function titleCard(file, extra = []) {
  const lum = "16+219*if(between(X,200,259)*between(Y,20,59),clip((N-20)/30,0,1),if(eq(Y,100)*lt(X,20+4*clip(N-10,0,60)),1,0))";
  ffmpeg(["-f", "lavfi", "-i", "color=c=black:s=320x180:r=60:d=2", "-vf", `format=yuv420p,geq=lum='${lum}':cb=128:cr=128`, "-c:v", "ffv1", ...extra, file]);
}

test("regions are tracked frame by frame with source frame numbers, on limited-range 4:2:0 rows too", { skip: !available }, t => {
  const root = workspace(t, "reference-track");
  titleCard(path.join(root, "card.mkv"));
  const tracked = trackVideo(root, { path: "card.mkv", output: "track", frames: "0-119", tracks: ["block=200,20,60,40", "bar=0,100,320,1"] });
  assert.equal(tracked.status, "measured");
  assert.equal(tracked.semanticAcceptance, "not-assessed");
  assert.deepEqual([tracked.frames.first, tracked.frames.last, tracked.frames.count], [0, 119, 120]);
  const [block, bar] = tracked.probes;
  assert.equal(bar.kind, "row");
  const fade = block.segments.luma.find(segment => segment.kind === "change");
  assert.ok(Math.abs(fade.startFrame - 20) <= 1 && Math.abs(fade.endFrame - 50) <= 1, JSON.stringify(fade));
  assert.deepEqual([fade.from, fade.to], [0, 255], "limited-range black reads 0 and white 255");
  assert.equal(fade.fit.best.ease, "linear");
  const growth = bar.segments.inkRight.find(segment => segment.kind === "change");
  assert.ok(Math.abs(growth.frames - 60) <= 1, JSON.stringify(growth));
  assert.deepEqual([growth.from, growth.to], [19, 259]);

  const track = JSON.parse(fs.readFileSync(path.join(root, tracked.trackPath), "utf8"));
  assert.equal(track.probes[0].series.luma.length, 120);
  assert.ok(Math.abs(track.probes[0].series.luma[35] - 127.5) <= 3, `frame 35 is half way: ${track.probes[0].series.luma[35]}`);
  assert.equal(track.probes[1].series.inkRight[40], 20 + 4 * 30 - 1, "frame 40 shows the bar of frame 40");
  const csv = fs.readFileSync(path.join(root, tracked.csvPath), "utf8").trim().split("\n");
  assert.equal(csv.length, 121);
  assert.match(csv[0], /^sourceFrameIndex,atSec,newPicture,block\.color,block\.luma,/);
  const sheet = decodePng(fs.readFileSync(path.join(root, tracked.sheet.path)));
  assert.ok(sheet.width > 240 && sheet.height > 100);
  assert.equal(tracked.sheet.tiles.length, 60);
  assert.deepEqual([tracked.sheet.tiles[0], tracked.sheet.tiles.at(-1)], [0, 119]);

  // A range named in seconds, on a source whose first timestamp is 2 s: indices and times agree with analyze-video.
  titleCard(path.join(root, "offset.mkv"), ["-output_ts_offset", "2"]);
  const sampled = analyzeVideo(root, { path: "offset.mkv", output: "sampled", sampleFps: 12 }).report;
  assert.ok(sampled.timeOriginSec > 1.9);
  const late = trackVideo(root, { path: "offset.mkv", output: "late", startSec: .5, endSec: 1.5, tracks: ["bar=0,100,320,1"] });
  assert.deepEqual([late.frames.first, late.frames.last], [30, 90]);
  const series = JSON.parse(fs.readFileSync(path.join(root, late.trackPath), "utf8")).probes[0].series.inkRight;
  for (const frame of sampled.frames.filter(item => item.sourceFrameIndex >= 30 && item.sourceFrameIndex <= 90)) {
    const row = fs.readFileSync(path.join(root, late.csvPath), "utf8").trim().split("\n")[1 + frame.sourceFrameIndex - 30].split(",");
    assert.equal(Number(row[0]), frame.sourceFrameIndex);
    assert.ok(Math.abs(Number(row[1]) - frame.atSec) < 1e-6, `frame ${frame.sourceFrameIndex} time`);
    assert.equal(series[frame.sourceFrameIndex - 30], 20 + 4 * Math.min(60, Math.max(0, frame.sourceFrameIndex - 10)) - 1, `frame ${frame.sourceFrameIndex} pixels`);
  }

  for (const [options, message] of [
    [{ frames: "0-119", tracks: ["bar=0,100,400,1"] }, /leaves the 320x180 frame/],
    [{ frames: "0-119", tracks: ["bar=0,100,320,1", "bar=0,50,320,1"] }, /names must be distinct/],
    [{ frames: "0-119", tracks: ["0,100,320,1"] }, /name=x,y,w,h/],
    [{ tracks: ["bar=0,100,320,1"] }, /name the range once/],
    [{ frames: "0-119", startSec: 0, endSec: 1, tracks: ["bar=0,100,320,1"] }, /name the range once/],
    [{ frames: "0-500", tracks: ["bar=0,100,320,1"] }, /inside 0-119/],
    [{ frames: "0-119", tracks: [] }, /1 to 16 --track/],
    [{ frames: "0-119", tracks: ["bar=0,100,320,1"], minHold: 1 }, /--min-hold/],
  ]) {
    assert.throws(() => trackVideo(root, { path: "card.mkv", output: "rejected", ...options }), message);
    assert.equal(fs.existsSync(path.join(root, "rejected")), false, "a rejected request writes nothing");
  }
  assert.throws(() => trackVideo(root, { path: "card.mkv", output: "track", frames: "0-119", tracks: ["bar=0,100,320,1"] }), /new or empty directory/);
});

test("pulled-down ranges give lengths in content frames, and long ranges are refused", { skip: !available }, t => {
  const root = workspace(t, "reference-track-cadence");
  // A block that brightens by 8 levels on each 24 fps picture for 1 s, carried in a 60 fps stream.
  ffmpeg(["-f", "lavfi", "-i", "color=c=black:s=64x48:r=24:d=2", "-vf", "format=yuv420p,geq=lum='16+8*clip(N-6,0,24)':cb=128:cr=128,fps=60", "-c:v", "ffv1", path.join(root, "ramp.mkv")]);
  const tracked = trackVideo(root, { path: "ramp.mkv", output: "track", frames: "0-119", tracks: ["block=8,8,16,16"] });
  assert.ok(Math.abs(tracked.cadence.contentFps - 24) <= 1.5, JSON.stringify(tracked.cadence));
  assert.equal(tracked.minHold, 6, "the 2-3 stair of a pulled-down ramp is not read as holds");
  const ramp = tracked.probes[0].segments.luma.find(segment => segment.kind === "change");
  assert.ok(Math.abs(ramp.frames - 60) <= 3, JSON.stringify(ramp));
  assert.ok(Math.abs(ramp.contentFrames - 24) <= 1.5, JSON.stringify(ramp));

  ffmpeg(["-f", "lavfi", "-i", "color=c=black:s=16x16:r=1000:d=20.002", "-c:v", "ffv1", path.join(root, "long.mkv")]);
  assert.throws(() => trackVideo(root, { path: "long.mkv", output: "long", frames: "0-20000", tracks: ["dot=0,0,1,1"] }), /2 to 20000 frames/);
});

test("measure-pixels reads a PNG or one video frame through the CLI and rejects mismatched requests", { skip: !available }, t => {
  const root = workspace(t, "reference-measure");
  writePng(path.join(root, "bars.png"), rgbImage(120, 10, [0, 0, 0], set => { for (const [from, to] of [[10, 19], [25, 54]]) for (let x = from; x <= to; x += 1) for (let y = 2; y < 8; y += 1) set(x, y, [254, 244, 0]); }));
  const run = args => spawnSync(process.execPath, [cli, "--root", root, "reference", ...args, "--json"], { encoding: "utf8", windowsHide: true });
  const measured = run(["measure-pixels", "--path", "bars.png", "--region", "0,0,120,10", "--ink-color", "#fef400", "--ink-tolerance", "4", "--gap", "2"]);
  assert.equal(measured.status, 0, measured.stderr || measured.stdout);
  const result = JSON.parse(measured.stdout);
  assert.deepEqual(result.ink.box, { x: 10, y: 2, width: 45, height: 6, centerX: 32.5, centerY: 5 });
  assert.deepEqual(result.ink.columns.runs.map(item => [item.start, item.length, item.gapBefore]), [[10, 10, null], [25, 30, 5]]);
  assert.deepEqual(result.accents.map(entry => entry.color), ["#fef400"]);
  assert.equal(result.source.kind, "image");
  assert.deepEqual(fs.readdirSync(root).sort(), ["bars.png"], "nothing is written");

  titleCard(path.join(root, "card.mkv"));
  const frame = measurePixels(root, { path: "card.mkv", frames: "40", region: "0,100,320,1" });
  assert.equal(frame.source.frame.sourceFrameIndex, 40);
  assert.ok(Math.abs(frame.source.frame.atSec - 40 / 60) < .001, "Matroska keeps millisecond timestamps");
  assert.deepEqual(frame.ink.columns.runs, [{ start: 0, end: 139, length: 140, gapBefore: null }]);
  assert.deepEqual(frame.exactColors.colors.map(entry => [entry.color, entry.pixels]), [["#000000", 180], ["#ffffff", 140]]);

  const tracked = run(["track-video", "--path", "card.mkv", "--output", "track", "--frames", "0-119", "--track", "block=200,20,60,40", "--track", "bar=0,100,320,1", "--ink", "128", "--min-hold", "4"]);
  assert.equal(tracked.status, 0, tracked.stderr || tracked.stdout);
  assert.equal(JSON.parse(tracked.stdout).probes.length, 2, "--track repeats");

  assert.throws(() => measurePixels(root, { path: "bars.png", region: "100,0,30,5" }), /leaves the 120x10 frame/);
  assert.throws(() => measurePixels(root, { path: "bars.png", frames: "0" }), /a PNG has one image/);
  assert.throws(() => measurePixels(root, { path: "card.mkv" }), /needs --frames/);
  assert.throws(() => measurePixels(root, { path: "card.mkv", frames: "3-9" }), /reads one frame/);
  const unknown = run(["measure-pixels", "--path", "bars.png", "--blur", "3"]);
  assert.equal(unknown.status, 1);
  assert.match(unknown.stdout + unknown.stderr, /UNKNOWN_OPTION/);
});
