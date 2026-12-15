"use strict";
const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { cls, cause, lcp, analyzeWidth, report } = require("../skill/scripts/shift-core.cjs");
const { resolvePuppeteer } = require("../skill/scripts/film-capture-core.cjs");
const { resolveBrowser } = require("../skill/scripts/browser-locate.cjs");

const repoRoot = path.join(__dirname, "..");
const fixtures = path.join(__dirname, "fixtures", "shift");
const shift = (t, value, extra = {}) => ({ t, value, input: false, sources: [], ...extra });

test("CLS is the largest session window: a 1 s gap or 5 s length starts a new one", () => {
  assert.equal(cls([shift(0, 0.05), shift(500, 0.05), shift(2000, 0.08)]), 0.1);
  const steady = Array.from({ length: 12 }, (_, i) => shift(i * 900, 0.01));
  assert.ok(Math.abs(cls(steady) - 0.06) < 1e-9);
  assert.equal(cls([shift(0, 0.3, { input: true })]), 0);
});

test("the cause is the latest change above the moved element", () => {
  assert.equal(cause(shift(1000, 0.02, { images: [{ t: 1000, sel: "img" }] })).code, "shift.image-no-size");
  assert.equal(cause(shift(1000, 0.02, { inserted: [{ t: 700, sel: "#banner" }] })).element, "#banner");
  assert.equal(cause(shift(1000, 0.02, { inserted: [{ t: 300, sel: "#old" }] })).code, "shift.unknown");
  assert.equal(cause(shift(1000, 0.02, { fonts: [{ t: 950, family: "Inter" }] })).code, "shift.font-swap");
});

test("any shift fails by default; --max-cls 0.1 is Web Vitals' good", () => {
  const w = { width: 390, shifts: [shift(100, 0.04, { inserted: [{ t: 90, sel: "#b" }] })] };
  assert.equal(analyzeWidth(w).status, "failed");
  assert.equal(analyzeWidth({ ...w, maxCls: 0.1 }).status, "passed");
  assert.equal(analyzeWidth({ width: 390, shifts: [shift(100, 0.0004)] }).status, "passed");
  const out = report([analyzeWidth(w)]);
  assert.equal(out.status, "failed");
  assert.ok(out.widths[0].shifts.every((s) => s.fix.length > 0));
});

test("LCP is the last largest-contentful-paint entry; it is reported always and gated only with maxLcp", () => {
  assert.equal(lcp([]), null);
  assert.deepEqual(lcp([{ t: 300.4, size: 2000, sel: "h1" }, { t: 1800.6, size: 90000, sel: "img.hero" }]), { ms: 1801, element: "img.hero", size: 90000 });
  const paints = [{ t: 3100, size: 5000, sel: "img.hero" }];
  const free = analyzeWidth({ width: 390, shifts: [], paints, bytes: 123456 });
  assert.equal(free.status, "passed", "without maxLcp the number is reported, not judged");
  assert.deepEqual([free.lcp.ms, free.transferBytes, free.lcpOver], [3100, 123456, null]);
  assert.equal(analyzeWidth({ width: 390, shifts: [], paints, maxLcp: 2500 }).status, "failed");
  assert.equal(analyzeWidth({ width: 390, shifts: [], paints, maxLcp: 4000 }).status, "passed");
  assert.equal(analyzeWidth({ width: 390, shifts: [], paints: [], maxLcp: 4000 }).status, "failed", "no LCP entry cannot pass a declared limit");
  const out = report([free], 0, 2500);
  assert.equal(out.thresholds.maxLcp, 2500);
  assert.ok(out.notMeasured.some((line) => line.startsWith("INP")));
});

const tools = (() => {
  try {
    resolvePuppeteer(repoRoot, require.resolve("puppeteer-core", { paths: [repoRoot] }));
    resolveBrowser();
    return { skip: false };
  } catch (error) {
    return { skip: `no browser for verify shift (${error.message})` };
  }
})();

const serve = () => new Promise((resolve) => {
  const server = http.createServer((req, res) => {
    if (req.url === "/hero.svg") {
      setTimeout(() => { res.writeHead(200, { "content-type": "image/svg+xml" }); res.end('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="300"><rect width="600" height="300" fill="#888"/></svg>'); }, 600);
      return;
    }
    const file = path.join(fixtures, path.basename(req.url));
    if (!fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "content-type": "text/html" });
    res.end(fs.readFileSync(file));
  }).listen(0, "127.0.0.1", () => resolve(server));
});

const run = (url) => new Promise((resolve) => {
  const child = spawn(process.execPath, [path.join(repoRoot, "skill/scripts/designer-pipeline.cjs"), "verify", "shift", "--url", url, "--root", repoRoot], { cwd: repoRoot });
  let out = "";
  child.stdout.on("data", (d) => { out += d; });
  child.on("close", (status) => resolve({ status, result: JSON.parse(out) }));
});

test("in a browser: an unsized image and a late banner fail with their causes; reserved space passes", { skip: tools.skip }, async () => {
  const server = await serve();
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const bad = await run(`${base}/bad.html`);
    assert.equal(bad.status, 2);
    for (const w of bad.result.widths) {
      const codes = w.shifts.map((s) => s.cause.code);
      assert.ok(codes.includes("shift.image-no-size"), JSON.stringify(w));
      assert.ok(codes.includes("shift.content-above"), JSON.stringify(w));
    }
    const good = await run(`${base}/good.html`);
    assert.equal(good.status, 0, JSON.stringify(good.result));
    for (const w of good.result.widths) {
      assert.ok(w.lcp && w.lcp.ms > 0 && typeof w.lcp.element === "string", `LCP is measured with its element: ${JSON.stringify(w.lcp)}`);
      assert.ok(w.transferBytes > 0, "the bytes the page transferred are counted");
    }
  } finally {
    server.close();
  }
});

test("small layout shifts count when they accumulate in one CLS window", () => {
  const shifts = [shift(10, 0.0006), shift(90, 0.0006), shift(100, 0.1, { input: true })];
  const result = analyzeWidth({ width: 390, shifts });
  assert.equal(result.status, "failed");
  assert.equal(result.shifts.length, 2);
  assert.equal(result.cls, 0.0012);
  assert.equal(analyzeWidth({ width: 390, shifts: [shift(10, 0.0006)], maxCls: 0.0005 }).status, "failed");
  assert.equal(analyzeWidth({ width: 390, shifts, maxCls: 0.002 }).status, "passed");
  assert.equal(analyzeWidth({ width: 390, shifts: [shift(0, 0.0006), shift(1100, 0.0006)] }).status, "passed");
});
