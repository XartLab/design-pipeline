"use strict";

// The view pass of the `verify interaction` audit: the `views` contract without a browser, the
// summary and native completion on hand-built records, and the real pass on a board whose faults
// all sit behind a tab, a switch or a scroll edge.

const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const audit = require("../skill/scripts/interaction-audit.cjs");
const views = require("../skill/scripts/interaction/views.cjs");
const { SCHEMA, evaluateProbeFile, validateProbeFile } = require("../skill/scripts/interaction-core.cjs");
const { captureInteraction } = require("../skill/scripts/interaction-capture-core.cjs");
const { resolvePuppeteer } = require("../skill/scripts/film-capture-core.cjs");
const { resolveBrowser } = require("../skill/scripts/browser-locate.cjs");

const repoRoot = path.resolve(__dirname, "..");
const FONT = path.join(repoRoot, "skill/tools/art-motion/fonts/Inter-var.woff");
const TILES = [{ selector: ".body", empty: ".none" }];
const DECLARED = { switches: ["nav button"], tiles: TILES };

function browserTools() {
  try {
    resolvePuppeteer(repoRoot, process.env.DESIGN_PIPELINE_PUPPETEER_MODULE);
    const puppeteerModule = process.env.DESIGN_PIPELINE_PUPPETEER_MODULE ? path.resolve(process.env.DESIGN_PIPELINE_PUPPETEER_MODULE) : require.resolve("puppeteer-core", { paths: [repoRoot] });
    return { chrome: resolveBrowser(), puppeteerModule, skip: false };
  } catch (error) {
    if (error.code !== "TOOL_MISSING") throw error;
    return { skip: `no browser for the view pass (${error.message})` };
  }
}
const tools = browserTools();

const probeDoc = (extra = {}) => ({ schema: SCHEMA, id: "board", url: "index.html", probes: [{ id: "page-audit", kind: "audit", viewports: [{ width: 1280, height: 800 }], thresholds: { fonts: ["Inter"] }, ...extra }] });

async function measure(t, { good = false, dead = false, declared = DECLARED, page = null } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "interaction-views-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, "fonts"));
  fs.copyFileSync(FONT, path.join(dir, "fonts/Inter-var.woff"));
  const html = fs.readFileSync(path.join(__dirname, "fixtures/ui-views/board.html"), "utf8");
  fs.writeFileSync(path.join(dir, "other.html"), "<!doctype html><title>Other</title>");
  fs.writeFileSync(path.join(dir, "index.html"), page || html.replace('<html lang="en">', `<html lang="en"${good ? ' data-good="1"' : ""}${dead ? ' data-dead="1"' : ""}>`));
  const doc = probeDoc(declared ? { views: declared } : {});
  fs.writeFileSync(path.join(dir, "interaction.json"), JSON.stringify(doc));
  const recorded = await captureInteraction(path.join(dir, "interaction.json"), { doc: validateProbeFile(doc), chrome: tools.chrome, puppeteerModule: tools.puppeteerModule });
  const row = evaluateProbeFile(doc, recorded, { project: dir }).probes[0];
  return { row, coverage: row.coverage[0].views, findings: row.findings.filter((finding) => finding.pass === "views") };
}

test("the views field is validated with the audit probe before any browser starts", () => {
  const probe = (value) => probeDoc({ views: value }).probes[0];
  assert.deepEqual(audit.validateAuditProbe(probe(DECLARED)), []);
  assert.deepEqual(audit.validateAuditProbe(probe({})), []);
  for (const [value, pattern] of [
    [true, /views must be an object/],
    [{ skip: [".tile"] }, /views has unsupported properties: skip; allowed: switches, tiles/],
    [{ switches: [] }, /views\.switches must be a list of 1 to 20 selectors/],
    [{ tiles: [{ selector: " " }] }, /views\.tiles\[0\]\.selector must be a non-empty selector/],
    [{ tiles: [{ selector: ".a", maxBlank: 0.9 }] }, /views\.tiles\[0\]\.maxBlank must be a share above 0 and at most 0\.5/],
    [{ tiles: [{ selector: ".a", items: [""] }] }, /views\.tiles\[0\]\.items\[0\] must be a non-empty selector/],
  ]) assert.ok(audit.validateAuditProbe(probe(value)).some((error) => pattern.test(error)), String(pattern));
});

