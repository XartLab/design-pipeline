#!/usr/bin/env node
"use strict";

// Browser kernel for two motion reads, run as `node capture-motion.cjs lapse|perf|styles ...`.
//   lapse: start the state change, pause every animation it began, seek them frame by frame
//          (exact, not timed), record each element's box, opacity and the screen, and write
//          frames, lapse.json and a slow-motion viewer (lapse.html) into a new directory.
//   perf:  run the same change in real time, optionally with the CPU throttled, and record frame
//          arrival, long animation frames and the properties that were animated.
//   styles: run the same change with the browser's selector statistics on and rank the selectors by what
//          they cost. The change needs no animation. Recording slows the page, so it times no frames.
// With no --selector it reads the animations the page already holds (motion on load).

const path = require("node:path");
const fs = require("node:fs");
const { pathToFileURL } = require("node:url");
const { resolvePuppeteer } = require("./film-capture-core.cjs");
const { resolveBrowser } = require("./browser-locate.cjs");
const { analyze: analyzeLapse, viewer } = require("./lapse-core.cjs");
const perf = require("./motion-perf-core.cjs");
const { fail, jsonResult } = require("./contract-utils.cjs");

const SCOPE = "motion capture";
const MAX_MS = 5000;
const MAX_FRAMES = 240;
const MAX_TARGETS = 12;
const ACTIONS = ["click", "hover"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function parseArgs(argv) {
  const [mode, ...rest] = argv;
  if (!["lapse", "perf", "styles"].includes(mode)) fail(SCOPE, "first argument must be lapse, perf or styles");
  const out = { mode, action: "click", fps: 60, cpu: 4, runs: 3, targets: 3 };
  for (let i = 0; i < rest.length; i += 2) {
    const [k, v] = [rest[i], rest[i + 1]];
    if (!v || v.startsWith("--")) fail(SCOPE, `${k} requires a value`);
    if (k === "--url") out.url = v;
    else if (k === "--selector") out.selector = v;
    else if (k === "--action") out.action = v;
    else if (k === "--output") out.output = v;
    else if (k === "--fps") out.fps = Number(v);
    else if (k === "--cpu") out.cpu = Number(v);
    else if (k === "--runs") out.runs = Number(v);
    else if (k === "--targets") out.targets = Number(v);
    else if (k === "--size") out.size = v;
    else if (k === "--chrome") out.chrome = v;
    else if (k === "--puppeteer-module") out.puppeteer = v;
    else fail(SCOPE, `unknown option ${k}`);
  }
  if (!out.url) fail(SCOPE, "--url <http url or html file> is required");
  if (!ACTIONS.includes(out.action)) fail(SCOPE, `--action must be one of ${ACTIONS.join(", ")}`);
  if (mode === "lapse" && !out.output) fail(SCOPE, "lapse needs --output <new-dir>");
  if (mode === "lapse" && fs.existsSync(path.resolve(out.output))) fail(SCOPE, `${out.output} already exists. Fix: pass a new directory`, { code: "OUTPUT_EXISTS" });
  if (!(out.fps >= 1 && out.fps <= 240) || !(out.cpu >= 1 && out.cpu <= 20) || !Number.isInteger(out.runs) || out.runs < 1 || out.runs > 10 || !Number.isInteger(out.targets) || out.targets < 1 || out.targets > MAX_TARGETS) fail(SCOPE, `--fps is 1-240, --cpu 1-20, --runs 1-10, --targets 1-${MAX_TARGETS}`);
  return out;
}

const TAG = () => {
  window.__dpMotion = {
    pre: new Set(document.getAnimations()),
    name: (el) => (el.id ? `#${el.id}` : `${el.tagName.toLowerCase()}${el.classList.length ? `.${[...el.classList].slice(0, 2).join(".")}` : ""}`),
  };
};

// Pause what the change started (or, with no trigger, what the page holds) and describe it.
const START = (fresh, max) => {
  const m = window.__dpMotion;
  const all = document.getAnimations({ subtree: true }).filter((a) => a.effect && a.effect.target);
  const anims = (fresh ? all.filter((a) => !m.pre.has(a)) : all).filter((a) => Number.isFinite(a.effect.getComputedTiming().endTime) && a.effect.getComputedTiming().endTime > 0);
  const targets = [...new Set(anims.map((a) => a.effect.target))].slice(0, max);
  m.anims = anims;
  m.targets = targets;
  return anims.map((a) => {
    const t = a.effect.getTiming(), c = a.effect.getComputedTiming();
    const props = new Set();
    for (const kf of a.effect.getKeyframes()) for (const key of Object.keys(kf)) if (!["offset", "easing", "composite", "computedOffset"].includes(key)) props.add(key.replace(/[A-Z]/g, (ch) => `-${ch.toLowerCase()}`));
    return { element: targets.indexOf(a.effect.target), target: m.name(a.effect.target), kind: a.constructor.name, property: a.transitionProperty || a.animationName || null, properties: [...props], delay: t.delay, duration: t.duration, easing: t.easing, iterations: t.iterations, fill: t.fill, direction: t.direction, endTime: c.endTime };
  });
};

const PAUSE = () => { for (const a of window.__dpMotion.anims) a.pause(); };

const SEEK = (ms) => {
  const m = window.__dpMotion;
  for (const a of m.anims) a.currentTime = Math.min(ms, a.effect.getComputedTiming().endTime);
  return m.targets.map((el) => {
    const cs = getComputedStyle(el), b = el.getBoundingClientRect();
    const mt = cs.transform.match(/matrix(?:3d)?\(([^)]+)\)/);
    const v = mt ? mt[1].split(",").map(Number) : null;
    const rot = cs.rotate && cs.rotate !== "none" ? parseFloat(cs.rotate.split(" ").at(-1)) || 0 : 0;
    const a = (v ? (Math.atan2(v[1], v[0]) * 180) / Math.PI : 0) + rot;
    return { x: b.left, y: b.top, w: b.width, h: b.height, a: Math.abs(a) > 0.01 ? a : 0, opacity: Number(cs.opacity) };
  });
};

