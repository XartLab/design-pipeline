"use strict";
const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const { build } = require("../scripts/build-commands.cjs");

const dir = path.join(__dirname, "..", "skill", "commands");
const { commands, parity } = JSON.parse(fs.readFileSync(path.join(dir, "commands.json"), "utf8"));

test("generated command files match commands.json", () => {
  assert.deepEqual(build(true), []);
});

test("focused edits keep the caller check separate from an explicitly requested full procedure", () => {
  for (const command of commands) {
    if (command.status === "planned") continue;
    const text = fs.readFileSync(path.join(dir, command.name + ".md"), "utf8");
    if (!command.edit) {
      assert.ok(!text.includes("## Focused edit"), command.name);
      continue;
    }
    const { readSection } = require("../skill/scripts/guide-core.cjs");
    const { markdown: full } = readSection(undefined, { reference: "frontend-procedures", section: command.name });
    assert.ok(text.includes(command.edit) && text.includes("test it in the caller"), command.name);
    assert.ok(text.includes("review alone stays read-only"), command.name);
    assert.ok(text.includes("--reference frontend-procedures --section " + command.name));
    assert.equal(text.includes(command.output), false);
    assert.equal(command.steps.some(step => text.includes(step)), false, command.name);
    assert.ok(full.includes(command.output) && command.steps.every(step => full.includes(step)), command.name);
  }
});

test("every command has a unique kebab-case name, a summary, an output and a kind; built ones have steps", () => {
  const names = new Set();
  for (const c of commands) {
    assert.match(c.name, /^[a-z]+(-[a-z]+)*$/);
    assert.ok(!names.has(c.name), `duplicate ${c.name}`);
    names.add(c.name);
    assert.ok(c.summary && c.output, c.name);
    assert.ok(["computed", "judged", "computed+judged"].includes(c.kind), c.name);
    if (c.status !== "planned") assert.ok(Array.isArray(c.steps) && c.steps.length > 0, c.name);
  }
});

test("steps name only references that exist", () => {
  const refs = new Set(fs.readdirSync(path.join(__dirname, "..", "skill", "references")).map((f) => f.replace(/\.md$/, "")));
  for (const c of commands) for (const s of c.steps || []) for (const m of s.matchAll(/--reference ([\w-]+)/g)) assert.ok(refs.has(m[1]), `${c.name}: ${m[1]}`);
});

test("every skill of the parity source has exactly one counterpart here or a named home elsewhere", () => {
  const owners = new Map();
  for (const c of commands) for (const skill of c.counterparts || []) {
    assert.ok(parity.skills.includes(skill), `${c.name}: ${skill} is not in parity.skills`);
    assert.ok(!owners.has(skill), `${skill} is claimed by ${owners.get(skill)} and ${c.name}`);
    owners.set(skill, c.name);
  }
  const missing = parity.skills.filter((skill) => !owners.has(skill) && !parity.elsewhere[skill]);
  assert.deepEqual(missing, [], "skills without a counterpart");
  assert.equal(new Set(parity.skills).size, parity.skills.length);
});

test("a built counterpart says what it delivers and how it was proven", () => {
  for (const c of commands.filter((item) => item.status !== "planned")) {
    assert.notEqual(c.output, "TBD", c.name);
    assert.ok(typeof c.ablation === "string" && c.ablation.length > 0, `${c.name} records its ablation, "not yet" included`);
  }
});

test("a guide is read by its headings: every --reference in a step lists or reads a section", () => {
  for (const c of commands) for (const step of c.steps || []) for (const span of step.match(/`[^`]*--reference [^`]*`/g) || []) {
    assert.match(span, /--list|--section/, `${c.name}: ${span} needs --list or --section (the CLI rejects a bare --reference)`);
  }
});

test("every section a step names exists in its guide", () => {
  const { readSection } = require("../skill/scripts/guide-core.cjs");
  for (const c of commands) for (const step of c.steps || []) for (const [, reference, section] of step.matchAll(/--reference ([\w/-]+) --section ([\w-]+)/g)) {
    assert.doesNotThrow(() => assert.ok(readSection(undefined, { reference, section }).markdown), `${c.name}: fix the heading slug, list them with \`designer-pipeline skill --reference ${reference} --list\` (${section})`);
  }
});

