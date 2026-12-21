"use strict";

// Pure analysis for `verify interrupt`: given per-frame samples of an element across a forward
// state change that was reversed halfway, decide whether it jumped, restarted or ignored the
// reversal. No browser here; capture-interrupt.cjs records the samples.

const JUMP_RATIO = 3;
const MIN_JUMP_PX = 4;
const MIN_JUMP_OPACITY = 0.15;
const RUN_ON_MARGIN = 0.1;
const RETURN_JUMP = 0.7;

const centre = (s) => ({ x: s.x + s.w / 2, y: s.y + s.h / 2 });
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const sizeDelta = (a, b) => Math.max(Math.abs(a.w - b.w), Math.abs(a.h - b.h));
// A rotating element's box grows and shrinks with the angle, so its size is not progress; the arc
// its corner travels is.
const geoStep = (a, b) => {
  const turn = Math.abs(((((b.a || 0) - (a.a || 0)) % 360) + 540) % 360 - 180);
  if (turn > 0.01 || a.a || b.a) return Math.max(dist(centre(a), centre(b)), (turn * Math.PI / 180) * Math.max(a.w, a.h, b.w, b.h) / 2);
  return Math.max(dist(centre(a), centre(b)), sizeDelta(a, b));
};
const median = (xs) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

// start/end: settled samples before the change and after a full forward run (calibration).
// frames: samples of the interrupted run; reverseAt: index of the first frame after the reversal.
// times/reference (optional): ms since the change for each frame, and the uninterrupted run as
// [{t, s}]. With them, reaching the end sooner than the uninterrupted run would is a snap even
// when the step is under the speed limit.
function analyze({ start, end, frames, reverseAt, times, reference, exit }) {
  const travel = Math.max(geoStep(start, end), 0);
  const fade = Math.abs(start.opacity - end.opacity);
  if (travel < 1 && fade < 0.05) return { status: "static", reason: "the state change does not move or fade this element" };
  if (!Array.isArray(frames) || reverseAt < 2 || reverseAt >= frames.length) return { status: "unmeasured", reason: "not enough frames around the reversal" };

  const before = frames.slice(0, reverseAt);
  const steps = before.slice(1).map((f, i) => geoStep(before[i], f));
  const fadeSteps = before.slice(1).map((f, i) => Math.abs(f.opacity - before[i].opacity));
  // exit: the uninterrupted closing run; a reversal moving at the component's own closing speed is no jump.
  const exitSteps = (exit || []).slice(1).map((f, i) => geoStep(exit[i], f));
  const exitFades = (exit || []).slice(1).map((f, i) => Math.abs(f.opacity - exit[i].opacity));
  const expected = Math.max(median(steps.filter((d) => d > 0.01)), median(exitSteps.filter((d) => d > 0.01)));
  const expectedFade = Math.max(median(fadeSteps.filter((d) => d > 0.001)), median(exitFades.filter((d) => d > 0.001)));
  const limit = Math.max(JUMP_RATIO * expected, MIN_JUMP_PX);
  const fadeLimit = Math.max(JUMP_RATIO * expectedFade, MIN_JUMP_OPACITY);

  const last = before[before.length - 1];
  const window = frames.slice(reverseAt, reverseAt + 3);
  let jump = 0, jumpFade = 0, prev = last, landed = frames[reverseAt], worst = -1;
  for (const f of window) {
    const step = geoStep(prev, f), fadeStep = Math.abs(f.opacity - prev.opacity);
    const score = Math.max(step / limit, fadeStep / fadeLimit);
    if (score > worst) { worst = score; landed = f; }
    jump = Math.max(jump, step); jumpFade = Math.max(jumpFade, fadeStep); prev = f;
  }

  // When it both moves and fades, it is only as far along as the lesser of the two: an element that
  // vanishes in place has not arrived anywhere.
  const progress = (s) => {
    const geo = travel >= 1 ? geoStep(start, s) / travel : null;
    const op = fade > 0.05 ? Math.abs(s.opacity - start.opacity) / fade : null;
    return geo === null ? op ?? 0 : op === null ? geo : Math.min(geo, op);
  };
  const at = progress(last);
  const after = progress(landed);
  const final = progress(frames[frames.length - 1]);

  const jumped = jump > limit || jumpFade > fadeLimit;
  const findings = [];
  let skipped = null;
  if (!jumped && at < 0.85 && times && reference?.length) {
    for (let k = reverseAt; k < Math.min(frames.length, reverseAt + 3); k++) {
      const ref = reference.filter((r) => r.t <= times[k]).at(-1) || reference[0];
      const p = progress(frames[k]), expect = progress(ref.s);
      if (p >= 0.98 && expect < 0.9) { skipped = { ms: Math.round(times[k]), progressAfter: +p.toFixed(2), progressUninterrupted: +expect.toFixed(2) }; break; }
    }
  }
  if (skipped) findings.push({ code: "interrupt.snapped-to-end", measured: { progressBefore: +at.toFixed(2), ...skipped } });
  if (jumped) {
    const kind = after >= 0.9 && at < 0.85 ? "snapped-to-end" : after <= 0.1 && at > 0.15 ? "snapped-to-start" : "jump";
    findings.push({ code: `interrupt.${kind}`, measured: { px: +jump.toFixed(1), opacity: +jumpFade.toFixed(2), limitPx: +limit.toFixed(1), progressBefore: +at.toFixed(2), progressAfter: +after.toFixed(2) } });
  }
  // Ran on: after the reversal it keeps heading for the end before it turns back.
  const rest = frames.slice(reverseAt).map(progress);
  let peak = at, peakAt = -1;
  for (let k = 0; k < rest.length && rest[k] >= at - RUN_ON_MARGIN / 2; k++) if (rest[k] > peak) { peak = rest[k]; peakAt = k; }
  const ranOn = peakAt >= 1 && (peak - at > RUN_ON_MARGIN || (peak >= 0.9 && at < 0.85));
  // A carry that slows and comes back smoothly is a retargeting spring; it fails only when it waited
  // out the animation at the end or returns in a jump.
  let held = 0;
  for (let k = 0; k < rest.length && rest[k] >= at - RUN_ON_MARGIN / 2; k++) held = rest[k] >= 0.98 ? held + 1 : held >= 2 ? held : 0;
  let returnJump = null;
  if (ranOn && !jumped) {
    for (const span of [1, 2]) {
      for (let k = peakAt; k + span < rest.length && !returnJump; k++) {
        const a = frames[reverseAt + k], b = frames[reverseAt + k + span];
        if (rest[k] - rest[k + span] >= RETURN_JUMP && (geoStep(a, b) > MIN_JUMP_PX || Math.abs(a.opacity - b.opacity) > MIN_JUMP_OPACITY)) returnJump = { k, span };
      }
      if (returnJump) break;
    }
  }
  const waited = ranOn && held >= 2;
  if (waited || returnJump || (final > 0.5 && at < 0.9)) findings.push({ code: "interrupt.ignored", measured: { progressBefore: +at.toFixed(2), progressPeak: +peak.toFixed(2), progressAtEnd: +final.toFixed(2), ...(ranOn && times ? { msToTurn: Math.round(times[reverseAt + peakAt] - times[reverseAt - 1]) } : {}) } });
  if (returnJump) {
    const { k, span } = returnJump, to = rest[k + span];
    findings.push({ code: to <= 0.1 ? "interrupt.snapped-to-start" : "interrupt.jump", measured: { progressFrom: +rest[k].toFixed(2), progressTo: +to.toFixed(2), frames: span } });
  }
  return { status: findings.length ? "failed" : "passed", progressAtInterrupt: +at.toFixed(2), expectedStepPx: +expected.toFixed(2), findings };
}

