"use strict";

// Pure geometry, timing and judgement for Rive scenes: the numbers come from capture-rive.cjs, the
// thresholds and judges from the existing DOM checks. No runtime, no browser.

const { AUDIT_DEFAULTS } = require("../../scripts/interaction-audit.cjs");
const { analyze, geoStep } = require("../../scripts/interrupt-core.cjs");
const { durationScale, onScale } = require("../scale-model/scale-model.cjs");

const EPSILON = 0.01;
const finite = (v) => typeof v === "number" && Number.isFinite(v);
const round2 = (v) => Math.round(v * 100) / 100;

// Mat2D as the runtime gives it: column-major { xx, xy, yx, yy, tx, ty }.
const apply = (m, x, y) => ({ x: m.xx * x + m.yx * y + m.tx, y: m.xy * x + m.yy * y + m.ty });
const multiply = (a, b) => ({
  xx: a.xx * b.xx + a.yx * b.xy, xy: a.xy * b.xx + a.yy * b.xy,
  yx: a.xx * b.yx + a.yx * b.yy, yy: a.xy * b.yx + a.yy * b.yy,
  tx: a.xx * b.tx + a.yx * b.ty + a.tx, ty: a.xy * b.tx + a.yy * b.ty + a.ty,
});

function mapRect(m, r) {
  const pts = [apply(m, r.left, r.top), apply(m, r.right, r.top), apply(m, r.left, r.bottom), apply(m, r.right, r.bottom)];
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  return { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
}

// 4-connected regions of a row-major boolean grid; each region's cell bounds and size.
function regions(grid, cols, rows) {
  const label = new Int32Array(cols * rows).fill(-1);
  const out = [];
  for (let i = 0; i < cols * rows; i++) {
    if (!grid[i] || label[i] >= 0) continue;
    const r = { minCol: cols, minRow: rows, maxCol: -1, maxRow: -1, cells: 0 };
    const stack = [i];
    label[i] = out.length;
    while (stack.length) {
      const k = stack.pop(), c = k % cols, row = (k - c) / cols;
      r.cells++;
      r.minCol = Math.min(r.minCol, c); r.maxCol = Math.max(r.maxCol, c);
      r.minRow = Math.min(r.minRow, row); r.maxRow = Math.max(r.maxRow, row);
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nc = c + dc, nr = row + dr, n = nr * cols + nc;
        if (nc < 0 || nr < 0 || nc >= cols || nr >= rows || !grid[n] || label[n] >= 0) continue;
        label[n] = out.length;
        stack.push(n);
      }
    }
    out.push(r);
  }
  return out;
}

// Cells are sampled at their centres, so a region covers [minCol, maxCol + 1) cells: the true edge
// lies within one cell of the reported one.
const regionRect = (r, origin, step) => ({
  left: origin.x + r.minCol * step, top: origin.y + r.minRow * step,
  right: origin.x + (r.maxCol + 1) * step, bottom: origin.y + (r.maxRow + 1) * step,
});

// Edge to edge, along the diagonal when the boxes share neither axis; negative when they overlap
// (the distance checkGap in interaction/audit-page.cjs measures).
function edgeDistance(a, b) {
  const xOverlap = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const yOverlap = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return yOverlap > 0 ? Math.max(a.left - b.right, b.left - a.right) : xOverlap > 0 ? Math.max(a.top - b.bottom, b.top - a.bottom) : Math.hypot(xOverlap, yOverlap);
}

const thresholdsOf = (given = {}) => ({
  minTargetPx: finite(given.minTargetPx) ? given.minTargetPx : AUDIT_DEFAULTS.minTargetPx,
  minControlGapPx: finite(given.minControlGapPx) ? given.minControlGapPx : AUDIT_DEFAULTS.minControlGapPx,
});

// targets: [{ id, rect }] in canvas px. Same codes and thresholds as the DOM audit.
function checkTargets(targets, given, resolutionPx = 0) {
  const t = thresholdsOf(given);
  const findings = [];
  for (const { id, rect } of targets) {
    const w = rect.right - rect.left, h = rect.bottom - rect.top;
    if (w + EPSILON < t.minTargetPx || h + EPSILON < t.minTargetPx) findings.push({ code: "audit.target-size", target: id, expected: `at least ${t.minTargetPx} x ${t.minTargetPx}px`, actual: `${round2(w)} x ${round2(h)}px` });
  }
  for (let i = 0; i < targets.length; i++) {
    for (let j = i + 1; j < targets.length; j++) {
      const d = edgeDistance(targets[i].rect, targets[j].rect);
      if (d + EPSILON < t.minControlGapPx) findings.push({ code: "audit.control-gap", target: targets[i].id, related: targets[j].id, expected: `at least ${t.minControlGapPx}px`, actual: d < 0 ? `overlapping by ${round2(-d)}px` : `${round2(d)}px` });
    }
  }
  return { thresholds: t, resolutionPx: round2(resolutionPx), checked: targets.length, status: findings.length ? "failed" : targets.length ? "passed" : "not-applicable", findings };
}