test("a command whose counterpart is one of Emil Kowalski's public skills names that skill as its taste reference", () => {
  const bundled = new Set(JSON.parse(fs.readFileSync(path.join(__dirname, "../skill/vendor/emil-skills/manifest.json"), "utf8")).skills.map((skill) => skill.name));
  for (const c of commands.filter((item) => item.status !== "planned")) for (const skill of (c.counterparts || []).filter((name) => bundled.has(name))) {
    assert.ok(c.steps.some((step) => step.includes(`vendor/emil-skills/upstream/skills/${skill}/UPSTREAM-SKILL.md`)), `${c.name} does not read ${skill}`);
  }
});

test("every skill in the vendored emil-skills bundle is in the parity list", () => {
  const bundled = JSON.parse(fs.readFileSync(path.join(__dirname, "../skill/vendor/emil-skills/manifest.json"), "utf8")).skills.map((skill) => skill.name);
  assert.deepEqual(bundled.filter((name) => !parity.skills.includes(name)), [], "a skill upstream added needs a counterpart");
});

const interfaceSkills = fs.readdirSync(path.join(__dirname, "../skill/vendor/interface-discipline/upstream/skills"));

test("every skill in the interface-discipline bundle is in the parity list; add a counterpart command or a parity.elsewhere reason", () => {
  assert.deepEqual(interfaceSkills.filter((name) => !parity.skills.includes(name)), [], "a skill upstream added needs a counterpart in commands.json");
  for (const [skill, reason] of Object.entries(parity.elsewhere)) {
    assert.ok(parity.skills.includes(skill) && reason.length > 40, `${skill} needs a reason`);
    assert.ok(!commands.some((c) => (c.counterparts || []).includes(skill)), `${skill} has both a command and a reason`);
  }
});

test("a command whose counterpart is a bundled interface skill names that original in its steps", () => {
  const bundled = new Set(interfaceSkills);
  for (const c of commands.filter((item) => item.status !== "planned")) for (const skill of (c.counterparts || []).filter((name) => bundled.has(name))) {
    const file = `vendor/interface-discipline/upstream/skills/${skill}/UPSTREAM-SKILL.md`;
    assert.ok(fs.existsSync(path.join(__dirname, "../skill", file)), file);
    assert.ok(c.steps.some((step) => step.includes(file)), `${c.name} does not read ${skill}`);
  }
});

test("every command has a group, and the docs page lists each command in that same group", () => {
  const page = fs.readFileSync(path.join(__dirname, "..", "docs", "skills", "commands.js"), "utf8");
  const listed = new Map();
  let group = null;
  for (const m of page.matchAll(/\{ label: "([^"]+)", intro|\{ name: "([a-z-]+)", title/g)) {
    if (m[1]) group = m[1];
    else { assert.ok(!listed.has(m[2]), `${m[2]} is listed twice on the docs page`); listed.set(m[2], group); }
  }
  for (const c of commands) {
    assert.ok(c.group, `${c.name} has no group`);
    assert.equal(listed.get(c.name), c.group, `${c.name}: docs page group differs from commands.json`);
  }
  assert.deepEqual([...listed.keys()].filter((name) => !commands.some((c) => c.name === name)), [], "docs page lists a command that does not exist");
});

test("break chooses its scenarios before the stress run, and prototype states one axis rule per kind of version", () => {
  const steps = (name) => commands.find((c) => c.name === name).steps;
  const at = (list, text) => list.findIndex((step) => step.includes(text));
  const stress = steps("break");
  assert.ok(at(stress, "skills/break/scenarios.md") >= 0);
  assert.ok(at(stress, "skills/break/scenarios.md") < at(stress, "--stress"), "scenarios are chosen before rendering");
  const axes = steps("prototype")[at(steps("prototype"), "--section versions")];
  assert.match(axes, /Versions of one component take one primary axis/);
  assert.match(axes, /whole screen differ on at least two real axes/);
  assert.match(axes, /its version count and axis count are for whole-direction previews/);
});
