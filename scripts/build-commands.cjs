#!/usr/bin/env node
"use strict";
// Generates skill/commands/<name>.md (Claude Code plugin commands) from skill/commands/commands.json.
// --check exits 1 when a generated file is missing, stale or orphaned.
const fs = require("node:fs");
const path = require("node:path");

const dir = path.join(__dirname, "..", "skill", "commands");
const KIND = {
  computed: "Computed job: every result is measured; report the numbers.",
  judged: "Judged job: say which findings are judgment; nothing here is measured.",
  "computed+judged": "Report measured checks and judgment separately; a passing check is not visual acceptance.",
};

function render(c) {
  const lines = [
    "---",
    `description: ${JSON.stringify(c.summary)}`,
    ...(c.hint ? [`argument-hint: ${JSON.stringify(c.hint)}`] : []),
    "---",
    "",
    "<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->",
    "",
    c.summary,
    "",
    "Request: $ARGUMENTS",
    "",
    `Deliver: ${c.output}`,
    "",
    KIND[c.kind],
    "",
    "Steps:",
    "",
    ...c.steps.map((s, i) => `${i + 1}. ${s}`),
    "",
    "The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.",
  ];
  if (c.notes) lines.push("", `Note: ${c.notes}`);
  return `${lines.join("\n")}\n`;
}

function build(check) {
  const { commands } = JSON.parse(fs.readFileSync(path.join(dir, "commands.json"), "utf8"));
  const want = new Map(commands.filter((c) => c.status !== "planned").map((c) => [`${c.name}.md`, render(c)]));
  const problems = [];
  for (const [file, text] of want) {
    const target = path.join(dir, file);
    const have = fs.existsSync(target) ? fs.readFileSync(target, "utf8") : null;
    if (have === text) continue;
    if (check) problems.push(`${have === null ? "missing" : "stale"}: skill/commands/${file}`);
    else fs.writeFileSync(target, text);
  }
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".md") && !want.has(f))) {
    if (check) problems.push(`orphaned: skill/commands/${file}`);
    else fs.rmSync(path.join(dir, file));
  }
  return problems;
}

if (require.main === module) {
  const check = process.argv.includes("--check");
  const problems = build(check);
  for (const p of problems) console.error(p);
  process.exitCode = problems.length ? 1 : 0;
}

module.exports = { build, render };
