"use strict";

// Picture checks shared by the film render gate and the composition gate (web screenshots,
// posters, film frames). Each measures what a viewer sees on a phone, with no model:
//   too dark         nearly everything near black and no stretch that opens up
//   AI palette       a blue-to-violet ground over much of the picture (the default of generated design)
//   colourless       a film whose most colourful tenth still has almost no saturated colour
//   blank stretch    0.3 s or more of near black with nothing on it, inside the film
//   one-frame pop    a frame unlike both neighbours
//   repeats          the same picture again 6 s or more later
//   frozen stretch   1.5 s or more without a changed pixel outside a planned hold
//   slow open        the first 2 s do not move from the first frame
//   camera-only      an action beat whose only motion is the camera's (shift and scale removed)
// Calibrations come from cinecode's render checks (sarpstar/cinecode, MIT: qc.py, scene_check.py,
// make.py) and are restated here. Every finding is a review prompt with a fix; a clean result is
// not creative or visual acceptance.

const { spawnSync } = require("node:child_process");
const { fail } = require("./contract-utils.cjs");
const { installCommand } = require("./install-hints.cjs");

const DARK_LSTAR = 20;
const DARK_SHARE = 0.7;
const DARK_P90_LSTAR = 35;
const VIOLET_HUE = [225, 290];
const VIOLET_PIXEL_SHARE = 0.4;
const VIOLET_FRAME_SHARE = 0.3;
const COLOUR_SHARE = 0.06;
const BLANK_MIN_SEC = 0.3;
const BLANK_MAX_LUMA = 60;
const POP_STEP = 4;
const POP_SKIP_RATIO = 0.35;
const REPEAT_GAP_SEC = 6;
const REPEAT_MAD = 5;
const REPEAT_SHARE = 0.1;
const FROZEN_MIN_SEC = 1.5;
const HOOK_SEC = 2;
const HOOK_MEAN = 0.5;
const HOOK_FLOOR = 0.02;
const ACTION_FPS = 4;
const ACTION_MIN = 1;
const ACTION_SHARE = 0.3;
const ACTION_EDGE_SEC = 0.2;
const HOLD_ROLES = new Set(["title-hold", "brand-hold"]);

const FIX = {
  "picture-too-dark": "Lift the subject's mid-tones, or give the picture a part that opens up (a stretch or region at L* 50 or more): on a phone a picture that is dark everywhere reads as mud. Allow the code when low-key is the idea and something still reads.",
  "ai-palette": "Give the picture its own ground from its references or brand: a blue-to-violet gradient or glow is the palette generated design reaches for. A brand that is purple keeps it; allow the code and name the brand colour in the review.",
  colourless: "Let the palette's colour own part of the frame at the key moments (a product colour, a light, a field), or record that the film is monochrome by choice in the review; most code-made films barely use colour and read as the average.",
  "blank-stretch": "Fill the stretch (bring the next picture in earlier, put the type or a light on black) or cut it under 0.3 s: nothing on screen inside a film reads as a broken file.",
  "one-frame-pop": "Open the frames around the time: a stray frame (a state set for one frame, a late asset, a seek that lands between tweens) is removed; a flash on purpose stays and is named in the review.",
  "picture-repeats": "Make each return a new picture (another angle, scale, place or moment), or name it a callback in the review: the same picture again later reads as material running out.",
  "frozen-stretch": "Give the stretch an event (a move, a reveal, a light change, a breath of ambient motion), make it a planned title-hold or brand-hold beat, or cut it shorter.",
  "slow-open": "Open on the motion itself: a camera move or the subject acting from frame 1, not a still title or a fade from black. A deliberately quiet open is a choice to record in the review.",
  "camera-only-action": "Give the subject its own action inside the beat (it turns, opens, fills, lands, changes state); the camera moving over a still subject is not the action. Mark the beat's transformation camera-move if the move is the idea.",
};

function tools(options = {}) {
  return { ffmpeg: options.ffmpeg || "ffmpeg", ffprobe: options.ffprobe || "ffprobe" };
}

