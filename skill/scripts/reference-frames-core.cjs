"use strict";

// Frame-by-frame reading of a video reference: the decoded timeline, frame-exact decoding,
// change between consecutive frames, cut candidates, picture cadence, region tracking and
// pixel measurement. A frame is named by its index in decoded presentation order, the
// sourceFrameIndex of analyze-video. Everything here measures pixels; none of it identifies
// what is shown or accepts a result.
const fs = require("node:fs");
const path = require("node:path");
const { fail, resolveInside, sha256 } = require("./contract-utils.cjs");
const { run, probe } = require("./film-core.cjs");
const { decodePng, encodePng } = require("./png-core.cjs");
const pixels = require("../tools/visual-diagnostics/pixels.cjs");
const SCOPE = "video reference";
const EPS = 1e-6;

// Frame threads only speed the index up (37 s to 9 s on a 252 s 1080p60 source); the output is byte-identical.
function decodedTimeline(file, tools) {
  const info = JSON.parse(run(tools.ffprobe, ["-v", "error", "-threads", "4", "-select_streams", "v:0", "-show_frames", "-show_entries", "stream=width,height,duration:frame=best_effort_timestamp_time,pkt_duration_time", "-of", "json", file]).stdout);
  const stream = info.streams?.[0];
  if (!stream || !Number.isInteger(stream.width) || !Number.isInteger(stream.height)) fail(SCOPE, "source has no measurable video stream");
  const frames = (info.frames || []).map((frame, sourceFrameIndex) => ({ sourcePtsSec: Number(frame.best_effort_timestamp_time), durationSec: Number(frame.pkt_duration_time || 0), sourceFrameIndex }));
  if (!frames.length || frames.some(frame => !Number.isFinite(frame.sourcePtsSec))) fail(SCOPE, "source frames must have decoded presentation timestamps");
  if (frames.length > 1000000) fail(SCOPE, "source exceeds the 1,000,000-frame inspection budget; inspect a shorter source clip");
  if (frames.some((frame, i) => i > 0 && frame.sourcePtsSec < frames[i - 1].sourcePtsSec)) fail(SCOPE, "decoded presentation timestamps are out of order");
  const timeOriginSec = frames[0].sourcePtsSec;
  return { width: stream.width, height: stream.height, streamDurationSec: Number(stream.duration), timeOriginSec, frames: frames.map(frame => ({ ...frame, atSec: frame.sourcePtsSec - timeOriginSec })) };
}

function sourceDuration(timeline, media) {
  const last = timeline.frames[timeline.frames.length - 1];
  if (Number.isFinite(timeline.streamDurationSec) && timeline.streamDurationSec > last.atSec) return timeline.streamDurationSec;
  if (last.durationSec > 0) return last.atSec + last.durationSec;
  return Math.max(last.atSec, media.durationSec - Math.max(0, timeline.timeOriginSec));
}

// FFmpeg rejects a long unparenthesized sum at its expression parser's depth limit.
function sumTerms(terms) {
  if (terms.length === 1) return terms[0];
  const middle = Math.floor(terms.length / 2);
  return `(${sumTerms(terms.slice(0, middle))})+(${sumTerms(terms.slice(middle))})`;
}

