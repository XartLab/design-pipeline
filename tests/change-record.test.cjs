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
