"use strict";

// Pure analysis and viewer for `capture-motion.cjs lapse`: per-frame samples of the elements a
// state change animates, taken with the animations paused and seeked, so every frame is exact.
// No browser here. The numbers are measured; what the motion feels like is left to the viewer.

const { geoStep } = require("./interrupt-core.cjs");
const { fitEase } = require("../tools/visual-diagnostics/pixels.cjs");

const SETTLE = 0.005;
const SPIKE_RATIO = 3;
const SPIKE_MIN_PX = 4;
const STALL_STEP = 0.1;
const STALL_FRAMES = 3;
const UI_BUDGET_MS = 300;

const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const round = (n, d = 2) => Number(n.toFixed(d));

// One progress series per element: the dominant channel (travel in px, or opacity as 0-100)
// from the first sample, as a fraction of its change by the last sample.
function series(samples) {
  const start = samples[0], end = samples.at(-1);
  const travel = geoStep(start, end);
  const fade = Math.abs(end.opacity - start.opacity) * 100;
  if (travel < 1 && fade < 5) return null;
  const channel = travel >= fade ? "geometry" : "opacity";
  const total = channel === "geometry" ? travel : fade;
  const value = (s) => (channel === "geometry" ? geoStep(start, s) : Math.abs(s.opacity - start.opacity) * 100);
  return { channel, total, progress: samples.map((s) => value(s) / total), px: samples.map((s) => value(s)) };
}

function firstIndex(list, test) {
  const i = list.findIndex(test);
  return i < 0 ? null : i;
}

function analyzeElement(samples, stepMs, declared = []) {
  const s = series(samples);
  if (!s) return { status: "static", reason: "the state change does not move or fade this element" };
  const p = s.progress, n = p.length;
  const steps = p.slice(1).map((v, i) => Math.abs(v - p[i]));
  const begin = Math.max(0, (firstIndex(p, (v) => Math.abs(v - p[0]) > SETTLE) ?? 1) - 1);
  let settle = n - 1;
  while (settle > begin && Math.abs(p[settle - 1] - p[n - 1]) <= SETTLE) settle -= 1;
  const at = (fraction) => {
    const i = firstIndex(p, (v) => v >= fraction);
    return i === null ? null : round(i * stepMs, 1);
  };
  const peakStep = Math.max(...steps, 0);
  const peakAt = steps.indexOf(peakStep);
  const inside = steps.slice(begin, settle);
  const stallRun = [];
  let run = 0;
  for (let i = begin + 1; i < settle - 1; i += 1) {
    run = steps[i] < STALL_STEP * mean(inside) ? run + 1 : 0;
    if (run === STALL_FRAMES) stallRun.push(round(i * stepMs, 1));
  }
  const spikes = [];
  for (let i = 1; i < steps.length - 1; i += 1) {
    const around = Math.max(steps[i - 1], steps[i + 1]);
    if (around > 0 && steps[i] > SPIKE_RATIO * around && steps[i] * s.total > SPIKE_MIN_PX && steps[i - 1] > 0 && i > begin) spikes.push({ atMs: round((i + 1) * stepMs, 1), px: round(steps[i] * s.total, 1) });
  }
  const activeMs = round((settle - begin) * stepMs, 1);
  const fit = fitEase(p.map((v) => v * 100), begin, settle, 100, 0.5, n - 1);
  const maxP = Math.max(...p), minP = Math.min(...p);
  const declaredEnd = Math.max(0, ...declared.map((d) => d.endTime || 0));
  const out = {
    status: "measured",
    channel: s.channel,
    travel: s.channel === "geometry" ? { px: round(s.total, 1) } : { opacity: round(s.total / 100, 2) },
    frames: n,
    stepMs: round(stepMs, 2),
    delayMs: round(begin * stepMs, 1),
    activeMs,
    reaches50Ms: at(0.5),
    reaches90Ms: at(0.9),
    reaches99Ms: at(0.99),
    peak: { fractionOfTravelPerFrame: round(peakStep, 3), px: round(peakStep * s.total, 1), atMs: round((peakAt + 1) * stepMs, 1), atShareOfActive: activeMs ? round(((peakAt + 1 - begin) * stepMs) / activeMs, 2) : 0 },
    overshoot: maxP > 1 + SETTLE ? round(maxP - 1, 3) : 0,
    undershoot: minP < -SETTLE ? round(-minP, 3) : 0,
    stalls: stallRun,
    spikes,
    fit: fit ? { ease: fit.best.ease, lengthMs: round(fit.best.frames * stepMs, 1), rmsErrorPercent: fit.best.rmsError, next: fit.next ? fit.next.ease : null } : null,
    declaredEndMs: declaredEnd || null,
  };
  out.findings = [];
  if (peakAt >= settle - 2 && activeMs >= 3 * stepMs) out.findings.push({ code: "lapse.arrives-at-full-speed", measured: { peakAtMs: out.peak.atMs, activeMs }, note: "The fastest frame is at the end, so it stops abruptly. Entering motion normally eases out." });
  if (stallRun.length) out.findings.push({ code: "lapse.stall", measured: { atMs: stallRun }, note: "Several frames in a row barely move mid-motion; the curve has a flat spot or two animations hand over badly." });
  if (spikes.length) out.findings.push({ code: "lapse.spike", measured: spikes, note: "A single frame travels far more than its neighbours; check keyframes that jump or a second animation taking over." });
  if (out.overshoot || out.undershoot) out.findings.push({ code: "lapse.overshoot", measured: { overshoot: out.overshoot, undershoot: out.undershoot }, note: "It passes its target and comes back. Fine for a spring on purpose, a bug on a plain transition." });
  if (activeMs > UI_BUDGET_MS) out.findings.push({ code: "lapse.over-budget", measured: { activeMs, budgetMs: UI_BUDGET_MS }, note: "Longer than the 300 ms UI budget (animation-opportunity-and-review, section 1); state the reason or shorten it." });
  if (out.reaches90Ms !== null && out.reaches99Ms !== null && out.reaches99Ms - out.reaches90Ms > 0.5 * activeMs) out.findings.push({ code: "lapse.long-tail", measured: { reaches90Ms: out.reaches90Ms, reaches99Ms: out.reaches99Ms }, note: "The last 10 percent takes over half the time. It reads as done at the 90 percent mark; the rest is dead time (a sharp ease-out is meant to do this)." });
  return out;
}

