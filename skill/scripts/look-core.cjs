"use strict";

// `look measure` and `look compare`: a picture's look in CIELAB, measured from an image, a video or
// a page screenshot, and the distance between a reference's look and a render's. Key (median L*),
// contrast (L* from the 5th to the 95th percentile), chroma (mean C*ab), colourful share (C* over
// 20), warmth (mean b* of the coloured pixels), the hue spread of the colourful pixels and a palette
// of five Lab clusters with their shares. Compare warns where the render departs from the reference
// by more than a viewer notices side by side. Numbers describe the look; matching them is not visual
// acceptance.

const fs = require("node:fs");
const { spawnSync } = require("node:child_process");
const { fail } = require("./contract-utils.cjs");
const { installCommand } = require("./install-hints.cjs");

const SCOPE = "look";
const WIDTH = 96;
const MAX_FRAMES = 60;
const PALETTE = 5;
const LIMITS = { key: 8, contrast: 12, chroma: 8, warmth: 6, paletteDeltaE: 15, paletteShare: 0.1 };

const FIX = {
  "look-key-off": "Move the render's exposure or its mid-tones toward the reference's key (brighter or darker overall), then compare again.",
  "look-contrast-off": "Bring the spread between the render's darks and lights toward the reference's: deepen or lift the shadows, or soften or harden the highlights.",
  "look-chroma-off": "Match the reference's saturation: raise or lower the render's colour strength (grade, materials, palette), not only one accent.",
  "look-warmth-off": "Shift the render's white balance or palette toward the reference's warmth (warmer: toward amber; cooler: toward blue).",
  "look-palette-missing": "Bring the listed reference colour into the render at about its share of the frame (a ground, a material, a light), or record why the remake departs.",
};

function srgbToLab(r, g, b) {
  const lin = (value) => { const c = value / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const R = lin(r); const G = lin(g); const B = lin(b);
  const x = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047;
  const y = 0.2126 * R + 0.7152 * G + 0.0722 * B;
  const z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

function labToHex([L, a, b]) {
  const fy = (L + 16) / 116;
  const fx = fy + a / 500;
  const fz = fy - b / 200;
  const inv = (t) => (t ** 3 > 0.008856 ? t ** 3 : (t - 16 / 116) / 7.787);
  const X = inv(fx) * 0.95047; const Y = inv(fy); const Z = inv(fz) * 1.08883;
  const gamma = (c) => { const v = c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; return Math.round(Math.min(1, Math.max(0, v)) * 255); };
  const rgb = [gamma(3.2406 * X - 1.5372 * Y - 0.4986 * Z), gamma(-0.9689 * X + 1.8758 * Y + 0.0415 * Z), gamma(0.0557 * X - 0.204 * Y + 1.057 * Z)];
  return `#${rgb.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

const deltaE = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
const round = (value, digits = 1) => Number(value.toFixed(digits));

// Small RGB frames of any image or video ffmpeg reads: one frame a second, at most MAX_FRAMES.
function decode(file, options = {}) {
  if (!file || !fs.existsSync(file)) fail(SCOPE, `input not found: ${file}`, { code: "INPUT_MISSING" });
  const ffmpeg = options.ffmpeg || "ffmpeg";
  const ffprobe = options.ffprobe || "ffprobe";
  const probe = spawnSync(ffprobe, ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:format=duration", "-of", "json", file], { encoding: "utf8", windowsHide: true });
  if (probe.error) fail(SCOPE, `ffprobe unavailable: ${probe.error.message}. Fix: run \`${installCommand("ffmpeg")}\``, { code: "TOOL_MISSING" });
  let info;
  try { info = JSON.parse(probe.stdout); } catch { info = null; }
  const stream = info?.streams?.[0];
  if (!stream?.width) fail(SCOPE, `${file} has no picture ffmpeg can read`, { code: "INPUT_INVALID" });
  const height = Math.max(2, Math.round((WIDTH * stream.height) / stream.width / 2) * 2);
  const duration = Number(info.format?.duration);
  const video = Number.isFinite(duration) && duration > 1.5;
  const filter = `${video ? `fps=${Math.min(1, MAX_FRAMES / duration).toFixed(4)},` : ""}scale=${WIDTH}:${height}:flags=area`;
  const result = spawnSync(ffmpeg, ["-hide_banner", "-nostdin", "-loglevel", "error", "-i", file, "-an", "-vf", filter, ...(video ? [] : ["-frames:v", "1"]), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], { maxBuffer: 1 << 28, windowsHide: true });
  if (result.error) fail(SCOPE, `ffmpeg unavailable: ${result.error.message}. Fix: run \`${installCommand("ffmpeg")}\``, { code: "TOOL_MISSING" });
  if (result.status !== 0) fail(SCOPE, `ffmpeg could not read ${file}: ${String(result.stderr).trim().split("\n").slice(-1)[0]}`, { code: "TOOL_FAILED" });
  const size = WIDTH * height * 3;
  const frames = Math.floor(result.stdout.length / size);
  if (!frames) fail(SCOPE, `no frame decoded from ${file}`, { code: "INPUT_INVALID" });
  return { pixels: result.stdout.subarray(0, frames * size), frames, width: WIDTH, height, video };
}

// Deterministic k-means in Lab: seeds spread across lightness, ten rounds.
function palette(labs) {
  const sorted = [...labs].sort((p, q) => p[0] - q[0]);
  let centres = Array.from({ length: PALETTE }, (_, i) => sorted[Math.min(sorted.length - 1, Math.floor(((i + 0.5) / PALETTE) * sorted.length))].slice());
  let assign = new Uint8Array(labs.length);
  for (let round = 0; round < 10; round += 1) {
    for (let i = 0; i < labs.length; i += 1) {
      let best = 0;
      let bestD = Infinity;
      for (let k = 0; k < centres.length; k += 1) { const d = deltaE(labs[i], centres[k]); if (d < bestD) { bestD = d; best = k; } }
      assign[i] = best;
    }
    const sums = centres.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < labs.length; i += 1) { const s = sums[assign[i]]; s[0] += labs[i][0]; s[1] += labs[i][1]; s[2] += labs[i][2]; s[3] += 1; }
    centres = sums.map((s, k) => (s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : centres[k]));
  }
  const counts = centres.map(() => 0);
  for (const k of assign) counts[k] += 1;
  return centres.map((lab, k) => ({ hex: labToHex(lab), lab: lab.map((v) => round(v)), share: round(counts[k] / labs.length, 3) }))
    .filter((entry) => entry.share > 0).sort((p, q) => p.lab[0] - q.lab[0]);
}

