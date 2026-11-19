"use strict";

// `audio treat` and `audio mix`: the two steps between a dry voice and a soundtrack, done with
// ffmpeg filters on this machine.
//   treat  clean a voice (high-pass, light denoise), pass it through a medium (a phone, a radio, a
//          megaphone, a machine...), place it in a space (a room, a hall, a nave, outdoors, or the
//          impulse response of a real place), and master it back to the voice stem level.
//   mix    lay dialogue, foley, effects, ambience and music from a plan onto one timeline: each
//          layer to a reference loudness plus its bus offset, music and ambience ducked under the
//          dialogue, a peak limiter on the sum. It reports how far the voice sits over the bed and
//          which layers land just off a cut.
// Whether a treatment sounds right, and the balance of the mix, are the owner's to hear.

const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { assertEnum, fail, readJson, resolveInside } = require("./contract-utils.cjs");
const { installCommand } = require("./install-hints.cjs");
const { loudness, masterAudio } = require("./audio-core.cjs");

const RATE = 48000;
const CLEAN = "highpass=f=70,afftdn=nf=-30";
// Media: what the voice travels through before it reaches the space.
const MEDIA = {
  none: [],
  close: ["equalizer=f=150:t=q:w=1:g=2", "equalizer=f=5000:t=q:w=1:g=1.5", "acompressor=threshold=-18dB:ratio=3:attack=5:release=80"],
  tape: ["highpass=f=50", "lowpass=f=10000", "vibrato=f=0.8:d=0.04", "acompressor=threshold=-16dB:ratio=2.5:attack=10:release=120", "asoftclip=type=tanh"],
  radio: ["highpass=f=300", "lowpass=f=3400", "acompressor=threshold=-20dB:ratio=6:attack=2:release=50", "asoftclip=type=tanh"],
  phone: ["highpass=f=400", "lowpass=f=3000", "aresample=8000", "acrusher=bits=10:mode=log:aa=1", `aresample=${RATE}`],
  megaphone: ["highpass=f=600", "lowpass=f=4000", "equalizer=f=1800:t=q:w=1:g=8", "asoftclip=type=hard"],
  underwater: ["lowpass=f=500", "vibrato=f=4:d=0.15", "aecho=0.8:0.7:60:0.4"],
  chorus: ["chorus=0.6:0.9:50|60:0.4|0.32:0.25|0.4:2|1.3"],
  machine: ["afftfilt=real='hypot(re,im)*sin(0)':imag='hypot(re,im)*cos(0)':win_size=512:overlap=0.75"],
  uncanny: [`asetrate=${RATE}*0.94`, `aresample=${RATE}`, "atempo=1.0638", "chorus=0.5:0.9:25:0.3:0.3:1.5"],
};
// Spaces: early reflections and a tail; tailSec pads the voice so the tail rings out.
const SPACES = {
  dry: { filters: [], tailSec: 0 },
  room: { filters: ["aecho=0.8:0.5:20|35:0.25|0.15"], tailSec: 0.3 },
  hall: { filters: ["aecho=0.8:0.6:60|120|180:0.35|0.25|0.15"], tailSec: 1 },
  nave: { filters: ["aecho=0.8:0.7:120|250|400|600:0.4|0.3|0.2|0.12"], tailSec: 2 },
  outdoors: { filters: ["lowpass=f=12000", "aecho=0.8:0.4:200:0.12"], tailSec: 0.5 },
};
const IMPRINT_WET = 0.6;
// Bus offsets after every layer is brought to the reference loudness: dialogue on top.
const BUSES = { dialogue: 0, foley: -1, sfx: -2, ambience: -3, music: -4 };
const REFERENCE_LUFS = -20;
const DUCKED = new Set(["music", "ambience"]);
const LIMIT_DBFS = -2;
// The voice should sit this far over the bed while it speaks, or it is hard to follow.
const VOICE_OVER_BED_DB = 8;
// A layer that starts this close to a cut, but not on it, reads as early or late.
const CUT_NEAR_SEC = 0.3;
const SHORT_SEC = 0.4;

function ffmpeg(tools, args, scope) {
  const result = spawnSync(tools.ffmpeg, ["-hide_banner", "-nostats", ...args], { encoding: "utf8", windowsHide: true, maxBuffer: 1 << 26 });
  if (result.error) fail(scope, `ffmpeg unavailable: ${result.error.message}. Fix: run \`${installCommand("ffmpeg")}\` and keep ffmpeg on PATH`, { code: "TOOL_MISSING" });
  if (result.status !== 0) fail(scope, `ffmpeg exited ${result.status}: ${String(result.stderr).trim().split("\n").slice(-1)[0]}`, { code: "TOOL_FAILED" });
  return result;
}

