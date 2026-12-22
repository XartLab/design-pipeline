"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { spawnSync } = require("node:child_process");

const tool = path.join(__dirname, "../skill/tools/design-lint/design-lint.cjs");
const project = path.join(__dirname, "fixtures/design-lint/project");
const { lint, explain, stripComments } = require(tool);

const rows = (out, file) => out.findings.filter((f) => f.file === file).map((f) => `${f.line} ${f.rule} ${f.value}`);

test("clean files pass: on-scale values, tokens, zero and negative grid steps, comments, an id string, one primary button", () => {
  const out = lint({ root: project });
  assert.deepEqual(rows(out, "src/good.css"), []);
  assert.deepEqual(rows(out, "src/Good.tsx"), []);
  assert.deepEqual(rows(out, "src/tokens.css"), [], "token files may hold literal colours and primitives");
});

test("CSS: a literal colour, off-scale padding, radius, font size and rem gap, a colour function, and a primitive token", () => {
  assert.deepEqual(rows(lint({ root: project }), "src/bad.css").sort(), [
    "1 lint.raw-color #ff0000",
    "1 lint.off-scale padding: 13px",
    "2 lint.raw-color rgb(255 0 0 / 0.5)",
    "2 lint.off-scale border-radius: 7px",
    "2 lint.off-scale font-size: 15px",
    "3 lint.primitive-token --gray-900",
    "3 lint.off-scale gap: 1.1rem",
  ].sort());
});

test("TSX: style objects, Tailwind arbitrary values, a second primary button through an alias, and a bare <button>", () => {
  const out = lint({ root: project });
  const found = rows(out, "src/Bad.tsx");
  for (const expected of ["4 lint.off-scale padding: 13px", "4 lint.raw-color #fff", "4 lint.off-scale borderRadius: 6px", "4 lint.off-scale p-[13px]", "4 lint.raw-color #123456", "4 lint.off-scale rounded-[5px]", "4 lint.off-scale text-[15px]"]) {
    assert.ok(found.includes(expected), `${expected} in ${JSON.stringify(found)}`);
  }
  const limit = out.findings.filter((f) => f.rule === "lint.component-limit");
  assert.equal(limit.length, 2, "Btn on line 6, and Approve on 13 (the Retry branch is suppressed with a reason)");
  assert.deepEqual(limit.map((f) => f.line), [6, 13]);
  assert.match(limit[0].message, /appears 4 times in this file; at most 1/);
  assert.deepEqual(out.findings.filter((f) => f.rule === "lint.raw-element").map((f) => `${f.file}:${f.line}`), ["src/Bad.tsx:7"], "a bare <button> outside the Button component's own source");
  const scale = out.findings.find((f) => f.value === "padding: 13px" && f.file === "src/bad.css");
  assert.equal(scale.nearest, 12, "the nearest value on the grid-4 scale");
  assert.ok(out.findings.every((f) => f.fix && f.line > 0 && f.column > 0));
});

