"use strict";

// audio speak / voices / treat / mix. Piper and sherpa-onnx are stood in for by a fake executable
// (child_process.spawnSync is wrapped before the modules load), so the arguments each engine
// receives are checked without the engines or their models. The system engine runs for real where
// the platform's voice tool is installed.

const assert = require("node:assert/strict");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { after, test } = require("node:test");

const original = childProcess.spawnSync;
const calls = [];
const FAKE = path.join(os.tmpdir(), "dp-fake-tts-engine");
childProcess.spawnSync = (command, args, options) => {
  if (command !== FAKE) return original(command, args, options);
  calls.push({ args, input: options?.input });
  const output = args.find((arg) => arg.startsWith("--output-filename="))?.slice("--output-filename=".length) ?? args[args.indexOf("--output-file") + 1];
  const made = original("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=frequency=330:sample_rate=22050:duration=0.8", "-af", "volume=-18dB", output], { encoding: "utf8", windowsHide: true });
  return { status: made.status, stdout: "", stderr: made.stderr };
};

const { speak, voices, locateEngine } = require("../skill/scripts/speech-core.cjs");
const { mixPlan, treatVoice, MEDIA, SPACES } = require("../skill/scripts/audio-mix-core.cjs");
const { loudness } = require("../skill/scripts/audio-core.cjs");

const tools = { ffmpeg: "ffmpeg" };
const ffmpeg = original("ffmpeg", ["-version"], { encoding: "utf8", windowsHide: true });
const ffprobe = original("ffprobe", ["-version"], { encoding: "utf8", windowsHide: true });
const unavailable = [ffmpeg, ffprobe].some((result) => result.error || result.status !== 0) ? "ffmpeg and ffprobe are required" : false;
const root = fs.mkdtempSync(path.join(os.tmpdir(), "local-speech-"));
fs.writeFileSync(FAKE, "fake engine stand-in");
after(() => { fs.rmSync(root, { recursive: true, force: true }); fs.rmSync(FAKE, { force: true }); childProcess.spawnSync = original; });

function tone(file, spec = "sine=frequency=220:duration=1.5", gain = "-12dB") {
  const result = original("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", spec, "-af", `volume=${gain}`, file], { encoding: "utf8", windowsHide: true });
  assert.equal(result.status, 0, result.stderr);
  return file;
}

function dir(name, files = {}) {
  const target = path.join(root, name);
  fs.mkdirSync(target, { recursive: true });
  for (const [file, content] of Object.entries(files)) {
    if (content === null) fs.mkdirSync(path.join(target, file), { recursive: true });
    else fs.writeFileSync(path.join(target, file), content);
  }
  return target;
}

test("piper speaks each script line from stdin, joins the takes with the pause and masters to the voice stem", { skip: unavailable }, () => {
  const project = dir("piper", { "voice.onnx": "model", "voice.onnx.json": JSON.stringify({ language: { code: "zh_CN" }, num_speakers: 1, dataset: "huayan" }), "lines.txt": "第一句。\n\nSecond line.\n" });
  calls.length = 0;
  const result = speak({ engine: "piper", enginePath: FAKE, model: path.join(project, "voice.onnx"), script: path.join(project, "lines.txt"), output: path.join(project, "vo.wav"), rate: 1.25, voice: "2", license: "CC0-1.0", commercialUse: true });
  assert.equal(result.status, "spoken");
  assert.equal(calls.length, 2);
  assert.deepEqual(calls.map((call) => call.input), ["第一句。", "Second line."]);
  const args = calls[0].args;
  assert.equal(args[args.indexOf("--model") + 1], path.join(project, "voice.onnx"));
  assert.equal(args[args.indexOf("--length-scale") + 1], "0.800");
  assert.equal(args[args.indexOf("--speaker") + 1], "2");
  assert.deepEqual(result.lines.map((line) => [line.startSec, line.endSec]), [[0, 0.8], [1.25, 2.05]]);
  assert.ok(Math.abs(result.durationSec - 2.05) < 0.05, `duration ${result.durationSec}`);
  const measured = loudness(result.output, tools);
  assert.ok(Math.abs(measured.integratedLufs + 20) <= 1.5, `voice stem at ${measured.integratedLufs} LUFS`);
  assert.ok(measured.truePeakDbtp <= -1);
  assert.deepEqual(result.asset, { id: "vo", license: "CC0-1.0", commercialUse: true, file: "vo.wav", source: "local speech: piper voice 2 model voice.onnx" });
  assert.deepEqual(result.findings, []);
  assert.deepEqual(fs.readdirSync(project).sort(), ["lines.txt", "vo.wav", "voice.onnx", "voice.onnx.json"]);
});

