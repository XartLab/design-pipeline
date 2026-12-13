"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { check } = require("../scripts/check-change-record.cjs");

test("skill behavior files without an OpenSpec record fail with the fix", () => {
  const result = check(["skill/scripts/cli-core.cjs", "tests/x.test.cjs"]);
  assert.equal(result.ok, false);
  assert.match(result.reason, /openspec\/changes\/<change-id>\//);
});

test("the same change with a record, docs-only changes and upstream bumps pass", () => {
  assert.equal(check(["skill/references/a.md", "openspec/changes/add-a/proposal.md"]).ok, true);
  assert.equal(check(["docs/features.md"]).ok, true);
  assert.equal(check(["skill/references/a.md", "sources.lock.json"]).ok, true);
});

test("a record under changes/archive does not count", () => {
  assert.equal(check(["skill/scripts/a.cjs", "openspec/changes/archive/2026-01-01-x/proposal.md"]).ok, false);
});

test("packaged tools and the skill entry count as behavior; a deleted record does not count", () => {
  assert.equal(check(["skill/tools/a/x.cjs"]).ok, false);
  assert.equal(check(["skill/SKILL.md"]).ok, false);
  assert.equal(check(["skill/scripts/a.cjs", "openspec/changes/x/proposal.md"], ["openspec/changes/x/proposal.md"]).ok, false);
});

test("internal moves preserve imports, package membership and behavior", () => {
  const { relocationOnly } = require("../scripts/check-change-record.cjs");
  const old = {
    "skill/scripts/a.cjs": 'module.exports = require("./b.cjs");',
    "skill/scripts/use.cjs": 'const a = require("./a.cjs");',
    "skill/references/package-resources.json": '["scripts/a.cjs"]',
  };
  const current = {
    "skill/scripts/nested/a.cjs": 'module.exports = require("../b.cjs");',
    "skill/scripts/use.cjs": 'const a = require("./nested/a.cjs");',
    "skill/references/package-resources.json": '["scripts/nested/a.cjs"]',
  };
  const entries = [["R090", "skill/scripts/a.cjs", "skill/scripts/nested/a.cjs"], ["M", "skill/scripts/use.cjs"], ["M", "skill/references/package-resources.json"]];
  const matches = () => relocationOnly(entries, file => old[file], file => current[file]);
  assert.equal(matches(), true);
  for (const file of Object.keys(current)) {
    const saved = current[file];
    current[file] += " extra";
    assert.equal(matches(), false, file);
    current[file] = saved;
  }
  current["skill/scripts/nested/a.cjs"] = old["skill/scripts/a.cjs"];
  assert.equal(matches(), false, "an unchanged relative import would load a different file");
  assert.equal(relocationOnly([["R100", "skill/scripts/designer-pipeline.cjs", "skill/scripts/new.cjs"]], () => "", () => ""), false);
});
