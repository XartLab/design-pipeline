"use strict";

// `audio speak` and `audio voices`: narration from a speech engine on this machine, with no cloud
// call, account or key. Three engines:
//   system  the operating system's own voices: Windows SAPI (System.Speech through PowerShell),
//           macOS `say`, Linux `espeak-ng`.
//   piper   a Piper voice model (.onnx with its .onnx.json) through the `piper` CLI.
//   sherpa  a sherpa-onnx model directory (Kokoro or VITS) through `sherpa-onnx-offline-tts`.
// Each line of a script is spoken on its own, the takes are joined with a fixed pause, and the
// result is mastered to the voice stem target (TARGETS.voice) with the same two-pass loudnorm
// `audio master` uses. The line spans are known exactly, so `film voiceover --script` aligns the
// take without guessing. Whether the voice suits the film, and every name it pronounces, remain the
// owner's to hear.

const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { assertEnum, fail } = require("./contract-utils.cjs");
const { installCommand } = require("./install-hints.cjs");
const { masterAudio } = require("./audio-core.cjs");

const SCOPE = "audio speak";
const ENGINES = ["system", "piper", "sherpa"];
// Executable per engine, overridable by --engine-path or the environment variable.
const BINARY = { piper: "piper", sherpa: "sherpa-onnx-offline-tts" };
const ENGINE_ENV = { piper: "PIPER_PATH", sherpa: "SHERPA_ONNX_TTS_PATH" };
const SYSTEM_BINARY = { win32: "powershell.exe", darwin: "say", linux: "espeak-ng" };
// Pause between script lines: longer than film voiceover's default phrase boundary (0.25 s), so
// the take re-measures into the same lines.
const DEFAULT_GAP_SEC = 0.45;
const RATE_RANGE = [0.5, 2];
// Speaking rate of `say` and `espeak-ng` at rate 1, in words per minute.
const DEFAULT_WPM = 175;
const RATE = 48000;

function whichOnPath(name, env = process.env, platform = process.platform) {
  if (path.isAbsolute(name)) return fs.existsSync(name) ? name : null;
  const dirs = String(env.PATH || env.Path || "").split(platform === "win32" ? ";" : ":").filter(Boolean);
  const exts = platform === "win32" && !path.extname(name) ? String(env.PATHEXT || ".EXE;.CMD;.BAT").split(";").filter(Boolean) : [""];
  for (const dir of dirs) {
    for (const ext of exts) {
      const candidate = path.join(dir, `${name}${ext}`);
      try { if (fs.statSync(candidate).isFile()) return candidate; } catch { /* not here */ }
    }
  }
  return null;
}

// Where each engine's executable is, without running it (doctor calls this on every run).
function locateEngine(engine, options = {}) {
  const env = options.env || process.env;
  const platform = options.platform || process.platform;
  if (engine === "system") {
    const binary = SYSTEM_BINARY[platform] || SYSTEM_BINARY.linux;
    return { engine, binary, path: whichOnPath(binary, env, platform) };
  }
  const configured = options.enginePath || env[ENGINE_ENV[engine]];
  if (configured) return { engine, binary: configured, path: fs.existsSync(configured) ? configured : null, source: options.enginePath ? "--engine-path" : ENGINE_ENV[engine] };
  return { engine, binary: BINARY[engine], path: whichOnPath(BINARY[engine], env, platform) };
}

function speechEngines(options = {}) {
  return ENGINES.map((engine) => locateEngine(engine, options));
}

function missing(engine, binary, platform) {
  const install = engine === "system" ? (platform === "linux" ? "sudo apt install espeak-ng" : null) : installCommand(engine);
  const hint = engine === "system"
    ? (install ? `run \`${install}\`` : `${binary} ships with the operating system; check that it is on PATH`)
    : `run \`${install}\` (or set ${ENGINE_ENV[engine]} / pass --engine-path to the executable)`;
  return fail(SCOPE, `${engine} engine unavailable: ${binary} not found. Fix: ${hint}`, { code: "TOOL_MISSING" });
}