// Decode the named frames (ascending source frame indices) through `filter`, which must yield
// `frameBytes` raw bytes per frame, and hand each to onFrame(index, bytes). The decoder seeks
// first, selects by source timestamp halfway between neighbours, and every timestamp that comes
// out is checked against the indexed frame, so a frame number is measured, not assumed.
// At most 64 MB of raw pixels are held per FFmpeg call.
const CHUNK_BYTES = 64 << 20;
function decodeFrames(file, tools, timeline, indexes, filter, frameBytes, onFrame) {
  const all = timeline.frames, perChunk = Math.max(1, Math.floor(CHUNK_BYTES / frameBytes));
  const edge = (a, b) => (all[a].sourcePtsSec + all[b].sourcePtsSec) / 2;
  const attempt = (chunk, seek) => {
    const runs = [];
    for (const index of chunk) { const last = runs.at(-1); if (last && index === last[1] + 1) last[1] = index; else runs.push([index, index]); }
    const terms = runs.map(([a, b]) => `between(t,${(a > 0 ? edge(a - 1, a) : all[a].sourcePtsSec - 1).toFixed(6)},${(b < all.length - 1 ? edge(b, b + 1) : all[b].sourcePtsSec + 1).toFixed(6)})`);
    const result = run(tools.ffmpeg, ["-hide_banner", "-nostats", "-threads", "2", "-filter_threads", "1", ...(seek > 0 ? ["-ss", seek.toFixed(6)] : []), "-copyts", "-i", file, "-map", "0:v:0", "-an", "-sn", "-vf", `select='${sumTerms(terms)}',${filter},showinfo`, "-fps_mode", "passthrough", "-frames:v", String(chunk.length), "-f", "rawvideo", "-"], { binary: true, scope: SCOPE });
    const stamps = [...String(result.stderr).matchAll(/pts_time:\s*(-?[0-9.]+)/g)].map(match => Number(match[1]));
    const exact = stamps.length === chunk.length && result.stdout.length === chunk.length * frameBytes && chunk.every((index, k) => {
      const gaps = [index > 0 ? all[index].sourcePtsSec - all[index - 1].sourcePtsSec : Infinity, index < all.length - 1 ? all[index + 1].sourcePtsSec - all[index].sourcePtsSec : Infinity];
      return Math.abs(stamps[k] - all[index].sourcePtsSec) <= Math.max(EPS, .45 * Math.min(...gaps, 1));
    });
    return exact ? result.stdout : null;
  };
  for (let from = 0; from < indexes.length; from += perChunk) {
    const chunk = indexes.slice(from, from + perChunk), seek = all[chunk[0]].atSec - 2;
    // A container whose start time differs from the first video timestamp can seek past the
    // range; decoding from the start is slower and always reaches it.
    const bytes = attempt(chunk, seek) || (seek > 0 ? attempt(chunk, 0) : null);
    if (!bytes) fail(SCOPE, `decoded frames ${chunk[0]}–${chunk.at(-1)} do not match the indexed timeline (duplicate or unstable timestamps); remux the source (ffmpeg -i in -c copy out.mkv) and rerun`, { code: "FRAME_IDENTITY_UNVERIFIED" });
    chunk.forEach((index, k) => onFrame(index, bytes.subarray(k * frameBytes, (k + 1) * frameBytes)));
  }
}

// Change between consecutive frames on 96x54 grey thumbnails.
// change: mean absolute luma difference over 100, the scale of FFmpeg's scene score.
// layout: half the L1 distance between 32-bin luma histograms of the four quadrants; motion
// inside a quadrant barely moves it, a new picture does.
const THUMB_W = 96, THUMB_H = 54, THUMB = THUMB_W * THUMB_H, BINS = 32, HIST = 4 * BINS;
const MAX_CHANGE_FRAMES = 200000;
function frameChanges(file, tools, timeline, first, last) {
  const count = last - first + 1;
  if (count > MAX_CHANGE_FRAMES) fail(SCOPE, `frame-by-frame change reading is limited to ${MAX_CHANGE_FRAMES} frames, the range has ${count}; narrow it with --start and --end`);
  const change = new Float32Array(count), layout = new Float32Array(count), hist = new Uint16Array(count * HIST);
  const previous = Buffer.alloc(THUMB);
  const indexes = Array.from({ length: count }, (_, i) => first + i);
  decodeFrames(file, tools, timeline, indexes, `scale=${THUMB_W}:${THUMB_H}:flags=area:out_range=full,format=gray`, THUMB, (index, bytes) => {
    const i = index - first, base = i * HIST;
    let difference = 0;
    for (let y = 0; y < THUMB_H; y += 1) {
      const row = (y < THUMB_H / 2 ? 0 : 2) * BINS;
      for (let x = 0; x < THUMB_W; x += 1) {
        const value = bytes[y * THUMB_W + x];
        hist[base + row + (x < THUMB_W / 2 ? 0 : BINS) + (value >> 3)] += 1;
        difference += Math.abs(value - previous[y * THUMB_W + x]);
      }
    }
    if (i) { change[i] = Math.min(1, difference / THUMB / 100); layout[i] = layoutDistance(hist, i - 1, i); }
    bytes.copy(previous);
  });
  return { first, count, change, layout, hist };
}

