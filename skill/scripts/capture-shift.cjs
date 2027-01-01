#!/usr/bin/env node
"use strict";

// Kernel for `verify shift`: load the page on a throttled network at each width, record every
// layout shift with what changed just before it, and optionally the screen frames either side.

const path = require("node:path");
const fs = require("node:fs");
const { pathToFileURL } = require("node:url");
const { resolvePuppeteer } = require("./film-capture-core.cjs");
const { resolveBrowser } = require("./browser-locate.cjs");
const { analyzeWidth, report, MAX_CLS } = require("./shift-core.cjs");
const { fail, jsonResult } = require("./contract-utils.cjs");

const SCOPE = "shift capture";
const NETWORKS = {
  "slow-4g": { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 },
  none: null,
};
const QUIET_MS = 2000;
const MAX_LOAD_MS = 60000;

function parseArgs(argv) {
  const out = { widths: [390, 1280], network: "slow-4g", maxCls: MAX_CLS, maxLcp: null, inp: null, maxInp: null, maxFontKb: null };
  for (let i = 0; i < argv.length; i += 2) {
    const [k, v] = [argv[i], argv[i + 1]];
    if (!v || v.startsWith("--")) fail(SCOPE, `${k} requires a value`);
    if (k === "--url") out.url = v;
    else if (k === "--widths") out.widths = v.split(",").map(Number);
    else if (k === "--network") out.network = v;
    else if (k === "--frames") out.frames = v;
    else if (k === "--max-cls") out.maxCls = Number(v);
    else if (k === "--max-lcp") out.maxLcp = Number(v);
    else if (k === "--inp") out.inp = v;
    else if (k === "--max-inp") out.maxInp = Number(v);
    else if (k === "--max-font-kb") out.maxFontKb = Number(v);
    else if (k === "--chrome") out.chrome = v;
    else if (k === "--puppeteer-module") out.puppeteer = v;
    else fail(SCOPE, `unknown option ${k}`);
  }
  if (!out.url) fail(SCOPE, "--url <http url or html file> is required");
  if (!(out.network in NETWORKS)) fail(SCOPE, `--network must be one of ${Object.keys(NETWORKS).join(", ")}`);
  if (!out.widths.length || out.widths.some((w) => !Number.isInteger(w) || w < 200)) fail(SCOPE, "--widths takes comma-separated pixel widths, e.g. 390,1280");
  if (!(out.maxCls >= 0)) fail(SCOPE, "--max-cls must be a number >= 0");
  if (out.maxLcp !== null && !(out.maxLcp > 0)) fail(SCOPE, "--max-lcp must be a number of milliseconds above 0");
  if (out.maxInp !== null && !(out.maxInp > 0)) fail(SCOPE, "--max-inp must be a number of milliseconds above 0");
  if (out.maxInp !== null && out.inp === null) fail(SCOPE, "--max-inp needs --inp auto or a selector: INP is measured on the controls it clicks");
  if (out.maxFontKb !== null && !(out.maxFontKb >= 0)) fail(SCOPE, "--max-font-kb must be a number >= 0");
  return out;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const RECORDER = () => {
  const s = (window.__dpShift = { shifts: [], inserted: [], images: [], fonts: [], paints: [], events: [] });
  const sel = (n) => {
    if (!n || n.nodeType !== 1) return n && n.parentElement ? sel(n.parentElement) : null;
    const parts = [];
    for (let e = n; e && e.nodeType === 1 && parts.length < 4; e = e.parentElement) {
      if (e.id) { parts.unshift(`#${e.id}`); break; }
      const cls = [...e.classList].slice(0, 2).map((c) => `.${c}`).join("");
      const sib = e.parentElement ? [...e.parentElement.children].filter((x) => x.tagName === e.tagName) : [];
      parts.unshift(e.tagName.toLowerCase() + cls + (sib.length > 1 ? `:nth-of-type(${sib.indexOf(e) + 1})` : ""));
    }
    return parts.join(" > ");
  };
  const rect = (r) => ({ x: r.x, y: r.y, w: r.width, h: r.height });
  const before = (a, b) => a && b && a !== b && !a.contains(b) && !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
  const recent = [];
  new MutationObserver((list) => {
    const t = performance.now();
    for (const m of list) for (const n of m.addedNodes) if (n.nodeType === 1 || (n.nodeType === 3 && n.textContent.trim())) recent.push({ t, node: n.nodeType === 1 ? n : n.parentElement });
    while (recent.length > 400) recent.shift();
  }).observe(document, { childList: true, subtree: true });
  const reserved = (el) => (el.hasAttribute("width") && el.hasAttribute("height")) || getComputedStyle(el).aspectRatio !== "auto";
  const sized = new Set();
  const newlySized = (t) => {
    const out = [];
    for (const el of document.querySelectorAll("img, video, iframe")) {
      if (sized.has(el)) continue;
      const loaded = el instanceof HTMLImageElement ? el.naturalWidth > 0 : el instanceof HTMLVideoElement ? el.videoWidth > 0 : el.getBoundingClientRect().height > 0;
      if (!loaded) continue;
      sized.add(el);
      if (!reserved(el)) out.push({ t, node: el });
    }
    return out;
  };
  const fonts = [];
  if (document.fonts) document.fonts.addEventListener("loadingdone", (e) => { for (const f of e.fontfaces) fonts.push({ t: performance.now(), family: f.family }); });
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      const nodes = (e.sources || []).map((x) => x.node).filter(Boolean);
      const above = (items) => items.filter((f) => nodes.some((n) => before(f.node, n))).map((f) => ({ t: f.t, sel: sel(f.node) }));
      s.shifts.push({
        t: e.startTime, value: e.value, input: e.hadRecentInput,
        sources: (e.sources || []).map((x) => ({ sel: sel(x.node), prev: rect(x.previousRect), curr: rect(x.currentRect) })),
        inserted: above(recent), images: above(newlySized(e.startTime)), fonts: fonts.slice(),
      });
    }
  }).observe({ type: "layout-shift", buffered: true });
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) s.paints.push({ t: e.renderTime || e.loadTime || e.startTime, size: e.size, sel: sel(e.element) });
    }).observe({ type: "largest-contentful-paint", buffered: true });
  } catch {}
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) if (e.interactionId) s.events.push({ id: e.interactionId, d: e.duration, name: e.name, sel: sel(e.target) });
    }).observe({ type: "event", durationThreshold: 16, buffered: true });
  } catch {}
};