const check = (extra = {}) => ({ declared: true, checked: 1, failedCount: 0, indeterminateCount: 0, failed: [], indeterminate: [], ...extra });
const checksWith = (items = {}) => Object.fromEntries(views.VIEW_CODES.map((code) => [code, check({ failed: items[code] || [] })]));
const item = (selector, actual = "right text clipped 9px") => ({ code: "audit.content-clipping", selector, actual, expected: "inside", message: "text is cut off", fix: "Let the text wrap." });
const record = (extra = {}) => ({ opened: [], unreached: [], unmatched: [], tablists: 0, stops: [{ view: null, stop: 1, of: 1, result: { checks: checksWith() } }], ...extra });
const summarize = (value, declared = {}, baseline = {}) => views.summarizeViews("a", "1280x800", checksWith(baseline), value, views.viewOptions({ views: declared }));

test("a fault is reported once, at the first view that shows it", () => {
  const clip = "audit.content-clipping";
  const stop = (view, at, ...items) => ({ view, stop: at, of: 2, result: { checks: checksWith({ [clip]: items }) } });
  const { coverage, findings } = summarize(record({ opened: ["B"], stops: [stop(null, 1, item("#old")), stop("B", 1, item("#old"), item("#new")), stop("B", 2, item("#new"), item("#low"))] }), {}, { [clip]: [item("#old")] });
  assert.deepEqual(findings.map((finding) => [finding.selector, finding.message]), [["#new", '1280x800, "B" open: text is cut off'], ["#low", '1280x800, "B" open, scrolled 2 of 2: text is cut off']]);
  assert.equal(coverage.status, "failed");
});

test("a page with nothing to open passes completion, and a board needs declared tiles", () => {
  const plain = summarize(record()).coverage;
  assert.equal(plain.status, "not-applicable");
  assert.equal(views.viewsCoverageFailure({ views: plain }, {}), null);
  assert.match(views.viewsCoverageFailure({}, {}), /no passing view coverage/);
  const board = summarize(record({ opened: ["B"], tablists: 2 }));
  assert.deepEqual(board.findings.map((finding) => finding.code), ["audit.board-tiles"]);
  assert.match(views.viewsCoverageFailure({ views: board.coverage }, {}), /no passing view coverage/);
  const forged = { ...board.coverage, status: "passed", checks: board.coverage.checks.map((entry) => ({ ...entry, status: "passed", failed: 0 })) };
  assert.match(views.viewsCoverageFailure({ views: forged }, {}), /board without declared tiles/);
  assert.match(views.viewsCoverageFailure({ views: forged }, { views: { tiles: TILES } }), /declares tiles and measured none/);
  assert.match(views.viewsCoverageFailure({ views: { ...plain, tablists: undefined } }, {}), /does not count its tab lists/);
});

test("the pass opens nested tabs, mousedown tabs and switches, scrolls, and finds every hidden fault", { skip: tools.skip }, async (t) => {
  const { coverage, findings } = await measure(t);
  assert.deepEqual([...coverage.opened].filter((name) => name !== "Desk A").sort(), ["Blank", "Clipped", "Columns", "Deep", "Desk B", "In two", "Message", "Nested", "Press"]);
  const at = (code) => findings.filter((finding) => finding.code === code).map((finding) => finding.message);
  const clipped = at("audit.content-clipping").join("\n");
  for (const view of ["Clipped", "In two", "Deep"]) assert.match(clipped, new RegExp(`"${view}" open`));
  assert.match(clipped, /scrolled \d of \d/, "a row that exists only after scrolling is measured");
  assert.match(at("audit.blank-area").join("\n"), /"Blank" open/);
  assert.doesNotMatch(at("audit.blank-area").join("\n"), /"Message" open/, "a declared empty message is not a blank tile");
  assert.match(at("audit.cut-item").join("\n"), /"Columns" open/);
  assert.equal(coverage.status, "failed");
});

test("the same board without its faults passes", { skip: tools.skip }, async (t) => {
  const { coverage, findings } = await measure(t, { good: true });
  assert.deepEqual(findings, []);
  assert.equal(coverage.status, "passed");
});

test("a tab that does not open and a board without tiles both fail", { skip: tools.skip }, async (t) => {
  const { findings } = await measure(t, { good: true, dead: true, declared: null });
  const codes = findings.map((finding) => finding.code);
  assert.ok(codes.includes("audit.view-unreached"));
  assert.ok(codes.includes("audit.board-tiles"));
});