function layoutDistance(hist, a, b) {
  let sum = 0;
  for (let k = 0; k < HIST; k += 1) sum += Math.abs(hist[a * HIST + k] - hist[b * HIST + k]);
  return sum / (2 * THUMB);
}

// A frame repeats the picture before it when its change is at most the larger of 0.05 luma
// levels and a tenth of the largest change within three frames either side: a 24 fps picture
// in a 60 fps stream changes on every second or third frame and is near zero between.
function changedFrames(changes) {
  const { count, change } = changes, changed = new Uint8Array(count);
  for (let i = 1; i < count; i += 1) {
    let peak = 0;
    for (let k = Math.max(1, i - 3); k <= Math.min(count - 1, i + 3); k += 1) if (change[k] > peak) peak = change[k];
    if (change[i] > Math.max(.0005, .1 * peak)) changed[i] = 1;
  }
  return changed;
}

const median = list => { if (!list.length) return 0; const sorted = [...list].sort((a, b) => a - b); return sorted[Math.floor(sorted.length / 2)]; };

// Cut candidates. A changed frame at or above the threshold is a hit when its change is at
// least CHANGE_RATIO times the median change of up to NEIGHBOURS changed frames either side
// within NEIGHBOUR_SEC, or its layout distance is at least LAYOUT_MIN and LAYOUT_RATIO times
// the median layout distance of the same neighbours. Hits within JOIN_FRAMES changed frames and
// JOIN_SEC are one transition, cut at its last hit; a transition of several hits whose picture
// before and after are closer than LAYOUT_MIN is a flash inside one shot. A strong change that
// is not a hit but is a local layout peak is unresolved: action and strobes measure like cuts
// there, so the frame is kept for the reader instead of splitting the shot.
// Calibration (252 s game PV, 15,107 frames at 60 fps, contact sheets read by eye): the plain
// threshold marks 1,083 frames; these rules give 70 cuts, median shot 2.4 s, two strobes dropped.
// Cuts every 8 content frames inside action bursts stay unresolved.
const CHANGE_RATIO = 3, LAYOUT_MIN = .3, LAYOUT_RATIO = 2.5, NEIGHBOURS = 4, NEIGHBOUR_SEC = .5, JOIN_FRAMES = 3, JOIN_SEC = .25, HOLD_FRAMES = 6;
function detectShotCuts(changes, atSec, threshold) {
  const { first, count, change, layout, hist } = changes, changed = changedFrames(changes);
  const list = [];
  for (let i = 1; i < count; i += 1) if (changed[i]) list.push(i);
  const time = i => atSec(first + i);
  // Neighbours are reached in steps of at most HOLD_FRAMES frames: a longer gap is a held picture,
  // and a held side counts as NEIGHBOURS zeros, so a cut out of or into a still stands out even
  // when the next cut of a montage of stills is close by.
  const neighbours = (k, measure) => {
    const side = step => {
      const own = [];
      for (let n = k + step; n >= 0 && n < list.length && own.length < NEIGHBOURS && Math.abs(list[n] - list[n - step]) <= HOLD_FRAMES && Math.abs(time(list[n]) - time(list[k])) <= NEIGHBOUR_SEC + EPS; n += step) own.push(measure[list[n]]);
      return own.length ? own : new Array(NEIGHBOURS).fill(0);
    };
    return [...side(-1), ...side(1)];
  };
  const hits = [];
  list.forEach((i, k) => {
    if (change[i] < threshold) return;
    const byChange = change[i] >= CHANGE_RATIO * median(neighbours(k, change));
    const byLayout = layout[i] >= LAYOUT_MIN && layout[i] >= LAYOUT_RATIO * median(neighbours(k, layout));
    if (byChange || byLayout) hits.push({ i, k });
  });
  const transitions = [];
  for (const hit of hits) {
    const last = transitions.at(-1)?.at(-1);
    // One transition has no held picture inside it: every step between its changed frames is short.
    let continuous = Boolean(last);
    for (let n = last ? last.k + 1 : 0; continuous && n <= hit.k; n += 1) if (list[n] - list[n - 1] > HOLD_FRAMES) continuous = false;
    if (continuous && hit.k - last.k <= JOIN_FRAMES && time(hit.i) - time(last.i) <= JOIN_SEC + EPS) transitions.at(-1).push(hit); else transitions.push([hit]);
  }
  const cuts = [], flashes = [], taken = new Set(hits.map(hit => hit.i));
  for (const transition of transitions) {
    const before = transition[0].i - 1, after = transition.at(-1).i;
    if (transition.length > 1 && layoutDistance(hist, before, after) < LAYOUT_MIN) flashes.push(first + after); else cuts.push(first + after);
  }
  const unresolved = [];
  list.forEach((i, k) => {
    if (taken.has(i) || change[i] < threshold || layout[i] < LAYOUT_MIN) return;
    for (let n = Math.max(0, k - JOIN_FRAMES); n <= Math.min(list.length - 1, k + JOIN_FRAMES); n += 1) if (n !== k && (taken.has(list[n]) || layout[list[n]] > layout[i] || layout[list[n]] === layout[i] && n < k)) return;
    unresolved.push(first + i);
  });
  return { cuts, flashes, unresolved, changed };
}

