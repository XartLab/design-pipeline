"use strict";

// `direction board` (#456): from cards, three version pages and a brief, it writes the thumbnail board and the
// comparison page, captures them, binds every sha256, and the preview check passes without a hand-edited hash.
// The capture is a fixture here (it writes a PNG of the asked size); the CLI wires the real one.

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const { buildDirectionBoard, boardLayout } = require("../skill/scripts/direction-board-core.cjs");
const { checkDirectionPreview } = require("../skill/scripts/direction-preview-core.cjs");
const { pngBytes } = require("./helpers/reference-fixtures.cjs");
const { hash, isolate, readReceipt, saveReceipt, write, writeDirectionSet } = require("./helpers/direction-fixture.cjs");

const env = isolate();
test.after(env.restore);
const roots = [];
test.after(() => roots.forEach((root) => fs.rmSync(root, { recursive: true, force: true })));

function project() {
  const parent = fs.mkdtempSync(path.join(os.tmpdir(), "direction-board-"));
  roots.push(parent);
  const root = path.join(parent, "console");
  fs.mkdirSync(root);
  writeDirectionSet(root, { medium: "web" });
  return root;
}

const calls = [];
function capture(html, output, width, height) {
  calls.push({ html: path.basename(html), width, height });
  fs.mkdirSync(output, { recursive: true });
  fs.writeFileSync(path.join(output, "screenshot.png"), Buffer.concat([pngBytes({ width, height }), Buffer.from(`${html}:${fs.readFileSync(html, "utf8").length}`)]));
  fs.writeFileSync(path.join(output, "elements.json"), fs.readFileSync(path.join(output, "..", "dir-1", "elements.json")));
}

test("the board is written, captured and bound; the preview check passes with no hash written by hand", () => {
  const root = project();
  // Damage what a person used to do by hand: no board, stale hashes everywhere.
  fs.rmSync(path.join(root, "direction-previews", "thumbs.html"));
  const receipt = readReceipt(root);
  for (const direction of receipt.directions) direction.screenshot.sha256 = "0".repeat(64);
  receipt.comparison.brief.sha256 = "0".repeat(64);
  saveReceipt(root, receipt);
  assert.equal(checkDirectionPreview(root, { stage: "preview", recentEntries: [] }).status, "blocked");

  write(root, "fixture.json", "{\"seed\":1}");
  calls.length = 0;
  const out = buildDirectionBoard(root, { fixture: "fixture.json", capture });
  assert.deepEqual(out.written, ["direction-previews/thumbs.html", "direction-previews/index.html"]);
  assert.deepEqual(calls.map((call) => [call.html, call.width, call.height]), [["dir-1.html", 1440, 900], ["dir-2.html", 1440, 900], ["dir-3.html", 1440, 900], ["thumbs.html", 1500, 734]]);
  const board = fs.readFileSync(path.join(root, "direction-previews", "thumbs.html"), "utf8");
  for (const id of ["designer-1", "designer-2", "reference-1", "reference-2", "roulette-1", "roulette-2"]) assert.match(board, new RegExp(`data-card-id="${id}"`));
  assert.match(board, /<iframe src="dir-1\.html"/, "a picked card shows its version");
  assert.match(board, /designer-2 has no key screen/, "a card with no screen and no version says what is missing");
  const index = fs.readFileSync(path.join(root, "direction-previews", "index.html"), "utf8");
  assert.match(index, /data-direction-preview/);
  for (const id of ["notebook", "desk", "atlas"]) assert.match(index, new RegExp(`data-direction-id="${id}"`));
  const bound = readReceipt(root);
  assert.equal(bound.comparison.contentFixtureSha256, hash("{\"seed\":1}"));
  const result = checkDirectionPreview(root, { stage: "preview", recentEntries: [] });
  assert.equal(result.status, "ready", result.blockers.join("\n"));
});

test("a card's own screen page goes on the board, and editing a version re-binds its hash on the next run", () => {
  const root = project();
  write(root, "direction-previews/alt-designer-2.html", "<!doctype html><title>alt</title><h1>alternate</h1>");
  const receipt = readReceipt(root);
  receipt.cards.find((card) => card.id === "designer-2").screen = "direction-previews/alt-designer-2.html";
  saveReceipt(root, receipt);
  buildDirectionBoard(root, { capture });
  assert.match(fs.readFileSync(path.join(root, "direction-previews", "thumbs.html"), "utf8"), /<iframe src="alt-designer-2\.html"/);
  const before = readReceipt(root).directions[0].html.sha256;
  fs.appendFileSync(path.join(root, "direction-previews", "dir-1.html"), "<p>edited</p>");
  buildDirectionBoard(root, { capture });
  const after = readReceipt(root).directions[0].html.sha256;
  assert.notEqual(after, before);
  assert.equal(after, hash(fs.readFileSync(path.join(root, "direction-previews", "dir-1.html"))));
  assert.equal(checkDirectionPreview(root, { stage: "preview", recentEntries: [] }).status, "ready");
});

test("the board scales any viewport to 480 wide cells, and refuses a receipt without three versions", () => {
  assert.deepEqual(boardLayout({ width: 1920, height: 1200 }), { scale: 0.25, cellHeight: 300, width: 1500, height: 734 });
  assert.equal(boardLayout({ width: 390, height: 844 }).cellHeight, 1039);
  const root = project();
  const receipt = readReceipt(root);
  receipt.directions.pop();
  saveReceipt(root, receipt);
  assert.throws(() => buildDirectionBoard(root, { capture }), /exactly three versions/);
});
