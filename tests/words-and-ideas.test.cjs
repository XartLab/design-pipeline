"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { after, test } = require("node:test");
const { checkWords, htmlText, screenCards, words } = require("../skill/scripts/words-core.cjs");
const { AXES, dealSparks } = require("../skill/scripts/spark-core.cjs");
const { checkStoryboard } = require("../skill/scripts/film-core.cjs");

const cli = path.join(__dirname, "../skill/scripts/designer-pipeline.cjs");
const root = fs.mkdtempSync(path.join(os.tmpdir(), "words-ideas-"));
after(() => fs.rmSync(root, { recursive: true, force: true }));
const codes = (result) => result.findings.map((finding) => finding.code);

test("dashes fail in English copy; a numeric range and Chinese double dash stay", () => {
  assert.deepEqual(codes(checkWords([{ text: "It arrives — on time.", kind: "copy" }])), ["words-dash"]);
  assert.deepEqual(codes(checkWords([{ text: "Ready in 2 -- 3 days", kind: "copy" }])), ["words-dash"]);
  assert.deepEqual(codes(checkWords([{ text: "Open 9–5, Monday to Friday.", kind: "copy" }])), []);
  assert.deepEqual(codes(checkWords([{ text: "我们出发了——在清晨六点。", kind: "copy" }])), []);
  assert.equal(checkWords([{ text: "A — B", kind: "copy" }]).status, "failed");
});

test("tells are found in English and Chinese, and concrete lines pass", () => {
  const english = checkWords([{ text: "Unlock a seamless journey. It's not just a kettle, it's a ritual.", kind: "copy" }]);
  const labels = english.findings.map((finding) => finding.message).join(" | ");
  assert.match(labels, /inflated verb/);
  assert.match(labels, /journey/);
  assert.match(labels, /not X but Y/);
  const chinese = checkWords([{ text: "想象一下，这不仅仅是一款产品，更是一种生活方式，赋能每个人！！", kind: "copy" }]);
  const zh = chinese.findings.map((finding) => finding.message).join(" | ");
  assert.match(zh, /不是 X 而是 Y/);
  assert.match(zh, /铺垫/);
  assert.match(zh, /空泛或夸大/);
  assert.match(zh, /stacked exclamation/);
  assert.deepEqual(codes(checkWords([{ text: "The kettle clicks off at 6:02.", kind: "narration" }, { text: "水开了，六点零二分。", kind: "narration" }])), []);
});

test("budgets: narration per runtime, words per line and card, card reading time", () => {
  assert.equal(words("The kettle clicks off"), 4);
  assert.equal(words("水开了六点"), 2.5);
  const lines = Array.from({ length: 6 }, () => ({ text: "One two three four five six seven", kind: "narration" }));
  const over = checkWords(lines, { durationSec: 15 });
  assert.deepEqual(over.budget, { words: 42, limit: 20, durationSec: 15 });
  assert.ok(codes(over).includes("words-narration-over"));
  assert.ok(codes(checkWords([{ text: "one two three four five six seven eight nine ten", kind: "narration" }])).includes("words-line-long"));
  assert.ok(codes(checkWords([{ text: "这是一条超过十八个汉字长度的旁白句子用来测试预算", kind: "narration" }])).includes("words-line-long"));
  assert.ok(codes(checkWords([{ text: "Seven words on one card is too many", kind: "screen" }])).includes("words-card-long"));
  assert.ok(codes(checkWords([{ text: "Fresh bread daily", kind: "screen", atSec: 1, endSec: 1.2 }])).includes("words-card-short"));
  assert.deepEqual(codes(checkWords([{ text: "Fresh bread daily", kind: "screen", atSec: 1, endSec: 2.4 }])), []);
});

test("page copy comes from HTML without scripts or styles, and cards from layout samples", () => {
  const lines = htmlText("<html><head><style>.a{}</style><script>var x = '—';</script></head><body><h1>Bake &amp; share</h1><p>Open daily&nbsp;at 6</p><button>Order</button></body></html>");
  assert.deepEqual(lines, ["Bake & share", "Open daily at 6", "Order"]);
  const layout = { samples: [0, 0.2, 0.4, 0.6].map((atSec) => ({ atSec, runs: [{ id: "#title", text: "Fresh bread daily", opacity: 1, rects: [[100, 100, 300, 40]] }, ...(atSec >= 0.4 ? [{ id: "#ghost", text: "faint", opacity: 0.2, rects: [[0, 0, 10, 10]] }] : [])] })) };
  const cards = screenCards(layout);
  assert.deepEqual(cards.map((card) => [card.id, card.atSec, card.endSec]), [["#title", 0, 0.6]]);
});

test("the storyboard checks narration lines bound from a script", () => {
  const board = JSON.parse(fs.readFileSync(path.join(__dirname, "../skill/references/film-choreography/storyboard.example.json"), "utf8"));
  board.sound.cues.push({ id: "vo-01", atSec: 0.5, endSec: 2, kind: "voiceover", note: "Imagine a journey — unlocked." });
  const result = checkStoryboard(board);
  assert.ok(codes(result).includes("words-dash"));
  assert.ok(codes(result).includes("words-tell"));
  assert.equal(result.status, "failed");
  assert.equal(result.narrationBudget.limit, 16);
  board.sound.cues.at(-1).note = "narration phrase 1 of 3";
  assert.equal(codes(checkStoryboard(board)).some((code) => code.startsWith("words-")), false);
});

test("words check CLI exits 2 on a dash and reads HTML as copy", () => {
  fs.writeFileSync(path.join(root, "lines.txt"), "The kettle clicks off — at last.\n");
  const failed = spawnSync(process.execPath, [cli, "words", "check", "--root", root, "--input", "lines.txt", "--duration", "10", "--json"], { encoding: "utf8", windowsHide: true });
  assert.equal(failed.status, 2, failed.stderr);
  assert.equal(JSON.parse(failed.stdout).kind, "narration");
  fs.writeFileSync(path.join(root, "page.html"), "<h1>Bake bread</h1><p>Open at six.</p>");
  const page = spawnSync(process.execPath, [cli, "words", "check", "--root", root, "--input", "page.html", "--json"], { encoding: "utf8", windowsHide: true });
  assert.equal(page.status, 0, page.stderr);
  const result = JSON.parse(page.stdout);
  assert.equal(result.kind, "copy");
  assert.equal(result.lines, 2);
});

test("film spark deals full hands, repeats a day's deal for a seed and leaves out what was dealt", () => {
  const project = path.join(root, "spark");
  fs.mkdirSync(project);
  const first = dealSparks(project, { seed: "fixed" });
  assert.equal(first.hands.length, 3);
  for (const hand of first.hands) assert.deepEqual(Object.keys(hand), AXES);
  assert.deepEqual(dealSparks(project, { seed: "fixed", write: false }).hands.map((hand) => hand.place).length, 3);
  const second = dealSparks(project, { n: 4 });
  const firstPlaces = new Set(first.hands.map((hand) => hand.place));
  assert.equal(second.hands.some((hand) => firstPlaces.has(hand.place)), false);
  const history = JSON.parse(fs.readFileSync(path.join(project, "evidence", "sparks.json"), "utf8"));
  assert.equal(history.deals.length, 2);
  assert.throws(() => dealSparks(project, { n: 9 }), (error) => error.code === "OPTION_INVALID");
});