// Picture cadence of frames from..to (source indices): how many show a new picture and how far
// apart those are. Spacings over six frames are holds, not cadence. contentFps needs four
// spacings. It describes pixel repetition, not the production frame rate of the artwork.
function cadenceOf(changes, changed, from, to, fps) {
  const spacing = {};
  let previous = from - changes.first, changedCount = 0, sum = 0, n = 0;
  for (let i = from - changes.first + 1; i <= to - changes.first; i += 1) {
    if (!changed[i]) continue;
    changedCount += 1;
    const gap = i - previous;
    if (gap <= HOLD_FRAMES) { spacing[gap] = (spacing[gap] || 0) + 1; sum += gap; n += 1; }
    previous = i;
  }
  const meanSpacing = n >= 4 ? sum / n : null;
  return { frames: to - from + 1, changedFrames: changedCount, spacing, contentFps: meanSpacing && fps > 0 ? Number((fps / meanSpacing).toFixed(2)) : null };
}

const meanSpacingOf = cadence => { const entries = Object.entries(cadence.spacing), n = entries.reduce((sum, [, count]) => sum + count, 0); return n >= 4 ? entries.reduce((sum, [gap, count]) => sum + gap * count, 0) / n : 1; };

function sourceBytes(root, file) { return require("./reference-evidence-core.cjs").resolveContainedReference(root, file, "video source"); }
function relative(root, file) { return path.relative(root, file).split(path.sep).join("/"); }

function newDirectory(root, output, sourcePath) {
  const directory = resolveInside(root, output, "output", { scope: SCOPE });
  if (directory === sourcePath || path.dirname(sourcePath) === directory) fail(SCOPE, "output must not replace the source");
  if (fs.existsSync(directory) && (!fs.statSync(directory).isDirectory() || fs.readdirSync(directory).length)) fail(SCOPE, "output must be a new or empty directory; retain previous measurements");
  return directory;
}

// "a-b" or "n", source frame indices.
function frameRange(text, total, label = "--frames") {
  const match = /^(\d+)(?:-(\d+))?$/.exec(String(text));
  const a = match ? Number(match[1]) : NaN, b = match ? Number(match[2] ?? match[1]) : NaN;
  if (!match || a > b || b >= total) fail(SCOPE, `${label} must be a source frame index or range a-b inside 0-${total - 1}, got ${text}`, { code: "OPTION_VALUE_INVALID" });
  return [a, b];
}