const scratch = (config, files, check) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "design-lint-case-"));
  try {
    fs.writeFileSync(path.join(dir, "design-lint.json"), JSON.stringify(config));
    for (const [name, body] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
      fs.writeFileSync(path.join(dir, name), body);
    }
    return check(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
};

test("HTML, Vue, Svelte and Astro: <style> blocks and style attributes are checked as CSS, :style bindings as code", () => {
  const body = [
    '<div class="card" style="color:#00ff00;padding:13px">x</div>',
    "<div :style=\"{ margin: '6px' }\">y</div>",
    "<style scoped>",
    ".card { color: #ff0000; padding: 13px; }",
    "</style>",
    "",
  ].join("\n");
  const names = ["src/Card.vue", "src/page.html", "src/Card.svelte", "src/Card.astro"];
  scratch({ scales: { spacing: "grid-4" } }, Object.fromEntries(names.map((n) => [n, body])), (dir) => {
    const out = lint({ root: dir });
    for (const name of names) {
      assert.deepEqual(rows(out, name).sort(), [
        "1 lint.off-scale padding: 13px",
        "1 lint.raw-color #00ff00",
        "2 lint.off-scale margin: 6px",
        "4 lint.off-scale padding: 13px",
        "4 lint.raw-color #ff0000",
      ], name);
    }
  });
});

test("a component limit's where matches the attribute's literal value in any spelling, not the source text", () => {
  const config = { components: { Button: { limits: [{ where: 'variant="primary"', maxPerFile: 1 }] } } };
  const tsx = [
    "export const A = () => (",
    "  <>",
    "    <Button variant={'primary'}>One</Button>",
    '    <Button variant = "primary">Two</Button>',
    "    <Button variant='primary'>Three</Button>",
    '    <Button variant={ "primary" }>Four</Button>',
    "    <Button variant={`primary`}>Five</Button>",
    '    <Button variant="secondary">Six</Button>',
    '    <Button data-variant="primary">Seven</Button>',
    "    <Button variant={primary}>Eight</Button>",
    "  </>",
    ");",
    "",
  ].join("\n");
  const svelte = "<Button variant=primary>One</Button>\n<Button variant=primary>Two</Button>\n<Button :variant=\"primary\">Three</Button>\n";
  scratch(config, { "src/A.tsx": tsx, "src/B.svelte": svelte }, (dir) => {
    const out = lint({ root: dir });
    const limit = (file) => out.findings.filter((f) => f.file === file && f.rule === "lint.component-limit");
    assert.deepEqual(limit("src/A.tsx").map((f) => f.line), [4, 5, 6, 7]);
    assert.match(limit("src/A.tsx")[0].message, /appears 5 times in this file; at most 1/);
    assert.deepEqual(limit("src/B.svelte").map((f) => f.line), [2], "unquoted values count; a bound :variant is an expression");
  });
  scratch({ components: { Button: { limits: [{ where: "primary", maxPerFile: 1 }] } } }, {}, (dir) => {
    assert.throws(() => lint({ root: dir }), /Button: a limit's where is an attribute and its value, such as variant="primary"/);
  });
});

test("the CLI exits 2 with findings, 0 when clean, 1 for a bad config, and explains a component by an alias", () => {
  const run = (args) => spawnSync(process.execPath, [tool, ...args], { encoding: "utf8" });
  const dirty = run(["--root", project]);
  assert.equal(dirty.status, 2);
  assert.equal(JSON.parse(dirty.stdout).status, "failed");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "design-lint-"));
  try {
    fs.mkdirSync(path.join(dir, "src"));
    fs.copyFileSync(path.join(project, "src/good.css"), path.join(dir, "src/good.css"));
    fs.writeFileSync(path.join(dir, "design-lint.json"), JSON.stringify({ scales: { spacing: "grid-4" } }));
    assert.equal(run(["--root", dir]).status, 0);
    fs.writeFileSync(path.join(dir, "design-lint.json"), JSON.stringify({ scales: { spacing: "golden" } }));
    const bad = run(["--root", dir]);
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /unknown scale preset golden/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  const told = JSON.parse(run(["--root", project, "--explain", "Btn"]).stdout);
  assert.equal(told.component, "Button");
  assert.match(told.whenNotToUse, /Link/);
  assert.deepEqual(explain({ root: project }, "Button").limits, [{ where: 'variant="primary"', maxPerFile: 1 }]);
});

test("a suppression needs a reason; colours built at run time are not literals", () => {
  const out = lint({ root: project });
  assert.ok(out.findings.some((f) => f.value === "#abcdef"), "no reason after --, so the suppression is ignored");
  assert.equal(out.findings.some((f) => f.value.startsWith("hsl(${")), false);
});

test("comments are blanked without moving lines or columns, and URLs in code keep their slashes", () => {
  const src = "a /* x\ny */ b // c\nconst u = 'https://x.y';";
  const out = stripComments(src, "code");
  assert.equal(out.length, src.length);
  assert.equal(out.split("\n").length, 3);
  assert.match(out, /https:\/\/x\.y/);
});

test("a project of a thousand files lints in well under a second", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "design-lint-big-"));
  try {
    fs.writeFileSync(path.join(dir, "design-lint.json"), JSON.stringify({ scales: { spacing: "grid-4", radius: [0, 4, 8] }, components: { Button: { limits: [{ where: "variant=\"primary\"", maxPerFile: 1 }] } } }));
    const body = fs.readFileSync(path.join(project, "src/Good.tsx"), "utf8");
    for (let i = 0; i < 1000; i += 1) fs.writeFileSync(path.join(dir, `C${i}.tsx`), body);
    const out = lint({ root: dir });
    assert.equal(out.files, 1000);
    assert.ok(out.ms < 1000, `${out.ms} ms`);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
