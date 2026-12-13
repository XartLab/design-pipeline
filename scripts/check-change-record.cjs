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

const path = require("node:path").posix;

// Accept only internal relocations whose old text predicts the entire new text.
// Imports must keep pointing to the same module. No PR label or manual waiver.
function relocationOnly(entries, before, after) {
  const moves = new Map();
  const script = /^skill\/scripts\/[\w/-]+\.cjs$/;
  for (const [status, from, to] of entries) {
    if (!status.startsWith("R")) continue;
    if (!script.test(from) || !script.test(to) || from.endsWith("/designer-pipeline.cjs")) return false;
    moves.set(from, to);
  }
  if (!moves.size) return false;
  for (const [status, from, to = from] of entries) {
    if (!BEHAVIOR.test(from) && !BEHAVIOR.test(to)) continue;
    if (status !== "M" && !moves.has(from)) return false;
    let expected = before(from);
    if (typeof expected !== "string") return false;
    if (script.test(from)) {
      if (from !== to && /__dirname|__filename|import\s*\(|require\.resolve/.test(expected)) return false;
      expected = expected.replace(/require\((["'])(\.\.?\/[^"']+\.cjs)\1\)/g, (_, quote, rel) => {
        const target = path.join(path.dirname(from), rel);
        const next = path.relative(path.dirname(to), moves.get(target) || target);
        return "require(" + quote + (next.startsWith(".") ? next : "./" + next) + quote + ")";
      });
      for (const [src, dst] of moves) {
        expected = expected.replace(/^\s*\/\/.*$/gm, line => line.replaceAll(path.basename(src), path.relative(path.dirname(to), dst)));
      }
    } else if (/^skill\/references\/(?:.*\.md|package-resources\.json)$/.test(from)) {
      for (const [src, dst] of moves) expected = expected.replaceAll(src.slice(6), dst.slice(6));
    } else return false;
    if (expected !== after(to)) return false;
  }
  return true;
}

function gitText(...args) {
  const result = spawnSync("git", args, { encoding: "utf8", maxBuffer: 8 * 1024 * 1024 });
  return result.status === 0 ? result.stdout : null;
}


function main(argv) {
  const base = argv[argv.indexOf("--base") + 1];
  if (!base || argv.indexOf("--base") < 0) { console.error("usage: check-change-record.cjs --base <ref>"); return 1; }
  const diff = spawnSync("git", ["diff", "--find-renames", "--name-status", `${base}...HEAD`], { encoding: "utf8" });
  if (diff.status !== 0) { console.error(diff.stderr || `git diff failed against ${base}`); return 1; }
  const entries = diff.stdout.split("\n").filter(Boolean).map((line) => line.split("\t"));
  let result = check(entries.map((entry) => entry[entry.length - 1]), entries.filter((entry) => entry[0] === "D").map((entry) => entry[1]));
  if (!result.ok && entries.some(([status]) => status.startsWith("R"))) {
    const common = gitText("merge-base", base, "HEAD")?.trim();
    if (common && relocationOnly(entries, file => gitText("show", common + ":" + file), file => gitText("show", "HEAD:" + file))) {
      result = { ok: true, reason: "internal module relocation with verified path changes only" };
    }
  }
  console.log(`${result.ok ? "OK" : "FAIL"} change record: ${result.reason}`);
  return result.ok ? 0 : 2;
}

if (require.main === module) process.exit(main(process.argv.slice(2)));
module.exports = { check, relocationOnly };
