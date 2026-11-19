"use strict";

// Picture checks shared by the film render gate and the composition gate: synthetic videos and
// screenshots that each show one defect, and clean ones that must not be flagged.

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { after, test } = require("node:test");
const { videoPictureChecks, stillPictureChecks } = require("../skill/scripts/picture-qc-core.cjs");
const { checkComposition } = require("../skill/scripts/composition-core.cjs");
const { checkStoryboard, evaluateFilmRender, probe } = require("../skill/scripts/film-core.cjs");

const tools = { ffmpeg: "ffmpeg", ffprobe: "ffprobe" };
const ff = spawnSync("ffmpeg", ["-version"], { encoding: "utf8", windowsHide: true });
const unavailable = ff.error || ff.status !== 0 ? "ffmpeg is required" : false;
const root = fs.mkdtempSync(path.join(os.tmpdir(), "picture-qc-"));
after(() => fs.rmSync(root, { recursive: true, force: true }));
const codes = (result) => result.findings.map((finding) => finding.code);
const example = () => JSON.parse(fs.readFileSync(path.join(__dirname, "../skill/references/film-choreography/storyboard.example.json"), "utf8"));

function make(name, args) {
  const file = path.join(root, `${name}.mp4`);
  const result = spawnSync("ffmpeg", ["-v", "error", "-y", ...args, "-pix_fmt", "yuv420p", "-r", "30", file], { encoding: "utf8", windowsHide: true });
  assert.equal(result.status, 0, result.stderr);
  return file;
}

const check = (file, options = {}) => videoPictureChecks(file, { ...tools, media: probe(file, tools), ...options });
// A textured, colourful, moving picture: nothing to flag.
const lively = (name, seconds = 8) => make(name, ["-f", "lavfi", "-i", `testsrc2=s=640x360:d=${seconds}:r=30`]);

test("a lively, colourful film raises no picture finding", { skip: unavailable }, () => {
  const result = check(lively("lively"));
  assert.deepEqual(codes(result), []);
  assert.ok(result.metrics.colourfulTenthShare > 0.06);
});

test("too dark, colourless and slow open are measured over the whole film", { skip: unavailable }, () => {
  const dark = make("dark", ["-f", "lavfi", "-i", "testsrc2=s=640x360:d=8:r=30", "-vf", "format=gray,eq=brightness=-0.42:contrast=0.35"]);
  const result = check(dark);
  assert.ok(codes(result).includes("picture-too-dark"), JSON.stringify(result.metrics));
  assert.ok(codes(result).includes("colourless"));
  assert.equal(check(dark, { monochrome: true }).findings.some((finding) => finding.code === "colourless"), false);
  const still = make("still-open", ["-f", "lavfi", "-i", "testsrc2=s=640x360:d=6:r=30", "-vf", "trim=start=0:end=0.04,loop=loop=80:size=2,setpts=N/30/TB,trim=end=2.5,setpts=PTS-STARTPTS"]);
  assert.ok(codes(check(still)).includes("slow-open"));
});

test("a violet ground over most of the film reads as the AI palette", { skip: unavailable }, () => {
  const violet = make("violet", ["-f", "lavfi", "-i", "color=c=0x5a3fd8:s=640x360:d=6:r=30", "-f", "lavfi", "-i", "testsrc2=s=160x90:d=6:r=30", "-filter_complex", "[0][1]overlay=x='40+t*60':y=130"]);
  const result = check(violet);
  assert.ok(codes(result).includes("ai-palette"), JSON.stringify(result.metrics));
  assert.ok(result.metrics.violetFrameShare > 0.3);
});