// Several elements moving together: when each starts and ends, the gaps between starts, and how
// many different curves and durations they use.
function sequence(measured, declared) {
  const starts = measured.map((r) => ({ element: r.element, startMs: r.delayMs, endMs: round(r.delayMs + r.activeMs, 1) })).sort((a, b) => a.startMs - b.startMs || a.element - b.element);
  const gaps = starts.slice(1).map((s, i) => round(s.startMs - starts[i].startMs, 1));
  const mine = declared.filter((d) => measured.some((r) => r.element === d.element));
  return {
    order: starts.map((s) => s.element),
    startsMs: starts.map((s) => s.startMs),
    stepsMs: gaps,
    spanMs: round(starts.at(-1).startMs - starts[0].startMs, 1),
    endMs: Math.max(...starts.map((s) => s.endMs)),
    distinctEasings: [...new Set(mine.map((d) => d.easing))],
    distinctDurations: [...new Set(mine.map((d) => d.duration))].sort((a, b) => a - b),
  };
}

function analyze({ stepMs, frames, declared }) {
  const targets = frames[0]?.els.length || 0;
  const results = [];
  for (let k = 0; k < targets; k += 1) {
    const samples = frames.map((f) => f.els[k]).filter(Boolean);
    if (samples.length < 2) continue;
    results.push({ element: k, ...analyzeElement(samples, stepMs, (declared || []).filter((d) => d.element === k)) });
  }
  const measured = results.filter((r) => r.status === "measured");
  return { status: measured.some((r) => r.findings.length) ? "findings" : "measured", ...(measured.length > 1 ? { sequence: sequence(measured, declared || []) } : {}), counts: { elements: results.length, measured: measured.length, static: results.length - measured.length, findings: measured.reduce((a, r) => a + r.findings.length, 0) }, results };
}

