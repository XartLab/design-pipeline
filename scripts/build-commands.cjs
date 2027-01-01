#!/usr/bin/env node
"use strict";
// Generate the plugin commands and the section-addressable practice guide for both skills.
// --check exits 1 when a generated file is missing, stale or orphaned.
const fs = require("node:fs");
const path = require("node:path");

const { routeCommand } = require("../skill/scripts/job-route-core.cjs");
const { source } = require("../skill/vendor/emil-skills/manifest.json");
const interfaces = path.join(__dirname, "..", "skill", "vendor", "interface-discipline");
const dir = path.join(__dirname, "..", "skill", "commands");
const KIND = {
  computed: "Computed job: every result is measured; report the numbers.",
  judged: "Judged job: say which findings are judgment; nothing here is measured.",
  "computed+judged": "Report measured checks and judgment separately; a passing check is not visual acceptance.",
};

// Judged visual and interaction items meet the owner's taste rules before the owner (OpenSpec change
// taste-rules): commands that make, stress or review a surface; commands that only think, explain or finish judge no surface.
// An explicit list, since commands are grouped for the docs page by topic and a group does not say what a command does to a surface.
const TASTE_COMMANDS = new Set([
  "build", "motion", "template", "quiet", "choreograph", "gestures", "native-motion", "toast", "type", "color", "surfaces", "components",
  "craft", "polish", "forms", "prototype", "package", "lever", "swift", "states", "from-design", "layout",
  "break", "measure", "interrupt", "shift", "motion-perf", "touch", "mobile", "perf", "ship-check", "viewports",
  "review", "repair", "review-motion", "find-motion", "improve-motion", "lapse", "copy", "review-change",
]);
function tasteStep(c) {
  if (c.kind === "computed" || !TASTE_COMMANDS.has(c.name)) return [];
  return ["Owner taste: before the first step, run `designer-pipeline taste match --project-root <project> --command " + c.name + " [--component <name>] [--tag <tags>] --json`. " +
    "Start from what it returns and weigh it against what this work is for, as its instruction says; look at its samples. Before handing judged items to the owner, let a rule decide an item only when it is the same kind of thing for the same kind of use, and mark those `decided by <rule id>` (say `owner-edited rule` when it returns edited); hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`)."];
}

function procedure(c) {
  return [
    "Deliver: " + c.output,
    "",
    KIND[c.kind],
    "",
    ...tasteStep(c).flatMap(line => [line, ""]),
    "Steps:",
    "",
    ...c.steps.map((step, i) => (i + 1) + ". " + step),
  ];
}

function render(c, route) {
  const lines = [
    "---",
    "description: " + JSON.stringify(c.summary),
    ...(c.hint ? ["argument-hint: " + JSON.stringify(c.hint)] : []),
    "---",
    "",
    "<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->",
    "",
    c.summary,
    "",
    "Request: $ARGUMENTS",
    "",
  ];
  if (c.edit) {
    lines.push(
      "## Focused edit", "",
      "For a requested UI change, implement it in the project and test it in the caller. Keep active workflow decisions. " + c.edit,
      "A review alone stays read-only.", "",
      ...tasteStep(c).flatMap(line => [line, ""])
    );
    const topic = route.practices.find(item => item.basis === "public");
    if (topic) {
      lines.push(
        "For " + topic.id + ", use the matching original passage before choosing the implementation. " +
        "Follow practice.action when available, or open one heading in `<skill-root>/vendor/emil-skills/upstream/skills/" +
        topic.id + "/UPSTREAM-SKILL.md`. Read a local supplement only when it adds a project decision.", ""
      );
    }
    lines.push(
      "If the symptom needs a lookup, use `designer-pipeline route --commands --query \"/design-pipeline:" + c.name + " <request>\" --json`. " +
      "Read the indicated check only for the affected behavior. Report the change and the evidence available. For a requested audit, specification or broader deliverable use " +
      "`designer-pipeline skill --reference frontend-procedures --section " + c.name + "`."
    );
  } else {
    lines.push(...procedure(c));
  }
  lines.push("", "The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.");
  if (c.notes) lines.push("", `Note: ${c.notes}`);
  return lines.join("\n") + "\n";
}

function renderPractice(routes) {
  const labels = { public: "Public skill", bundled: "Bundled skill", inferred: "Inferred from a public title", local: "Local case", companion: "Vibe Design Tips, installed companion" };
  const lines = [
    "# Frontend capabilities", "",
    "<!-- Generated from command-routes.json by scripts/build-commands.cjs. -->", "",
    "Open one matching heading. Public entries lead to the bundled original, with separate Design Pipeline additions where relevant. Bundled entries name the original file to open. Inferred topics use public course titles and our own guidance. Companion entries hand over to one whole tip of the installed kubai-design-tips skill. Keep project conventions and the user’s scope. Read the linked check only if needed.", "",
  ];
  for (const { practices } of Object.values(routes)) {
    for (const item of practices) {
      lines.push("## " + item.id, "", "_" + labels[item.basis] + "_ · " + item.example, "");
      const source = "../vendor/emil-skills/upstream/skills/" + item.id + "/UPSTREAM-SKILL.md";
      if (item.basis === "public") {
        lines.push("[Original skill](" + source + ")", "");
        for (const part of item.sections || []) {
          lines.push("- [" + part.anchor + "](" + source + "#" + part.anchor + ")" +
            (part.local ? " · [Local judgment](design-engineering.md#" + part.local + ") · [Check](frontend-checks.md#" + part.local + ")" : ""));
        }
        if (item.sections) lines.push("");
      } else {
        lines.push(item.action, "");
      }
      if (item.local) lines.push("[Local judgment](design-engineering.md#" + item.local + ")", "");
      lines.push("[Focused check](frontend-checks.md#" + item.id + ")", "");
    }
  }
  return lines.join("\n");
}

