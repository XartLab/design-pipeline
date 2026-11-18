"use strict";

// Reference comparison for film storyboards and renders. `storyboard.referenceAnalysis` binds one
// `reference analyze-video --shots` report by project path and SHA-256; the cut-sheet parity
// (film-cut-core.cjs) and `verify film-render` both read it through loadReferenceAnalysis. The
// render comparison reports cut alignment, per-shot motion, sound-event sync and frame pairs.
// Everything here measures structural difference from the reference; it never grants creative or
// visual acceptance, and frame-pair scores never change a gate result.
// Frame pairs follow the verification loop of lovisdotio/motion2code (MIT, reviewed at 0f00328):
// an agent cannot watch a video, so each compared moment becomes an image pair. Concept only.

const fs = require("node:fs");
const path = require("node:path");
const { assertKeys, fail, sha256 } = require("./contract-utils.cjs");
const { encodePng } = require("./png-core.cjs");
const { motionMap } = require("../tools/visual-diagnostics/diagnostics.cjs");

const SCOPE = "film storyboard";
const SHA256_HEX = /^[0-9a-f]{64}$/;
// Tolerances are part of the film-gate-reference-compare spec; changing one is an OpenSpec change.
const CUT_PAIR_FRAMES = 1;
const SYNC_FRAMES = 2;
const MOTION_RATIO = 2;
const PAIR_GRID_SEC = 0.5;
const PAIR_CUT_FRAMES = 2;
const MAX_PAIRS = 1200;
// Pairs are written at the render's aspect, at most this wide per side, so a 650-pair run stays
// reviewable on disk; the difference score is measured at the same size.
const PAIR_MAX_WIDTH = 640;
const SYNC_W = 160;
const SYNC_H = 90;
// A visual change at a sound event: a cut, or a frame step that changes at least this share of
// pixels and at least SYNC_PEAK_RATIO times the typical step around it (a brightness step changes
// many pixels at once, a motion peak more than its neighbours).
const SYNC_MIN_SHARE = 0.005;
const SYNC_PEAK_RATIO = 2;
const FROZEN_SHARE = 0.0002;
const EPS = 1e-6;
const STATEMENT = "structural difference from reference; not a creative or visual acceptance";

function validateReferenceAnalysis(value) {
  assertKeys(value, ["path", "sha256"], ["path", "sha256"], "referenceAnalysis", SCOPE);
  if (typeof value.path !== "string" || !value.path.trim()) fail(SCOPE, "referenceAnalysis.path must be a project-relative path to a reference analyze-video report.json");
  if (path.isAbsolute(value.path) || value.path.split(/[\\/]/).includes("..")) fail(SCOPE, `referenceAnalysis.path ${value.path} must stay inside the project`);
  if (typeof value.sha256 !== "string" || !SHA256_HEX.test(value.sha256)) fail(SCOPE, "referenceAnalysis.sha256 must be the 64-character lowercase SHA-256 of that report");
}

// Returns { report, shots, file } or { error, code } when the file is missing, changed or not an
// analysis report. A changed file is never read as the reference.
function loadReferenceAnalysis(board, projectRoot) {
  const declared = board.referenceAnalysis;
  const file = path.resolve(projectRoot, declared.path);
  const rel = path.relative(path.resolve(projectRoot), file);
  if (rel.startsWith("..") || path.isAbsolute(rel)) fail(SCOPE, `referenceAnalysis.path ${declared.path} must stay inside the project`);
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return { code: "reference-analysis-unreadable", error: `referenceAnalysis ${declared.path} does not exist in the project` };
  const bytes = fs.readFileSync(file);
  const actual = sha256(bytes);
  if (actual !== declared.sha256) return { code: "reference-analysis-hash-mismatch", error: `referenceAnalysis ${declared.path} has sha256 ${actual}, the storyboard declares ${declared.sha256}; it was not compared` };
  let report;
  try { report = JSON.parse(bytes.toString("utf8")); } catch { return { code: "reference-analysis-unreadable", error: `referenceAnalysis ${declared.path} is not JSON` }; }
  if (!report || !Array.isArray(report.segments)) return { code: "reference-analysis-unreadable", error: `referenceAnalysis ${declared.path} is not a reference analyze-video report (no segments)` };
  const shots = report.segments.filter((segment) => segment.reason === "detected-shot");
  return { report, shots, file };
}

