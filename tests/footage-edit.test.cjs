"use strict";

// footage transcribe / cut / captions. The recognizers are stood in for by a fake executable
// (child_process.spawnSync is wrapped before the module loads), so the arguments each receives and
// the JSON each writes are checked without a model; ffmpeg runs for real.

const assert = require("node:assert/strict");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { after, test } = require("node:test");

const original = childProcess.spawnSync;
const calls = [];
const FAKE = path.join(os.tmpdir(), "dp-fake-whisper");
const SAID = [["Hello", 0.2, 0.5, 0.98], ["there.", 0.55, 0.9, 0.97], ["World", 2.4, 2.8, 0.4]];
childProcess.spawnSync = (command, args, options) => {
  if (command !== FAKE) return original(command, args, options);
  calls.push(args);
  if (args.includes("--output_dir")) {
    const dir = args[args.indexOf("--output_dir") + 1];
    fs.writeFileSync(path.join(dir, "speech.json"), JSON.stringify({ text: "Hello there. World", segments: [{ words: SAID.map(([word, start, end, probability]) => ({ word, start, end, probability })) }] }));
  } else {
    const base = args[args.indexOf("-of") + 1];
    fs.writeFileSync(`${base}.json`, JSON.stringify({ transcription: SAID.map(([text, from, to]) => ({ text, offsets: { from: from * 1000, to: to * 1000 } })) }));
  }
  return { status: 0, stdout: "", stderr: "" };
};

const { alignLyrics, captionCues, cutFootage, cutPlan, findFlags, readWords, transcribe, writeCaptions } = require("../skill/scripts/footage-core.cjs");

const ff = original("ffmpeg", ["-version"], { encoding: "utf8", windowsHide: true });
const unavailable = ff.error || ff.status !== 0 ? "ffmpeg is required" : false;
const root = fs.mkdtempSync(path.join(os.tmpdir(), "footage-"));
fs.writeFileSync(FAKE, "fake recognizer");
after(() => { fs.rmSync(root, { recursive: true, force: true }); fs.rmSync(FAKE, { force: true }); childProcess.spawnSync = original; });

const TAKE = [["So", 0.3, 0.5], ["today", 0.55, 0.9], ["we", 0.95, 1.1], ["bake", 1.15, 1.5], ["bread.", 1.55, 1.9], ["We", 3.4, 3.55], ["bake", 3.6, 3.9], ["the", 3.95, 4.05], ["We", 5.0, 5.15], ["bake", 5.2, 5.5], ["the", 5.55, 5.65], ["bread", 5.7, 6.1], ["um", 6.6, 6.8], ["now.", 6.85, 7.2]];

test("words are read from whisper, whisper.cpp, list and pipeline formats", () => {
  const whisper = readWords({ segments: [{ words: [{ word: " Hi", start: 0.1, end: 0.3, probability: 0.9 }] }] });
  assert.deepEqual(whisper, [{ word: "Hi", startSec: 0.1, endSec: 0.3, prob: 0.9 }]);
  assert.equal(readWords({ transcription: [{ text: "Hi", offsets: { from: 100, to: 300 } }] })[0].endSec, 0.3);
  assert.equal(readWords([["Hi", 0.1, 0.3, 0.8]])[0].prob, 0.8);
  assert.equal(readWords({ schema: "design-pipeline.footage-words.v1", words: [{ word: "Hi", startSec: 0, endSec: 0.2 }] }).length, 1);
  assert.throws(() => readWords({ text: "no timestamps" }), (error) => error.code === "WORDS_INVALID");
});

test("stutters, retakes, false starts and fillers are flagged, never cut unapproved", () => {
  const flags = findFlags(readWords(TAKE));
  assert.deepEqual(flags.map((flag) => [flag.id, flag.kind, flag.fromSec, flag.toSec]), [["F1", "retake", 3.4, 5], ["F2", "filler", 6.6, 6.8]]);
  assert.equal(flags[0].again, "We bake the");
  const stutter = findFlags(readWords([["the", 0, 0.2], ["the", 0.25, 0.4], ["cat", 0.45, 0.8]]));
  assert.equal(stutter[0].kind, "stutter");
  const falseStart = findFlags(readWords([["I", 0, 0.1], ["want", 0.15, 0.4], ["I", 1.0, 1.1], ["need", 1.15, 1.5], ["this", 1.55, 1.9]]));
  assert.equal(falseStart[0].kind, "false-start");
  assert.equal(falseStart[0].text, "I want");
});

test("the cut plan trims long pauses to a breath and removes only approved flags", () => {
  const plain = cutPlan(TAKE);
  assert.deepEqual(plain.cuts, [{ inSec: 0.08, outSec: 2.01 }, { inSec: 3.31, outSec: 4.127 }, { inSec: 4.937, outSec: 7.54 }]);
  assert.equal(plain.sourceSec, 7.54);
  assert.ok(plain.editedSec < plain.sourceSec);
  const applied = cutPlan(TAKE, { apply: ["F1"] });
  assert.deepEqual(applied.cuts, [{ inSec: 0.08, outSec: 2.01 }, { inSec: 4.91, outSec: 7.54 }]);
  assert.equal(applied.words.find((word) => word.word === "bread").startSec, 2.72);
  assert.deepEqual(applied.words.map((word) => word.word), ["So", "today", "we", "bake", "bread.", "We", "bake", "the", "bread", "um", "now."]);
  assert.throws(() => cutPlan(TAKE, { apply: ["F9"] }), (error) => error.code === "OPTION_INVALID");
});