test("sherpa builds Kokoro or VITS arguments from the model directory", { skip: unavailable }, () => {
  const kokoro = dir("kokoro", { "model.onnx": "m", "tokens.txt": "t", "voices.bin": "v", "lexicon-us-en.txt": "l", "lexicon-zh.txt": "l", "espeak-ng-data": null, dict: null });
  calls.length = 0;
  const spoken = speak({ engine: "sherpa", enginePath: FAKE, model: kokoro, text: "你好", output: path.join(root, "kokoro.wav"), voice: "45", rate: 0.8 });
  const args = calls[0].args;
  assert.ok(args.includes(`--kokoro-model=${path.join(kokoro, "model.onnx")}`));
  assert.ok(args.includes(`--kokoro-voices=${path.join(kokoro, "voices.bin")}`));
  assert.ok(args.includes(`--kokoro-tokens=${path.join(kokoro, "tokens.txt")}`));
  assert.ok(args.includes(`--kokoro-data-dir=${path.join(kokoro, "espeak-ng-data")}`));
  assert.ok(args.includes(`--kokoro-dict-dir=${path.join(kokoro, "dict")}`));
  assert.ok(args.includes(`--kokoro-lexicon=${path.join(kokoro, "lexicon-us-en.txt")},${path.join(kokoro, "lexicon-zh.txt")}`));
  assert.ok(args.includes("--sid=45"));
  assert.ok(args.includes("--kokoro-length-scale=1.250"));
  assert.equal(args.at(-1), "你好");
  // No licence given: the asset stays non-commercial and a warning asks for the model card.
  assert.equal(spoken.asset.commercialUse, false);
  assert.deepEqual(spoken.findings.map((finding) => finding.code), ["speech-license-unrecorded"]);

  const vits = dir("vits", { "zh-model.onnx": "m", "tokens.txt": "t", "lexicon.txt": "l" });
  calls.length = 0;
  speak({ engine: "sherpa", enginePath: FAKE, model: vits, text: "hello", output: path.join(root, "vits.wav") });
  assert.ok(calls[0].args.includes(`--vits-model=${path.join(vits, "zh-model.onnx")}`));
  assert.ok(calls[0].args.includes(`--vits-lexicon=${path.join(vits, "lexicon.txt")}`));
  assert.ok(calls[0].args.includes("--sid=0"));
  assert.equal(calls[0].args.some((arg) => arg.includes("length-scale")), false);
  assert.throws(() => speak({ engine: "sherpa", enginePath: FAKE, model: dir("empty-model"), text: "x", output: path.join(root, "x.wav") }), (error) => error.code === "MODEL_INVALID");
});

test("speak refuses an existing output, a bad rate or gap, two inputs, a missing model and a missing engine", { skip: unavailable }, () => {
  const existing = tone(path.join(root, "existing.wav"));
  const before = fs.readFileSync(existing);
  const base = { engine: "piper", enginePath: FAKE, model: path.join(dir("piper"), "voice.onnx"), text: "x" };
  assert.throws(() => speak({ ...base, output: existing }), (error) => error.code === "OUTPUT_EXISTS");
  assert.deepEqual(fs.readFileSync(existing), before);
  assert.throws(() => speak({ ...base, output: path.join(root, "r.wav"), rate: 3 }), (error) => error.code === "OPTION_INVALID");
  assert.throws(() => speak({ ...base, output: path.join(root, "g.wav"), gapSec: 0.05 }), (error) => error.code === "OPTION_INVALID");
  assert.throws(() => speak({ ...base, output: path.join(root, "t.wav"), script: path.join(dir("piper"), "lines.txt") }), (error) => error.code === "OPTION_INVALID");
  assert.throws(() => speak({ ...base, output: path.join(root, "m.mp3") }), (error) => error.code === "OPTION_INVALID");
  assert.throws(() => speak({ ...base, model: path.join(root, "absent.onnx"), output: path.join(root, "a.wav") }), (error) => error.code === "OPTION_REQUIRED");
  assert.throws(() => speak({ engine: "piper", enginePath: path.join(root, "no-piper.exe"), model: base.model, text: "x", output: path.join(root, "n.wav") }), (error) => error.code === "TOOL_MISSING" && /pip install piper-tts/.test(error.message));
  assert.equal(locateEngine("piper", { env: { PATH: "" } }).path, null);
  assert.equal(locateEngine("sherpa", { env: { SHERPA_ONNX_TTS_PATH: FAKE } }).path, FAKE);
  assert.equal(fs.readdirSync(root).some((name) => name.startsWith(".speak-")), false);
});

test("voices lists piper models with their language and speakers, and reports a missing engine with its install command", () => {
  const listed = voices({ engine: "piper", enginePath: FAKE, model: dir("piper") });
  assert.equal(listed.engines[0].available, true);
  assert.deepEqual(listed.engines[0].models.map((model) => [model.name, model.language, model.speakers]), [["voice.onnx", "zh_CN", 1]]);
  const absent = voices({ engine: "sherpa", enginePath: path.join(root, "absent-sherpa") });
  assert.equal(absent.engines[0].available, false);
  assert.match(absent.engines[0].fix, /pip install sherpa-onnx/);
});

const systemVoice = (() => {
  if (unavailable || !locateEngine("system").path) return null;
  try { return voices({ engine: "system" }).engines[0].voices?.find((voice) => voice.enabled !== false) || null; } catch { return null; }
})();