// A node sampled as interrupt-core reads an element: the canvas-px box of its local box (a point
// when none is declared) through world then layout, and its rotation. Rive exposes no node opacity
// or bounds, so opacity is 1 and the box is the one the probe declares.
function nodeSample(world, view, box) {
  const m = multiply(view, world);
  const r = mapRect(m, box ? { left: box[0], top: box[1], right: box[2], bottom: box[3] } : { left: 0, top: 0, right: 0, bottom: 0 });
  const a = (Math.atan2(world.xy, world.xx) * 180) / Math.PI;
  return { x: r.left, y: r.top, w: r.right - r.left, h: r.bottom - r.top, a: Math.abs(a) > 0.01 ? a : 0, opacity: 1 };
}

const moved = (p, q, eps) => Math.abs(p.x - q.x) > eps || Math.abs(p.y - q.y) > eps || Math.abs(p.w - q.w) > eps || Math.abs(p.h - q.h) > eps || Math.abs(p.a - q.a) > eps;

// Index of the last frame in which any node moved more than eps from the frame before; -1 when
// nothing moved. frames: [[sample per node]].
function lastMove(frames, eps = EPSILON) {
  let last = -1;
  for (let k = 1; k < frames.length; k++) if (frames[k].some((s, i) => moved(frames[k - 1][i], s, eps))) last = k;
  return last;
}

// scale: { values } or durationScale input; tolerance defaults to half a frame, the sampling error.
function checkDuration(ms, scale, frameMs) {
  if (!scale) return { status: "not-declared" };
  const values = Array.isArray(scale.values) ? scale.values : durationScale(scale);
  if (!values.length) return { status: "unmeasured", reason: "the declared scale is empty or invalid" };
  if (!finite(ms) || ms <= 0) return { status: "not-applicable", reason: "the transition does not move the sampled nodes", values };
  const tolerance = finite(scale.tolerance) ? scale.tolerance : frameMs / 2;
  const r = onScale(ms, values, tolerance);
  return { status: r.on ? "passed" : "failed", ms: round2(ms), values, tolerance: round2(tolerance), nearest: r.nearest, deviation: round2(r.deviation), findings: r.on ? [] : [{ code: "audit.scale-adherence", expected: `a step of [${values.join(", ")}] ms within ${round2(tolerance)}ms`, actual: `${round2(ms)}ms, nearest ${r.nearest}ms` }] };
}

// When to reverse the interrupted run: once the node that travels furthest in the forward run
// (frames: [[sample per node]], settled start to settled end) is halfway, both measured with
// interrupt-core's geoStep so a turn counts by its arc, as analyze counts progress.
function halfway(forward) {
  const lead = forward[0].map((s, i) => ({ i, d: geoStep(s, forward.at(-1)[i]) })).sort((a, b) => b.d - a.d)[0];
  return (frames) => frames.length > 2 && geoStep(forward[0][lead.i], frames.at(-1)[lead.i]) >= lead.d / 2;
}

// Interruptibility of one node across a forward run (full: settled start ... settled end ... back
// to rest) and a run reversed at cut.reverseAt. times in ms from the input change.
function checkInterrupt({ full, fullEnd, cut, reverseAt, frameMs }, node) {
  const f = full.map((fr) => fr[node]), c = cut.map((fr) => fr[node]);
  const travel = (p, q) => Math.max(Math.hypot(p.x - q.x, p.y - q.y), Math.abs(p.w - q.w), Math.abs(p.h - q.h));
  const start = f[0], end = f[fullEnd], back = f.at(-1);
  if (travel(start, end) > 1 && travel(back, start) > travel(start, end) * 0.5) return { status: "one-way", reason: "the reverse input does not bring this node back; nothing to interrupt" };
  const reference = f.slice(0, fullEnd + 1).map((s, k) => ({ t: k * frameMs, s }));
  return analyze({ start, end, frames: c, reverseAt, times: c.map((_, k) => k * frameMs), reference, exit: f.slice(fullEnd) });
}

function status(parts) {
  const s = parts.map((p) => p.status);
  if (s.includes("failed")) return "failed";
  if (s.includes("passed")) return "passed";
  return "unmeasured";
}

module.exports = { apply, multiply, mapRect, regions, regionRect, edgeDistance, thresholdsOf, checkTargets, nodeSample, lastMove, halfway, checkDuration, checkInterrupt, status };