const FIX = {
  "interrupt.snapped-to-end": "It finishes the old animation before reversing. Use a CSS transition (or a spring that retargets) instead of keyframes, so the reverse starts from the current value.",
  "interrupt.snapped-to-start": "It jumps back to the start. Animate from the current value: CSS transitions do this; with WAAPI or JS, read the current value before starting the reverse.",
  "interrupt.jump": "It jumps when interrupted. Animate only transform and opacity, and let the reverse start from the current value.",
  "interrupt.ignored": "The reversal was ignored: it kept running toward the end (and may have jumped back after). Do not block input while animating; retarget from the current value instead.",
};

function report(results) {
  const failed = results.filter((r) => r.status === "failed");
  return {
    schema: "design-pipeline.interrupt-report.v1",
    status: failed.length ? "failed" : results.some(r => r.status === "passed") ? "passed" : "unmeasured",
    thresholds: { ratio: JUMP_RATIO, minPx: MIN_JUMP_PX, minOpacity: MIN_JUMP_OPACITY, runOn: RUN_ON_MARGIN, returnJump: RETURN_JUMP },
    counts: { targets: results.length, passed: results.filter((r) => r.status === "passed").length, failed: failed.length, static: results.filter((r) => r.status === "static").length, unmeasured: results.filter((r) => r.status === "unmeasured").length },
    results: results.map((r) => ({ ...r, findings: (r.findings || []).map((f) => ({ ...f, fix: FIX[f.code] })) })),
  };
}

module.exports = { analyze, report, geoStep, JUMP_RATIO, MIN_JUMP_PX };