test("footage cut writes its plan files and renders the kept pieces", { skip: unavailable }, () => {
  const take = path.join(root, "take.wav");
  const tone = (from, to) => `between(t,${from},${to})`;
  const spoken = TAKE.map(([, start, end]) => tone(start, end)).join("+");
  assert.equal(original("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", `aevalsrc='0.4*sin(2*PI*220*t)*(${spoken})':s=48000:d=7.6`, take], { encoding: "utf8", windowsHide: true }).status, 0);
  const words = path.join(root, "words.json");
  fs.writeFileSync(words, JSON.stringify(TAKE));
  const out = path.join(root, "edit");
  const result = cutFootage(words, out, { apply: ["F1"], input: take });
  assert.deepEqual(fs.readdirSync(out).sort(), ["cut-list.json", "cut.wav", "flags.md", "words-retimed.json"]);
  assert.match(fs.readFileSync(path.join(out, "flags.md"), "utf8"), /\| F1 \| retake \|/);
  const duration = Number(original("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", result.rendered], { encoding: "utf8", windowsHide: true }).stdout);
  assert.ok(Math.abs(duration - result.editedSec) < 0.05, `${duration} vs ${result.editedSec}`);
});

test("captions break at sentence ends, pauses and length, and Chinese joins without spaces", () => {
  const cues = captionCues(readWords(TAKE));
  assert.deepEqual(cues.map((cue) => cue.text), ["So today we bake bread.", "We bake the", "We bake the bread um now."]);
  const zh = captionCues(readWords([["今天", 0, 0.4], ["我们", 0.45, 0.8], ["烤", 0.85, 1], ["面包。", 1.05, 1.5]]));
  assert.deepEqual(zh.map((cue) => cue.text), ["今天我们烤面包。"]);
  assert.equal(captionCues(readWords(TAKE), { mode: "word" }).length, TAKE.length);
  const words = path.join(root, "captions-words.json");
  fs.writeFileSync(words, JSON.stringify(TAKE));
  writeCaptions(words, path.join(root, "out.srt"));
  assert.match(fs.readFileSync(path.join(root, "out.srt"), "utf8"), /^1\n00:00:00,300 --> 00:00:01,900\nSo today we bake bread\.\n/);
  writeCaptions(words, path.join(root, "out.vtt"), { mode: "word" });
  assert.match(fs.readFileSync(path.join(root, "out.vtt"), "utf8"), /^WEBVTT\n\n00:00:00\.300 --> 00:00:00\.500\nSo\n/);
  assert.throws(() => writeCaptions(words, path.join(root, "out.srt")), (error) => error.code === "OUTPUT_EXISTS");
});

test("lyric lines land on their tightest sung match, in order, and unheard lines stay untimed", () => {
  const lines = alignLyrics(readWords(TAKE), ["we bake the bread", "now", "never sung"]);
  assert.deepEqual(lines.map((line) => [line.startSec, line.endSec, line.matchedShare]), [[5, 6.1, 1], [6.85, 7.2, 1], [null, null, 0]]);
  const words = path.join(root, "lyric-words.json");
  fs.writeFileSync(words, JSON.stringify(TAKE));
  fs.writeFileSync(path.join(root, "lyrics.txt"), "we bake the bread\nnow\nnever sung\n");
  const result = writeCaptions(words, path.join(root, "lyrics.srt"), { lyrics: path.join(root, "lyrics.txt") });
  assert.equal(result.cues, 2);
  assert.deepEqual(result.unmatchedLines, ["never sung"]);
});

test("transcribe runs whisper or whisper.cpp locally on 16 kHz mono and records words.json", { skip: unavailable }, () => {
  const take = path.join(root, "voice.mp3");
  assert.equal(original("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=frequency=300:duration=3", take], { encoding: "utf8", windowsHide: true }).status, 0);
  calls.length = 0;
  const result = transcribe(take, path.join(root, "w1.json"), { engine: "whisper", enginePath: FAKE, lang: "en" });
  assert.equal(result.words, 3);
  assert.equal(result.lowConfidenceWords, 1);
  assert.ok(calls[0].includes("--word_timestamps") && calls[0].includes("--language"));
  const saved = JSON.parse(fs.readFileSync(path.join(root, "w1.json"), "utf8"));
  assert.equal(saved.schema, "design-pipeline.footage-words.v1");
  assert.equal(saved.source.sha256.length, 64);
  const model = path.join(root, "ggml-base.bin");
  fs.writeFileSync(model, "model");
  calls.length = 0;
  transcribe(take, path.join(root, "w2.json"), { engine: "whisper-cpp", enginePath: FAKE, model });
  assert.ok(calls[0].includes("-ml") && calls[0].includes("-oj"));
  assert.equal(JSON.parse(fs.readFileSync(path.join(root, "w2.json"), "utf8")).words[2].word, "World");
  assert.throws(() => transcribe(take, path.join(root, "w1.json"), { engine: "whisper", enginePath: FAKE }), (error) => error.code === "OUTPUT_EXISTS");
  assert.throws(() => transcribe(take, path.join(root, "w3.json"), { engine: "whisper-cpp", enginePath: FAKE }), (error) => error.code === "OPTION_REQUIRED");
  assert.throws(() => transcribe(take, path.join(root, "w4.json"), { engine: "whisper", enginePath: path.join(root, "absent-whisper") }), (error) => error.code === "TOOL_MISSING");
  assert.equal(fs.readdirSync(root).some((name) => name.startsWith(".transcribe-")), false);
});
