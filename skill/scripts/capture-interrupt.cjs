#!/usr/bin/env node
"use strict";

// Kernel for `verify interrupt`: for each trigger, run the state change once to the end (start and
// end values), then again and reverse it halfway, sampling every animated element each frame.
// Prints the report (interrupt-core.cjs) as JSON on stdout.

const path = require("node:path");
const fs = require("node:fs");
const { pathToFileURL } = require("node:url");
const { resolvePuppeteer } = require("./film-capture-core.cjs");
const { resolveBrowser } = require("./browser-locate.cjs");
const { analyze, report } = require("./interrupt-core.cjs");
const { fail, jsonResult } = require("./contract-utils.cjs");

const SCOPE = "interrupt capture";
const AUTO = "button, [role=button], [aria-expanded], [aria-haspopup], summary, [data-state]";
const MAX_TARGETS = 24;
const MAX_MS = 2000;

function parseArgs(argv) {
  const out = { selectors: [] };
  for (let i = 0; i < argv.length; i += 2) {
    const [k, v] = [argv[i], argv[i + 1]];
    if (!v || v.startsWith("--")) fail(SCOPE, `${k} requires a value`);
    if (k === "--url") out.url = v;
    else if (k === "--selector") out.selectors.push(v);
    else if (k === "--size") out.size = v;
    else if (k === "--chrome") out.chrome = v;
    else if (k === "--puppeteer-module") out.puppeteer = v;
    else fail(SCOPE, `unknown option ${k}`);
  }
  if (!out.url) fail(SCOPE, "--url <http url or html file> is required");
  return out;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const SAMPLER = () => {
  window.__dpInt = { frames: [], run: false, targets: [], input: [], pre: new Set(document.getAnimations()) };
  window.__dpIntWait = (frac, dur) => new Promise((done) => {
    const tick = () => {
      const t = Math.max(0, ...(window.__dpInt.anims || []).map((a) => Number(a.currentTime) || 0));
      if (t >= frac * dur) done(performance.now());
      else requestAnimationFrame(tick);
    };
    tick();
  });
  for (const type of ["pointerdown", "pointerout", "keydown"]) window.addEventListener(type, () => window.__dpInt.input.push(performance.now()), true);
  window.__dpIntStart = () => {
    const s = window.__dpInt;
    const fresh = document.getAnimations().filter((a) => !s.pre.has(a) && a.effect && a.effect.target);
    if (!s.targets.length) s.targets = [...new Set(fresh.map((a) => a.effect.target))].slice(0, 3);
    const end = Math.max(0, ...fresh.map((a) => { const t = a.effect.getComputedTiming(); return Number.isFinite(t.endTime) ? t.endTime : 0; }));
    s.anims = fresh;
    const begun = Math.min(...fresh.map((a) => (a.startTime == null ? performance.now() : a.startTime)));
    return { count: s.targets.length, duration: end, keyframes: fresh.some((a) => a.constructor.name === "CSSAnimation"), begun: Number.isFinite(begun) ? begun : performance.now() };
  };
  window.__dpIntSample = () => {
    const s = window.__dpInt;
    s.run = true;
    const tick = () => {
      if (!s.run) return;
      s.frames.push({ t: performance.now(), els: s.targets.map((el) => {
        if (!el.isConnected) return null;
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y, w: r.width, h: r.height, opacity: Number(getComputedStyle(el).opacity) };
      }) });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  window.__dpIntStop = () => { window.__dpInt.run = false; return window.__dpInt.frames; };
};

async function candidates(page, selectors) {
  return page.evaluate((sels, auto, max) => {
    const pick = sels.length ? sels.flatMap((s) => [...document.querySelectorAll(s)]) : [...document.querySelectorAll(auto)];
    const hoverable = sels.length ? [] : [...document.querySelectorAll("body *")].filter((el) => {
      const cs = getComputedStyle(el);
      return cs.transitionDuration.split(",").some((d) => parseFloat(d) > 0) && cs.transitionProperty !== "none";
    });
    const seen = new Set(); const out = [];
    const add = (el, action) => {
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4 || r.bottom < 0 || r.top > innerHeight) return;
      const key = `${action}:${out.length}`;
      if (seen.has(el)) return;
      seen.add(el);
      el.setAttribute("data-dp-int", key);
      out.push({ key, action, label: (el.getAttribute("aria-label") || el.textContent || el.tagName).trim().slice(0, 40) });
    };
    for (const el of pick) add(el, "click");
    for (const el of hoverable) add(el, "hover");
    return out.slice(0, max);
  }, selectors, AUTO, MAX_TARGETS);
}

async function act(page, key, action, reverse) {
  const handle = await page.$(`[data-dp-int="${key}"]`);
  if (!handle) return false;
  const box = await handle.boundingBox();
  if (!box) return false;
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  if (action === "hover") await page.mouse.move(reverse ? 1 : x, reverse ? 1 : y);
  else if (reverse && !(await handle.evaluate((el, px, py) => el.contains(document.elementFromPoint(px, py)), x, y))) await page.keyboard.press("Escape");
  else await page.mouse.click(x, y);
  return true;
}

// A fresh document each run (a same-URL goto with a hash would keep the old one), then wait until
// client-side rendering has stopped adding triggers.
async function prepare(page, url, selectors) {
  await page.goto("about:blank");
  await page.goto(url, { waitUntil: "load" });
  await page.mouse.move(1, 1);
  let list = await candidates(page, selectors);
  for (let i = 0; i < 20; i++) {
    await sleep(150);
    const next = await candidates(page, selectors);
    if (next.length === list.length && next.every((c, k) => c.label === list[k].label)) return next;
    list = next;
  }
  return list;
}

async function runOnce(page, cand, interruptAt) {
  await page.evaluate(SAMPLER);
  if (!(await act(page, cand.key, cand.action, false))) return null;
  await sleep(5);
  const info = await page.evaluate(() => window.__dpIntStart());
  if (!info.count || info.duration <= 0) return { info, frames: [] };
  await page.evaluate(() => window.__dpIntSample());
  const duration = Math.min(info.duration, MAX_MS);
  let reverseT = null;
  if (interruptAt) {
    const ready = await page.evaluate((f, d) => window.__dpIntWait(f, d), interruptAt, duration);
    await act(page, cand.key, cand.action, true);
    reverseT = await page.evaluate((r) => window.__dpInt.input.find((t) => t >= r) ?? performance.now(), ready);
    await sleep(duration * 1.5 + 120);
  } else {
    await sleep(duration + 120);
    reverseT = await page.evaluate(() => performance.now());
    await act(page, cand.key, cand.action, true);
    await sleep(duration + 160);
  }
  const frames = await page.evaluate(() => window.__dpIntStop());
  return { info, frames, reverseT };
}

function halfway(run) {
  const until = run.frames.filter((f) => f.t < run.reverseT);
  if (until.length < 3) return 0.5;
  const dist = (p, q) => Math.max(Math.hypot(p.x - q.x, p.y - q.y), Math.abs(p.w - q.w), Math.abs(p.h - q.h), Math.abs(p.opacity - q.opacity) * 100);
  let best = null;
  for (let i = 0; i < until[0].els.length; i++) {
    const a = until[0].els[i], b = until.at(-1).els[i];
    if (a && b && (!best || dist(a, b) > best.span)) best = { i, a, span: dist(a, b) };
  }
  if (!best || best.span <= 1) return 0.5;
  const hit = until.find((f) => f.els[best.i] && dist(f.els[best.i], best.a) >= best.span / 2);
  const frac = (hit.t - run.info.begun) / Math.min(run.info.duration, MAX_MS);
  return Math.min(0.9, Math.max(0.05, frac));
}

async function measure(opts) {
  const url = /^https?:\/\//i.test(opts.url) ? opts.url : pathToFileURL(path.resolve(opts.url)).href;
  if (!/^https?:/i.test(url) && !fs.existsSync(path.resolve(opts.url))) fail(SCOPE, `page not found: ${opts.url}`);
  const puppeteer = resolvePuppeteer(process.cwd(), opts.puppeteer);
  const [w, h] = (opts.size || "1280x800").split("x").map(Number);
  const browser = await puppeteer.launch({ executablePath: resolveBrowser(opts.chrome), headless: true, args: ["--allow-file-access-from-files", "--disable-background-timer-throttling", "--disable-renderer-backgrounding"] });
  const results = [];
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
    const list = await prepare(page, url, opts.selectors);
    for (const cand of list) {
      await prepare(page, url, opts.selectors);
      const full = await runOnce(page, cand, null);
      if (!full || !full.frames.length) continue;
      await prepare(page, url, opts.selectors);
      const cut = await runOnce(page, cand, halfway(full));
      if (!cut || !cut.frames.length) continue;
      const reverseAt = cut.frames.findIndex((f) => f.t >= cut.reverseT);
      const fullEnd = Math.max(0, full.frames.findIndex((f) => f.t >= full.reverseT) - 1);
      const n = full.frames[0].els.length;
      for (let i = 0; i < n; i++) {
        const opened = full.frames[fullEnd].els[i] || full.frames.find((f) => f.els[i])?.els[i] || { x: 0, y: 0, w: 0, h: 0, opacity: 0 };
        const pick = (f) => f.els[i] || { ...opened, opacity: 0 };
        const start = pick(full.frames[0]), end = pick(full.frames[fullEnd]), back = full.frames.at(-1).els[i] || start;
        const span = Math.max(Math.hypot(end.x - start.x, end.y - start.y), Math.abs(end.w - start.w), Math.abs(end.h - start.h), Math.abs(end.opacity - start.opacity) * 100);
        const returned = Math.max(Math.hypot(back.x - start.x, back.y - start.y), Math.abs(back.w - start.w), Math.abs(back.h - start.h), Math.abs(back.opacity - start.opacity) * 100);
        if (span > 1 && returned > span * 0.5) { results.push({ trigger: cand.label, action: cand.action, element: i, status: "one-way", reason: "repeating the action does not undo it (a tab or radio, not a toggle); nothing to interrupt" }); continue; }
        const reference = full.frames.slice(0, fullEnd + 1).map((f) => ({ t: f.t - full.info.begun, s: f.els[i] || start }));
        const r = analyze({ start, end, frames: cut.frames.map((f) => f.els[i] || start), reverseAt, times: cut.frames.map((f) => f.t - cut.info.begun), reference, exit: full.frames.slice(fullEnd).filter((f) => f.els[i]).map((f) => f.els[i]) });
        results.push({ trigger: cand.label, action: cand.action, element: i, durationMs: Math.round(full.info.duration), keyframes: full.info.keyframes, ...r });
      }
    }
  } finally {
    await browser.close();
  }
  const oneWay = results.filter((r) => r.status === "one-way");
  return { url, ...report(results.filter((r) => r.status !== "static" && r.status !== "one-way")), oneWay };
}

if (require.main === module) {
  (async () => {
    try {
      const out = await measure(parseArgs(process.argv.slice(2)));
      process.stdout.write(`${JSON.stringify(jsonResult(true, out))}\n`);
    } catch (error) {
      process.stderr.write(`${error.message}\n`);
      process.exitCode = 1;
    }
  })();
}

module.exports = { measure };
