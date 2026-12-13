"use strict";

// Behavior changes need an OpenSpec change record. Replaces the AGENTS.md sentence that asked for it:
// blind runs without that sentence skipped the record in 6 of 6 tries, with it in 0 of 3.
// Usage: node scripts/check-change-record.cjs --base origin/main   (exit 2 = record missing)

const { spawnSync } = require("node:child_process");

const BEHAVIOR = /^skill\/(scripts\/|references\/|tools\/|SKILL\.md$)/;
const RECORD = /^openspec\/changes\/(?!archive\/)[^/]+\//;
const SOURCE_BUMP = "sources.lock.json";

function check(changed, deleted = []) {
  if (changed.includes(SOURCE_BUMP)) return { ok: true, reason: "upstream bump (sources.lock.json); the green QA run is its review" };
  const behavior = changed.filter((file) => BEHAVIOR.test(file));
  if (behavior.length === 0) return { ok: true, reason: "no skill behavior files changed" };
  if (changed.some((file) => RECORD.test(file) && !deleted.includes(file))) return { ok: true, reason: "an openspec/changes/<change-id>/ record is part of the diff" };
  return { ok: false, reason: `${behavior.length} skill file(s) changed (${behavior.slice(0, 3).join(", ")}) without an openspec/changes/<change-id>/ record: add proposal.md and tasks.md there (rules: openspec/config.yaml)` };
}

function main(argv) {
  const base = argv[argv.indexOf("--base") + 1];
  if (!base || argv.indexOf("--base") < 0) { console.error("usage: check-change-record.cjs --base <ref>"); return 1; }
  const diff = spawnSync("git", ["diff", "--name-status", `${base}...HEAD`], { encoding: "utf8" });
  if (diff.status !== 0) { console.error(diff.stderr || `git diff failed against ${base}`); return 1; }
  const entries = diff.stdout.split("\n").filter(Boolean).map((line) => line.split("\t"));
  const result = check(entries.map((entry) => entry[entry.length - 1]), entries.filter((entry) => entry[0] === "D").map((entry) => entry[1]));
  console.log(`${result.ok ? "OK" : "FAIL"} change record: ${result.reason}`);
  return result.ok ? 0 : 2;
}

if (require.main === module) process.exit(main(process.argv.slice(2)));
module.exports = { check };
