"use strict";

// Pure analysis for `capture-motion.cjs perf`: which render stage each animated property enters at
// (animation-opportunity-and-review, section 5) and how evenly frames arrived while it ran.

const COMPOSITE = new Set(["transform", "opacity", "translate", "scale", "rotate", "offset-path", "offset-distance", "offset-rotate"]);
const LAYOUT = /^(width|height|min-|max-|top$|left$|right$|bottom$|inset|margin|padding|border(-\w+)*-width$|border-width$|font-size|font-weight|line-height|letter-spacing|word-spacing|flex|grid|gap|row-gap|column-gap|display$|position$|float$|clear$|vertical-align|text-indent|columns$)/;
const ENGINE_DEPENDENT = new Set(["filter", "backdrop-filter", "clip-path", "background-color", "mask", "mask-image", "mask-position", "mask-size"]);
const LONG_FRAME_MS = 50;
const LATE_RATIO = 1.5;
const LOST_SHARE = 0.1;

function tierOf(property) {
  const p = String(property).toLowerCase();
  if (COMPOSITE.has(p)) return "composite";
  if (LAYOUT.test(p)) return "layout";
  return ENGINE_DEPENDENT.has(p) ? "paint-engine-dependent" : "paint";
}

const SWAP = {
  layout: "Animate transform instead: scale() for width, height and padding, translate() for top, left and margin; crossfade opacity for a display swap.",
  paint: "Redraws the element every frame. Crossfade a layer with opacity, use filter: drop-shadow() for box-shadow, and keep blur small.",
  "paint-engine-dependent": "Accelerated in some engines only. Measure in the target browsers, or crossfade two layers with opacity.",
};

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[s.length >> 1] : 0;
};

// stamps: requestAnimationFrame timestamps (ms) across the motion. A frame is late when the gap
// before it is 1.5x the typical gap or more; the frames lost in a gap are its length over the
// typical gap, less one.
function pacing(stamps) {
  if (!Array.isArray(stamps) || stamps.length < 5) return { status: "unmeasured", reason: "fewer than 5 frames were recorded" };
  const gaps = stamps.slice(1).map((t, i) => t - stamps[i]);
  const typical = median(gaps);
  const late = gaps.map((g, i) => ({ g, i })).filter((x) => x.g >= LATE_RATIO * typical);
  const lost = late.reduce((a, x) => a + Math.max(1, Math.round(x.g / typical) - 1), 0);
  const sorted = [...gaps].sort((a, b) => a - b);
  return {
    status: "measured",
    frames: stamps.length,
    typicalMs: Number(typical.toFixed(1)),
    p95Ms: Number(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))].toFixed(1)),
    worstMs: Number(sorted.at(-1).toFixed(1)),
    lateFrames: late.length,
    framesLost: lost,
    lostShare: Number((lost / (stamps.length - 1 + lost)).toFixed(3)),
    longerThan50Ms: gaps.filter((g) => g > LONG_FRAME_MS).length,
  };
}

function analyze({ properties, stamps, longFrames, cpu }) {
  const tiers = [...new Set(properties)].map((property) => ({ property, tier: tierOf(property) }));
  const findings = [];
  for (const t of tiers.filter((x) => x.tier !== "composite")) findings.push({ code: `perf.${t.tier === "layout" ? "layout" : "paint"}-property`, measured: { property: t.property, tier: t.tier }, fix: SWAP[t.tier] });
  const frames = pacing(stamps);
  if (frames.status === "measured" && (frames.lostShare > LOST_SHARE || frames.longerThan50Ms > 0)) {
    findings.push({ code: "perf.dropped-frames", measured: { cpuThrottle: cpu, framesLost: frames.framesLost, lostShare: frames.lostShare, worstMs: frames.worstMs, longerThan50Ms: frames.longerThan50Ms }, fix: "Frames arrived late while this ran. Read the long-frame scripts below; move the work off the main thread (CSS or WAAPI on transform and opacity) and remove per-frame style or layout reads." });
  }
  return { status: findings.length ? "failed" : "passed", properties: tiers, frames, longFrames: longFrames || [], findings };
}

function report(results) {
  const failed = results.filter((r) => r.status === "failed");
  return {
    schema: "design-pipeline.motion-perf-report.v1",
    status: failed.length ? "failed" : "passed",
    thresholds: { lateFrameRatio: LATE_RATIO, lostShare: LOST_SHARE, longFrameMs: LONG_FRAME_MS },
    counts: { runs: results.length, passed: results.length - failed.length, failed: failed.length },
    results,
  };
}

module.exports = { analyze, pacing, report, tierOf };