function ffmpeg(binary, args, scope = "picture") {
  const result = spawnSync(binary, ["-hide_banner", "-nostdin", "-loglevel", "error", ...args], { maxBuffer: 1 << 30, windowsHide: true });
  if (result.error) fail(scope, `ffmpeg unavailable: ${result.error.message}. Fix: run \`${installCommand("ffmpeg")}\``, { code: "TOOL_MISSING" });
  if (result.status !== 0) fail(scope, `ffmpeg exited ${result.status}: ${String(result.stderr).trim().split("\n").slice(-1)[0]}`, { code: "TOOL_FAILED" });
  return result;
}

// CIE L* from 8-bit sRGB.
function lstar(r, g, b) {
  const lin = (value) => { const c = value / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const y = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y;
}

function hsv(r, g, b) {
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max ? d / max : 0, v: max / 255 };
}

const percentile = (values, q) => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))];
};

// Colour and lightness shares of one picture given as RGB triples (a grid of cells or pixels).
function pictureColour(rgb, count, rows = null) {
  let violet = 0;
  let saturated = 0;
  const light = [];
  for (let i = 0; i < count; i += 1) {
    const r = rgb[i * 3];
    const g = rgb[i * 3 + 1];
    const b = rgb[i * 3 + 2];
    const colour = hsv(r, g, b);
    if (colour.h >= VIOLET_HUE[0] && colour.h <= VIOLET_HUE[1] && colour.s > 0.3 && colour.v > 0.18) violet += 1;
    if (colour.s > 0.45 && colour.v > 0.35) saturated += 1;
    if (!rows || rows(i)) light.push(lstar(r, g, b));
  }
  return { violetShare: violet / count, saturatedShare: saturated / count, light };
}

// One picture (a web screenshot, a poster, a frame): too dark and AI palette, as warnings.
function stillPictureChecks(grid) {
  const { width, height, cells } = grid;
  const shares = pictureColour(cells, width * height);
  const darkShare = shares.light.filter((value) => value < DARK_LSTAR).length / shares.light.length;
  const p90 = percentile(shares.light, 0.9);
  const findings = [];
  if (darkShare > DARK_SHARE && p90 < DARK_P90_LSTAR) findings.push({ code: "picture-too-dark", severity: "warn", message: `${(darkShare * 100).toFixed(0)}% of the picture is near black (L* under ${DARK_LSTAR}) and its brightest tenth sits at L* ${p90.toFixed(0)}` });
  if (shares.violetShare > VIOLET_PIXEL_SHARE) findings.push({ code: "ai-palette", severity: "warn", message: `${(shares.violetShare * 100).toFixed(0)}% of the picture sits on a blue-to-violet ground` });
  return { findings: findings.map((finding) => ({ ...finding, fix: FIX[finding.code] })), metrics: { darkShare: Number(darkShare.toFixed(3)), p90Lstar: Number(p90.toFixed(1)), violetShare: Number(shares.violetShare.toFixed(3)) } };
}

function mad(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i += 1) sum += Math.abs(a[i] - b[i]);
  return sum / a.length;
}

function frames(buffer, size) {
  const list = [];
  for (let offset = 0; offset + size <= buffer.length; offset += size) list.push(buffer.subarray(offset, offset + size));
  return list;
}

function evenHeight(width, media) {
  const aspect = media && media.width && media.height ? media.height / media.width : 9 / 16;
  return Math.max(2, Math.round((width * aspect) / 2) * 2);
}

