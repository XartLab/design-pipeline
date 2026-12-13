"use strict";

// The industrial field-terminal UI kit example (Relay Terminal, #455): its design-system package and foundations
// are ready, its generated files are current, every art slot has a task sheet and a layer stack, pages stay
// self-contained and free of the reference's names, the accent stays on current and actionable things, and
// (where headless Chrome is installed) the three page templates pass the browser half of `template check` at
// desktop and phone widths.

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { spawnSync } = require("node:child_process");
const { checkDesignSystemPackage } = require("../skill/scripts/design-system-package-core.cjs");

const REPO = path.join(__dirname, "..");
const KIT = path.join(REPO, "examples", "arknights-endfield-ui-kit");
const CLI = path.join(REPO, "skill", "scripts", "designer-pipeline.cjs");
const TEMPLATES = path.join(KIT, "templates");
const PAGES = ["index", "console", "tasks", "dossier"];
const read = (file) => fs.readFileSync(file, "utf8");

function cli(args, timeout = 240000) {
  return spawnSync(process.execPath, [CLI, ...args], { cwd: REPO, encoding: "utf8", timeout });
}

test("the design-system package is ready: one theme, 20 components, every contrast pair passing", () => {
  const result = checkDesignSystemPackage({ projectRoot: KIT });
  assert.equal(result.status, "ready", JSON.stringify(result.findings, null, 1));
  assert.deepEqual(result.tokenUse.unused.filter((name) => name !== "primary"), [], "only the primary alias may go unused");
  assert.ok(result.components.length >= 20, `components: ${result.components.join(", ")}`);
  for (const pair of result.contrast) assert.ok(pair.ratio >= pair.min, `${pair.text} on ${pair.on} ${pair.ratio}`);
  assert.deepEqual([...new Set(result.contrast.map((pair) => pair.theme))], ["field"]);
});

test("DESIGN.md, MOTION.md and the package pass foundation check together", () => {
  const run = cli(["foundation", "check", "--kind", "all", "--project-root", path.relative(REPO, KIT)]);
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.equal(JSON.parse(run.stdout).status, "ready");
});

test("generated pages, tokens.css and previews match build/build.cjs", () => {
  const run = spawnSync(process.execPath, [path.join(KIT, "build", "build.cjs"), "--check"], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
});

test("the accent is the one accent: no text colour darker than ink-dim, and accent only on current or actionable things", () => {
  const tokens = JSON.parse(read(path.join(KIT, "design-system", "tokens.json")));
  const texts = new Set(tokens.contrast.map((pair) => pair.text));
  for (const name of ["ink", "ink-muted", "ink-dim", "accent", "alert", "caution", "on-accent"]) assert.ok(texts.has(name), `${name} has a contrast pair`);
  const bundle = read(path.join(KIT, "design-system", "components", "bundle.css")).replace(/\/\*[\s\S]*?\*\//g, "");
  // Every rule that paints with the accent names a current, selected, primary, claimable, tag or focus selector.
  for (const m of bundle.matchAll(/([^{}]+)\{[^}]*var\(--accent(?:-strong)?\)[^}]*\}/g)) {
    const selector = m[1].trim();
    if (selector.startsWith(":root") || selector.startsWith("@")) continue;
    assert.match(selector, /aria-current|aria-selected|--primary|--claim|bz-tag\b|bz-skip|bz-link|focus|is-focus/, `accent used on ${selector}`);
  }
  for (const page of ["console", "tasks", "dossier"]) {
    const html = read(path.join(TEMPLATES, `${page}.html`));
    assert.match(html, /<html[^>]+data-hue-brand="#dcf23a"[^>]+data-hue-alert=/, `${page}: colour roles declared for hue-budget`);
    assert.equal((html.match(/aria-current="page"/g) || []).length, 1, `${page}: exactly one current nav item`);
  }
});