// Review of #562: pages an ordinary site has, each small enough to read here.
const page = (body, css = "") => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Page</title><link rel="icon" href="data:,"><style>@font-face { font-family: Inter; src: url(fonts/Inter-var.woff); } html { background: #fff; } body { margin: 0; font: 14px/20px Inter, sans-serif; color: #111; } ${css}</style></head><body>${body}</body></html>`;
const tabs = (names, extra = "") => `<div role="tablist">${names.map((name, i) => `<button type="button" role="tab" aria-selected="${i === 0}">${name}</button>`).join("")}</div>${extra}`;
const SELECT = `<script>for (const tab of document.querySelectorAll("[role=tab]")) tab.addEventListener("click", () => { for (const other of tab.parentElement.children) other.setAttribute("aria-selected", String(other === tab)); });</script>`;

test("a tab whose label carries a live number is opened once and the pass ends", { skip: tools.skip, timeout: 120000 }, async (t) => {
  const live = `<script>let n = 100000; setInterval(() => { for (const el of document.querySelectorAll("i")) el.textContent = n += 7; }, 40);</script>`;
  const { coverage, findings } = await measure(t, { declared: null, page: page(tabs(["Quotes <i>1</i>", "Alerts <i>2</i>", "Orders <i>3</i>"]) + SELECT + live) });
  assert.deepEqual(findings, []);
  assert.equal(coverage.opened.length, 2);
  const renamed = `<script>let k = 0; setInterval(() => { for (const el of document.querySelectorAll("i")) el.textContent = String.fromCharCode(97 + k % 26, 97 + (k += 1) * 7 % 26); }, 40);</script>`;
  const never = await measure(t, { declared: null, page: page(tabs(["A <i>x</i>", "B <i>y</i>"]) + SELECT + renamed) });
  assert.ok(never.coverage.status === "passed" || never.findings.some((finding) => finding.code === "audit.view-unreached"), "a label that never holds still ends in a result");
});

test("a tab that leaves the page is a finding, and a router's own link tab opens", { skip: tools.skip }, async (t) => {
  const link = (href) => `<div role="tablist"><a role="tab" aria-selected="true" href="#a">A</a> <a role="tab" aria-selected="false" href="${href}">B</a></div>`;
  const away = await measure(t, { declared: null, page: page(link("other.html")) });
  assert.deepEqual(away.findings.map((finding) => [finding.code, finding.actual]), [["audit.view-unreached", "it is a link to another page"]]);
  const routed = await measure(t, { declared: null, page: page(link("other.html") + SELECT + `<script>document.addEventListener("click", (event) => event.preventDefault());</script>`) });
  assert.deepEqual([routed.findings, routed.coverage.opened], [[], ["B"]]);
  const old = await measure(t, { declared: null, page: page(link("javascript:void(0)") + SELECT) });
  assert.deepEqual([old.findings, old.coverage.opened], [[], ["B"]]);
  // A script that navigates ends in a result or a contract error that names the page, never a raw browser error.
  const scripted = await measure(t, { declared: null, page: page(tabs(["A", "B"]) + `<script>document.querySelectorAll("[role=tab]")[1].addEventListener("click", () => { location.href = "other.html"; });</script>`) }).catch((error) => error);
  if (scripted instanceof Error) { assert.doesNotMatch(scripted.message, /Execution context/); assert.match(scripted.message, /^interaction probe:|index\.html/); }
  else assert.ok(scripted.findings.some((finding) => finding.code === "audit.view-unreached"));
});

test("a fixed-height shell that hides its overflow still reports the text it cuts", { skip: tools.skip }, async (t) => {
  const rows = Array.from({ length: 60 }, (_, i) => `<p>row ${i}</p>`).join("");
  const { row } = await measure(t, { declared: null, page: page(rows, "body { height: 100vh; overflow: hidden; }") });
  assert.ok(row.findings.some((finding) => finding.code === "audit.content-clipping"));
});

test("only tab lists seen side by side make a board", { skip: tools.skip }, async (t) => {
  const far = page(tabs(["A", "B"]) + '<div style="height:3000px"></div>' + tabs(["C", "D"]) + SELECT);
  const nested = page(tabs(["A", "B"], `<div role="tabpanel">${tabs(["C", "D"])}</div>`) + SELECT);
  for (const [name, html] of [["far apart", far], ["nested", nested]]) {
    const { coverage, findings } = await measure(t, { declared: null, page: html });
    assert.deepEqual([name, coverage.tablists, findings], [name, 1, []]);
    assert.equal(coverage.opened.length, 2, `${name}: both lists are still explored`);
  }
});

test("a switch that this window size hides is not a failure", { skip: tools.skip }, async (t) => {
  const { row, findings } = await measure(t, { declared: { switches: ["nav button"] }, page: page("<nav><button type=button>Desk</button></nav><p>Text</p>", "nav { display: none; }") });
  assert.deepEqual(findings, []);
  assert.equal(views.viewsCoverageFailure(row.coverage[0], { views: { switches: ["nav button"] } }), null);
});

test("text written straight into a tile fills it", { skip: tools.skip }, async (t) => {
  const { findings } = await measure(t, { declared: { tiles: [{ selector: ".tile" }] }, page: page(`<div class="tile">${"word ".repeat(120)}</div>`, ".tile { width: 300px; }") });
  assert.deepEqual(findings, []);
});
