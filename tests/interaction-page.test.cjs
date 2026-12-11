"use strict";
const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const cli = path.join(__dirname, "..", "skill", "scripts", "designer-pipeline.cjs");
const run = (dir, ...args) => {
  const child = spawnSync(process.execPath, [cli, "verify", "interaction", ...args, "--root", dir, "--puppeteer-module", path.join(dir, "missing.cjs")], { cwd: dir, encoding: "utf8" });
  return { status: child.status, out: JSON.parse(child.stdout) };
};
const project = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dp-page-"));
  fs.writeFileSync(path.join(dir, "index.html"), "<!doctype html><p>hi</p>");
  return dir;
};

test("--page writes an audit probe next to the page at both widths, with stress on request", () => {
  const dir = project();
  run(dir, "--page", "index.html", "--fonts", "Inter, Iosevka", "--stress");
  const probe = JSON.parse(fs.readFileSync(path.join(dir, "interaction.index.json"), "utf8"));
  assert.equal(probe.url, "index.html");
  assert.deepEqual(probe.probes[0].thresholds.fonts, ["Inter", "Iosevka"]);
  assert.deepEqual(probe.probes[0].viewports.map((v) => v.width), [1280, 390]);
  assert.deepEqual(probe.probes[0].stress, {});
});

test("--page takes fonts from DESIGN.md, and asks for them when there are none", () => {
  const dir = project();
  const missing = run(dir, "--page", "index.html");
  assert.equal(missing.status, 1);
  assert.match(missing.out.error.message, /--fonts/);
  fs.writeFileSync(path.join(dir, "DESIGN.md"), "---\ntypography:\n  body:\n    fontFamily: \"Inter\"\n  code:\n    fontFamily: Iosevka\n---\n");
  run(dir, "--page", "index.html");
  const probe = JSON.parse(fs.readFileSync(path.join(dir, "interaction.index.json"), "utf8"));
  assert.deepEqual(probe.probes[0].thresholds.fonts, ["Inter", "Iosevka"]);
});

test("--page never overwrites a hand-written probe", () => {
  const dir = project();
  fs.writeFileSync(path.join(dir, "interaction.index.json"), JSON.stringify({ id: "mine" }));
  const r = run(dir, "--page", "index.html", "--fonts", "Inter");
  assert.equal(r.status, 1);
  assert.equal(r.out.error.code, "OUTPUT_COLLISION");
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, "interaction.index.json"), "utf8")).id, "mine");
});
