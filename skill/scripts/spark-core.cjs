"use strict";

// `film spark`: deal fresh springboards before proposing ideas. Each hand takes one entry per axis
// (place, form, medium, constraint, sound) from references/sparks.json, seeded by the project and
// the date so the same day deals the same hands, and leaves out what this project was already
// dealt (evidence/sparks.json). The owner's idea always decides; a hand is crossed with it, not
// put in its place.

const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { fail, readJson } = require("./contract-utils.cjs");

const SCOPE = "film spark";
const BANK = path.join(__dirname, "../references/sparks.json");
const AXES = ["place", "form", "medium", "constraint", "sound"];
const HISTORY = path.join("evidence", "sparks.json");

// Deterministic shuffle from a string seed (sha256 counter stream).
function shuffled(list, seed) {
  const order = list.map((value, index) => {
    const hash = crypto.createHash("sha256").update(`${seed}:${index}:${value}`).digest();
    return { value, key: hash.readUInt32BE(0) };
  });
  return order.sort((a, b) => a.key - b.key).map((entry) => entry.value);
}

function dealSparks(projectDir, options = {}) {
  const root = path.resolve(projectDir);
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) fail(SCOPE, `project directory not found: ${root}`, { code: "INPUT_MISSING" });
  const n = options.n === undefined ? 3 : Number(options.n);
  if (!Number.isInteger(n) || n < 1 || n > 6) fail(SCOPE, "--n must be a whole number from 1 to 6", { code: "OPTION_INVALID" });
  const bank = readJson(BANK, SCOPE);
  const historyFile = path.join(root, HISTORY);
  const history = fs.existsSync(historyFile) ? readJson(historyFile, SCOPE) : { schema: "design-pipeline.spark-history.v1", deals: [] };
  const used = new Set(history.deals.flatMap((deal) => deal.hands.flatMap((hand) => AXES.map((axis) => `${axis}:${hand[axis]}`))));
  const date = options.date || new Date().toISOString().slice(0, 10);
  const seed = options.seed || `${path.basename(root)}:${date}:${history.deals.length}`;
  const columns = Object.fromEntries(AXES.map((axis) => {
    const fresh = bank[axis].filter((value) => !used.has(`${axis}:${value}`));
    // A spent axis starts over rather than stop dealing.
    return [axis, shuffled(fresh.length >= n ? fresh : bank[axis], `${seed}:${axis}`)];
  }));
  const hands = Array.from({ length: n }, (_, index) => Object.fromEntries(AXES.map((axis) => [axis, columns[axis][index]])));
  const deal = { at: new Date().toISOString(), seed, hands };
  if (options.write !== false) {
    fs.mkdirSync(path.dirname(historyFile), { recursive: true });
    fs.writeFileSync(historyFile, `${JSON.stringify({ ...history, deals: [...history.deals, deal] }, null, 2)}\n`);
  }
  return {
    status: "dealt",
    seed,
    hands,
    history: HISTORY,
    next: "Cross each hand with the owner's idea: one interpretation per hand, each saying what it does that the predicted films do not (references/words-and-ideas.md#ideas). Drop a hand that does not serve the brief and say why; the owner's answer decides.",
  };
}

module.exports = { AXES, dealSparks };