// Controls the INP pass clicks: `auto` takes buttons and disclosure controls, never links, submit
// buttons or disabled controls, so a scripted click cannot navigate or send a form.
const AUTO_INP = "button:not([type=submit]):not(:disabled), [role=button], [aria-expanded], summary, input[type=checkbox], input[type=radio]";
const MAX_CLICKS = 12;
async function interact(page, cdp, selector) {
  const count = await page.evaluate((sel, max) => {
    const seen = [...document.querySelectorAll(sel)].filter((el) => {
      if (el.closest("a[href]") || (el.form && el.type === "submit")) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
    }).slice(0, max);
    seen.forEach((el, i) => el.setAttribute("data-dp-inp", String(i)));
    return seen.length;
  }, selector === "auto" ? AUTO_INP : selector, MAX_CLICKS);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  for (let i = 0; i < count; i += 1) {
    const handle = await page.$(`[data-dp-inp="${i}"]`);
    if (!handle) continue;
    await handle.scrollIntoView().catch(() => {});
    await handle.click().catch(() => {});
    await sleep(400);
    await page.keyboard.press("Escape").catch(() => {});
    await sleep(150);
  }
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  await sleep(300);
  return count;
}

const FONT_MIME = /font|woff|opentype|truetype/i;
const fontLabel = (url) => (url.startsWith("data:") ? `${url.slice(0, url.indexOf(",") > 0 ? url.indexOf(",") : 32)},...` : url);