function duration(file, tools, scope) {
  const result = spawnSync(tools.ffprobe, ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { encoding: "utf8", windowsHide: true });
  if (result.error) fail(scope, `ffprobe unavailable: ${result.error.message}. Fix: run \`${installCommand("ffmpeg")}\``, { code: "TOOL_MISSING" });
  const value = Number(String(result.stdout).trim());
  if (!Number.isFinite(value)) fail(scope, `could not read the duration of ${file}`, { code: "TOOL_FAILED" });
  return value;
}

function guardOutput(output, replace, scope) {
  if (!output) fail(scope, "--output <file.wav> is required", { code: "OPTION_REQUIRED" });
  if (path.extname(output).toLowerCase() !== ".wav") fail(scope, "--output must be a .wav file", { code: "OPTION_INVALID" });
  if (fs.existsSync(output) && !replace) fail(scope, `${output} already exists. Fix: pass --replace to overwrite it, or choose another --output`, { code: "OUTPUT_EXISTS" });
  fs.mkdirSync(path.dirname(path.resolve(output)), { recursive: true });
}

const round = (value, digits = 2) => Number(value.toFixed(digits));

function treatVoice(input, output, options = {}) {
  const scope = "audio treat";
  const tools = { ffmpeg: options.ffmpeg || "ffmpeg", ffprobe: options.ffprobe || "ffprobe" };
  const medium = options.medium || "none";
  const space = options.space || "dry";
  assertEnum(medium, Object.keys(MEDIA), "medium", scope);
  assertEnum(space, Object.keys(SPACES), "space", scope);
  if (!input || !fs.existsSync(input)) fail(scope, `input not found: ${input}`, { code: "INPUT_MISSING" });
  if (options.imprint && !fs.existsSync(options.imprint)) fail(scope, `impulse response not found: ${options.imprint}`, { code: "INPUT_MISSING" });
  guardOutput(output, options.replace, scope);
  const room = SPACES[space];
  const tail = Math.max(room.tailSec, options.imprint ? duration(options.imprint, tools, scope) : 0);
  const chain = [`aformat=sample_fmts=fltp:sample_rates=${RATE}:channel_layouts=mono`, CLEAN, ...MEDIA[medium], ...(tail > 0 ? [`apad=pad_dur=${tail.toFixed(3)}`] : []), ...room.filters];
  // An imprint convolves the treated voice with a recorded impulse response and blends it back in.
  const graph = options.imprint
    ? `[0:a]${chain.join(",")},asplit[dry][wet];[1:a]aformat=sample_fmts=fltp:sample_rates=${RATE}:channel_layouts=mono[ir];[wet][ir]afir[rev];[dry][rev]amix=inputs=2:weights=1 ${IMPRINT_WET}:normalize=0[out]`
    : `[0:a]${chain.join(",")}[out]`;
  const scratch = fs.mkdtempSync(path.join(path.dirname(path.resolve(output)), ".treat-"));
  try {
    const treated = path.join(scratch, "treated.wav");
    ffmpeg(tools, ["-y", "-i", input, ...(options.imprint ? ["-i", options.imprint] : []), "-filter_complex", graph, "-map", "[out]", "-ar", String(RATE), treated], scope);
    const mastered = masterAudio(treated, path.resolve(output), { target: "voice", ffmpeg: tools.ffmpeg, ffprobe: tools.ffprobe });
    return {
      status: "treated",
      input: path.resolve(input),
      output: path.resolve(output),
      medium,
      space,
      imprint: options.imprint ? path.resolve(options.imprint) : null,
      filters: graph,
      durationSec: round(duration(path.resolve(output), tools, scope), 3),
      master: { target: "voice", normalization: mastered.normalization, limiterDb: mastered.limiterDb },
      warnings: mastered.warnings,
      next: "Listen to it against the picture: a treatment that buries consonants needs a lighter medium or a smaller space.",
      creativeAcceptance: "not-assessed",
    };
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}

function readPlan(root, planFile, scope) {
  const plan = readJson(planFile, "mix plan");
  if (!plan || !Array.isArray(plan.layers) || !plan.layers.length) fail(scope, "the plan needs layers: [{ file, bus, atSec?, gainDb?, duck? }]", { code: "CONTRACT_INVALID" });
  const base = path.dirname(planFile);
  const layers = plan.layers.map((layer, index) => {
    const label = `layers[${index}]`;
    if (!layer || typeof layer.file !== "string") fail(scope, `${label}.file is required`, { code: "CONTRACT_INVALID" });
    assertEnum(layer.bus, Object.keys(BUSES), `${label}.bus`, scope);
    const file = resolveInside(root, path.resolve(base, layer.file), `${label}.file`, { scope, mustExist: true });
    const atSec = layer.atSec === undefined ? 0 : Number(layer.atSec);
    const gainDb = layer.gainDb === undefined ? 0 : Number(layer.gainDb);
    if (!(atSec >= 0)) fail(scope, `${label}.atSec must be a non-negative number of seconds`, { code: "CONTRACT_INVALID" });
    if (!Number.isFinite(gainDb) || Math.abs(gainDb) > 24) fail(scope, `${label}.gainDb must be a number within ±24`, { code: "CONTRACT_INVALID" });
    return { file, name: layer.file, bus: layer.bus, atSec, gainDb, duck: layer.duck === undefined ? DUCKED.has(layer.bus) : layer.duck === true };
  });
  const cuts = plan.cuts === undefined ? [] : plan.cuts;
  if (!Array.isArray(cuts) || cuts.some((cut) => !(Number(cut) >= 0))) fail(scope, "cuts must be an array of seconds", { code: "CONTRACT_INVALID" });
  const fps = plan.fps === undefined ? 30 : Number(plan.fps);
  if (!(fps > 0)) fail(scope, "fps must be a positive number", { code: "CONTRACT_INVALID" });
  const durationSec = plan.durationSec === undefined ? null : Number(plan.durationSec);
  if (durationSec !== null && !(durationSec > 0)) fail(scope, "durationSec must be a positive number of seconds", { code: "CONTRACT_INVALID" });
  return { layers, cuts: cuts.map(Number), fps, durationSec };
}

function mixPlan(root, planFile, output, options = {}) {
  const scope = "audio mix";
  const tools = { ffmpeg: options.ffmpeg || "ffmpeg", ffprobe: options.ffprobe || "ffprobe" };
  if (!fs.existsSync(planFile)) fail(scope, `plan not found: ${planFile}`, { code: "INPUT_MISSING" });
  guardOutput(output, options.replace, scope);
  const plan = readPlan(root, planFile, scope);
  const findings = [];
  // Each layer to the reference loudness plus its bus offset. A layer too short for integrated
  // loudness (a hit, a click) keeps its own level and only takes the offset and its gain.
  const layers = plan.layers.map((layer) => {
    const lengthSec = duration(layer.file, tools, scope);
    const measured = lengthSec >= SHORT_SEC ? loudness(layer.file, tools).integratedLufs : null;
    const level = Number.isFinite(measured) && measured > -60 ? measured : null;
    const appliedGainDb = round((level === null ? 0 : REFERENCE_LUFS - level) + BUSES[layer.bus] + layer.gainDb);
    return { ...layer, lengthSec: round(lengthSec, 3), measuredLufs: level, appliedGainDb };
  });
  const end = plan.durationSec ?? Math.max(...layers.map((layer) => layer.atSec + layer.lengthSec));
  const dialogue = layers.filter((layer) => layer.bus === "dialogue");
  const span = dialogue.length ? [Math.min(...dialogue.map((l) => l.atSec)), Math.min(end, Math.max(...dialogue.map((l) => l.atSec + l.lengthSec)))] : null;
  const chains = layers.map((layer, index) => `[${index}:a]aformat=sample_fmts=fltp:sample_rates=${RATE}:channel_layouts=stereo,volume=${layer.appliedGainDb}dB,adelay=${Math.round(layer.atSec * 1000)}:all=1[l${index}]`);
  const sum = (labels, name) => (labels.length === 1 ? `${labels[0]}anull[${name}]` : `${labels.join("")}amix=inputs=${labels.length}:normalize=0:duration=longest[${name}]`);
  const labelsOf = (filter) => layers.map((layer, index) => (filter(layer) ? `[l${index}]` : null)).filter(Boolean);
  const graph = [...chains];
  const finalInputs = [];
  const ducked = labelsOf((layer) => layer.duck && layer.bus !== "dialogue");
  const stemMaps = [];
  if (dialogue.length) {
    graph.push(sum(labelsOf((layer) => layer.bus === "dialogue"), "dlg"));
    graph.push(`[dlg]asplit=${ducked.length ? 3 : 2}[dlgmix][dlgstem]${ducked.length ? "[dlgkey]" : ""}`);
    finalInputs.push("[dlgmix]");
    graph.push(`[dlgstem]atrim=start=${span[0].toFixed(3)}:end=${span[1].toFixed(3)}[dlgmeasure]`);
    stemMaps.push("dlgmeasure");
  }
  if (ducked.length) {
    graph.push(sum(ducked, "bed"));
    if (dialogue.length) {
      graph.push("[bed][dlgkey]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=400[bedducked]");
      graph.push("[bedducked]asplit=2[bedmix][bedstem]");
      graph.push(`[bedstem]atrim=start=${span[0].toFixed(3)}:end=${span[1].toFixed(3)}[bedmeasure]`);
      stemMaps.push("bedmeasure");
      finalInputs.push("[bedmix]");
    } else finalInputs.push("[bed]");
  }
  finalInputs.push(...labelsOf((layer) => !layer.duck && layer.bus !== "dialogue"));
  const limit = 10 ** (LIMIT_DBFS / 20);
  graph.push(`${finalInputs.join("")}${finalInputs.length === 1 ? "anull" : `amix=inputs=${finalInputs.length}:normalize=0:duration=longest`},apad=whole_dur=${end.toFixed(3)},atrim=end=${end.toFixed(3)},alimiter=limit=${limit.toFixed(4)}:level=false[out]`);
  const scratch = fs.mkdtempSync(path.join(path.dirname(path.resolve(output)), ".mix-"));
  try {
    const stems = Object.fromEntries(stemMaps.map((name) => [name, path.join(scratch, `${name}.wav`)]));
    ffmpeg(tools, ["-y", ...layers.flatMap((layer) => ["-i", layer.file]), "-filter_complex", graph.join(";"), "-map", "[out]", "-ar", String(RATE), path.resolve(output), ...stemMaps.flatMap((name) => ["-map", `[${name}]`, stems[name]])], scope);
    let voiceOverBedDb = null;
    if (stems.dlgmeasure && stems.bedmeasure) {
      const voice = loudness(stems.dlgmeasure, tools).integratedLufs;
      const bed = loudness(stems.bedmeasure, tools).integratedLufs;
      if (Number.isFinite(voice) && Number.isFinite(bed)) voiceOverBedDb = round(voice - bed);
      if (voiceOverBedDb !== null && voiceOverBedDb < VOICE_OVER_BED_DB) findings.push({ code: "mix-voice-buried", severity: "warn", message: `while the dialogue speaks it sits ${voiceOverBedDb} dB over the ducked music and ambience, under ${VOICE_OVER_BED_DB} dB`, fix: `Lower the music or ambience layers (gainDb -${round(VOICE_OVER_BED_DB - voiceOverBedDb + 1, 1)}), or raise the dialogue's gainDb, and mix again.` });
    }
    const frame = 1 / plan.fps;
    for (const layer of layers) {
      if (layer.bus === "dialogue") continue;
      const near = plan.cuts.find((cut) => Math.abs(layer.atSec - cut) > frame && Math.abs(layer.atSec - cut) < CUT_NEAR_SEC);
      if (near !== undefined) findings.push({ code: "mix-layer-near-cut", severity: "warn", message: `${layer.name} (${layer.bus}) starts at ${layer.atSec}s, ${round(Math.abs(layer.atSec - near) * 1000, 0)} ms ${layer.atSec < near ? "before" : "after"} the cut at ${near}s`, fix: `Start it on the cut (atSec ${near}) or move it at least ${CUT_NEAR_SEC}s away; a sound just off a cut reads as a mistake.` });
    }
    const measuredOut = loudness(path.resolve(output), tools);
    return {
      status: "mixed",
      output: path.resolve(output),
      durationSec: round(end, 3),
      referenceLufs: REFERENCE_LUFS,
      buses: BUSES,
      layers: layers.map(({ file, ...layer }) => ({ ...layer, file })),
      voiceOverBedDb,
      limiterDbfs: LIMIT_DBFS,
      measured: measuredOut,
      findings,
      next: `Master the mix to the delivery target: audio master --input ${path.basename(output)} --output <master.wav> --target web, then audio check against the storyboard.`,
      creativeAcceptance: "not-assessed",
      limits: "Voice over bed is integrated loudness over the dialogue's span, not phrase by phrase. Layers shorter than 0.4 s keep their own level. The limiter works on sample peaks; audio master sets the true peak.",
    };
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}

module.exports = { BUSES, MEDIA, SPACES, mixPlan, treatVoice };
