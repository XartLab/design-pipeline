#!/usr/bin/env node
"use strict";
// Generate the plugin commands and the section-addressable practice guide for both skills.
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
    ...(c.edit ? [
      "## Focused edit",
      "",
      "For a requested local UI change, implement it in the project and test it in the caller. Keep active workflow decisions. " + c.edit,
      "Report the change and what you verified, then stop. Use the full procedure below for a requested audit, specification or broader deliverable. A review alone stays read-only.",
      "",
      "## Full procedure",
      "",
    ] : []),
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
    "# Frontend capabilities",
    "",
    "<!-- Generated from command-routes.json by scripts/build-commands.cjs. -->",
    "",
    "Use one matching heading. Each entry describes how Design Pipeline handles one frontend change. Public topics have a bundled original in [Emil's skills](https://github.com/emilkowalski/skills). Inferred topics use names visible on the [course page](https://aiforui.dev/). Local cases belong to this project. Keep the current task and project conventions in charge.",
    "",
  ];
  for (const route of Object.values(routes)) {
    for (const item of route.practices || []) {
      lines.push(`## ${item.id}`, "", `_${labels[item.basis]}_ · ${item.example}`, "", item.action, "", `**Check** — ${item.check}`, "");
    }
  }
  return lines.join("\n");
}

function build(check) {
  const { commands } = JSON.parse(fs.readFileSync(path.join(dir, "commands.json"), "utf8"));
  const { routes } = JSON.parse(fs.readFileSync(path.join(dir, "command-routes.json"), "utf8"));
  const want = new Map(commands.filter((c) => c.status !== "planned").map((c) => [`${c.name}.md`, render(c)]));
  want.set("../references/frontend-practice.md", renderPractice(routes));
  // The website uses the same requests the router checks, without shipping the gallery to agents.
  const examples = Object.fromEntries(commands.filter(c => c.status !== "planned").map(c => [
    c.name, routes[c.name].practices.map(({ id, example }) => [id, example]),
  ]));
  want.set("../../docs/skills/requests.generated.js",
    "// Generated from command-routes.json by scripts/build-commands.cjs.\n" +
    "const CommandRequests = " + JSON.stringify(examples, null, 2) + ";\n");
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

module.exports = { build, render };