function exec(binary, args, options, engine, platform) {
  const result = spawnSync(binary, args, { encoding: "utf8", maxBuffer: 1 << 26, windowsHide: true, timeout: options.timeoutMs || 300000, ...options.spawn });
  if (result.error) {
    if (result.error.code === "ENOENT") missing(engine, binary, platform);
    fail(SCOPE, `${engine} engine failed to start: ${result.error.message}`, { code: "TOOL_FAILED" });
  }
  if (result.status !== 0) fail(SCOPE, `${engine} engine exited ${result.status}: ${String(result.stderr || result.stdout).trim().split("\n").slice(-1)[0]}`, { code: "TOOL_FAILED" });
  return result;
}

// Windows SAPI through PowerShell. The text and every path travel in environment variables and a
// UTF-8 file, never inside the script, so no quoting can break or inject into it.
const SAPI_SPEAK = [
  "$ErrorActionPreference = 'Stop'",
  "Add-Type -AssemblyName System.Speech",
  "$s = New-Object System.Speech.Synthesis.SpeechSynthesizer",
  "try {",
  "  if ($env:DP_TTS_VOICE) { $s.SelectVoice($env:DP_TTS_VOICE) }",
  "  if ($env:DP_TTS_RATE) { $s.Rate = [int]$env:DP_TTS_RATE }",
  "  $format = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(24000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)",
  "  $s.SetOutputToWaveFile($env:DP_TTS_OUT, $format)",
  "  $s.Speak([System.IO.File]::ReadAllText($env:DP_TTS_TEXT, [System.Text.Encoding]::UTF8))",
  "} finally { $s.Dispose() }",
].join("\n");
const SAPI_LIST = "Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; $s.GetInstalledVoices() | ForEach-Object { [pscustomobject]@{ name = $_.VoiceInfo.Name; culture = $_.VoiceInfo.Culture.Name; gender = [string]$_.VoiceInfo.Gender; enabled = $_.Enabled } } | ConvertTo-Json -Compress; $s.Dispose()";

// The model files each engine reads. sherpa: Kokoro when voices.bin is present, otherwise VITS.
function sherpaModel(dir) {
  if (!dir || !fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) fail(SCOPE, "the sherpa engine needs --model <model directory> (a Kokoro or VITS model unpacked from the sherpa-onnx tts-models release)", { code: "OPTION_REQUIRED" });
  const files = fs.readdirSync(dir);
  const has = (name) => files.includes(name);
  const onnx = files.filter((name) => name.endsWith(".onnx")).sort();
  const lexicons = files.filter((name) => /^lexicon.*\.txt$/.test(name)).sort().map((name) => path.join(dir, name));
  if (!onnx.length || !has("tokens.txt")) fail(SCOPE, `${dir} has no .onnx model with tokens.txt. Fix: pass the directory unpacked from a sherpa-onnx tts model archive`, { code: "MODEL_INVALID" });
  const kind = has("voices.bin") ? "kokoro" : "vits";
  const model = onnx.find((name) => name === "model.onnx") || onnx[0];
  const args = [`--${kind}-model=${path.join(dir, model)}`, `--${kind}-tokens=${path.join(dir, "tokens.txt")}`];
  if (kind === "kokoro") args.push(`--kokoro-voices=${path.join(dir, "voices.bin")}`);
  if (has("espeak-ng-data")) args.push(`--${kind}-data-dir=${path.join(dir, "espeak-ng-data")}`);
  if (has("dict")) args.push(`--${kind}-dict-dir=${path.join(dir, "dict")}`);
  if (lexicons.length) args.push(`--${kind}-lexicon=${lexicons.join(",")}`);
  return { kind, args };
}

