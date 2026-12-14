#!/usr/bin/env node
"use strict";
// Generate plugin commands, the shared practice reference and the offline guide's search data.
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

function renderPractice(routes) {
  const labels = { public: "Public skill", inferred: "Inferred from a public title", local: "Local case" };
  const lines = [
    "# Frontend practice",
    "",
    "<!-- Generated from command-routes.json by scripts/build-commands.cjs. -->",
    "",
    "Use one matching heading. Each exercise is Design Pipeline's own interpretation. Public topics have a bundled original in [Emil's skills](https://github.com/emilkowalski/skills). Inferred topics use names visible on the [course page](https://aiforui.dev/). Local cases belong to this project. Keep the current task and project conventions in charge.",
    "",
  ];
  for (const route of Object.values(routes)) {
    for (const item of route.practices || []) {
      lines.push(`## ${item.id}`, "", `_${labels[item.basis]}_ · ${item.example}`, "", item.action, "", `**Check** — ${item.check}`, "");
    }
  }
  return lines.join("\n");
}

function renderGuide(html, routes, copy) {
  // Leave the hand-written guide untouched outside this JSON block. It must also work on file://.
  const marker = /(<script type="application\/json" id="practice-data">)[\s\S]*?(<\/script>)/g;
  if ([...html.matchAll(marker)].length !== 1) throw new Error("Expected one practice-data block in the skills guide");
  const remaining = new Set(Object.keys(copy));
  const records = [];
  for (const [command, route] of Object.entries(routes)) {
    for (const { id, basis, example, cues } of route.practices || []) {
      const row = copy[id];
      if (!remaining.delete(id) || !Array.isArray(row) || row.length !== 3 || !row.every(s => typeof s === "string" && s.trim())) {
        throw new Error(`Expected one title, action and check for ${id} in practice.zh.json`);
      }
      const [title, action, check] = row;
      records.push(JSON.stringify({ id, command, basis, example, cues, title, action, check }).replaceAll("<", "\\u003c"));
    }
  }
  if (remaining.size) throw new Error(`Orphaned practice.zh.json entries: ${[...remaining].join(", ")}`);
  return html.replace(marker, (_, start, end) => `${start}\n[\n${records.join(",\n")}\n]\n${end}`);
}

function build(check) {
  const { commands } = JSON.parse(fs.readFileSync(path.join(dir, "commands.json"), "utf8"));
  const { routes } = JSON.parse(fs.readFileSync(path.join(dir, "command-routes.json"), "utf8"));
  const want = new Map(commands.filter((c) => c.status !== "planned").map((c) => [`${c.name}.md`, render(c)]));
  want.set("../references/frontend-practice.md", renderPractice(routes));
  const guide = "../../docs/skills/index.html";
  want.set(guide, renderGuide(fs.readFileSync(path.join(dir, guide), "utf8"), routes,
    JSON.parse(fs.readFileSync(path.join(dir, "../../docs/skills/practice.zh.json"), "utf8"))));
  const problems = [];
  for (const [file, text] of want) {
    const target = path.join(dir, file);
    const have = fs.existsSync(target) ? fs.readFileSync(target, "utf8") : null;
    if (have === text) continue;
    if (check) problems.push(`${have === null ? "missing" : "stale"}: ${path.posix.join("skill/commands", file)}`);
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

module.exports = { build, render, renderGuide };