const round = (value) => Number(value.toFixed(3));

// Greedy pairing by smallest offset; each cut pairs at most once.
function pairCuts(rendered, reference, toleranceSec, fps) {
  const candidates = [];
  for (const [i, at] of rendered.entries()) for (const [j, ref] of reference.entries()) {
    if (Math.abs(at - ref) <= toleranceSec + EPS) candidates.push({ i, j, distance: Math.abs(at - ref) });
  }
  candidates.sort((a, b) => a.distance - b.distance || a.i - b.i);
  const usedRender = new Set(), usedReference = new Set(), pairs = [];
  for (const candidate of candidates) {
    if (usedRender.has(candidate.i) || usedReference.has(candidate.j)) continue;
    usedRender.add(candidate.i); usedReference.add(candidate.j);
    pairs.push({ renderSec: rendered[candidate.i], referenceSec: reference[candidate.j], offsetFrames: Math.round((rendered[candidate.i] - reference[candidate.j]) * fps) });
  }
  pairs.sort((a, b) => a.renderSec - b.renderSec);
  return {
    pairs,
    unpairedRenderSec: rendered.filter((_, i) => !usedRender.has(i)),
    unpairedReferenceSec: reference.filter((_, j) => !usedReference.has(j)),
  };
}

const listed = (times, limit = 12) => `${times.slice(0, limit).map((at) => `${at}s`).join(", ")}${times.length > limit ? ", ..." : ""}`;

// Grey 160x90 frames at the native rate near the given times, as pixel-change steps.
// The whole film is decoded once when its grey frames fit SYNC_DECODE_BYTES (100 s at 24 fps is
// 35 MB); a longer one is read in windows around the events, a few per pass, because ffmpeg rejects
// a select expression with hundreds of terms ("Cannot allocate memory", found on a 90-shot PV).
const SYNC_DECODE_BYTES = 160e6;
const SYNC_WINDOWS_PER_PASS = 40;
function changeSteps(video, run, tools, times, fps, durationSec) {
  const radius = (SYNC_FRAMES + 4) / fps;
  const windows = [];
  for (const at of [...times].sort((a, b) => a - b)) {
    const from = Math.max(0, at - radius), to = at + radius;
    if (windows.length && from <= windows.at(-1)[1]) windows.at(-1)[1] = to;
    else windows.push([from, to]);
  }
  const passes = durationSec * fps * SYNC_W * SYNC_H <= SYNC_DECODE_BYTES
    ? [null]
    : Array.from({ length: Math.ceil(windows.length / SYNC_WINDOWS_PER_PASS) }, (_, k) => windows.slice(k * SYNC_WINDOWS_PER_PASS, (k + 1) * SYNC_WINDOWS_PER_PASS));
  const steps = [];
  for (const pass of passes) {
    const select = pass ? `select='${pass.map(([from, to]) => `between(t,${from.toFixed(4)},${to.toFixed(4)})`).join("+")}',` : "";
    const { stdout, stderr } = run(tools.ffmpeg, ["-hide_banner", "-nostats", "-i", video, "-an", "-vf", `${select}scale=${SYNC_W}:${SYNC_H},format=gray,showinfo`, "-fps_mode", "passthrough", "-f", "rawvideo", "-"], { binary: true });
    const stamps = [...String(stderr).matchAll(/pts_time:([-0-9.]+)/g)].map((match) => Number(match[1]));
    const size = SYNC_W * SYNC_H;
    const frames = Math.min(stamps.length, Math.floor(stdout.length / size));
    for (let i = 1; i < frames; i += 1) {
      if (stamps[i] - stamps[i - 1] > 1.5 / fps) continue;
      const a = stdout.subarray((i - 1) * size, i * size), b = stdout.subarray(i * size, (i + 1) * size);
      let changed = 0;
      for (let p = 0; p < size; p += 1) if (Math.abs(a[p] - b[p]) > 4) changed += 1;
      steps.push({ atSec: stamps[i], share: changed / size });
    }
  }
  const seen = new Set();
  return steps.filter((step) => (seen.has(step.atSec) ? false : seen.add(step.atSec))).sort((a, b) => a.atSec - b.atSec);
}