function synthesize(line, file, request) {
  const { engine, platform, located } = request;
  const binary = located.path || located.binary;
  if (engine === "system") {
    // The words go through a UTF-8 file on every system engine, never the command line.
    const textFile = `${file}.txt`;
    fs.writeFileSync(textFile, line, "utf8");
    if (platform === "win32") {
      const rate = request.rate === 1 ? "" : String(Math.max(-10, Math.min(10, Math.round(10 * Math.log(request.rate) / Math.log(3)))));
      exec(binary, ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", SAPI_SPEAK], { spawn: { env: { ...process.env, DP_TTS_TEXT: textFile, DP_TTS_OUT: file, DP_TTS_VOICE: request.voice || "", DP_TTS_RATE: rate } } }, engine, platform);
    } else if (platform === "darwin") {
      exec(binary, [...(request.voice ? ["-v", request.voice] : []), "-r", String(Math.round(DEFAULT_WPM * request.rate)), "--file-format=WAVE", "--data-format=LEI16@24000", "-o", file, "-f", textFile], {}, engine, platform);
    } else {
      exec(binary, [...(request.voice ? ["-v", request.voice] : []), "-s", String(Math.round(DEFAULT_WPM * request.rate)), "-w", file, "-f", textFile], {}, engine, platform);
    }
    fs.rmSync(textFile, { force: true });
  } else if (engine === "piper") {
    if (!request.model || !fs.existsSync(request.model)) fail(SCOPE, "the piper engine needs --model <voice.onnx> (its .onnx.json beside it)", { code: "OPTION_REQUIRED" });
    const args = ["--model", request.model, "--output-file", file, ...(request.voice ? ["--speaker", request.voice] : []), ...(request.rate === 1 ? [] : ["--length-scale", (1 / request.rate).toFixed(3)])];
    exec(binary, args, { spawn: { input: line } }, engine, platform);
  } else {
    const model = sherpaModel(request.model);
    const args = [...model.args, `--sid=${request.voice || 0}`, ...(request.rate === 1 ? [] : [`--${model.kind}-length-scale=${(1 / request.rate).toFixed(3)}`]), `--output-filename=${file}`, line];
    exec(binary, args, {}, engine, platform);
  }
  if (!fs.existsSync(file) || fs.statSync(file).size <= 44) fail(SCOPE, `${engine} engine wrote no audio for "${line.slice(0, 60)}"`, { code: "TOOL_FAILED" });
}

function probeDuration(file, ffprobe) {
  const result = spawnSync(ffprobe, ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { encoding: "utf8", windowsHide: true });
  if (result.error) fail(SCOPE, `ffprobe unavailable: ${result.error.message}. Fix: run \`${installCommand("ffmpeg")}\``, { code: "TOOL_MISSING" });
  const duration = Number(String(result.stdout).trim());
  if (!Number.isFinite(duration)) fail(SCOPE, `could not read the duration of ${file}`, { code: "TOOL_FAILED" });
  return duration;
}

function readLines(options) {
  if (options.text !== undefined && options.text !== null && options.script) fail(SCOPE, "pass --text or --script, not both", { code: "OPTION_INVALID" });
  if (options.script) {
    if (!fs.existsSync(options.script)) fail(SCOPE, `script not found: ${options.script}`, { code: "INPUT_MISSING" });
    const lines = fs.readFileSync(options.script, "utf8").split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    if (!lines.length) fail(SCOPE, `${path.basename(options.script)} has no lines. Fix: write one spoken phrase per line, in the order spoken`, { code: "SCRIPT_EMPTY" });
    return lines;
  }
  const text = String(options.text ?? "").trim();
  if (!text) fail(SCOPE, "--text <words> or --script <one line per phrase> is required", { code: "OPTION_REQUIRED" });
  return [text];
}

const round = (value) => Number(value.toFixed(3));

function speak(options = {}) {
  const platform = options.platform || process.platform;
  const engine = options.engine || "system";
  assertEnum(engine, ENGINES, "engine", SCOPE);
  const output = options.output;
  if (!output) fail(SCOPE, "--output <file.wav> is required", { code: "OPTION_REQUIRED" });
  if (path.extname(output).toLowerCase() !== ".wav") fail(SCOPE, "--output must be a .wav file (the narration stem)", { code: "OPTION_INVALID" });
  if (fs.existsSync(output) && !options.replace) fail(SCOPE, `${output} already exists. Fix: pass --replace to overwrite it, or choose another --output`, { code: "OUTPUT_EXISTS" });
  const rate = options.rate === undefined || options.rate === null ? 1 : Number(options.rate);
  if (!(rate >= RATE_RANGE[0] && rate <= RATE_RANGE[1])) fail(SCOPE, `--rate must be between ${RATE_RANGE[0]} and ${RATE_RANGE[1]} (1 = the voice's own pace)`, { code: "OPTION_INVALID" });
  const gapSec = options.gapSec === undefined || options.gapSec === null ? DEFAULT_GAP_SEC : Number(options.gapSec);
  if (!(gapSec >= 0.15 && gapSec <= 5)) fail(SCOPE, "--gap must be between 0.15 and 5 seconds (shorter pauses re-measure as word gaps)", { code: "OPTION_INVALID" });
  const lines = readLines(options);
  const located = locateEngine(engine, { ...options, platform });
  if (!located.path) missing(engine, located.binary, platform);
  const tools = { ffmpeg: options.ffmpeg || "ffmpeg", ffprobe: options.ffprobe || "ffprobe" };

  fs.mkdirSync(path.dirname(path.resolve(output)), { recursive: true });
  const scratch = fs.mkdtempSync(path.join(path.dirname(path.resolve(output)), ".speak-"));
  try {
    const request = { engine, platform, located, voice: options.voice ? String(options.voice) : null, model: options.model ? path.resolve(options.model) : null, rate };
    const takes = lines.map((line, index) => {
      const file = path.join(scratch, `line-${String(index + 1).padStart(3, "0")}.wav`);
      synthesize(line, file, request);
      return { line, file, durationSec: probeDuration(file, tools.ffprobe) };
    });
    // Every take to 48 kHz mono, each but the last followed by the pause, then one stream.
    const joined = path.join(scratch, "joined.wav");
    const inputs = takes.flatMap((take) => ["-i", take.file]);
    const chains = takes.map((take, index) => `[${index}:a]aresample=${RATE},aformat=sample_fmts=s16:channel_layouts=mono${index < takes.length - 1 ? `,apad=pad_dur=${gapSec}` : ""}[a${index}]`);
    const graph = `${chains.join(";")};${takes.map((_, index) => `[a${index}]`).join("")}concat=n=${takes.length}:v=0:a=1[out]`;
    const join = spawnSync(tools.ffmpeg, ["-hide_banner", "-nostats", "-y", ...inputs, "-filter_complex", graph, "-map", "[out]", joined], { encoding: "utf8", windowsHide: true, maxBuffer: 1 << 26 });
    if (join.error) fail(SCOPE, `ffmpeg unavailable: ${join.error.message}. Fix: run \`${installCommand("ffmpeg")}\``, { code: "TOOL_MISSING" });
    if (join.status !== 0) fail(SCOPE, `ffmpeg could not join the takes: ${String(join.stderr).trim().split("\n").slice(-1)[0]}`, { code: "TOOL_FAILED" });
    const mastered = masterAudio(joined, path.resolve(output), { target: "voice", ffmpeg: tools.ffmpeg, ffprobe: tools.ffprobe });
    let at = 0;
    const spans = takes.map((take, index) => {
      const span = { index: index + 1, text: take.line, startSec: round(at), endSec: round(at + take.durationSec) };
      at += take.durationSec + gapSec;
      return span;
    });
    const durationSec = probeDuration(path.resolve(output), tools.ffprobe);
    const findings = [];
    const license = options.license ? String(options.license) : null;
    if (!license) {
      findings.push({ code: "speech-license-unrecorded", severity: "warn", message: `the ${engine} voice's licence is not recorded`, fix: engine === "system"
        ? (platform === "darwin" ? "macOS system voices are licensed for personal, non-commercial projects; pass --license and keep --commercial-use off, or use a Piper or Kokoro voice whose licence allows the film's use." : "Read the voice's terms (Windows: the Microsoft Software License Terms; Linux: espeak-ng is GPL-3.0, its output is yours), then speak again with --license and, if they allow it, --commercial-use.")
        : "Read the model card that came with the voice (Piper: MODEL_CARD beside the .onnx; sherpa-onnx: the model's README) and speak again with --license <its licence> and, if it allows it, --commercial-use." });
    }
    const id = path.basename(output, path.extname(output));
    const asset = { id, license: license || "unrecorded: read the voice's licence", commercialUse: options.commercialUse === true, file: path.basename(output), source: `local speech: ${engine}${request.voice ? ` voice ${request.voice}` : ""}${request.model ? ` model ${path.basename(request.model)}` : ""}` };
    return {
      status: "spoken",
      engine,
      executable: located.path,
      voice: request.voice,
      model: request.model,
      rate,
      output: path.resolve(output),
      durationSec: round(durationSec),
      gapSec,
      lines: spans,
      master: { target: "voice", normalization: mastered.normalization, limiterDb: mastered.limiterDb, measuredInput: mastered.measuredInput },
      warnings: mastered.warnings,
      asset,
      findings,
      next: options.script
        ? `Listen to every line and every name it says. Then add asset to storyboard sound.assets and run film voiceover --audio <this file, inside the project> --script ${path.basename(options.script)} --write to bind the lines to beats.`
        : "Listen to it and every name it says, then add asset to storyboard sound.assets.",
      creativeAcceptance: "not-assessed",
      limits: "Line spans are the takes' own lengths joined with the pause, before mastering (mastering does not move them). Pronunciation, emphasis and whether the voice suits the film are not checked.",
    };
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}

function listSystemVoices(located, platform) {
  const binary = located.path || located.binary;
  if (platform === "win32") {
    const result = exec(binary, ["-NoProfile", "-NonInteractive", "-Command", SAPI_LIST], {}, "system", platform);
    const parsed = JSON.parse(String(result.stdout).trim() || "[]");
    return (Array.isArray(parsed) ? parsed : [parsed]).map((voice) => ({ name: voice.name, language: voice.culture, gender: voice.gender, enabled: voice.enabled }));
  }
  if (platform === "darwin") {
    const result = exec(binary, ["-v", "?"], {}, "system", platform);
    return String(result.stdout).split("\n").map((line) => line.match(/^(.+?)\s{2,}(\S+)\s+#/)).filter(Boolean).map((m) => ({ name: m[1].trim(), language: m[2] }));
  }
  const result = exec(binary, ["--voices"], {}, "system", platform);
  return String(result.stdout).split("\n").slice(1).map((line) => line.trim().split(/\s+/)).filter((cols) => cols.length >= 4).map((cols) => ({ name: cols[3], language: cols[1], gender: cols[2] }));
}

function listModels(engine, dir) {
  if (!dir) return null;
  if (!fs.existsSync(dir)) fail("audio voices", `--model ${dir} does not exist`, { code: "INPUT_MISSING" });
  if (engine === "sherpa") return [{ name: path.basename(dir), kind: sherpaModel(dir).kind }];
  const root = fs.statSync(dir).isDirectory() ? dir : path.dirname(dir);
  return fs.readdirSync(root).filter((name) => name.endsWith(".onnx")).sort().map((name) => {
    let config = null;
    try { config = JSON.parse(fs.readFileSync(path.join(root, `${name}.json`), "utf8")); } catch { config = null; }
    return { name, model: path.join(root, name), language: config?.language?.code || null, speakers: config?.num_speakers ?? null, dataset: config?.dataset || null, modelCard: fs.existsSync(path.join(root, "MODEL_CARD")) ? path.join(root, "MODEL_CARD") : null };
  });
}

function voices(options = {}) {
  const platform = options.platform || process.platform;
  const engines = options.engine ? [options.engine] : ENGINES;
  for (const engine of engines) assertEnum(engine, ENGINES, "engine", "audio voices");
  const report = engines.map((engine) => {
    const located = locateEngine(engine, { ...options, platform });
    const entry = { engine, available: Boolean(located.path), executable: located.path || null };
    if (!located.path) return { ...entry, fix: engine === "system" ? (platform === "linux" ? "sudo apt install espeak-ng" : `${located.binary} ships with the operating system`) : `${installCommand(engine)} (or set ${ENGINE_ENV[engine]})` };
    if (engine === "system") return { ...entry, voices: listSystemVoices(located, platform) };
    const models = listModels(engine, options.model);
    return models ? { ...entry, models } : { ...entry, note: `pass --model <${engine === "piper" ? "directory of .onnx voices" : "model directory"}> to list what it can speak` };
  });
  return { status: "listed", engines: report, guide: "references/art-motion/methods/voice-configuration.md" };
}

module.exports = { ENGINES, ENGINE_ENV, DEFAULT_GAP_SEC, locateEngine, speechEngines, speak, voices };