async function load(page, url) {
  await page.goto("about:blank");
  await page.goto(url, { waitUntil: "load" });
  await page.mouse.move(1, 1);
  await sleep(250);
}

async function act(page, selector, action) {
  const handle = await page.$(selector);
  if (!handle) fail(SCOPE, `no element matches ${selector}`);
  const box = await handle.boundingBox();
  if (!box) fail(SCOPE, `${selector} has no box to ${action}`);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  if (action === "hover") await page.mouse.move(x, y);
  else await page.mouse.click(x, y);
}

async function start(page, opts) {
  await page.evaluate(TAG);
  if (opts.selector) { await act(page, opts.selector, opts.action); await sleep(5); }
  return page.evaluate(START, Boolean(opts.selector));
}

async function lapse(page, opts) {
  await load(page, opts.url);
  const declared = await start(page, opts);
  if (!declared.length) fail(SCOPE, opts.selector ? `${opts.action} on ${opts.selector} started no timed animation or transition. Fix: check the selector and action; motion driven by script has nothing to seek` : "the page holds no timed animation. Fix: pass --selector <trigger> to start one", { code: "NO_MOTION" });
  await page.evaluate(PAUSE);
  const end = Math.min(MAX_MS, Math.max(...declared.map((d) => d.endTime)));
  const stepMs = Math.max(1000 / opts.fps, end / MAX_FRAMES);
  const count = Math.ceil(end / stepMs);
  const frames = [];
  for (let i = 0; i <= count; i += 1) frames.push({ t: i * stepMs, els: await page.evaluate(SEEK, i * stepMs) });
  const rects = frames.flatMap((f) => f.els);
  const pad = 16, vp = page.viewport();
  const x0 = Math.max(0, Math.floor(Math.min(...rects.map((r) => r.x)) - pad)), y0 = Math.max(0, Math.floor(Math.min(...rects.map((r) => r.y)) - pad));
  const x1 = Math.min(vp.width, Math.ceil(Math.max(...rects.map((r) => r.x + r.w)) + pad)), y1 = Math.min(vp.height, Math.ceil(Math.max(...rects.map((r) => r.y + r.h)) + pad));
  const clip = { x: x0, y: y0, width: Math.max(8, x1 - x0), height: Math.max(8, y1 - y0) };
  const out = path.resolve(opts.output);
  fs.mkdirSync(path.join(out, "frames"), { recursive: true });
  const files = [];
  for (let i = 0; i <= count; i += 1) {
    await page.evaluate(SEEK, i * stepMs);
    const name = `frames/${String(i).padStart(4, "0")}.png`;
    await page.screenshot({ path: path.join(out, name), clip, captureBeyondViewport: false });
    files.push(name);
  }
  const analysis = analyzeLapse({ stepMs, frames, declared });
  const main = analysis.results.find((r) => r.status === "measured");
  const progress = main ? frames.map((f) => seriesValue(frames, f, analysis.results.indexOf(main))) : frames.map(() => 0);
  const labels = frames.map((f, i) => (i === 0 ? "start" : i === count ? "end" : ""));
  const report = { schema: "design-pipeline.lapse-report.v1", url: opts.url, trigger: opts.selector ? { selector: opts.selector, action: opts.action } : "on load", clip, stepMs: Number(stepMs.toFixed(3)), frames: files, declared, ...analysis, frameValues: frames.map((f) => ({ t: Number(f.t.toFixed(2)), els: f.els.map((e) => ({ x: round(e.x), y: round(e.y), w: round(e.w), h: round(e.h), a: round(e.a), opacity: round(e.opacity, 3) })) })) };
  fs.writeFileSync(path.join(out, "lapse.json"), `${JSON.stringify(report, null, 2)}\n`);
  fs.writeFileSync(path.join(out, "lapse.html"), viewer({ title: `lapse ${opts.selector || "on load"}`, stepMs, frameFiles: files, progress, labels }));
  const { frameValues, frames: _frames, ...summary } = report;
  return { ...summary, output: out, viewer: path.join(out, "lapse.html"), frameCount: files.length };
}