// Residual difference of frame b against a after the best global shift and scale: what is left
// once the camera move is taken out (cinecode scene_check.py's aligner, weighted to the centre).
function aligner(width, height) {
  const SCALES = [0.94, 0.97, 1, 1.03, 1.06];
  const SHIFTS = 6;
  const side = Math.floor((Math.min(width, height) * 0.8) / 2) * 2;
  const cx = width / 2;
  const cy = height / 2;
  const x0 = Math.floor(cx - side / 2);
  const y0 = Math.floor(cy - side / 2);
  const pix = [];
  for (let y = y0; y < y0 + side; y += 1) for (let x = x0; x < x0 + side; x += 1) pix.push([x, y]);
  const radius = side / 2;
  const weight = pix.map(([x, y]) => Math.max(0, 1 - (0.7 * ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2)) / (radius * radius)));
  const full = weight.map((w, i) => (w > 0 ? i : -1)).filter((i) => i >= 0);
  const coarse = full.filter((i) => (pix[i][0] + pix[i][1]) % 2 === 0 && pix[i][1] % 2 === 0);
  const clampX = (v) => Math.min(width - 1, Math.max(0, v));
  const clampY = (v) => Math.min(height - 1, Math.max(0, v));
  const cost = (a, b, s, dx, dy, subset) => {
    let num = 0;
    let den = 0;
    for (const i of subset) {
      const [x, y] = pix[i];
      const ax = clampX(Math.round(cx + (x + 0.5 - cx) / s - 0.5 + dx));
      const ay = clampY(Math.round(cy + (y + 0.5 - cy) / s - 0.5 + dy));
      num += weight[i] * Math.abs(b[y * width + x] - a[ay * width + ax]);
      den += weight[i];
    }
    return num / den;
  };
  return (a, b) => {
    const raw = cost(a, b, 1, 0, 0, full);
    let best = [Infinity, 1, 0, 0];
    for (const s of SCALES) for (let dx = -SHIFTS; dx <= SHIFTS; dx += 2) for (let dy = -SHIFTS; dy <= SHIFTS; dy += 2) {
      const c = cost(a, b, s, dx, dy, coarse);
      if (c < best[0]) best = [c, s, dx, dy];
    }
    const k = SCALES.indexOf(best[1]);
    let refined = Infinity;
    for (const s of SCALES.slice(Math.max(0, k - 1), k + 2)) for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) refined = Math.min(refined, cost(a, b, s, best[2] + i, best[3] + j, full));
    return { raw, residual: Math.min(raw, refined) };
  };
}

const stamp = (sec) => `${sec.toFixed(1)}s`;