// 3x5 digits, drawn at 2x: the source frame number on every contact-sheet tile.
const DIGITS = ["111101101101111", "010110010010111", "111001111100111", "111001111001111", "101101111001001", "111100111001111", "111100111101111", "111001001001001", "111101111101111", "111101111001111"];
function contactSheet(tiles, tileWidth, tileHeight, outlines) {
  const columns = Math.min(6, tiles.length), rows = Math.ceil(tiles.length / columns), label = 14, gap = 4;
  const width = columns * (tileWidth + gap) + gap, height = rows * (tileHeight + label + gap) + gap, data = Buffer.alloc(width * height * 4);
  for (let p = 0; p < data.length; p += 4) { data[p] = data[p + 1] = data[p + 2] = 24; data[p + 3] = 255; }
  const put = (x, y, r, g, b) => { if (x < 0 || y < 0 || x >= width || y >= height) return; const o = (y * width + x) * 4; data[o] = r; data[o + 1] = g; data[o + 2] = b; };
  tiles.forEach((tile, k) => {
    const ox = gap + (k % columns) * (tileWidth + gap), oy = gap + Math.floor(k / columns) * (tileHeight + label + gap);
    [...String(tile.index)].forEach((digit, n) => { for (let p = 0; p < 15; p += 1) if (DIGITS[digit][p] === "1") for (let dy = 0; dy < 2; dy += 1) for (let dx = 0; dx < 2; dx += 1) put(ox + n * 8 + (p % 3) * 2 + dx, oy + 2 + Math.floor(p / 3) * 2 + dy, 255, 230, 0); });
    for (let y = 0; y < tileHeight; y += 1) for (let x = 0; x < tileWidth; x += 1) { const o = (y * tileWidth + x) * 3; put(ox + x, oy + label + y, tile.data[o], tile.data[o + 1], tile.data[o + 2]); }
    for (const box of outlines) {
      const x0 = Math.floor(box.x * tileWidth), x1 = Math.min(tileWidth - 1, Math.ceil((box.x + box.width) * tileWidth)), y0 = Math.floor(box.y * tileHeight), y1 = Math.min(tileHeight - 1, Math.ceil((box.y + box.height) * tileHeight));
      for (let x = x0; x <= x1; x += 1) { put(ox + x, oy + label + y0, 255, 0, 255); put(ox + x, oy + label + y1, 255, 0, 255); }
      for (let y = y0; y <= y1; y += 1) { put(ox + x0, oy + label + y, 255, 0, 255); put(ox + x1, oy + label + y, 255, 0, 255); }
    }
  });
  return encodePng({ width, height, data });
}

const MAX_TRACK_FRAMES = 20000, MAX_PROBE_BYTES = 4 << 20, SHEET_TILES = 60, TILE_WIDTH = 240;
const SERIES = { luma: 2, lumaMax: 4, inkShare: .002, inkLeft: 1, inkRight: 1, inkTop: 1, inkBottom: 1 };

