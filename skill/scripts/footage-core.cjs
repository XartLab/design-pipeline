"use strict";

// The owner's own footage (a talking head, a screen recording with voice) edited from its words:
//   transcribe  word timestamps from a speech recognizer on this machine (openai-whisper or
//               whisper.cpp); nothing is uploaded
//   cut         pauses over 0.55 s trimmed to a breath, the head and tail kept, and stutters,
//               retakes and false starts flagged with the cut each would make; a flag is cut only
//               when the owner approves it (--apply F2,F5)
//   captions    SRT or WebVTT from the (retimed) words, as lines or one word at a time, or the
//               lines of a lyric aligned to the sung words
// Numbers after cinecode's footage edit (sarpstar/cinecode, MIT), restated here. Whether a cut
// keeps the speaker's meaning, and every caption's spelling, stay the owner's to check.

const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { fail } = require("./contract-utils.cjs");
const { installCommand } = require("./install-hints.cjs");

const SCOPE = "footage";
const WORDS_SCHEMA = "design-pipeline.footage-words.v1";
const ENGINES = { whisper: { binary: "whisper", env: "WHISPER_PATH" }, "whisper-cpp": { binary: "whisper-cli", env: "WHISPER_CPP_PATH" } };
const BREATH_MIN_GAP = 0.55;
const BREATH = { sentence: 0.2, long: 0.24, other: 0.14 };
const LONG_PAUSE = 2;
const BEFORE_SHARE = 0.55;
const HEAD = 0.22;
const TAIL = 0.34;
const MIN_PIECE = 0.15;
const RETAKE_WINDOW_SEC = 15;
const RETAKE_MIN_WORDS = 3;
const FILLERS = new Set(["um", "uh", "erm", "hmm", "hm", "ah", "er", "嗯", "呃", "额", "啊", "唔"]);
const SENTENCE_END = /[.!?。！？]$/;

const round = (value) => Number(value.toFixed(3));
const isHan = (text) => /[㐀-鿿]/.test(text);
const norm = (word) => String(word).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

// Any of: openai-whisper {segments:[{words}]}, {words}, [[word,start,end,prob]], [{word,start,end}],
// whisper.cpp {transcription:[{offsets:{from,to},text}]} (with -ml 1, one word a segment), or this
// pipeline's own words.json.
function readWords(value) {
  const list = value?.schema === WORDS_SCHEMA ? value.words
    : Array.isArray(value) ? value
      : Array.isArray(value?.segments) ? value.segments.flatMap((segment) => segment.words || [])
        : Array.isArray(value?.transcription) ? value.transcription.map((segment) => ({ word: segment.text, start: segment.offsets.from / 1000, end: segment.offsets.to / 1000 }))
          : Array.isArray(value?.words) ? value.words : null;
  if (!list) fail(SCOPE, "no words found: expected whisper JSON with word timestamps, whisper.cpp JSON (-oj -ml 1) or words.json", { code: "WORDS_INVALID" });
  const words = list.map((entry) => (Array.isArray(entry)
    ? { word: entry[0], startSec: entry[1], endSec: entry[2], prob: entry[3] }
    : { word: entry.word ?? entry.text, startSec: entry.startSec ?? entry.start, endSec: entry.endSec ?? entry.end, prob: entry.prob ?? entry.probability }))
    .map((entry) => ({ word: String(entry.word ?? "").trim(), startSec: Number(entry.startSec), endSec: Number(entry.endSec), ...(Number.isFinite(Number(entry.prob)) ? { prob: Number(entry.prob) } : {}) }))
    .filter((entry) => entry.word && Number.isFinite(entry.startSec) && Number.isFinite(entry.endSec) && entry.endSec >= entry.startSec);
  if (!words.length) fail(SCOPE, "the transcript has no timed words", { code: "WORDS_INVALID" });
  return words.sort((a, b) => a.startSec - b.startSec);
}

function locate(engine, options) {
  const spec = ENGINES[engine];
  if (!spec) fail(SCOPE, `--engine must be one of ${Object.keys(ENGINES).join(", ")}`, { code: "OPTION_INVALID" });
  return options.enginePath || process.env[spec.env] || spec.binary;
}