// Every film-level picture check on a rendered video. `motion` is film-core's 10 fps
// changed-pixel profile; `beats` the storyboard beats (holds, action beats, transformations).
function videoPictureChecks(video, options = {}) {
  const bins = tools(options);
  const media = options.media || {};
  const fps = media.fps > 0 ? media.fps : 30;
  const duration = media.videoDurationSec ?? media.durationSec ?? 0;
  const beats = options.beats || [];
  const findings = [];
  const add = (code, severity, message, extra = {}) => findings.push({ code, severity, message, fix: FIX[code], ...extra });
  const holdAt = (sec) => beats.some((beat) => HOLD_ROLES.has(beat.role) && sec >= beat.startSec - 0.05 && sec <= beat.endSec + 0.05);

  // Colour, lightness and repeats: two small RGB frames a second.
  const W = 48;
  const H = 27;
  const rgb = frames(ffmpeg(bins.ffmpeg, ["-i", video, "-an", "-vf", `fps=2,scale=${W}:${H}:flags=area`, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]).stdout, W * H * 3);
  const middleRows = (i) => { const y = Math.floor(i / W); return y >= Math.floor(H * 0.15) && y < Math.ceil(H * 0.85); };
  const perFrame = rgb.map((frame) => pictureColour(frame, W * H, middleRows));
  const meanL = perFrame.map((shares) => shares.light.reduce((sum, value) => sum + value, 0) / shares.light.length);
  const metrics = { samples: rgb.length };
  if (meanL.length >= 10) {
    const dark = meanL.filter((value) => value < DARK_LSTAR).length / meanL.length;
    const p90 = percentile(meanL, 0.9);
    Object.assign(metrics, { darkShare: Number(dark.toFixed(3)), p90Lstar: Number(p90.toFixed(1)) });
    if (dark > DARK_SHARE && p90 < DARK_P90_LSTAR) add("picture-too-dark", "warn", `${(dark * 100).toFixed(0)}% of the film is near black and even its brightest tenth sits at L* ${p90.toFixed(0)}`);
  }
  if (perFrame.length) {
    const violet = perFrame.filter((shares) => shares.violetShare > VIOLET_PIXEL_SHARE).length / perFrame.length;
    metrics.violetFrameShare = Number(violet.toFixed(3));
    if (violet > VIOLET_FRAME_SHARE) add("ai-palette", "warn", `${(violet * 100).toFixed(0)}% of the film sits on a blue-to-violet ground`);
  }
  if (perFrame.length >= 6) {
    const best = percentile(perFrame.map((shares) => shares.saturatedShare), 0.9);
    metrics.colourfulTenthShare = Number(best.toFixed(3));
    if (best < COLOUR_SHARE && !options.monochrome) add("colourless", "warn", `the film's most colourful tenth has ${(best * 100).toFixed(1)}% saturated pixels`);
  }
  // Repeats: one grey frame a second, compared with every frame 6 s or more later.
  const grey = rgb.filter((_, i) => i % 2 === 1).map((frame) => {
    const out = new Float32Array(W * H);
    for (let p = 0; p < W * H; p += 1) out[p] = 0.299 * frame[p * 3] + 0.587 * frame[p * 3 + 1] + 0.114 * frame[p * 3 + 2];
    return out;
  });
  const repeated = new Map();
  for (let i = 0; i < grey.length; i += 1) for (let j = i + REPEAT_GAP_SEC; j < grey.length; j += 1) {
    const d = mad(grey[i], grey[j]);
    if (d < REPEAT_MAD && !(repeated.get(j)?.d <= d)) repeated.set(j, { i, d });
  }
  // A film that settles back to its opening state repeats its first second by design.
  if (options.endState === "rest" || options.endState === "loop") for (const [j, hit] of repeated) if (hit.i <= 1 && j >= grey.length - 2) repeated.delete(j);
  metrics.repeatedSeconds = repeated.size;
  if (grey.length && repeated.size / grey.length > REPEAT_SHARE) {
    const listed = [...repeated.entries()].sort((a, b) => a[0] - b[0]).slice(0, 4).map(([j, hit]) => `${j}s repeats ${hit.i}s`);
    add("picture-repeats", "warn", `${repeated.size} of ${grey.length} seconds show a picture already seen 6 s or more earlier (${listed.join(", ")})`);
  }

  // Pops: every frame, 48 px grey.
  const PW = 48;
  const PH = evenHeight(PW, media);
  const small = frames(ffmpeg(bins.ffmpeg, ["-i", video, "-an", "-vf", `scale=${PW}:${PH}:flags=area,format=gray`, "-f", "rawvideo", "-"]).stdout, PW * PH);
  const pops = [];
  for (let n = 1; n + 1 < small.length; n += 1) {
    const into = mad(small[n - 1], small[n]);
    const out = mad(small[n], small[n + 1]);
    if (Math.min(into, out) >= POP_STEP && mad(small[n - 1], small[n + 1]) < POP_SKIP_RATIO * Math.min(into, out)) pops.push(Number((n / fps).toFixed(3)));
  }
  metrics.popsSec = pops.slice(0, 12);
  if (pops.length) add("one-frame-pop", "warn", `${pops.length} frame${pops.length === 1 ? "" : "s"} unlike both neighbours at ${pops.slice(0, 5).map(stamp).join(", ")}`, { atSec: pops[0] });

  // Slow open: the first 2 s at 160 px grey, at the film's own frame rate.
  const HW = 160;
  const HH = evenHeight(HW, media);
  const open = frames(ffmpeg(bins.ffmpeg, ["-t", String(HOOK_SEC), "-i", video, "-an", "-vf", `scale=${HW}:${HH},format=gray`, "-f", "rawvideo", "-"]).stdout, HW * HH);
  if (open.length > 2) {
    const steps = open.slice(1).map((frame, i) => mad(open[i], frame));
    const mean = steps.reduce((sum, value) => sum + value, 0) / steps.length;
    let floor = Infinity;
    for (let i = 0; i + 1 < steps.length; i += 1) floor = Math.min(floor, Math.max(steps[i], steps[i + 1]));
    metrics.openMotion = { mean: Number(mean.toFixed(3)), floor: Number((Number.isFinite(floor) ? floor : steps[0]).toFixed(3)) };
    if (!(beats[0] && HOLD_ROLES.has(beats[0].role)) && (mean < HOOK_MEAN || floor < HOOK_FLOOR)) add("slow-open", "warn", `the first ${HOOK_SEC} s move ${mean.toFixed(2)} grey levels per frame on average (at least ${HOOK_MEAN}), and ${floor < HOOK_FLOOR ? "some frame pairs hold still" : "no pair holds still"}`);
  }

  // Blank stretches: blackdetect, then the middle frame of each interior stretch must have nothing bright on it.
  const black = spawnSync(bins.ffmpeg, ["-hide_banner", "-nostdin", "-i", video, "-an", "-vf", `blackdetect=d=${BLANK_MIN_SEC}:pic_th=0.98:pix_th=0.10`, "-f", "null", "-"], { encoding: "utf8", windowsHide: true, maxBuffer: 1 << 26 });
  const spans = [...String(black.stderr || "").matchAll(/black_start:\s*([\d.]+)\s+black_end:\s*([\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
  const blank = [];
  for (const [a, b] of spans) {
    if (a < 0.05 || b > duration - 0.05 || b - a < BLANK_MIN_SEC) continue;
    const stats = spawnSync(bins.ffmpeg, ["-hide_banner", "-nostdin", "-v", "error", "-ss", ((a + b) / 2).toFixed(3), "-i", video, "-frames:v", "1", "-vf", "signalstats,metadata=print:key=lavfi.signalstats.YMAX:file=-", "-f", "null", "-"], { encoding: "utf8", windowsHide: true });
    const ymax = Number((String(stats.stdout).match(/YMAX=([\d.]+)/) || [])[1]);
    if (Number.isFinite(ymax) && ymax < BLANK_MAX_LUMA) blank.push([a, b]);
  }
  metrics.blankSec = blank;
  if (blank.length) add("blank-stretch", "error", `nothing on screen at ${blank.slice(0, 3).map(([a, b]) => `${a.toFixed(1)}-${b.toFixed(1)}s`).join(", ")}`, { atSec: blank[0][0] });

  // Frozen stretches outside planned holds, from the 10 fps motion profile.
  if (options.motion && options.motion.length) {
    const step = options.motion.length > 1 ? options.motion[1].atSec - options.motion[0].atSec : 0.1;
    const frozen = [];
    let start = null;
    for (const [index, sample] of options.motion.entries()) {
      const still = sample.share < (options.frozenShare ?? 0.0002) && !holdAt(sample.atSec);
      if (still && start === null) start = sample.atSec - step;
      if ((!still || index === options.motion.length - 1) && start !== null) {
        const end = still ? sample.atSec : sample.atSec - step;
        if (end - start >= FROZEN_MIN_SEC) frozen.push([Number(start.toFixed(2)), Number(end.toFixed(2))]);
        start = null;
      }
    }
    metrics.frozenSec = frozen;
    if (frozen.length) add("frozen-stretch", "warn", `the picture holds still outside a planned hold at ${frozen.slice(0, 3).map(([a, b]) => `${a}-${b}s`).join(", ")}`, { atSec: frozen[0][0] });
  }

  // Camera-only action: action beats whose motion is the camera's once shift and scale are removed.
  const actions = beats.filter((beat) => beat.role === "action" && (beat.transformation?.kind || beat.transformation) !== "camera-move" && beat.endSec - beat.startSec >= 2 * ACTION_EDGE_SEC + 0.5);
  if (actions.length) {
    const AW = 80;
    const AH = evenHeight(AW, media);
    const sampled = frames(ffmpeg(bins.ffmpeg, ["-i", video, "-an", "-vf", `fps=${ACTION_FPS},scale=${AW}:${AH}:flags=area,gblur=sigma=1.5,format=gray`, "-f", "rawvideo", "-"]).stdout, AW * AH);
    const residual = aligner(AW, AH);
    const median = (values) => percentile(values, 0.5);
    const measured = [];
    for (const beat of actions) {
      const i0 = Math.ceil((beat.startSec + ACTION_EDGE_SEC) * ACTION_FPS);
      const i1 = Math.floor((beat.endSec - ACTION_EDGE_SEC) * ACTION_FPS);
      const pairs = [];
      for (let i = Math.max(1, i0 + 1); i <= Math.min(sampled.length - 1, i1); i += 1) pairs.push(residual(sampled[i - 1], sampled[i]));
      if (!pairs.length) continue;
      const raw = median(pairs.map((pair) => pair.raw));
      const res = median(pairs.map((pair) => pair.residual));
      measured.push({ beatId: beat.id, total: Number(raw.toFixed(2)), residual: Number(res.toFixed(2)) });
      if (raw >= ACTION_MIN && (res < ACTION_MIN || res < ACTION_SHARE * raw)) add("camera-only-action", "warn", `action beat ${beat.id}: with the camera move removed, ${res.toFixed(2)} of ${raw.toFixed(2)} grey levels of change per step remain; the subject barely acts`, { beatId: beat.id });
    }
    metrics.subjectAction = measured;
  }
  return { findings, metrics };
}

module.exports = { FIX, lstar, pictureColour, stillPictureChecks, videoPictureChecks };
