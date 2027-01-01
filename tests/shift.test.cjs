"use strict";
const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { cls, cause, lcp, inp, analyzeWidth, report } = require("../skill/scripts/shift-core.cjs");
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

test("INP is the slowest interaction under 50, each interaction at its longest event; gated only with maxInp", () => {
  assert.equal(inp([]), null);
  const events = [{ id: 1, d: 40, name: "pointerdown", sel: "#a" }, { id: 1, d: 96, name: "click", sel: "#a" }, { id: 2, d: 312, name: "click", sel: "#slow" }, { id: 0, d: 900, name: "scroll" }];
  assert.deepEqual(inp(events), { ms: 312, element: "#slow", event: "click", interactions: 2 });
  const many = Array.from({ length: 100 }, (_, i) => ({ id: i + 1, d: i + 1, sel: `#b${i}` }));
  assert.equal(inp(many).ms, 98, "the slowest one in every fifty is set aside");
  assert.equal(analyzeWidth({ width: 390, shifts: [], events }).status, "passed");
  assert.equal(analyzeWidth({ width: 390, shifts: [], events, maxInp: 200 }).status, "failed");
  assert.equal(analyzeWidth({ width: 390, shifts: [], events: null, maxInp: 200 }).inp, null, "no interaction pass, nothing reported");
  assert.deepEqual(analyzeWidth({ width: 390, shifts: [], events: [], clicked: 2, maxInp: 200 }).inp, { ms: null, belowMs: 16, element: null, event: null, interactions: 0 }, "clicks too quick for Event Timing read as below 16 ms, not as missing");
  assert.match(report([], 0, null, null, false).notMeasured[0], /--inp/);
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

const FONT_BYTES = fs.readFileSync(path.join(repoRoot, "skill/tools/art-motion/fonts/Inter-var.woff"));

const serve = () => new Promise((resolve) => {
  const server = http.createServer((req, res) => {
    if (req.url === "/hero.svg") {
      setTimeout(() => { res.writeHead(200, { "content-type": "image/svg+xml" }); res.end('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="300"><rect width="600" height="300" fill="#888"/></svg>'); }, 600);
      return;
    }
    if (req.url === "/Inter.woff") {
      res.writeHead(200, { "content-type": "font/woff" });
      res.end(FONT_BYTES);
      return;
    }
    const file = path.join(fixtures, path.basename(req.url));
    if (!fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "content-type": "text/html" });
    res.end(fs.readFileSync(file));
  }).listen(0, "127.0.0.1", () => resolve(server));
});

const run = (url, extra = []) => new Promise((resolve) => {
  const child = spawn(process.execPath, [path.join(repoRoot, "skill/scripts/designer-pipeline.cjs"), "verify", "shift", "--url", url, "--root", repoRoot, ...extra], { cwd: repoRoot });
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

test("in a browser: --inp clicks the controls on a slowed CPU, a blocking handler fails --max-inp, a quick one passes, links are never clicked", { skip: tools.skip }, async () => {
  const server = await serve();
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const slow = await run(`${base}/inp.html`, ["--network", "none", "--widths", "1280", "--inp", "auto", "--max-inp", "200"]);
    assert.equal(slow.status, 2, JSON.stringify(slow.result));
    const [w] = slow.result.widths;
    assert.equal(w.clicked, 2, "two buttons, the link is left alone");
    assert.match(w.inp.element, /#slow/);
    assert.ok(w.inp.ms >= 200, `INP ${w.inp.ms}`);
    const quick = await run(`${base}/inp.html`, ["--network", "none", "--widths", "1280", "--inp", "#fast", "--max-inp", "200"]);
    assert.equal(quick.status, 0, JSON.stringify(quick.result));
    const fast = quick.result.widths[0].inp;
    assert.ok(fast.ms === null ? fast.belowMs === 16 : fast.ms < 200, JSON.stringify(fast));
  } finally {
    server.close();
  }
});

test("font bytes: each width lists the font files and the characters rendered; the budget gates only when given", () => {
  const files = [{ url: "/a.woff2", bytes: 30720 }, { url: "/b.woff2", bytes: 20480 }];
  const open = analyzeWidth({ width: 390, shifts: [], fonts: { files, characters: 12 } });
  assert.deepEqual([open.status, open.fonts.bytes, open.fonts.kb, open.fonts.characters, open.fonts.files.length], ["passed", 51200, 50, 12, 2]);
  assert.equal(Object.hasOwn(open.fonts, "limitKb"), false);
  const over = analyzeWidth({ width: 390, shifts: [], fonts: { files, characters: 12 }, maxFontKb: 40 });
  assert.equal(over.status, "failed");
  assert.match(over.fonts.fix, /Subset/);
  assert.equal(analyzeWidth({ width: 390, shifts: [], fonts: { files, characters: 12 }, maxFontKb: 50 }).status, "passed");
  const out = report([over], 0, null, null, false, 40);
  assert.equal(out.thresholds.maxFontKb, 40);
  assert.equal(out.counts.failed, 1);
  assert.equal(Object.hasOwn(report([open]).thresholds, "maxFontKb"), false);
});

test("in a browser: transferred font bytes and rendered characters are reported, and --max-font-kb fails an over-budget page", { skip: tools.skip }, async () => {
  const server = await serve();
  try {
    const url = `http://127.0.0.1:${server.address().port}/fonts.html`;
    const open = await run(url, ["--network", "none"]);
    assert.equal(open.status, 0, JSON.stringify(open.result));
    for (const w of open.result.widths) {
      assert.equal(w.fonts.files.length, 1);
      assert.match(w.fonts.files[0].url, /\/Inter\.woff$/);
      assert.ok(w.fonts.files[0].bytes >= FONT_BYTES.length, `${w.fonts.files[0].bytes} bytes`);
      assert.equal(w.fonts.bytes, w.fonts.files[0].bytes);
      assert.equal(w.fonts.characters, 11, "H e l o f n t s a b c");
    }
    const tight = await run(url, ["--network", "none", "--max-font-kb", "1"]);
    assert.equal(tight.status, 2);
    assert.ok(tight.result.widths.every((w) => w.fonts.status === "failed"));
    const roomy = await run(url, ["--network", "none", "--max-font-kb", "4096"]);
    assert.equal(roomy.status, 0);
  } finally {
    server.close();
  }
});

test("a width that painted nothing is unmeasured, not passed; text or any contentful paint counts", () => {
  const empty = { width: 1366, shifts: [], fonts: { files: [], characters: 0 } };
  const blank = analyzeWidth({ ...empty, errors: ["boom"] });
  assert.equal(blank.status, "unmeasured");
  assert.match(blank.reason, /painted no content/);
  assert.deepEqual(blank.errors, ["boom"]);
  assert.equal(analyzeWidth({ ...empty, maxLcp: 2500 }).status, "unmeasured");
  assert.equal(analyzeWidth({ ...empty, fcp: 120 }).status, "passed", "a canvas has no LCP entry");
  assert.equal(analyzeWidth({ ...empty, paints: [{ t: 100, size: 10 }] }).status, "passed");
  assert.equal(analyzeWidth({ ...empty, fonts: { files: [], characters: 3 } }).status, "passed");
  const out = report([blank]);
  assert.equal(out.status, "unmeasured");
  assert.match(out.reason, /1366px/);
  assert.equal(out.counts.unmeasured, 1);
});

test("in a browser: a page whose script throws before painting exits 2 as unmeasured; image-only and canvas-only pages pass", { skip: tools.skip }, async () => {
  const server = await serve();
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const args = ["--network", "none", "--widths", "1366"];
    const blank = await run(`${base}/blank.html`, args);
    assert.equal(blank.status, 2, JSON.stringify(blank.result));
    assert.equal(blank.result.status, "unmeasured");
    assert.match(blank.result.widths[0].errors.join("\n"), /render crashed/);
    for (const name of ["image-only.html", "canvas-only.html"]) {
      const drawn = await run(`${base}/${name}`, args);
      assert.equal(drawn.status, 0, `${name} ${JSON.stringify(drawn.result)}`);
    }
  } finally {
    server.close();
  }
});
