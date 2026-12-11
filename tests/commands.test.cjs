"use strict";
const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const { build } = require("../scripts/build-commands.cjs");

const dir = path.join(__dirname, "..", "skill", "commands");
const { commands } = JSON.parse(fs.readFileSync(path.join(dir, "commands.json"), "utf8"));

test("generated command files match commands.json", () => {
  assert.deepEqual(build(true), []);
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