function frameRgba(video, run, tools, atSec, width, height) {
  const { stdout } = run(tools.ffmpeg, ["-hide_banner", "-loglevel", "error", "-ss", String(Math.max(0, atSec)), "-i", video, "-frames:v", "1", "-an", "-vf", `scale=${width}:${height}:flags=area,format=rgba`, "-f", "rawvideo", "-"], { binary: true });
  if (stdout.length < width * height * 4) return null;
  return { width, height, data: Buffer.from(stdout.subarray(0, width * height * 4)) };
}

function pairTimes(media, fps, pairedCutsSec, range) {
  const lastFrame = Math.max(0, Math.round((media.videoDurationSec ?? media.durationSec) * fps) - 1);
  const frames = new Set();
  if (range) {
    const step = 1 / range.fps;
    for (let at = range.startSec; at <= range.endSec + EPS; at += step) frames.add(Math.min(lastFrame, Math.round(at * fps)));
  } else {
    const duration = media.videoDurationSec ?? media.durationSec;
    for (let at = 0; at < duration - EPS; at += PAIR_GRID_SEC) frames.add(Math.min(lastFrame, Math.round(at * fps)));
    for (const cut of pairedCutsSec) {
      const center = Math.round(cut * fps);
      for (let k = -PAIR_CUT_FRAMES; k <= PAIR_CUT_FRAMES; k += 1) if (center + k >= 0) frames.add(Math.min(lastFrame, center + k));
    }
  }
  return [...frames].sort((a, b) => a - b);
}

