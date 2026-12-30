"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { spawnSync } = require("node:child_process");
const { check, guard } = require("../skill/tools/design-lint/selector-cost.cjs");
const { styleCost } = require("../skill/scripts/motion-perf-core.cjs");
const { resolvePuppeteer } = require("../skill/scripts/film-capture-core.cjs");
const { resolveBrowser } = require("../skill/scripts/browser-locate.cjs");

const repoRoot = path.join(__dirname, "..");
const tool = path.join(repoRoot, "skill/tools/design-lint/design-lint.cjs");
const shapes = (css) => check(css).map((f) => f.shape);
const LIST = ":is([data-slot^='a'], [data-slot^='b'])";

function browser() {
  try { return { puppeteer: resolvePuppeteer(repoRoot), executablePath: resolveBrowser() }; } catch (error) { return { skip: error.message }; }
}

function project(files, config, run) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "style-cost-"));
  try {
    for (const [name, text] of Object.entries({ ...files, "design-lint.json": JSON.stringify(config) })) fs.writeFileSync(path.join(root, name), text);
    return run(root, (...args) => { const r = spawnSync(process.execPath, [tool, "--root", root, ...args], { encoding: "utf8" }); return { status: r.status, stderr: r.stderr, out: r.stdout ? JSON.parse(r.stdout) : null }; });
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}

test("a last part that names nothing after :has() or a state is reported; a class, attribute or root is not", () => {
  for (const css of [".a:has(.b) > * {}", ".a:has(.b) span {}", ".a:hover > :not(.b) {}", ".a:focus-within * {}", ".a:focus > * {}", ":has(> .b) {}", ".a div:has(.b) .c {}", ".t { & > .a:has(.b) { gap: 1px; & > div { flex: 1; } } }", "@media (width > 1px) { .a:has(.b) > * {} }"]) assert.deepEqual(shapes(css), ["invalidation"], css);
  for (const css of [".a:has(.b) > .c {}", ".a:has(.b) [data-x] {}", ".a:hover svg {}", ":root:has(.b) [data-x] {}", "body:has(.b) .c {}", ".a > div:has(> .b) {}", "@keyframes k { from { top: 0 } }", ".a::after { content: '} .b:has(.c) > * {' }"]) assert.deepEqual(shapes(css), [], css);
});

test("a list of substring attribute tests before * or a tag is reported, also inside :where(); guarded, exact or class-ended ones are not", () => {
  for (const css of [`${LIST} * {}`, `:where(${LIST}, ${LIST} *) {}`, `${LIST} button {}`, `div${LIST} > * {}`]) assert.deepEqual(shapes(css), ["ancestor-list"], css);
  for (const css of [`${LIST} {}`, `${LIST} .c {}`, `[data-slot]${LIST} * {}`, `:where([data-slot])${LIST} * {}`, ":is([data-slot='a'], [data-slot='b']) * {}", "[data-slot^='a'] * {}"]) assert.deepEqual(shapes(css), [], css);
});

test("the rewrite puts the attribute test in front once and keeps the type selector first", () => {
  assert.equal(guard(`:where(button${LIST}, ${LIST} button)`), `:where(button:where([data-slot])${LIST}, :where([data-slot])${LIST} button)`);
  assert.equal(guard(guard(`${LIST} *`)), guard(`${LIST} *`));
});

test("--fix rewrites the source, leaves nothing to report on the next run, and touches neither suppressed nor hand-work findings", () => {
  const css = `/* keep */\n${LIST} * { box-sizing: border-box; }\n.rail {\n  scroll-snap-type: x mandatory;\n  color: inherit;\n}\n/* design-lint-disable-next-line lint.scroll-snap -- the reader turned paging on */\n.pages { scroll-snap-type: y mandatory; }\n`;
  project({ "a.css": css, "b.css": ".a:has(.b) > * { flex: 1; }\n" }, { scrollSnap: "off" }, (root, run) => {
    assert.deepEqual(run().out.counts, { "lint.selector-cost": 2, "lint.scroll-snap": 1 });
    assert.equal(fs.readFileSync(path.join(root, "a.css"), "utf8"), css, "no --fix, no write");
    const fixed = run("--fix");
    assert.equal(fixed.out.fixed, 2);
    assert.equal(fixed.status, 2, "the :has() rule needs a person");
    assert.deepEqual(fixed.out.findings.map((f) => f.file), ["b.css"]);
    const after = fs.readFileSync(path.join(root, "a.css"), "utf8");
    assert.ok(after.startsWith(`/* keep */\n:where([data-slot])${LIST} * {`));
    assert.ok(after.includes(".rail {\n  color: inherit;") && after.includes("y mandatory"));
    assert.equal(run("--fix").out.fixed, 0);
  });
});