// Follow named regions over a frame range at the source frame rate. Writes track.json (series
// and their holds and changes), track.csv (one row per frame) and sheet.png (numbered tiles).
function trackVideo(rootInput, options = {}) {
  const root = fs.realpathSync(rootInput);
  const source = sourceBytes(root, options.path);
  const tools = { ffmpeg: options.tools?.ffmpeg || "ffmpeg", ffprobe: options.tools?.ffprobe || "ffprobe" };
  const media = probe(source.path, tools), timeline = decodedTimeline(source.path, tools), all = timeline.frames;
  const byTime = options.startSec !== undefined || options.endSec !== undefined;
  if (byTime === (options.frames !== undefined)) fail(SCOPE, "name the range once: --frames a-b (source frame indices) or --start and --end (seconds)", { code: "OPTION_VALUE_INVALID" });
  let first, last;
  if (byTime) {
    const startSec = Number(options.startSec ?? 0), endSec = Number(options.endSec ?? all.at(-1).atSec);
    if (!(startSec >= 0) || !(endSec > startSec)) fail(SCOPE, "--start and --end must be seconds with start < end", { code: "OPTION_VALUE_INVALID" });
    first = all.findIndex(frame => frame.atSec >= startSec - EPS); last = all.findLastIndex(frame => frame.atSec <= endSec + EPS);
    if (first < 0 || last < first) fail(SCOPE, "the range contains no decoded frames", { code: "OPTION_VALUE_INVALID" });
  } else [first, last] = frameRange(options.frames, all.length);
  const count = last - first + 1;
  if (count < 2 || count > MAX_TRACK_FRAMES) fail(SCOPE, `a track covers 2 to ${MAX_TRACK_FRAMES} frames, the range has ${count}; narrow it`, { code: "OPTION_VALUE_INVALID" });
  const specs = options.tracks || [];
  if (!specs.length || specs.length > 16) fail(SCOPE, "give 1 to 16 --track name=x,y,w,h regions", { code: "OPTION_VALUE_INVALID" });
  const probes = specs.map(spec => {
    const match = /^([a-z][a-z0-9_-]*)=(.+)$/i.exec(String(spec));
    if (!match) fail(SCOPE, `--track must be name=x,y,w,h, got ${spec}`, { code: "OPTION_VALUE_INVALID" });
    const region = pixels.parseRegion(match[2], timeline.width, timeline.height, `--track ${match[1]}`);
    return { name: match[1], region, kind: region.width === 1 && region.height === 1 ? "pixel" : region.height === 1 ? "row" : region.width === 1 ? "column" : "region" };
  });
  if (new Set(probes.map(item => item.name)).size !== probes.length) fail(SCOPE, "--track names must be distinct", { code: "OPTION_VALUE_INVALID" });
  const rule = pixels.inkRule(options.ink);
  if (options.minHold !== undefined && (!Number.isInteger(options.minHold) || options.minHold < 2)) fail(SCOPE, "--min-hold must be a whole number of frames, at least 2", { code: "OPTION_VALUE_INVALID" });
  const x0 = Math.min(...probes.map(item => item.region.x)), y0 = Math.min(...probes.map(item => item.region.y));
  const x1 = Math.max(...probes.map(item => item.region.x + item.region.width)), y1 = Math.max(...probes.map(item => item.region.y + item.region.height));
  const union = { width: x1 - x0, height: y1 - y0 };
  if (union.width * union.height * 3 > MAX_PROBE_BYTES) fail(SCOPE, `the regions together span ${union.width}x${union.height} px; keep their bounding box under ${Math.floor(MAX_PROBE_BYTES / 3)} px or track them in separate runs`, { code: "OPTION_VALUE_INVALID" });
  const directory = newDirectory(root, options.output || "video-track", source.path);

  const indexes = Array.from({ length: count }, (_, i) => first + i);
  const series = probes.map(() => Object.fromEntries(["color", ...Object.keys(SERIES)].map(key => [key, new Array(count)])));
  // RGB before the crop: a 1-pixel row is legal on 4:2:0 sources and limited-range black reads 0.
  decodeFrames(source.path, tools, timeline, indexes, `format=rgb24,crop=${union.width}:${union.height}:${x0}:${y0}`, union.width * union.height * 3, (index, bytes) => {
    const image = { width: union.width, height: union.height, data: bytes };
    probes.forEach((item, p) => {
      const measured = pixels.measureRegion(image, { ...item.region, x: item.region.x - x0, y: item.region.y - y0 }, rule), own = series[p], i = index - first;
      own.color[i] = measured.color; own.luma[i] = measured.luma; own.lumaMax[i] = measured.lumaMax; own.inkShare[i] = measured.inkShare;
      own.inkLeft[i] = measured.inkLeft === null ? null : measured.inkLeft + x0; own.inkRight[i] = measured.inkRight === null ? null : measured.inkRight + x0;
      own.inkTop[i] = measured.inkTop === null ? null : measured.inkTop + y0; own.inkBottom[i] = measured.inkBottom === null ? null : measured.inkBottom + y0;
    });
  });
  const changes = frameChanges(source.path, tools, timeline, first, last), changed = changedFrames(changes);
  const cadence = cadenceOf(changes, changed, first, last, media.fps), spacing = meanSpacingOf(cadence);
  const minHold = options.minHold ?? Math.max(4, Math.ceil(2 * spacing) + 1);
  const content = frames => spacing > 1.05 && frames > 0 ? { contentFrames: Number((frames / spacing).toFixed(1)) } : {};
  const describe = segment => {
    const base = { kind: segment.kind, startFrame: first + segment.start, endFrame: first + segment.end, frames: segment.frames, startSec: Number(all[first + segment.start].atSec.toFixed(6)) };
    if (segment.kind === "hold") return { ...base, value: segment.value };
    return { ...base, ...content(segment.frames), from: segment.from, to: segment.to, ...(segment.openStart ? { openStart: true } : {}), ...(segment.openEnd ? { openEnd: true } : {}),
      ...(segment.blips ? { blips: segment.blips.map(blip => ({ startFrame: first + blip.start, endFrame: first + blip.end, frames: blip.frames, value: blip.value })) } : {}),
      ...(segment.fit ? { fit: { best: { ...segment.fit.best, ...content(segment.fit.best.frames) }, next: segment.fit.next } } : {}) };
  };
  const measured = probes.map((item, p) => ({ ...item, segments: Object.fromEntries(Object.entries(SERIES).map(([key, tolerance]) => [key, pixels.seriesSegments(series[p][key], { tolerance, minHold }).map(describe)])) }));

  fs.mkdirSync(directory, { recursive: true });
  const tileHeight = Math.max(1, Math.round(TILE_WIDTH * timeline.height / timeline.width));
  const tileIndexes = count <= SHEET_TILES ? indexes : [...new Set(Array.from({ length: SHEET_TILES }, (_, i) => first + Math.round(i * (count - 1) / (SHEET_TILES - 1))))];
  const tiles = [];
  decodeFrames(source.path, tools, timeline, tileIndexes, `scale=${TILE_WIDTH}:${tileHeight}:flags=area,format=rgb24`, TILE_WIDTH * tileHeight * 3, (index, bytes) => tiles.push({ index, data: Buffer.from(bytes) }));
  const sheetFile = path.join(directory, "sheet.png");
  fs.writeFileSync(sheetFile, contactSheet(tiles, TILE_WIDTH, tileHeight, probes.map(item => ({ x: item.region.x / timeline.width, y: item.region.y / timeline.height, width: item.region.width / timeline.width, height: item.region.height / timeline.height }))));

  const header = ["sourceFrameIndex", "atSec", "newPicture", ...probes.flatMap(item => ["color", ...Object.keys(SERIES)].map(key => `${item.name}.${key}`))];
  const rows = indexes.map((index, i) => [index, all[index].atSec.toFixed(6), i === 0 ? "" : changed[i], ...series.flatMap(own => ["color", ...Object.keys(SERIES)].map(key => own[key][i] ?? ""))].join(","));
  const csvFile = path.join(directory, "track.csv");
  fs.writeFileSync(csvFile, `${header.join(",")}\n${rows.join("\n")}\n`);
  const limits = [
    "Measurements of pixels at the source frame rate. They do not identify what an element is and grant no observation, receipt or acceptance.",
    `A hold is ${minHold} or more frames within tolerance (luma 2 levels, lumaMax 4, ink edges 1 px, ink share 0.2%). A change starts at the first frame that left a hold and ends at the first frame of the next; frames = endFrame - startFrame, 0 for a step.`,
    "An ease-out moves under a pixel per frame near its end, so a value stops changing before the authored curve ends; fit names the standard easing and length closest to the samples and does not prove how the source was made.",
    ...(spacing > 1.05 ? [`The range shows a new picture about every ${spacing.toFixed(2)} decoded frames (${cadence.contentFps} fps content in a ${Number(media.fps.toFixed(3))} fps stream): a count in stream frames carries up to ${Math.ceil(spacing)} frames of quantization, and contentFrames gives the count in pictures.`] : []),
    "Colours come from FFmpeg's default conversion to full-range RGB, the same as the PNG frames of analyze-video.",
  ];
  const report = { source: { path: source.relativePath, kind: "video", width: timeline.width, height: timeline.height, sha256: source.sha256 }, nominalFps: media.fps, timeOriginSec: timeline.timeOriginSec,
    frames: { first, last, count, startSec: Number(all[first].atSec.toFixed(6)), endSec: Number(all[last].atSec.toFixed(6)) }, cadence, minHold, ink: pixels.describeRule(rule), limits,
    sheet: { path: relative(root, sheetFile), tiles: tiles.map(tile => tile.index) }, csvPath: relative(root, csvFile), probes: measured };
  if (sha256(fs.readFileSync(source.path)) !== source.sha256) fail(SCOPE, "source changed during tracking; discard this output and rerun in a new directory");
  const trackFile = path.join(directory, "track.json");
  fs.writeFileSync(trackFile, JSON.stringify({ ...report, probes: measured.map((item, p) => ({ ...item, series: series[p] })) }));
  return { status: "measured", trackPath: relative(root, trackFile), ...report, semanticAcceptance: "not-assessed" };
}