function measureLook(file, options = {}) {
  const decoded = decode(file, options);
  const labs = [];
  for (let i = 0; i < decoded.pixels.length; i += 3) labs.push(srgbToLab(decoded.pixels[i], decoded.pixels[i + 1], decoded.pixels[i + 2]));
  const L = labs.map((lab) => lab[0]).sort((p, q) => p - q);
  const at = (q) => L[Math.min(L.length - 1, Math.floor(q * L.length))];
  const chroma = labs.map((lab) => Math.hypot(lab[1], lab[2]));
  const coloured = labs.filter((_, i) => chroma[i] > 8);
  const hues = new Array(12).fill(0);
  let colourful = 0;
  labs.forEach((lab, i) => {
    if (chroma[i] > 20) { colourful += 1; hues[Math.floor((((Math.atan2(lab[2], lab[1]) * 180) / Math.PI + 360) % 360) / 30)] += 1; }
  });
  return {
    status: "measured",
    input: file,
    frames: decoded.frames,
    key: round(at(0.5)),
    contrast: round(at(0.95) - at(0.05)),
    chroma: round(chroma.reduce((sum, value) => sum + value, 0) / chroma.length),
    colourfulShare: round(colourful / labs.length, 3),
    warmth: round(coloured.length ? coloured.reduce((sum, lab) => sum + lab[2], 0) / coloured.length : 0),
    hueSpread: hues.map((count) => round(colourful ? count / colourful : 0, 3)),
    palette: palette(labs),
  };
}

function compareLooks(referenceFile, renderFile, options = {}) {
  const reference = measureLook(referenceFile, options);
  const render = measureLook(renderFile, options);
  const findings = [];
  const add = (code, message) => findings.push({ code, severity: "warn", message, fix: FIX[code] });
  const delta = { key: round(render.key - reference.key), contrast: round(render.contrast - reference.contrast), chroma: round(render.chroma - reference.chroma), warmth: round(render.warmth - reference.warmth) };
  if (Math.abs(delta.key) > LIMITS.key) add("look-key-off", `the render's key is L* ${render.key} against the reference's ${reference.key} (${delta.key > 0 ? "brighter" : "darker"} by ${Math.abs(delta.key)})`);
  if (Math.abs(delta.contrast) > LIMITS.contrast) add("look-contrast-off", `the render spans ${render.contrast} L* against the reference's ${reference.contrast}`);
  if (Math.abs(delta.chroma) > LIMITS.chroma) add("look-chroma-off", `the render's mean chroma is ${render.chroma} against the reference's ${reference.chroma}`);
  if (Math.abs(delta.warmth) > LIMITS.warmth) add("look-warmth-off", `the render's coloured pixels average b* ${render.warmth} against the reference's ${reference.warmth} (${delta.warmth > 0 ? "warmer" : "cooler"})`);
  const matches = reference.palette.map((colour) => {
    const nearest = render.palette.reduce((best, candidate) => { const d = deltaE(colour.lab, candidate.lab); return d < best.d ? { d, hex: candidate.hex } : best; }, { d: Infinity, hex: null });
    return { reference: colour.hex, share: colour.share, nearest: nearest.hex, deltaE: round(nearest.d) };
  });
  for (const match of matches) if (match.share >= LIMITS.paletteShare && match.deltaE > LIMITS.paletteDeltaE) add("look-palette-missing", `reference colour ${match.reference} (${Math.round(match.share * 100)}% of the frame) is ${match.deltaE} ΔE from the render's nearest colour ${match.nearest}`);
  return { status: findings.length ? "differs" : "close", reference, render, delta, palette: matches, findings, limits: LIMITS, creativeAcceptance: "not-assessed" };
}

module.exports = { FIX, LIMITS, compareLooks, labToHex, measureLook, srgbToLab };