const round = (n, d = 1) => Number(n.toFixed(d));

function seriesValue(frames, frame, k) {
  const a = frames[0].els[k], z = frames.at(-1).els[k], f = frame.els[k];
  const { geoStep } = require("./interrupt-core.cjs");
  const travel = geoStep(a, z), fade = Math.abs(z.opacity - a.opacity) * 100;
  return travel >= fade ? (travel ? geoStep(a, f) / travel : 0) : (fade ? (Math.abs(f.opacity - a.opacity) * 100) / fade : 0);
}

const SAMPLE = () => {
  const s = (window.__dpPerf = { stamps: [], loaf: [], run: true });
  for (const type of ["long-animation-frame", "longtask"]) {
    try {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          s.loaf.push({ type, startMs: Math.round(e.startTime), durationMs: Math.round(e.duration), blockingMs: Math.round(e.blockingDuration || 0), scripts: (e.scripts || []).slice(0, 3).map((x) => ({ source: x.sourceURL || x.invoker || x.name, fn: x.sourceFunctionName || "", durationMs: Math.round(x.duration) })) });
        }
      }).observe({ type, buffered: false });
    } catch { /* entry type not supported */ }
  }
  const tick = (t) => { if (!s.run) return; s.stamps.push(t); requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
};

async function perfRun(page, opts, cdp) {
  await load(page, opts.url);
  await page.evaluate(TAG);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: opts.cpu });
  await page.evaluate(SAMPLE);
  if (opts.selector) { await act(page, opts.selector, opts.action); await sleep(5); }
  const declared = await page.evaluate(START, Boolean(opts.selector), opts.targets);
  const end = Math.min(MAX_MS, Math.max(0, ...declared.map((d) => d.endTime)));
  await sleep(end + 300);
  const sampled = await page.evaluate(() => { window.__dpPerf.run = false; return window.__dpPerf; });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  const from = sampled.stamps[0] || 0;
  const inside = sampled.stamps.filter((t) => t - from <= end + 60);
  return { declared, durationMs: end, ...perf.analyze({ properties: declared.flatMap((d) => d.properties), stamps: inside, longFrames: sampled.loaf, cpu: opts.cpu }) };
}