test("the system engine speaks with an installed voice", { skip: systemVoice ? false : "no system voice tool or voice on this machine" }, () => {
  const result = speak({ engine: "system", voice: systemVoice.name, text: "Local speech check.", output: path.join(root, "system.wav") });
  assert.ok(result.durationSec > 0.4, `duration ${result.durationSec}`);
  assert.ok(Math.abs(loudness(result.output, tools).integratedLufs + 20) <= 1.5);
});

test("treat renders every medium and space, rings a tail out, convolves an imprint and masters to the voice stem", { skip: unavailable }, () => {
  const voice = tone(path.join(root, "voice.wav"), "sine=frequency=180:duration=1.2,tremolo=f=5:d=0.6");
  for (const medium of Object.keys(MEDIA)) {
    const result = treatVoice(voice, path.join(root, `m-${medium}.wav`), { medium });
    assert.ok(Math.abs(loudness(result.output, tools).integratedLufs + 20) <= 1.5, `${medium} level`);
  }
  const lengths = Object.fromEntries(Object.keys(SPACES).map((space) => [space, treatVoice(voice, path.join(root, `s-${space}.wav`), { space }).durationSec]));
  assert.ok(lengths.hall - lengths.dry >= 0.9, JSON.stringify(lengths));
  assert.ok(lengths.nave > lengths.hall);
  const ir = tone(path.join(root, "ir.wav"), "anoisesrc=d=0.5:c=pink:a=0.4,afade=t=out:st=0:d=0.5", "0dB");
  const imprint = treatVoice(voice, path.join(root, "imprint.wav"), { medium: "radio", imprint: ir });
  assert.match(imprint.filters, /afir/);
  assert.ok(imprint.durationSec >= lengths.dry + 0.4);
  assert.throws(() => treatVoice(voice, path.join(root, "bad.wav"), { medium: "walkie" }), /medium/);
  assert.throws(() => treatVoice(voice, path.join(root, "m-none.wav"), {}), (error) => error.code === "OUTPUT_EXISTS");
  assert.equal(fs.readdirSync(root).some((name) => name.startsWith(".treat-")), false);
});

test("mix levels layers by bus, ducks the bed, limits the sum, and warns on a buried voice and a layer just off a cut", { skip: unavailable }, () => {
  const project = dir("mix");
  tone(path.join(project, "vo.wav"), "sine=frequency=300:duration=3,tremolo=f=4:d=0.7", "-15dB");
  tone(path.join(project, "bed.wav"), "anoisesrc=d=8:c=brown:a=0.3", "0dB");
  tone(path.join(project, "hit.wav"), "sine=frequency=1500:duration=0.15", "-6dB");
  const plan = (layers) => {
    const file = path.join(project, "mix.json");
    fs.writeFileSync(file, JSON.stringify({ fps: 30, cuts: [2, 4], durationSec: 6, layers }));
    return file;
  };
  const layers = [{ file: "vo.wav", bus: "dialogue", atSec: 1 }, { file: "bed.wav", bus: "music" }, { file: "hit.wav", bus: "sfx", atSec: 2.15 }, { file: "hit.wav", bus: "sfx", atSec: 4 }];
  const mixed = mixPlan(root, plan(layers), path.join(project, "mix.wav"));
  assert.equal(mixed.durationSec, 6);
  const probe = original("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mixed.output], { encoding: "utf8", windowsHide: true });
  assert.ok(Math.abs(Number(probe.stdout) - 6) < 0.03);
  assert.deepEqual(mixed.layers.map((layer) => [layer.bus, layer.duck]), [["dialogue", false], ["music", true], ["sfx", false], ["sfx", false]]);
  assert.equal(mixed.layers[2].measuredLufs, null);
  assert.equal(mixed.layers[2].appliedGainDb, -2);
  assert.ok(Math.abs(mixed.layers[1].appliedGainDb - (-20 - mixed.layers[1].measuredLufs - 4)) < 0.02);
  assert.ok(mixed.measured.truePeakDbtp <= -1.5, `peak ${mixed.measured.truePeakDbtp}`);
  assert.deepEqual(mixed.findings.map((finding) => finding.code), ["mix-layer-near-cut"]);
  assert.match(mixed.findings[0].message, /150 ms after the cut at 2s/);
  assert.ok(mixed.voiceOverBedDb >= 8, `voice over bed ${mixed.voiceOverBedDb}`);

  const loud = mixPlan(root, plan([layers[0], { ...layers[1], gainDb: 12 }]), path.join(project, "loud.wav"));
  assert.deepEqual(loud.findings.map((finding) => finding.code), ["mix-voice-buried"]);
  assert.throws(() => mixPlan(root, plan([{ file: "../../escape.wav", bus: "music" }]), path.join(project, "escape.wav")), /must stay inside|resolves outside|outside/);
  assert.throws(() => mixPlan(root, plan([{ file: "vo.wav", bus: "voice" }]), path.join(project, "bus.wav")), /bus/);
  assert.equal(fs.readdirSync(project).some((name) => name.startsWith(".mix-")), false);
});