function run(binary, args, label, options = {}) {
  const result = spawnSync(binary, args, { encoding: "utf8", windowsHide: true, maxBuffer: 1 << 28, timeout: options.timeoutMs || 3600000, ...options.spawn });
  if (result.error) {
    if (result.error.code === "ENOENT") fail(SCOPE, `${label} not found: ${binary}. Fix: ${label === "ffmpeg" ? `run \`${installCommand("ffmpeg")}\`` : label === "whisper" ? "run `pip install openai-whisper`" : "build whisper.cpp (whisper-cli) and download a ggml model"}, or pass --engine-path`, { code: "TOOL_MISSING" });
    fail(SCOPE, `${label} failed to start: ${result.error.message}`, { code: "TOOL_FAILED" });
  }
  if (result.status !== 0) fail(SCOPE, `${label} exited ${result.status}: ${String(result.stderr || result.stdout).trim().split("\n").slice(-1)[0]}`, { code: "TOOL_FAILED" });
  return result;
}

function transcribe(input, output, options = {}) {
  if (!input || !fs.existsSync(input)) fail(SCOPE, `input not found: ${input}`, { code: "INPUT_MISSING" });
  if (!output) fail(SCOPE, "--output <words.json> is required", { code: "OPTION_REQUIRED" });
  if (fs.existsSync(output) && !options.replace) fail(SCOPE, `${output} already exists. Fix: pass --replace or choose another --output`, { code: "OUTPUT_EXISTS" });
  const engine = options.engine || "whisper";
  const binary = locate(engine, options);
  const ffmpeg = options.ffmpeg || "ffmpeg";
  fs.mkdirSync(path.dirname(path.resolve(output)), { recursive: true });
  const scratch = fs.mkdtempSync(path.join(path.dirname(path.resolve(output)), ".transcribe-"));
  try {
    // Both recognizers read 16 kHz mono best; the source is never changed.
    const wav = path.join(scratch, "speech.wav");
    run(ffmpeg, ["-hide_banner", "-nostdin", "-loglevel", "error", "-y", "-i", input, "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", wav], "ffmpeg");
    let raw;
    if (engine === "whisper") {
      run(binary, [wav, "--model", options.model || "small", "--word_timestamps", "True", "--output_format", "json", "--output_dir", scratch, ...(options.lang ? ["--language", options.lang] : []), "--fp16", "False"], "whisper");
      raw = JSON.parse(fs.readFileSync(path.join(scratch, "speech.json"), "utf8"));
    } else {
      if (!options.model || !fs.existsSync(options.model)) fail(SCOPE, "the whisper-cpp engine needs --model <ggml model .bin>", { code: "OPTION_REQUIRED" });
      run(binary, ["-m", options.model, "-f", wav, "-oj", "-ml", "1", "-sow", "-of", path.join(scratch, "speech"), ...(options.lang ? ["-l", options.lang] : [])], "whisper-cpp");
      raw = JSON.parse(fs.readFileSync(path.join(scratch, "speech.json"), "utf8"));
    }
    const words = readWords(raw);
    const document = { schema: WORDS_SCHEMA, source: { file: path.basename(input), sha256: crypto.createHash("sha256").update(fs.readFileSync(input)).digest("hex") }, engine, model: options.model ? path.basename(String(options.model)) : "small", ...(options.lang ? { language: options.lang } : {}), words };
    fs.writeFileSync(output, `${JSON.stringify(document, null, 2)}\n`);
    const low = words.filter((word) => word.prob !== undefined && word.prob < 0.5).length;
    return { status: "transcribed", output: path.resolve(output), engine, words: words.length, durationSec: round(words.at(-1).endSec), lowConfidenceWords: low, next: "Read the transcript against the take: names and numbers are the recognizer's guesses. Then footage cut --words <this file>.", creativeAcceptance: "not-assessed" };
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}

// Repeated runs of words: the earlier run is the flagged take, the later one is kept.
function findFlags(words) {
  const flags = [];
  const tokens = words.map((word) => norm(word.word));
  const covered = new Set();
  for (let i = 0; i < words.length; i += 1) {
    if (covered.has(i)) continue;
    // Stutter: the same word twice in a row (not a filler, not a single letter).
    if (i + 1 < words.length && tokens[i] && tokens[i] === tokens[i + 1] && tokens[i].length > (isHan(tokens[i]) ? 0 : 1)) {
      flags.push({ kind: "stutter", fromSec: words[i].startSec, toSec: words[i + 1].startSec, text: `${words[i].word} ${words[i + 1].word}`, confidence: 0.9 });
      covered.add(i);
      continue;
    }
    // Retake: RETAKE_MIN_WORDS or more words said again within RETAKE_WINDOW_SEC.
    for (let j = i + 1; j < words.length && words[j].startSec - words[i].startSec <= RETAKE_WINDOW_SEC; j += 1) {
      let n = 0;
      while (j + n < words.length && i + n < j && tokens[i + n] && tokens[i + n] === tokens[j + n]) n += 1;
      if (n >= RETAKE_MIN_WORDS) {
        flags.push({ kind: "retake", fromSec: words[i].startSec, toSec: words[j].startSec, text: words.slice(i, j).map((word) => word.word).join(" "), again: words.slice(j, j + n).map((word) => word.word).join(" "), confidence: Number(Math.min(0.95, 0.6 + 0.1 * n).toFixed(2)) });
        for (let k = i; k < j; k += 1) covered.add(k);
        break;
      }
    }
    if (covered.has(i)) continue;
    // False start: one or two words, a pause of 0.4 s or more, then a restart on the same first word.
    for (const length of [1, 2]) {
      const next = i + length;
      if (next < words.length && tokens[i] && tokens[next] === tokens[i] && words[next].startSec - words[next - 1].endSec >= 0.4) {
        flags.push({ kind: "false-start", fromSec: words[i].startSec, toSec: words[next].startSec, text: words.slice(i, next).map((word) => word.word).join(" "), confidence: 0.7 });
        covered.add(i);
        break;
      }
    }
  }
  for (const word of words) if (FILLERS.has(norm(word.word))) flags.push({ kind: "filler", fromSec: word.startSec, toSec: word.endSec, text: word.word, confidence: 0.8 });
  return flags.sort((a, b) => a.fromSec - b.fromSec).map((flag, index) => ({ id: `F${index + 1}`, ...flag, fromSec: round(flag.fromSec), toSec: round(flag.toSec) }));
}

// Kept ranges of the source: speech with its long pauses trimmed to a breath, minus approved flags.
function cutPlan(input, options = {}) {
  const words = readWords(input);
  const sourceSec = options.sourceSec ?? words.at(-1).endSec + TAIL;
  const flags = findFlags(words);
  const approved = new Set(options.apply || []);
  for (const id of approved) if (!flags.some((flag) => flag.id === id)) fail(SCOPE, `--apply names ${id}, which is not a flag of this transcript (flags: ${flags.map((flag) => flag.id).join(", ") || "none"})`, { code: "OPTION_INVALID" });
  const removed = flags.filter((flag) => approved.has(flag.id));
  const kept = words.filter((word) => !removed.some((flag) => word.startSec >= flag.fromSec - 1e-6 && word.startSec < flag.toSec - 1e-6));
  const pieces = [];
  let start = Math.max(0, kept[0].startSec - HEAD);
  for (let i = 0; i < kept.length; i += 1) {
    const word = kept[i];
    const next = kept[i + 1];
    const wasRemoved = next && removed.some((flag) => flag.fromSec >= word.endSec - 1e-6 && flag.fromSec < next.startSec + 1e-6);
    const gap = next ? next.startSec - word.endSec : Infinity;
    if (next && gap <= BREATH_MIN_GAP && !wasRemoved) continue;
    if (!next) { pieces.push([start, Math.min(sourceSec, word.endSec + TAIL)]); break; }
    const breath = SENTENCE_END.test(word.word) ? BREATH.sentence : gap > LONG_PAUSE ? BREATH.long : BREATH.other;
    // A removed take leaves the breath the speaker took before it.
    const keep = Math.min(gap, breath);
    pieces.push([start, word.endSec + keep * BEFORE_SHARE]);
    start = Math.max(word.endSec + keep * BEFORE_SHARE, next.startSec - keep * (1 - BEFORE_SHARE));
  }
  const cuts = pieces.filter(([a, b]) => b - a >= MIN_PIECE).map(([a, b]) => ({ inSec: round(a), outSec: round(b) }));
  let at = 0;
  const retimed = [];
  for (const piece of cuts) {
    for (const word of kept) if (word.startSec >= piece.inSec - 1e-6 && word.endSec <= piece.outSec + 1e-6) retimed.push({ ...word, startSec: round(at + word.startSec - piece.inSec), endSec: round(at + word.endSec - piece.inSec) });
    at += piece.outSec - piece.inSec;
  }
  return { cuts, words: retimed, flags, applied: [...approved], sourceSec: round(sourceSec), editedSec: round(at) };
}

// One ffmpeg pass: each kept piece trimmed, with 10 ms fades against clicks, then concatenated.
function renderCut(input, cuts, output, options = {}) {
  const ffmpeg = options.ffmpeg || "ffmpeg";
  const ffprobe = options.ffprobe || "ffprobe";
  const probe = spawnSync(ffprobe, ["-v", "error", "-show_entries", "stream=codec_type", "-of", "csv=p=0", input], { encoding: "utf8", windowsHide: true });
  const types = String(probe.stdout).split(/\s+/);
  const video = types.includes("video");
  const audio = types.includes("audio");
  const parts = cuts.map((cut, i) => [
    ...(video ? [`[0:v]trim=start=${cut.inSec}:end=${cut.outSec},setpts=PTS-STARTPTS[v${i}]`] : []),
    ...(audio ? [`[0:a]atrim=start=${cut.inSec}:end=${cut.outSec},asetpts=PTS-STARTPTS,afade=t=in:d=0.01,afade=t=out:st=${Math.max(0, cut.outSec - cut.inSec - 0.01).toFixed(3)}:d=0.01[a${i}]`] : []),
  ]).flat();
  const inputs = cuts.map((_, i) => `${video ? `[v${i}]` : ""}${audio ? `[a${i}]` : ""}`).join("");
  const graph = `${parts.join(";")};${inputs}concat=n=${cuts.length}:v=${video ? 1 : 0}:a=${audio ? 1 : 0}${video ? "[v]" : ""}${audio ? "[a]" : ""}`;
  run(ffmpeg, ["-hide_banner", "-nostdin", "-loglevel", "error", "-y", "-i", input, "-filter_complex", graph, ...(video ? ["-map", "[v]"] : []), ...(audio ? ["-map", "[a]"] : []), output], "ffmpeg");
  return { output: path.resolve(output), filter: graph };
}

function cutFootage(wordsFile, outDir, options = {}) {
  if (!fs.existsSync(wordsFile)) fail(SCOPE, `words not found: ${wordsFile}`, { code: "INPUT_MISSING" });
  const plan = cutPlan(JSON.parse(fs.readFileSync(wordsFile, "utf8")), options);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "cut-list.json"), `${JSON.stringify({ cuts: plan.cuts, sourceSec: plan.sourceSec, editedSec: plan.editedSec, applied: plan.applied }, null, 2)}\n`);
  fs.writeFileSync(path.join(outDir, "words-retimed.json"), `${JSON.stringify({ schema: WORDS_SCHEMA, retimedFrom: path.basename(wordsFile), words: plan.words }, null, 2)}\n`);
  const lines = ["# Flags", "", "Nothing here is cut until the owner approves it: `footage cut --apply F1,F3`.", "", "| Id | Kind | From | To | Text | Said again | Confidence |", "|---|---|---|---|---|---|---|", ...plan.flags.map((flag) => `| ${flag.id} | ${flag.kind} | ${flag.fromSec} | ${flag.toSec} | ${flag.text} | ${flag.again || ""} | ${flag.confidence} |`)];
  fs.writeFileSync(path.join(outDir, "flags.md"), `${lines.join("\n")}\n`);
  const rendered = options.input ? renderCut(options.input, plan.cuts, path.join(outDir, `cut${path.extname(options.input) || ".mp4"}`), options) : null;
  return {
    status: "planned",
    out: path.resolve(outDir),
    pieces: plan.cuts.length,
    sourceSec: plan.sourceSec,
    editedSec: plan.editedSec,
    flags: plan.flags,
    applied: plan.applied,
    ...(rendered ? { rendered: rendered.output } : {}),
    next: plan.flags.length && !plan.applied.length ? "Show the owner flags.md: each flag is cut only when they approve it (--apply F1,F3). Captions and graphics are timed from words-retimed.json." : "Watch the edit at every cut; captions and graphics are timed from words-retimed.json.",
    creativeAcceptance: "not-assessed",
  };
}

const stamp = (sec, sep) => {
  const ms = Math.round(sec * 1000);
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}${sep}${String(ms % 1000).padStart(3, "0")}`;
};

function joinWords(list) {
  return list.reduce((text, word) => (text && !(isHan(word.word) && isHan(text.slice(-1))) ? `${text} ${word.word}` : `${text}${word.word}`), "").replace(/\s+([,.!?;:，。！？；：])/g, "$1");
}

// Caption cues from words: a line breaks at a sentence end, a pause of 0.6 s, 3.5 s on screen or
// the line length (32 characters, 16 for Chinese).
function captionCues(words, options = {}) {
  if (options.mode === "word") return words.map((word) => ({ startSec: word.startSec, endSec: Math.max(word.endSec, word.startSec + 0.2), text: word.word }));
  const cues = [];
  let current = [];
  const flush = () => { if (current.length) cues.push({ startSec: current[0].startSec, endSec: current.at(-1).endSec, text: joinWords(current) }); current = []; };
  for (const word of words) {
    if (current.length) {
      const text = joinWords([...current, word]);
      const limit = isHan(text) ? 16 : 32;
      if (word.startSec - current.at(-1).endSec > 0.6 || word.endSec - current[0].startSec > 3.5 || text.length > limit) flush();
    }
    current.push(word);
    if (SENTENCE_END.test(word.word)) flush();
  }
  flush();
  return cues;
}

// Lyric lines aligned to the sung words, line after line: each line takes the window of heard
// words after the previous line where most of its tokens occur in order, the tightest on a tie
// (a repeated chorus line then lands on its own repeat), and is timed from its first to its last
// matched token. A line that matches nothing keeps no time and the next line searches on.
function alignLyrics(words, lines) {
  const tokenize = (text) => (text.match(/[㐀-鿿]|[\p{L}\p{N}']+/gu) || []).map(norm).filter(Boolean);
  const heard = words.flatMap((word, index) => tokenize(word.word).map((token) => ({ token, index })));
  let cursor = 0;
  return lines.map((text) => {
    const tokens = tokenize(text);
    let best = null;
    for (let start = cursor; start < heard.length && tokens.length; start += 1) {
      if (heard[start].token !== tokens[0] && best) continue;
      const limit = Math.min(heard.length, start + tokens.length * 3 + 2);
      const hits = [];
      let j = start;
      for (const token of tokens) {
        let k = j;
        while (k < limit && heard[k].token !== token) k += 1;
        if (k < limit) { hits.push(k); j = k + 1; }
      }
      if (!hits.length) continue;
      const span = hits.at(-1) - hits[0];
      if (!best || hits.length > best.hits.length || (hits.length === best.hits.length && span < best.span)) best = { hits, span };
    }
    if (!best) return { text, startSec: null, endSec: null, matchedShare: 0 };
    cursor = best.hits.at(-1) + 1;
    const first = words[heard[best.hits[0]].index];
    const last = words[heard[best.hits.at(-1)].index];
    return { text, startSec: first.startSec, endSec: last.endSec, matchedShare: round(best.hits.length / tokens.length) };
  });
}

function writeCaptions(wordsFile, output, options = {}) {
  if (!fs.existsSync(wordsFile)) fail(SCOPE, `words not found: ${wordsFile}`, { code: "INPUT_MISSING" });
  const format = path.extname(output).toLowerCase() === ".vtt" ? "vtt" : path.extname(output).toLowerCase() === ".srt" ? "srt" : null;
  if (!format) fail(SCOPE, "--output must end in .srt or .vtt", { code: "OPTION_INVALID" });
  if (fs.existsSync(output) && !options.replace) fail(SCOPE, `${output} already exists. Fix: pass --replace or choose another --output`, { code: "OUTPUT_EXISTS" });
  const words = readWords(JSON.parse(fs.readFileSync(wordsFile, "utf8")));
  let cues;
  let lyrics = null;
  if (options.lyrics) {
    const lines = fs.readFileSync(options.lyrics, "utf8").split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    lyrics = alignLyrics(words, lines);
    cues = lyrics.filter((line) => line.startSec !== null).map((line) => ({ startSec: line.startSec, endSec: line.endSec, text: line.text }));
  } else cues = captionCues(words, { mode: options.mode });
  const body = cues.map((cue, index) => (format === "srt" ? `${index + 1}\n${stamp(cue.startSec, ",")} --> ${stamp(cue.endSec, ",")}\n${cue.text}\n` : `${stamp(cue.startSec, ".")} --> ${stamp(cue.endSec, ".")}\n${cue.text}\n`)).join("\n");
  fs.mkdirSync(path.dirname(path.resolve(output)), { recursive: true });
  fs.writeFileSync(output, format === "vtt" ? `WEBVTT\n\n${body}` : body);
  const unmatched = lyrics ? lyrics.filter((line) => line.matchedShare < 0.5).map((line) => line.text) : [];
  return { status: "written", output: path.resolve(output), format, cues: cues.length, ...(lyrics ? { lyrics, unmatchedLines: unmatched } : {}), next: unmatched.length ? "Time the unmatched lyric lines by ear; the recognizer did not hear them." : "Read every caption against the take: names and numbers are the recognizer's spelling." };
}

module.exports = { WORDS_SCHEMA, alignLyrics, captionCues, cutFootage, cutPlan, findFlags, readWords, renderCut, transcribe, writeCaptions };