async function loadAt(browser, url, width, opts) {
  const page = await browser.newPage();
  await page.setViewport({ width, height: width < 600 ? 844 : 800, deviceScaleFactor: 1, isMobile: width < 600 });
  const cdp = await page.createCDPSession();
  let bytes = 0;
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  if (NETWORKS[opts.network]) await cdp.send("Network.emulateNetworkConditions", NETWORKS[opts.network]);
  const fontRequests = new Map();
  cdp.on("Network.responseReceived", ({ requestId, type, response }) => {
    if (type === "Font" || FONT_MIME.test(response.mimeType || "")) fontRequests.set(requestId, { url: response.url, bytes: 0 });
  });
  cdp.on("Network.dataReceived", ({ requestId, encodedDataLength }) => {
    const font = fontRequests.get(requestId);
    if (font) font.received = (font.received || 0) + encodedDataLength;
  });
  cdp.on("Network.loadingFinished", ({ requestId, encodedDataLength }) => {
    if (Number.isFinite(encodedDataLength)) bytes += encodedDataLength;
    const font = fontRequests.get(requestId);
    if (font) font.bytes = encodedDataLength || font.received || 0;
  });
  const frames = [];
  if (opts.frames) {
    cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
      frames.push({ wall: metadata.timestamp * 1000, data });
      cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
    });
    await cdp.send("Page.startScreencast", { format: "jpeg", quality: 70, everyNthFrame: 1 });
  }
  const errors = [];
  page.on("pageerror", (error) => { if (errors.length < 20) errors.push(String(error?.message ?? error).slice(0, 500)); });
  await page.evaluateOnNewDocument(RECORDER);
  const started = Date.now();
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: MAX_LOAD_MS }).catch((e) => fail(SCOPE, `page did not load at ${width}px: ${e.message}`));
  let loaded = null;
  const loadMs = page.evaluate(() => new Promise((r) => (document.readyState === "complete" ? r() : addEventListener("load", () => r(), { once: true }))).then(() => performance.now())).then((t) => { loaded = t; }, () => {});
  let last = -1, quietSince = Date.now();
  while (Date.now() - started < MAX_LOAD_MS && (loaded === null || Date.now() - quietSince < QUIET_MS)) {
    await sleep(250);
    const n = await page.evaluate(() => window.__dpShift.shifts.length);
    if (n !== last) { last = n; quietSince = Date.now(); }
  }
  const data = await page.evaluate(() => ({ shifts: window.__dpShift.shifts.slice(), paints: window.__dpShift.paints.slice(), origin: performance.timeOrigin, fcp: performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? null, characters: new Set([...document.body.innerText].filter((c) => c.trim())).size }));
  if (opts.inp) {
    data.clicked = await interact(page, cdp, opts.inp);
    data.events = await page.evaluate(() => window.__dpShift.events);
  }
  data.fonts = [...fontRequests.values()].map(({ url, bytes }) => ({ url: fontLabel(url), bytes }));
  data.loadMs = loaded === null ? null : Math.round(loaded);
  data.bytes = bytes;
  data.errors = errors;
  if (opts.frames) await cdp.send("Page.stopScreencast").catch(() => {});
  await page.close();
  return { ...data, frames };
}

function saveFrames(dir, width, result, raw) {
  if (!raw.frames.length) return;
  fs.mkdirSync(dir, { recursive: true });
  const at = raw.frames.map((f) => ({ t: f.wall - raw.origin, data: f.data }));
  result.shifts.forEach((s, i) => {
    const prev = at.filter((f) => f.t < s.t).at(-1) || at[0];
    const next = at.find((f) => f.t >= s.t && f !== prev) || at.at(-1);
    const name = (side) => path.join(dir, `${width}-${String(i + 1).padStart(2, "0")}-${side}.jpg`);
    fs.writeFileSync(name("before"), Buffer.from(prev.data, "base64"));
    fs.writeFileSync(name("after"), Buffer.from(next.data, "base64"));
    s.frames = { before: name("before"), after: name("after") };
  });
}

async function measure(opts) {
  const url = /^https?:\/\//i.test(opts.url) ? opts.url : pathToFileURL(path.resolve(opts.url)).href;
  if (!/^https?:/i.test(url) && !fs.existsSync(path.resolve(opts.url))) fail(SCOPE, `page not found: ${opts.url}`);
  const puppeteer = resolvePuppeteer(process.cwd(), opts.puppeteer);
  const browser = await puppeteer.launch({ executablePath: resolveBrowser(opts.chrome), headless: true, args: ["--disable-background-timer-throttling", "--disable-renderer-backgrounding"] });
  const widths = [];
  try {
    for (const width of opts.widths) {
      const raw = await loadAt(browser, url, width, opts);
      const result = { ...analyzeWidth({ width, shifts: raw.shifts, maxCls: opts.maxCls, paints: raw.paints, bytes: raw.bytes, maxLcp: opts.maxLcp, events: opts.inp ? raw.events : null, maxInp: opts.maxInp, clicked: raw.clicked ?? 0, fonts: { files: raw.fonts, characters: raw.characters }, maxFontKb: opts.maxFontKb, fcp: raw.fcp, errors: raw.errors }), loadMs: raw.loadMs };
      if (opts.inp) result.clicked = raw.clicked;
      if (opts.frames) saveFrames(opts.frames, width, result, raw);
      widths.push(result);
    }
  } finally {
    await browser.close();
  }
  return { url, network: opts.network, ...report(widths, opts.maxCls, opts.maxLcp, opts.maxInp, Boolean(opts.inp), opts.maxFontKb) };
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