test("a blank stretch inside the film fails, a one-frame pop and a repeated picture warn", { skip: unavailable }, () => {
  const blank = make("blank", ["-f", "lavfi", "-i", "testsrc2=s=640x360:d=2:r=30", "-f", "lavfi", "-i", "color=c=black:s=640x360:d=0.6:r=30", "-f", "lavfi", "-i", "testsrc2=s=640x360:d=2:r=30", "-filter_complex", "[0][1][2]concat=n=3:v=1:a=0"]);
  const blankResult = check(blank);
  const finding = blankResult.findings.find((entry) => entry.code === "blank-stretch");
  assert.equal(finding?.severity, "error");
  assert.ok(Math.abs(blankResult.metrics.blankSec[0][0] - 2) < 0.1);

  const pop = make("pop", ["-f", "lavfi", "-i", "color=c=0x406080:s=640x360:d=1:r=30", "-f", "lavfi", "-i", "color=c=white:s=640x360:d=0.03:r=30", "-f", "lavfi", "-i", "color=c=0x406080:s=640x360:d=1:r=30", "-filter_complex", "[0][1][2]concat=n=3:v=1:a=0"]);
  const popResult = check(pop);
  assert.ok(codes(popResult).includes("one-frame-pop"), JSON.stringify(popResult.metrics));
  assert.ok(Math.abs(popResult.metrics.popsSec[0] - 1) < 0.05);

  // The same still picture for 3 s at the start and again 7 s later.
  const card = path.join(root, "card.png");
  assert.equal(spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc=s=640x360:d=1", "-frames:v", "1", card], { windowsHide: true }).status, 0);
  const repeat = make("repeat", ["-loop", "1", "-t", "3", "-i", card, "-f", "lavfi", "-i", "testsrc2=s=640x360:d=7:r=30", "-loop", "1", "-t", "3", "-i", card, "-filter_complex", "[0]fps=30,format=yuv420p[a];[1]format=yuv420p[b];[2]fps=30,format=yuv420p[c];[a][b][c]concat=n=3:v=1:a=0"]);
  const repeatResult = check(repeat);
  assert.ok(codes(repeatResult).includes("picture-repeats"), JSON.stringify(repeatResult.metrics));
  // A picture that keeps changing (cellular automaton) repeats nothing.
  const evolving = make("evolving", ["-f", "lavfi", "-i", "life=s=320x180:rate=30:ratio=0.3:seed=7:mold=10:life_color=#e0c020:death_color=#203060,trim=duration=14,scale=640:360:flags=neighbor"]);
  assert.equal(check(evolving).metrics.repeatedSeconds, 0);
});

test("frozen stretches outside planned holds warn; holds are left alone", { skip: unavailable }, () => {
  const motion = Array.from({ length: 60 }, (_, i) => ({ atSec: (i + 1) / 10, share: i >= 20 && i < 40 ? 0 : 0.05 }));
  const video = lively("frozen-base", 6);
  const loose = check(video, { motion, beats: [{ id: "a", role: "action", startSec: 0, endSec: 6, transformation: { kind: "camera-move" } }] });
  assert.ok(codes(loose).includes("frozen-stretch"));
  assert.deepEqual(loose.metrics.frozenSec, [[2, 4]]);
  const held = check(video, { motion, beats: [{ id: "a", role: "action", startSec: 0, endSec: 2, transformation: { kind: "camera-move" } }, { id: "hold", role: "title-hold", startSec: 2, endSec: 4 }, { id: "b", role: "action", startSec: 4, endSec: 6, transformation: { kind: "camera-move" } }] });
  assert.equal(codes(held).includes("frozen-stretch"), false);
});

test("an action beat that is only a pan over a still picture is camera-only; a subject moving on texture is not", { skip: unavailable }, () => {
  const still = path.join(root, "wide.png");
  assert.equal(spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc=s=1600x400:d=1", "-frames:v", "1", still], { windowsHide: true }).status, 0);
  const pan = make("pan", ["-loop", "1", "-t", "4", "-i", still, "-vf", "fps=30,crop=640:360:'t*120':20"]);
  const beats = [{ id: "pan", role: "action", startSec: 0, endSec: 4, transformation: { kind: "state-change" } }];
  const panned = check(pan, { beats });
  assert.ok(codes(panned).includes("camera-only-action"), JSON.stringify(panned.metrics.subjectAction));
  assert.equal(check(pan, { beats: [{ ...beats[0], transformation: { kind: "camera-move" } }] }).metrics.subjectAction, undefined);
  const acting = make("acting", ["-loop", "1", "-t", "4", "-i", still, "-f", "lavfi", "-i", "color=c=0xffcc00:s=160x160:d=4:r=30", "-filter_complex", "[0]fps=30,crop=640:360:0:20[bg];[bg][1]overlay=x='60+t*110':y='100+40*sin(t*3)'"]);
  const result = check(acting, { beats });
  assert.equal(codes(result).includes("camera-only-action"), false, JSON.stringify(result.metrics.subjectAction));
});

test("the composition gate warns on a violet or muddy UI screenshot, not on a film frame", () => {
  const image = (width, height, paint) => {
    const data = Buffer.alloc(width * height * 4);
    for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
      const [r, g, b] = paint(x, y);
      const i = (y * width + x) * 4;
      data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255;
    }
    return { width, height, data };
  };
  const card = (x, y) => x > 200 && x < 760 && y > 120 && y < 420;
  const violet = image(960, 540, (x, y) => (card(x, y) ? [250, 250, 252] : [70 + (x >> 4), 50, 200 - (y >> 4)]));
  assert.ok(codes(checkComposition(violet, { profile: "ui" })).includes("ai-palette"));
  assert.equal(codes(checkComposition(violet, { profile: "frame" })).includes("ai-palette"), false);
  assert.equal(checkComposition(violet, { profile: "ui", allow: ["ai-palette"] }).allowed[0].code, "ai-palette");
  const muddy = image(960, 540, (x, y) => (card(x, y) ? [38, 36, 40] : [14, 14, 18]));
  assert.ok(codes(checkComposition(muddy, { profile: "poster" })).includes("picture-too-dark"));
  const lit = image(960, 540, (x, y) => (card(x, y) ? [235, 228, 210] : [14, 14, 18]));
  assert.equal(stillPictureChecks({ width: 96, height: 54, cells: Float64Array.from({ length: 96 * 54 * 3 }, (_, i) => { const cell = Math.floor(i / 3); return card((cell % 96) * 10, Math.floor(cell / 96) * 10) ? 230 : 14; }) }).findings.length, 0);
  assert.equal(codes(checkComposition(lit, { profile: "ui" })).includes("picture-too-dark"), false);
});

test("the storyboard warns on too many risers, a sound on every cut, a thin sound plan and a long end card", () => {
  const board = example();
  const thin = checkStoryboard(board);
  assert.ok(codes(thin).includes("sound-thin"));
  assert.equal(thin.findings.find((finding) => finding.code === "sound-thin").severity, "warn");
  board.durationSec = 12;
  board.sound.cues.push(...[1, 2, 3, 4, 5, 6].map((n) => ({ id: `hit-${n}`, atSec: n * 1.5, kind: "impact", note: "lands" })), ...[1, 2, 3].map((n) => ({ id: `rise-${n}`, atSec: n * 3, kind: "riser", note: "build" })));
  const busy = checkStoryboard(board);
  assert.ok(codes(busy).includes("sound-risers-many"));
  assert.equal(codes(busy).includes("sound-thin"), false);
  for (const [index, beat] of board.beats.entries()) if (index) beat.handoff = "hard-cut";
  board.sound.cues.push(...board.beats.slice(1).map((beat) => ({ id: `cut-${beat.id}`, atSec: beat.startSec, kind: "accent", note: "cut" })));
  assert.ok(codes(checkStoryboard(board)).includes("sound-on-every-cut"));
  const long = example();
  long.beats.at(-2).endSec = 6;
  long.beats.at(-1).startSec = 6;
  const ended = checkStoryboard(long);
  assert.equal(ended.findings.find((finding) => finding.code === "end-card-long")?.beatId, "brand");
});

test("the render gate carries the picture checks, their metrics and the phone and thumbnail sheets", { skip: unavailable }, () => {
  const board = example();
  const video = lively("render", board.durationSec);
  const out = path.join(root, "evidence");
  const result = evaluateFilmRender(board, video, { outDir: out });
  assert.ok(result.picture && typeof result.picture.violetFrameShare === "number");
  for (const sheet of [result.contactSheet.sheet, result.contactSheet.phoneSheet, result.contactSheet.thumbSheet]) assert.ok(fs.existsSync(path.join(out, sheet)), sheet);
  const width = (file) => Number(spawnSync("ffprobe", ["-v", "error", "-show_entries", "stream=width", "-of", "csv=p=0", path.join(out, file)], { encoding: "utf8", windowsHide: true }).stdout.trim());
  assert.ok(width(result.contactSheet.phoneSheet) < width(result.contactSheet.sheet));
  assert.ok(width(result.contactSheet.thumbSheet) < width(result.contactSheet.phoneSheet));
  assert.equal(evaluateFilmRender(board, video, { picture: false }).picture, undefined);
});
