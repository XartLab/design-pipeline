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
const { analyze, report, geoStep } = require("./interrupt-core.cjs");

const travel = (p, q) => Math.max(geoStep(p, q), Math.abs(p.opacity - q.opacity) * 100);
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
  for (const type of ["pointerdown", "pointerout", "keydown", "contextmenu"]) window.addEventListener(type, () => window.__dpInt.input.push(performance.now()), true);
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
      s.frames.push({ t: performance.now(), els: s.targets.map((el, k) => {
        if (!el.isConnected && el.id) el = s.targets[k] = document.getElementById(el.id) || el;
        if (!el.isConnected) return null;
        const cs = getComputedStyle(el);
        const b = el.getBoundingClientRect();
        let l = b.left, t = b.top, rr = b.right, bb = b.bottom;
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
          const ps = getComputedStyle(p);
          if (ps.overflowX === "visible" && ps.overflowY === "visible" && ps.clipPath === "none") continue;
          const c = p.getBoundingClientRect();
          l = Math.max(l, c.left); t = Math.max(t, c.top); rr = Math.min(rr, c.right); bb = Math.min(bb, c.bottom);
        }
        if (rr - l < 0.5 || bb - t < 0.5) return null;
        const r = { x: l, y: t, width: rr - l, height: bb - t };
        const m = cs.transform.match(/matrix(?:3d)?\(([^)]+)\)/);
        const v = m ? m[1].split(",").map(Number) : null;
        const rot = cs.rotate && cs.rotate !== "none" ? parseFloat(cs.rotate.split(" ").at(-1)) || 0 : 0;
        const a = (v ? (Math.atan2(v[1], v[0]) * 180) / Math.PI : 0) + rot;
        return { x: r.x, y: r.y, w: r.width, h: r.height, a: Math.abs(a) > 0.01 ? a : 0, opacity: Number(cs.opacity) };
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
      const ctx = action === "click" && el.matches("[data-state]") && !el.matches("button, a, [role=button], summary, [aria-haspopup], [aria-expanded]");
      out.push({ key, action, ctx, label: (el.getAttribute("aria-label") || el.textContent || el.tagName).trim().slice(0, 40) });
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
  else if (action === "contextmenu") await (reverse ? page.keyboard.press("Escape") : page.mouse.click(x, y, { button: "right" }));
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

// An element absent from a frame is invisible where it was last (or will first be) seen.
function fill(frames, i) {
  const first = frames.find((fr) => fr.els[i])?.els[i];
  if (!first) return null;
  let last = { ...first, opacity: 0 };
  return frames.map((fr) => (fr.els[i] ? (last = fr.els[i]) : (last = { ...last, opacity: 0 })));
}

function halfway(run) {
  const until = run.frames.filter((f) => f.t < run.reverseT);
  if (until.length < 3) return 0.5;
  const dist = travel;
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
    for (let cand of list) {
      await prepare(page, url, opts.selectors);
      let full = await runOnce(page, cand, null);
      if ((!full || !full.frames.length) && cand.ctx) {
        cand = { ...cand, action: "contextmenu" };
        await prepare(page, url, opts.selectors);
        full = await runOnce(page, cand, null);
      }
      if (!full || !full.frames.length) continue;
      await prepare(page, url, opts.selectors);
      const cut = await runOnce(page, cand, halfway(full));
      if (!cut || !cut.frames.length) continue;
      const reverseAt = cut.frames.findIndex((f) => f.t >= cut.reverseT);
      const fullEnd = Math.max(0, full.frames.findIndex((f) => f.t >= full.reverseT) - 1);
      const n = full.frames[0].els.length;
      for (let i = 0; i < n; i++) {
        const f = fill(full.frames, i), c = fill(cut.frames, i);
        if (!f || !c) continue;
        const start = f[0], end = f[fullEnd], back = f.at(-1);
        const span = travel(start, end);
        const returned = travel(back, start);
        if (span > 1 && returned > span * 0.5) { results.push({ trigger: cand.label, action: cand.action, element: i, status: "one-way", reason: "repeating the action does not undo it (a tab or radio, not a toggle); nothing to interrupt" }); continue; }
        const reference = full.frames.slice(0, fullEnd + 1).map((fr, k) => ({ t: fr.t - full.info.begun, s: f[k] }));
        const r = analyze({ start, end, frames: c, reverseAt, times: cut.frames.map((f) => f.t - cut.info.begun), reference, exit: full.frames.slice(fullEnd).filter((fr) => fr.els[i]).map((fr) => fr.els[i]) });
        results.push({ trigger: cand.label, action: cand.action, element: i, durationMs: Math.round(full.info.duration), keyframes: full.info.keyframes, ...r });
      }
    }
  } finally {
    await browser.close();
  }
  const oneWay = results.filter((r) => r.status === "one-way");
  const summary = report(results.filter((r) => r.status !== "static" && r.status !== "one-way"));
  if (summary.status === "unmeasured") {
    summary.reason = "No reversal was measured. Check the selector and viewport, then retry with a reversible control.";
  }
  return { url, ...summary, oneWay };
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