function renderChecks(routes) {
  const lines = ["# Focused frontend checks", "", "<!-- Generated from command-routes.json by scripts/build-commands.cjs. -->", ""];
  for (const { practices } of Object.values(routes)) {
    for (const item of practices) {
      lines.push("## " + item.id, "", item.check, "");
      for (const part of item.sections || []) {
        if (part.local) lines.push("## " + part.local, "", part.check, "");
      }
    }
  }
  return lines.join("\n");
}

function renderProcedures(commands) {
  const lines = ["# Full frontend procedures", "", "<!-- Generated from commands.json by scripts/build-commands.cjs. -->", "",
    "Use one heading for a requested audit, specification or broader deliverable. Keep reviews read-only unless the user asks for edits.", ""];
  for (const c of commands.filter(c => c.edit)) lines.push("## " + c.name, "", ...procedure(c), "");
  return lines.join("\n");
}

function build(check) {
  const { commands } = JSON.parse(fs.readFileSync(path.join(dir, "commands.json"), "utf8"));
  const { routes } = JSON.parse(fs.readFileSync(path.join(dir, "command-routes.json"), "utf8"));
  const want = new Map(commands.filter((c) => c.status !== "planned").map((c) => [`${c.name}.md`, render(c, routes[c.name])]));
  want.set("../references/frontend-practice.md", renderPractice(routes));
  want.set("../references/frontend-checks.md", renderChecks(routes));
  want.set("../references/frontend-procedures.md", renderProcedures(commands));
  // The website uses the same requests the router checks, without shipping the gallery to agents.
  const examples = Object.fromEntries(commands.filter(c => c.status !== "planned").map(c => [
    c.name, routes[c.name].practices.map(({ id, example, basis }) => {
      const row = [id, example, basis];
      if (basis === "public") {
        const { practice } = routeCommand({ query: example, catalog: { commands, routes } });
        const anchor = practice?.action.match(/ --section ([a-z0-9-]+)$/)?.[1];
        if (practice?.id !== id || !anchor) throw new Error("No original heading for " + id + " example");
        row.push(anchor);
      }
      if (basis === "companion") row.push(routes[c.name].practices.find(item => item.id === id).tip);
      return row;
    }),
  ]));
  const bundle = JSON.parse(fs.readFileSync(path.join(interfaces, "manifest.json"), "utf8")).source;
  const bundled = new Set(fs.readdirSync(path.join(interfaces, "upstream", "skills")));
  const counterparts = Object.fromEntries(commands.filter(c => c.status !== "planned")
    .map(c => [c.name, (c.counterparts || []).filter(name => bundled.has(name))]).filter(([, names]) => names.length));
  want.set("../../docs/skills/requests.generated.js",
    "// Generated from commands.json and command-routes.json by scripts/build-commands.cjs.\n" +
    "const OriginalSkills = " + JSON.stringify(source.repository + "/blob/" + source.revision + "/skills/") + ";\n" +
    "const InterfaceSkills = " + JSON.stringify(bundle.repository + "/blob/" + bundle.revision + "/skills/") + ";\n" +
    "const InterfaceOriginals = " + JSON.stringify(counterparts) + ";\n" +
    "const CommandRequests = " + JSON.stringify(examples, null, 2) + ";\n");
  // The guide's comparisons call the same rule functions the audits use, so the browser gets the two
  // modules as they are, wrapped to resolve the one require between them.
  const rules = ["room-model", "rule-model"].map((name) => {
    const body = fs.readFileSync(path.join(dir, "../tools", name, name + ".cjs"), "utf8").replace(/\r\n/g, "\n");
    return `  load(${JSON.stringify(name)}, function (module, exports, require) {\n${body}\n  });\n`;
  });
  want.set("../../docs/skills/rules.generated.js",
    "// Generated from skill/tools/room-model and skill/tools/rule-model by scripts/build-commands.cjs.\n" +
    "const GuideRules = (() => {\n  const modules = {};\n" +
    "  const load = (name, body) => {\n    const module = { exports: {} };\n" +
    "    body(module, module.exports, (id) => modules[/([a-z-]+)\\.cjs$/.exec(id)[1]]);\n    modules[name] = module.exports;\n  };\n" +
    rules.join("") + "  return { ...modules[\"room-model\"], ...modules[\"rule-model\"] };\n})();\n");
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

module.exports = { TASTE_COMMANDS, build, render };
