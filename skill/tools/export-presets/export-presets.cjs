#!/usr/bin/env node
"use strict";

// Export a captured video for where it will be shown: one preset per destination fixes the frame,
// the rate and the encoding, and the written file is checked against it with ffprobe and the MP4
// atom order. Platform size caps change: look them up at the platform when it matters, none is
// hard-coded here. Run: node export-presets.cjs --preset <name> --input <video> --output <file.mp4>
// [--pad <#rrggbb>] [--crf <n>], or --list. Exit 0 when the file matches its preset, 2 when it does
// not, 1 when it could not be made.

const fs = require("node:fs");
const { spawnSync } = require("node:child_process");

const PRESETS = Object.freeze({
  "landscape-16x9": Object.freeze({ width: 1920, height: 1080, fps: 60, crf: 18, use: "X, websites, decks: the default for a UI clip" }),
  "square-1x1": Object.freeze({ width: 1080, height: 1080, fps: 60, crf: 18, use: "feeds that crop to a square" }),
  "vertical-9x16": Object.freeze({ width: 1080, height: 1920, fps: 60, crf: 18, use: "phone-first feeds and stories" }),
  "pr-inline": Object.freeze({ width: 1280, height: 720, fps: 60, crf: 23, use: "a PR or issue body, where a small file loads inline" }),
});
const HEX = /^#[0-9a-fA-F]{6}$/;

// The ffmpeg arguments: fit inside the frame without cropping, pad the rest, hold the rate, H.264
// in yuv420p (plays everywhere), moov atom first so playback starts before the download ends.
function plan(name, { input, output, pad = "#000000", crf } = {}) {
  const preset = PRESETS[name];
  if (!preset || typeof input !== "string" || !input || typeof output !== "string" || !output || !HEX.test(pad)) return null;
  const quality = Number.isInteger(crf) && crf >= 0 && crf <= 51 ? crf : preset.crf;
  const { width: w, height: h, fps } = preset;
  const filter = `scale=${w}:${h}:force_original_aspect_ratio=decrease:flags=lanczos,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2:color=0x${pad.slice(1)},fps=${fps},format=yuv420p`;
  return {
    args: ["-y", "-i", input, "-vf", filter, "-c:v", "libx264", "-preset", "veryfast", "-crf", String(quality), "-movflags", "+faststart", "-an", output],
    expect: { width: w, height: h, fps, codec: "h264", pixFmt: "yuv420p", moovFirst: true },
  };
}

// Top-level MP4 boxes in file order; true when moov comes before mdat. null when neither is found.
function moovFirst(buffer) {
  let offset = 0;
  while (offset + 8 <= buffer.length) {
    let size = buffer.readUInt32BE(offset);
    const type = buffer.toString("latin1", offset + 4, offset + 8);
    if (type === "moov") return true;
    if (type === "mdat") return false;
    if (size === 1 && offset + 16 <= buffer.length) size = Number(buffer.readBigUInt64BE(offset + 8));
    if (size < 8) return null;
    offset += size;
  }
  return null;
}

const rate = (text) => {
  const [n, d] = String(text || "").split("/").map(Number);
  return d ? n / d : n;
};

// Compare an ffprobe stream (and the atom order) with the preset: one finding per field that differs.
function check(name, stream, moov) {
  const preset = PRESETS[name];
  if (!preset || !stream || typeof stream !== "object") return { pass: false, findings: [{ field: "input", expected: "a preset name and an ffprobe video stream", actual: String(name) }] };
  const actual = { width: stream.width, height: stream.height, fps: Math.round(rate(stream.avg_frame_rate || stream.r_frame_rate) * 100) / 100, codec: stream.codec_name, pixFmt: stream.pix_fmt, moovFirst: moov };
  const expect = { width: preset.width, height: preset.height, fps: preset.fps, codec: "h264", pixFmt: "yuv420p", moovFirst: true };
  const findings = Object.keys(expect).filter((field) => (field === "fps" ? Math.abs(actual.fps - expect.fps) > 0.5 : actual[field] !== expect[field])).map((field) => ({ field, expected: expect[field], actual: actual[field] }));
  return { pass: findings.length === 0, actual, findings };
}

function probe(file) {
  const run = spawnSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,codec_name,pix_fmt,avg_frame_rate,r_frame_rate", "-of", "json", file], { encoding: "utf8" });
  if (run.status !== 0) return null;
  return JSON.parse(run.stdout).streams?.[0] || null;
}

function main(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    if (key === "--list") { opts.list = true; continue; }
    if (!["--preset", "--input", "--output", "--pad", "--crf"].includes(key) || argv[i + 1] === undefined) throw new Error(`unknown or incomplete option ${key}`);
    opts[key.slice(2)] = argv[(i += 1)];
  }
  if (opts.list) return { code: 0, out: { presets: PRESETS } };
  const made = plan(opts.preset, { input: opts.input, output: opts.output, pad: opts.pad, crf: opts.crf === undefined ? undefined : Number(opts.crf) });
  if (!made) throw new Error(`--preset must be one of ${Object.keys(PRESETS).join(", ")}, with --input, --output and an optional --pad #rrggbb`);
  if (!fs.existsSync(opts.input)) throw new Error(`input not found: ${opts.input}`);
  const encode = spawnSync("ffmpeg", made.args, { encoding: "utf8" });
  if (encode.status !== 0) throw new Error(`ffmpeg failed: ${(encode.stderr || "").split("\n").slice(-3).join(" ")}`);
  const stream = probe(opts.output);
  if (!stream) throw new Error("ffprobe could not read the output");
  const result = check(opts.preset, stream, moovFirst(fs.readFileSync(opts.output)));
  return { code: result.pass ? 0 : 2, out: { preset: opts.preset, output: opts.output, bytes: fs.statSync(opts.output).size, ...result } };
}

if (require.main === module) {
  try {
    const { code, out } = main(process.argv.slice(2));
    process.stdout.write(`${JSON.stringify(out, null, 2)}\n`);
    process.exitCode = code;
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
}

module.exports = { PRESETS, plan, moovFirst, check };