test("scroll snapping is only a finding where the project turned it off", () => {
  project({ "a.css": ".a { scroll-snap-type: x mandatory; }\n.b { scroll-snap-type: none; }" }, {}, (root, run) => assert.equal(run().status, 0));
  project({ "a.css": ".b { scroll-snap-type: none; }" }, { scrollSnap: "off" }, (root, run) => assert.equal(run().status, 0));
  // Text that only looks like the declaration is not one, so --fix leaves it.
  const text = `.a::before { content: "scroll-snap-type: x mandatory;"; }\n.b::before { content: "a; scroll-snap-type: x;"; }\n[title='scroll-snap-type: x'] { color: inherit; }`;
  project({ "a.css": text }, { scrollSnap: "off" }, (root, run) => assert.equal(run().status, 0));
  project({}, { scrollSnap: "sometimes" }, (root, run) => assert.match(run().stderr, /scrollSnap is allow or off/));
});

test("selector statistics are summed over the trace and only an outsized selector is a finding", () => {
  const stats = (rows) => ({ name: "SelectorStats", args: { selector_stats: { selector_timings: rows.map(([selector, us]) => ({ selector, "elapsed (us)": us, match_attempts: 10, match_count: 1 })) } } });
  const small = Array.from({ length: 30 }, (_, i) => [`.s${i}`, 50]);
  const out = styleCost([{ name: "UpdateLayoutTree", args: { elementCount: 7 } }, stats([["x *", 400], ...small]), stats([["x *", 600]])]);
  assert.deepEqual(out.findings.map((f) => [f.code, f.measured.selector, f.measured.ms, f.measured.attempts]), [["perf.selector-cost", "x *", 1, 20]]);
  assert.equal(out.elements, 7);
  assert.equal(styleCost([stats([["x *", 400]])]).status, "passed", "too little time to matter");
  assert.equal(styleCost([]).status, "unmeasured");
});

const tools = browser();
test("in a browser: styles names the costly selector, and the rewrite selects the same elements with the same specificity", { skip: tools.skip }, async () => {
  const page = path.join(repoRoot, "tests/fixtures/style-cost/page.html");
  const cost = (url) => { const r = spawnSync(process.execPath, ["skill/scripts/capture-motion.cjs", "styles", "--url", url, "--selector", "#go"], { cwd: repoRoot, encoding: "utf8" }); return { status: r.status, out: JSON.parse(r.stdout) }; };
  const before = cost(page);
  assert.equal(before.status, 2);
  assert.match(before.out.findings[0].measured.selector, /accordion/);
  await (async () => {
    const chrome = await tools.puppeteer.launch({ executablePath: tools.executablePath, headless: true });
    try {
      const tab = await chrome.newPage();
      const read = async (selector) => {
        // `button` and `.low` tie or lose on purpose: a changed specificity would flip a colour.
        await tab.setContent(`<style>.low { color: rgb(1, 1, 1); } ${selector} { color: rgb(2, 2, 2); } :where(*) { color: rgb(3, 3, 3); } .a b, .a button { color: rgb(4, 4, 4); }</style><section data-slot="a-root" class="low"><b class="low">1</b><button>2</button><i data-slot="z"><u>3</u></i></section><section data-slot="z" class="a"><b>4</b><p data-slot="b"><button class="low">5</button></p></section>`);
        return tab.evaluate((s) => [...document.querySelectorAll("body *")].map((el) => [el.tagName, el.matches(s), getComputedStyle(el).color]), selector);
      };
      for (const selector of [`:where(${LIST}, ${LIST} *)`, `${LIST} *`, `:where(button${LIST}, ${LIST} button)`]) {
        const rows = await read(selector);
        assert.ok(rows.some((r) => r[1]) && rows.some((r) => !r[1]));
        assert.deepEqual(await read(guard(selector)), rows, selector);
      }
    } finally { await chrome.close(); }
  })();
});