const pairName = (atSec) => `t${atSec.toFixed(3).padStart(7, "0")}`;
const escape = (value) => String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function writePairIndex(dir, framePairs, analysisPath) {
  const card = (pair) => `<figure><figcaption>${escape(pair.atSec)}s render · ${escape(pair.referenceSec)}s reference · mean difference ${escape(pair.meanDifference)}</figcaption><a href="${escape(path.basename(pair.pair))}"><img loading="lazy" src="${escape(path.basename(pair.pair))}" alt="reference left, render right at ${escape(pair.atSec)}s"></a><a href="${escape(path.basename(pair.difference))}">difference</a></figure>`;
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Frame pairs against the reference</title><style>body{margin:24px;font:15px/1.5 system-ui;color:#eee;background:#111}img{max-width:100%;display:block}figure{margin:0 0 24px}figcaption{margin-bottom:6px;color:#bbb}a{color:#9cf}</style>
<h1>Frame pairs: reference left, render right</h1>
<p>${escape(STATEMENT)}. Reference analysis: ${escape(analysisPath)}. Scores rank where to look first; a correct beat two frames late scores high and a shifted shape can score low, so open the pairs instead of minimising the number.</p>
<h2>Five largest differences</h2>${framePairs.worst.map(card).join("\n")}
<h2>All pairs in time order (${framePairs.pairs.length})</h2>${framePairs.pairs.map(card).join("\n")}
</html>\n`;
  fs.writeFileSync(path.join(dir, "index.html"), html);
}

function resolveSource(report, roots) {
  const declared = report.source?.path;
  if (typeof declared !== "string" || !declared) return { reason: "the analysis report names no source video" };
  for (const root of roots.filter(Boolean)) {
    const file = path.resolve(root, declared);
    if (fs.existsSync(file) && fs.statSync(file).isFile()) return { file };
  }
  return { reason: `reference source ${declared} was not found under ${roots.filter(Boolean).length} search root(s)` };
}

// The reference video named by the analysis, when it is present and still the analysed bytes.
function referenceSource(report, roots) {
  const source = resolveSource(report, roots);
  if (!source.file) return source;
  if (typeof report.source.sha256 === "string" && sha256(fs.readFileSync(source.file)) !== report.source.sha256) {
    return { reason: `reference source ${report.source.path} differs from the sha256 recorded in the analysis` };
  }
  return source;
}

// The reference shots were cut by the analyze-video detector (scene threshold, then cuts closer than
// the minimum shot merge into the earlier shot). The render is cut by the same detector with the
// analysis settings, so a render identical to its reference pairs every cut.
function renderShotCuts(video, context, report, durationSec) {
  const cutThreshold = Number(report.sampling?.cutThreshold) > 0 ? Number(report.sampling.cutThreshold) : 0.18;
  const minShotSec = Number(report.sampling?.minShotSec) > 0 ? Number(report.sampling.minShotSec) : 0.25;
  const bounds = [0];
  for (const at of context.detectCuts(video, context.tools, cutThreshold).sort((a, b) => a - b)) {
    if (at - bounds.at(-1) >= minShotSec - EPS && durationSec - at >= minShotSec - EPS) bounds.push(at);
  }
  return { cutsSec: bounds.slice(1).map(round), detector: { cutThreshold, minShotSec } };
}

function visualChangeAt(steps, cutsSec, at, fps) {
  const windowSec = SYNC_FRAMES / fps + 0.5 / fps;
  if (cutsSec.some((cut) => Math.abs(cut - at) <= windowSec)) return true;
  const inWindow = steps.filter((step) => Math.abs(step.atSec - at) <= windowSec);
  const around = steps.filter((step) => Math.abs(step.atSec - at) > windowSec && Math.abs(step.atSec - at) <= windowSec + 4 / fps).map((step) => step.share).sort((a, b) => a - b);
  const typical = around.length ? around[Math.floor(around.length / 2)] : 0;
  return inWindow.some((step) => step.share >= SYNC_MIN_SHARE && step.share >= SYNC_PEAK_RATIO * Math.max(typical, FROZEN_SHARE));
}

function framePairsSection(video, context, loaded, pairedCutsSec, fps, offsetSec, source) {
  const { media, run, tools, outDir, range, command } = context;
  if (range === false) return { status: "unmeasured", reason: `frame pairs are written by ${command} --output <evidence-dir>` };
  if (!outDir) return { status: "unmeasured", reason: "no evidence directory; pass --output to write frame pairs" };
  if (!source.file) return { status: "unmeasured", reason: source.reason };
  const refW = loaded.report.source.width, refH = loaded.report.source.height;
  if (!(media.width > 0 && media.height > 0 && refW > 0 && refH > 0)) return { status: "unmeasured", reason: "render or reference frame size is unknown" };
  if (Math.abs(media.width / media.height - refW / refH) > 0.01 * (media.width / media.height)) {
    return { status: "unmeasured", reason: `aspect ratios differ: render ${media.width}x${media.height}, reference ${refW}x${refH}` };
  }
  const width = Math.min(PAIR_MAX_WIDTH, media.width) & ~1;
  const height = Math.max(2, Math.round((width * media.height) / media.width) & ~1);
  // The cap is fixed by the spec; tests pass a smaller one to reach it with a short fixture.
  const maxPairs = context.maxPairs || MAX_PAIRS;
  const frames = pairTimes(media, fps, pairedCutsSec, range);
  const kept = frames.slice(0, maxPairs);
  let skipped;
  if (frames.length > maxPairs) {
    const startSec = round(frames[maxPairs] / fps), endSec = round(frames.at(-1) / fps);
    const stepFps = Math.max(1, Math.min(range ? range.fps : 1 / PAIR_GRID_SEC, Math.floor(maxPairs / Math.max(endSec - startSec, 1 / fps))));
    skipped = { startSec, endSec, pairs: frames.length - maxPairs, command: `${command} --start ${startSec} --end ${endSec} --fps ${stepFps}` };
  }
  const dir = path.join(outDir, "pairs");
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const refFps = loaded.report.nominalFps > 0 ? loaded.report.nominalFps : fps;
  const pairs = [], missing = [];
  for (const frame of kept) {
    const atSec = round(frame / fps);
    const referenceSec = round(offsetSec + atSec);
    // Seeking a quarter frame early makes ffmpeg return the frame shown at that time.
    const render = frameRgba(video, run, tools, (frame - 0.25) / fps, width, height);
    const reference = frameRgba(source.file, run, tools, referenceSec - 0.25 / refFps, width, height);
    if (!render || !reference) { missing.push(atSec); continue; }
    const delta = motionMap([reference, render]);
    const paired = { width: width * 2, height, data: Buffer.alloc(width * height * 8) };
    for (let y = 0; y < height; y += 1) {
      reference.data.copy(paired.data, y * width * 8, y * width * 4, (y + 1) * width * 4);
      render.data.copy(paired.data, y * width * 8 + width * 4, y * width * 4, (y + 1) * width * 4);
    }
    const name = pairName(atSec);
    fs.writeFileSync(path.join(dir, `${name}.png`), encodePng(paired));
    fs.writeFileSync(path.join(dir, `${name}-diff.png`), encodePng(delta.image));
    pairs.push({ atSec, referenceSec, meanDifference: Number(delta.meanDifference.toFixed(2)), changedFraction: Number((delta.changedPixels / (width * height)).toFixed(4)), pair: `pairs/${name}.png`, difference: `pairs/${name}-diff.png` });
  }
  const worst = [...pairs].sort((a, b) => b.meanDifference - a.meanDifference || a.atSec - b.atSec).slice(0, 5);
  const section = {
    status: pairs.length ? "compared" : "unmeasured",
    ...(pairs.length ? {} : { reason: "no frame could be decoded from both videos" }),
    size: { width, height },
    referenceFps: Number(refFps.toFixed(3)),
    count: pairs.length,
    worst,
    pairs,
    index: "pairs/index.html",
    ...(missing.length ? { undecodedSec: missing } : {}),
    ...(skipped ? { skipped } : {}),
    limits: "Mean difference is the maximum channel change (0..255) averaged over the pair; it ranks where to look and never passes or fails the gate.",
  };
  writePairIndex(dir, section, context.analysisPath);
  return section;
}

// context: { media (probe with width/height), run, detectCuts, tools, renderCutsSec (the render
// gate's cuts), motion (motionProfile of the render), projectRoot, sourceRoots, outDir, range
// ({startSec,endSec,fps}, null for the default grid, false to skip pairs), command, add }
function compareRenderWithReference(board, video, context) {
  const { add } = context;
  const analysis = { path: board.referenceAnalysis.path, sha256: board.referenceAnalysis.sha256 };
  const base = { analysis, statement: STATEMENT, creativeAcceptance: "not-assessed" };
  if (!context.projectRoot) return { ...base, status: "skipped", reason: "no project root to resolve referenceAnalysis" };
  const loaded = loadReferenceAnalysis(board, context.projectRoot);
  if (loaded.error) {
    add(loaded.code, loaded.error, "error");
    return { ...base, status: loaded.code === "reference-analysis-hash-mismatch" ? "hash-mismatch" : "unreadable", reason: loaded.error };
  }
  const severity = board.parityStrict === true ? "error" : "warn";
  const fps = context.media.fps > 0 ? context.media.fps : board.fps || 30;
  const offsetSec = Number(loaded.report.sampling?.startSec) || 0;
  const durationSec = context.media.videoDurationSec ?? context.media.durationSec;
  const toRender = (at) => round(at - offsetSec);
  const shots = loaded.shots;

  const source = referenceSource(loaded.report, context.sourceRoots);
  let alignment;
  let pairedCutsSec = [];
  if (!shots.length) {
    alignment = { status: "unmeasured", reason: "the analysis has no detected-shot segments; run reference analyze-video --shots" };
  } else {
    const referenceCuts = shots.slice(1).map((shot) => toRender(shot.startSec)).filter((at) => at > EPS && at < durationSec);
    const { cutsSec: rendered, detector } = renderShotCuts(video, context, loaded.report, durationSec);
    const paired = pairCuts(rendered, referenceCuts, CUT_PAIR_FRAMES / fps, fps);
    pairedCutsSec = paired.pairs.map((pair) => pair.renderSec);
    alignment = { status: "compared", toleranceFrames: CUT_PAIR_FRAMES, detector, renderCuts: rendered.length, referenceCuts: referenceCuts.length, ...paired };
    if (rendered.length !== referenceCuts.length) add("reference-cut-count", `render has ${rendered.length} cut(s), the reference ${referenceCuts.length}`, severity);
    if (paired.unpairedReferenceSec.length) add("reference-cuts-missing", `${paired.unpairedReferenceSec.length} reference cut(s) have no render cut within ${CUT_PAIR_FRAMES} frame: ${listed(paired.unpairedReferenceSec)}`, severity);
    if (paired.unpairedRenderSec.length) add("reference-cuts-extra", `${paired.unpairedRenderSec.length} render cut(s) have no reference cut within ${CUT_PAIR_FRAMES} frame: ${listed(paired.unpairedRenderSec)}`, severity);
  }

  let motion;
  const measuredShots = shots.filter((shot) => shot.motion && Number.isFinite(shot.motion.meanShare));
  if (!measuredShots.length) {
    motion = { status: "unmeasured", reason: "the analysis has no per-shot motion; run reference analyze-video --shots" };
  } else {
    const rows = [];
    for (const shot of measuredShots) {
      const begin = toRender(shot.startSec), end = toRender(shot.endSec);
      if (begin >= durationSec - EPS) continue;
      // Same rule as the analysis: a 10 fps step belongs to the shot when both its frames do.
      const inside = context.motion.filter((row) => row.atSec - 0.1 >= begin - EPS && row.atSec < end - EPS);
      if (!inside.length) continue;
      const renderShare = inside.reduce((sum, row) => sum + row.share, 0) / inside.length;
      const referenceShare = shot.motion.meanShare;
      const ratio = Math.max(renderShare, referenceShare) / Math.max(Math.min(renderShare, referenceShare), FROZEN_SHARE);
      rows.push({ shotId: shot.id, startSec: begin, endSec: round(Math.min(end, durationSec)), referenceShare: Number(referenceShare.toFixed(4)), renderShare: Number(renderShare.toFixed(4)), ratio: Number(ratio.toFixed(2)), mismatch: Math.max(renderShare, referenceShare) >= FROZEN_SHARE && ratio > MOTION_RATIO });
    }
    const mismatches = rows.filter((row) => row.mismatch).sort((a, b) => b.ratio - a.ratio);
    motion = { status: rows.length ? "compared" : "unmeasured", ratio: MOTION_RATIO, shots: rows, mismatches: mismatches.map((row) => row.shotId) };
    if (!rows.length) motion.reason = "no reference shot overlaps the render";
    if (mismatches.length) add("reference-motion-mismatch", `${mismatches.length} shot(s) move more than ${MOTION_RATIO}x more or less than the reference: ${mismatches.slice(0, 8).map((row) => `${row.shotId} render ${row.renderShare} vs reference ${row.referenceShare}`).join("; ")}${mismatches.length > 8 ? "; ..." : ""}`, severity);
  }

  let sync;
  const events = shots.flatMap((shot) => shot.soundEvents || []).map((event) => toRender(event.atSec)).filter((at) => at >= 0 && at < durationSec);
  if (!events.length) {
    sync = { status: "unmeasured", reason: shots.length ? "the analysis has no sound events (silent reference or analysed without sound)" : "the analysis has no detected-shot segments" };
  } else {
    // Judge the render only where the reference itself puts a visual change on the sound: many
    // sound events (a sustained voice, music under a held shot) have none in the reference either.
    // Without the reference video every event is judged.
    let judged = events, referenceStill = [], basis = "events where the reference shows a visual change";
    if (source.file) {
      const refFps = loaded.report.nominalFps > 0 ? loaded.report.nominalFps : fps;
      const refSteps = changeSteps(source.file, context.run, context.tools, events.map((at) => at + offsetSec), refFps, Number(loaded.report.durationSec) || durationSec + offsetSec);
      const refCuts = shots.slice(1).map((shot) => shot.startSec);
      judged = events.filter((at) => visualChangeAt(refSteps, refCuts, at + offsetSec, refFps));
      referenceStill = events.filter((at) => !judged.includes(at));
    } else {
      basis = `every reference sound event (${source.reason})`;
    }
    const steps = judged.length ? changeSteps(video, context.run, context.tools, judged, fps, durationSec) : [];
    const cuts = [...context.renderCutsSec, ...pairedCutsSec];
    const unsynced = judged.filter((at) => !visualChangeAt(steps, cuts, at, fps));
    sync = { status: "compared", basis, windowFrames: SYNC_FRAMES, events: events.length, judged: judged.length, synced: judged.length - unsynced.length, unsyncedSec: unsynced, referenceStillSec: referenceStill };
    if (unsynced.length) add("reference-sound-unsynced", `${unsynced.length}/${judged.length} reference sound event(s) with a visual change in the reference have none within ${SYNC_FRAMES} frames in the render: ${listed(unsynced)}`, severity);
  }

  const framePairs = framePairsSection(video, { ...context, analysisPath: analysis.path }, loaded, pairedCutsSec, fps, offsetSec, source);
  return { ...base, status: "compared", strict: board.parityStrict === true, fps: Number(fps.toFixed(3)), offsetSec, alignment, motion, sync, framePairs };
}

module.exports = { MAX_PAIRS, STATEMENT, compareRenderWithReference, loadReferenceAnalysis, pairCuts, validateReferenceAnalysis };