const SETTLE_MS = 1000;

async function styleRun(page, opts, cdp) {
  await page.goto("about:blank");
  if (opts.selector) await load(page, opts.url);
  const events = [];
  const keep = ({ value }) => { for (const e of value) if (e.name === "SelectorStats" || e.name === "UpdateLayoutTree") events.push(e); };
  cdp.on("Tracing.dataCollected", keep);
  await cdp.send("Tracing.start", { transferMode: "ReportEvents", traceConfig: { includedCategories: ["devtools.timeline", "disabled-by-default-blink.debug"] } });
  if (opts.selector) await act(page, opts.selector, opts.action);
  else await load(page, opts.url);
  await sleep(SETTLE_MS);
  const done = new Promise((resolve) => cdp.once("Tracing.tracingComplete", resolve));
  await cdp.send("Tracing.end");
  await done;
  cdp.off("Tracing.dataCollected", keep);
  return { schema: "design-pipeline.style-cost-report.v1", ...perf.styleCost(events) };
}

async function measure(opts) {
  const url = /^https?:\/\//i.test(opts.url) ? opts.url : pathToFileURL(path.resolve(opts.url)).href;
  if (!/^https?:/i.test(url) && !fs.existsSync(path.resolve(opts.url))) fail(SCOPE, `page not found: ${opts.url}`);
  const puppeteer = resolvePuppeteer(process.cwd(), opts.puppeteer);
  const [w, h] = (opts.size || "1280x800").split("x").map(Number);
  const browser = await puppeteer.launch({ executablePath: resolveBrowser(opts.chrome), headless: true, args: ["--allow-file-access-from-files", "--disable-background-timer-throttling", "--disable-renderer-backgrounding"] });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
    const input = { ...opts, url };
    if (opts.mode === "lapse") return await lapse(page, input);
    const cdp = await page.createCDPSession();
    if (opts.mode === "styles") return { url, trigger: opts.selector ? { selector: opts.selector, action: opts.action } : "on load", ...await styleRun(page, input, cdp) };
    const runs = [];
    for (let i = 0; i < opts.runs; i += 1) runs.push(await perfRun(page, input, cdp));
    if (!runs[0].declared.length) fail(SCOPE, opts.selector ? `${opts.action} on ${opts.selector} started no timed animation or transition` : "the page holds no timed animation. Fix: pass --selector <trigger> to start one", { code: "NO_MOTION" });
    const ranked = [...runs].sort((a, b) => (a.frames.lostShare || 0) - (b.frames.lostShare || 0));
    const median = ranked[ranked.length >> 1];
    return { url, trigger: opts.selector ? { selector: opts.selector, action: opts.action } : "on load", cpuThrottle: opts.cpu, runs: opts.runs, runsLostShare: runs.map((r) => r.frames.lostShare ?? null), verdictFrom: "median run", ...perf.report([median]) };
  } finally {
    await browser.close();
  }
}

if (require.main === module) {
  (async () => {
    try {
      const opts = parseArgs(process.argv.slice(2));
      const out = await measure(opts);
      process.stdout.write(`${JSON.stringify(jsonResult(true, out))}\n`);
      process.exitCode = opts.mode !== "lapse" && out.status === "failed" ? 2 : 0;
    } catch (error) {
      process.stderr.write(`${error.message}\n`);
      process.exitCode = 1;
    }
  })();
}

module.exports = { measure, parseArgs };