// One PNG, or one frame of a video, measured at pixel precision. Prints, writes nothing.
function measurePixels(rootInput, options = {}) {
  const root = fs.realpathSync(rootInput);
  const file = resolveInside(root, options.path, "--path", { scope: SCOPE, mustExist: true });
  const head = Buffer.alloc(8), fd = fs.openSync(file, "r");
  try { fs.readSync(fd, head, 0, 8, 0); } finally { fs.closeSync(fd); }
  const isPng = head.subarray(1, 4).toString("latin1") === "PNG";
  let image, frame = null, digest;
  if (isPng) {
    if (options.frames !== undefined) fail(SCOPE, "--frames names a video frame; a PNG has one image", { code: "OPTION_VALUE_INVALID" });
    const bytes = fs.readFileSync(file), decoded = decodePng(bytes, options.path), data = Buffer.alloc(decoded.width * decoded.height * 3);
    digest = sha256(bytes);
    // Transparent pixels are read over white, as the other diagnostics read them.
    for (let p = 0; p < decoded.width * decoded.height; p += 1) { const a = decoded.data[p * 4 + 3] / 255; for (let c = 0; c < 3; c += 1) data[p * 3 + c] = Math.round(decoded.data[p * 4 + c] * a + 255 * (1 - a)); }
    image = { width: decoded.width, height: decoded.height, data };
  } else {
    const tools = { ffmpeg: options.tools?.ffmpeg || "ffmpeg", ffprobe: options.tools?.ffprobe || "ffprobe" };
    digest = sourceBytes(root, options.path).sha256;
    const timeline = decodedTimeline(file, tools);
    if (options.frames === undefined) fail(SCOPE, "a video needs --frames <source frame index>; a still must be a PNG", { code: "OPTION_VALUE_INVALID" });
    const [index, end] = frameRange(options.frames, timeline.frames.length);
    if (index !== end) fail(SCOPE, "measure-pixels reads one frame; use track-video for a range", { code: "OPTION_VALUE_INVALID" });
    decodeFrames(file, tools, timeline, [index], "format=rgb24", timeline.width * timeline.height * 3, (_, data) => { image = { width: timeline.width, height: timeline.height, data: Buffer.from(data) }; });
    frame = { sourceFrameIndex: index, atSec: Number(timeline.frames[index].atSec.toFixed(6)) };
  }
  const region = options.region === undefined ? { x: 0, y: 0, width: image.width, height: image.height } : pixels.parseRegion(options.region, image.width, image.height);
  const rule = pixels.inkRule(options.ink), measured = pixels.measureRegion(image, region, rule);
  const box = measured.inkPixels ? { x: measured.inkLeft, y: measured.inkTop, width: measured.inkRight - measured.inkLeft + 1, height: measured.inkBottom - measured.inkTop + 1, centerX: (measured.inkLeft + measured.inkRight + 1) / 2, centerY: (measured.inkTop + measured.inkBottom + 1) / 2 } : null;
  return {
    status: "measured", source: { path: relative(root, file), kind: isPng ? "image" : "video", width: image.width, height: image.height, sha256: digest, ...(frame ? { frame } : {}) }, region,
    color: measured.color, luma: measured.luma, lumaMin: measured.lumaMin, lumaMax: measured.lumaMax,
    exactColors: pixels.exactColors(image, region), accents: pixels.accentColors(image, region),
    ink: { rule: pixels.describeRule(rule), pixels: measured.inkPixels, share: measured.inkShare, box, ...pixels.inkRuns(image, region, rule, { gap: options.gap ?? 1 }) },
    limits: ["Exact pixels of one image, unaveraged. A colour, width or gap is a measurement; what the element is stays with the reader."], semanticAcceptance: "not-assessed",
  };
}

module.exports = { cadenceOf, changedFrames, decodeFrames, decodedTimeline, detectShotCuts, frameChanges, measurePixels, sourceDuration, trackVideo };