test("every art slot names a task sheet with a layer stack, and every task sheet is used", () => {
  const tasks = JSON.parse(read(path.join(KIT, "art-tasks", "tasks.json"))).tasks.map((t) => t.id);
  const layers = JSON.parse(read(path.join(KIT, "art-tasks", "layers.json"))).slots;
  const used = new Set();
  for (const page of PAGES) for (const m of read(path.join(TEMPLATES, `${page}.html`)).matchAll(/data-task="([^"]+)"/g)) used.add(m[1]);
  for (const id of used) {
    assert.ok(tasks.includes(id), `slot task ${id} has no entry in tasks.json`);
    assert.ok(fs.existsSync(path.join(KIT, "art-tasks", `${id}.md`)), `slot task ${id} has no sheet`);
    assert.equal(layers[id].stack.at(-1).role, "type", `${id}: type is the last layer`);
    assert.match(read(path.join(KIT, "art-tasks", `${id}.md`)), /原创设计/);
  }
  for (const id of tasks) assert.ok(used.has(id), `task ${id} is not used by any slot`);
});

test("pages are self-contained and accessible, and no product file names the reference", () => {
  for (const page of PAGES) {
    const html = read(path.join(TEMPLATES, `${page}.html`));
    for (const m of html.matchAll(/\s(?:src|href)="([^"#][^"]*)"/g)) {
      const ref = m[1];
      assert.ok(!/^[a-z]+:\/\//i.test(ref) && !ref.startsWith("//"), `${page}: remote reference ${ref}`);
      assert.ok(fs.existsSync(path.resolve(TEMPLATES, ref.split(/[?#]/)[0])), `${page}: ${ref} does not exist`);
    }
    assert.match(html, /<a class="bz-skip" href="#main"/, `${page}: skip link`);
    assert.equal((html.match(/<h1\b/g) || []).length, 1, `${page}: exactly one h1`);
  }
  // The kit folder and the style pack name the reference by design (provenance lives in GRAMMAR.md and
  // DESIGN.md); the product — pages, components, previews, generator text and art tasks — never does.
  const product = [];
  const walk = (dir) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const f = path.join(dir, e.name); if (e.isDirectory()) { if (e.name !== ".design-pipeline") walk(f); } else if (/\.(html|css|js|cjs|md|json)$/.test(e.name)) product.push(read(f).replace(/examples\/arknights-endfield-ui-kit/g, "")); } };
  for (const dir of ["templates", "design-system", "build", "art-tasks"]) walk(path.join(KIT, dir));
  assert.doesNotMatch(product.join("\n"), /终末地|明日方舟|方舟|鹰角|hypergryph|gryphline|arknights|endfield|塔卫|talos|罗德岛|rhodes|阿米娅|amiya|陈千语|佩丽卡|perlica|endministrator|管理员/i);
  for (const file of ["kit.js", "pages.css", "../design-system/components/bundle.css"]) {
    assert.doesNotMatch(read(path.join(TEMPLATES, file)), /(?:src|href|url)\(?\s*["']?https?:\/\/(?!www\.w3\.org)/i, `${file} loads a remote resource`);
  }
});

test("show mode carries no art: previews and pages embed no picture", () => {
  const components = path.join(KIT, "design-system", "components");
  for (const comp of fs.readdirSync(components)) {
    const file = path.join(components, comp, "preview.html");
    if (fs.existsSync(file)) assert.doesNotMatch(read(file), /<img\b|<picture\b|<video\b|<image\b/i, `${comp} preview embeds a picture`);
  }
  for (const page of PAGES) assert.doesNotMatch(read(path.join(TEMPLATES, `${page}.html`)), /<img\b|<image\b/i, `${page} embeds a picture`);
});

function browserEnvironment() {
  try { require.resolve("puppeteer-core/package.json", { paths: [REPO] }); } catch { return "puppeteer-core is not installed"; }
  try { require("../skill/scripts/browser-locate.cjs").resolveBrowser(); } catch { return "no headless Chrome, Edge or Chromium"; }
  return false;
}
const skip = browserEnvironment();

for (const [page, size] of [["console", "1920x1200"], ["console", "390x3200"], ["tasks", "1920x1200"], ["dossier", "390x3200"]]) {
  test(`template check --browser passes on ${page} at ${size}`, { skip, timeout: 300000 }, () => {
    const run = cli(["template", "check", path.relative(REPO, path.join(TEMPLATES, `${page}.html`)), "--browser", "--size", size], 280000);
    const result = JSON.parse(run.stdout);
    assert.equal(result.status, "passed", JSON.stringify(result.findings, null, 1));
  });
}