// A standalone page: frames at the chosen speed, step and scrub, a progress plot, a contact sheet.
// Self-contained, no network; frame images are relative files.
function viewer({ title, stepMs, frameFiles, progress, labels }) {
  const data = JSON.stringify({ stepMs, frames: frameFiles, progress, labels }).replace(/</g, "\\u003c");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${String(title).replace(/[<&]/g, "")}</title><style>
body{margin:0;font:14px/1.4 system-ui,sans-serif;background:#111;color:#eee;display:grid;gap:12px;padding:16px}
img{max-width:100%;background:#fff;image-rendering:auto}.bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
button,select{font:inherit;padding:4px 10px}input[type=range]{flex:1;min-width:200px}svg{width:100%;height:80px;background:#1b1b1b}
.sheet{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:6px}.sheet figure{margin:0;cursor:pointer}.sheet figcaption{font-size:11px;color:#aaa}
.sheet img{width:100%}</style></head><body>
<div class="bar"><button id="play">Play</button><button id="prev">&larr; Frame</button><button id="next">Frame &rarr;</button>
<label>Speed <select id="speed"><option value="1">1x</option><option value="0.5">0.5x</option><option value="0.25" selected>0.25x</option><option value="0.1">0.1x</option><option value="0.05">0.05x</option></select></label>
<span id="read"></span></div>
<img id="frame" alt="current frame"><input id="scrub" type="range" min="0" value="0"><svg id="plot" viewBox="0 0 300 80" preserveAspectRatio="none"></svg><div class="sheet" id="sheet"></div>
<script id="d" type="application/json">${data}</script><script>
const D=JSON.parse(document.getElementById("d").textContent),$=(i)=>document.getElementById(i);let at=0,timer=null;
$("scrub").max=D.frames.length-1;
const pts=D.progress.map((p,i)=>(i/(D.frames.length-1||1)*300)+","+(76-Math.max(-0.2,Math.min(1.2,p))*70)).join(" ");
$("plot").innerHTML='<polyline fill="none" stroke="#6cf" stroke-width="1.5" points="'+pts+'"/><line id="mark" y1="0" y2="80" stroke="#f96"/>';
function show(i){at=Math.max(0,Math.min(D.frames.length-1,i));$("frame").src=D.frames[at];$("scrub").value=at;
$("read").textContent="frame "+at+" of "+(D.frames.length-1)+" · "+(at*D.stepMs).toFixed(1)+" ms · progress "+(D.progress[at]*100).toFixed(1)+"%"+(D.labels[at]?" · "+D.labels[at]:"");
const x=at/(D.frames.length-1||1)*300;$("mark").setAttribute("x1",x);$("mark").setAttribute("x2",x);}
function stop(){clearTimeout(timer);timer=null;$("play").textContent="Play"}
function tick(){if(at>=D.frames.length-1){stop();return}show(at+1);timer=setTimeout(tick,D.stepMs/Number($("speed").value))}
$("play").onclick=()=>{if(timer){stop();return}if(at>=D.frames.length-1)show(0);$("play").textContent="Pause";timer=setTimeout(tick,D.stepMs/Number($("speed").value))};
$("prev").onclick=()=>{stop();show(at-1)};$("next").onclick=()=>{stop();show(at+1)};$("scrub").oninput=(e)=>{stop();show(Number(e.target.value))};
addEventListener("keydown",(e)=>{if(e.key==="ArrowLeft"){stop();show(at-1)}if(e.key==="ArrowRight"){stop();show(at+1)}if(e.key===" "){e.preventDefault();$("play").click()}});
D.frames.forEach((f,i)=>{const g=document.createElement("figure");g.innerHTML='<img src="'+f+'" alt=""><figcaption>'+i+" · "+(i*D.stepMs).toFixed(0)+" ms</figcaption>";g.onclick=()=>{stop();show(i)};$("sheet").appendChild(g)});
show(0);
</script></body></html>
`;
}

module.exports = { analyze, analyzeElement, series, viewer, UI_BUDGET_MS };
