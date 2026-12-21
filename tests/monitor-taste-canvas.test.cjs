"use strict";

// The monitor taste canvas example: it runs on byte-identical copies of the packaged canvas files, holds
// 35 pieces, ships no image or video, names no work, and the route guide is packaged and linked.

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const REPO = path.join(__dirname, "..");
const EX = path.join(REPO, "examples", "monitor-taste-canvas");
const PACKED = path.join(REPO, "skill", "vendor", "ibelick-skills", "upstream", "skills", "extract-taste", "canvas");

test("canvas.js and annotate.js equal the packaged bytes", () => {
  for (const f of ["canvas.js", "annotate.js"]) assert.ok(fs.readFileSync(path.join(EX, f)).equals(fs.readFileSync(path.join(PACKED, f))), f);
});

test("the canvas holds 35 pieces and no franchise name", () => {
  const html = fs.readFileSync(path.join(EX, "index.html"), "utf8");
  assert.equal((html.match(/<template id=/g) || []).length, 35);
  const all = [html, fs.readFileSync(path.join(EX, "README.md"), "utf8").replace(/eva-timer-analysis|Evangelion fandom wiki|evangelion\.fandom\.com/g, "")].join("\n");
  assert.doesNotMatch(all, /evangelion|福音|\bnerv\b|ネルフ|\bmagi\b|seele/i);
});

test("no image or video is committed beside the canvas", () => {
  const files = fs.readdirSync(EX, { recursive: true });
  assert.deepEqual(files.filter((f) => /\.(png|jpe?g|gif|webp|avif|mp4|webm|mov)$/i.test(f)), []);
});

test("the route guide is packaged and linked from SKILL.md", () => {
  const res = JSON.parse(fs.readFileSync(path.join(REPO, "skill", "references", "package-resources.json"), "utf8"));
  assert.ok(JSON.stringify(res).includes("references/taste-canvas.md"));
  assert.match(fs.readFileSync(path.join(REPO, "skill", "SKILL.md"), "utf8"), /references\/taste-canvas\.md/);
});
