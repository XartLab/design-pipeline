"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const test = require("node:test");
const { lockedSource } = require("./helpers/locked-source.cjs");

const repoRoot = path.resolve(__dirname, "..");
const references = path.join(repoRoot, "skill", "references");
const read = (name) => fs.readFileSync(path.join(references, name), "utf8");
const rubricPath = path.join(references, "anti-slop-rubric.json");
const rubric = JSON.parse(fs.readFileSync(rubricPath, "utf8"));

test("the hallmark record is the locked adapted reference and maps all sixteen Floor items", () => {
  const locked = lockedSource("hallmark");
  assert.equal(locked.kind, "adapted-reference");
  assert.deepEqual(locked.documents, ["skill/references/hallmark.md"]);
  const guide = read("hallmark.md");
  assert.match(guide, new RegExp(`reviewedRevision: ${locked.revision}`));
  assert.match(guide, /useBoundary: reference-only/);
  const rows = [...guide.matchAll(/^\| (\d+) \|/gm)].map((match) => Number(match[1]));
  assert.deepEqual(rows, Array.from({ length: 16 }, (_, index) => index + 1));
  const required = JSON.parse(read("package-resources.json")).required;
  assert.ok(required.includes("references/hallmark.md"));
});

test("hallmark adds two hard rules and keeps its style reflexes advisory", () => {
  assert.ok(rubric.sources.some((source) => source.id === "hallmark"));
  for (const id of ["no-invented-proof", "redesign-keeps-wiring"]) {
    const rule = rubric.rules.find((item) => item.id === id);
    assert.ok(rule, id);
    assert.equal(rule.severity, "hard");
    assert.equal(rule.exceptionPolicy, "none");
    assert.deepEqual(rule.sourceIds, ["hallmark"]);
  }
  const fashion = rubric.rules.find((item) => item.id === "fashion-tell-advisory");
  assert.equal(fashion.severity, "preference");
  assert.ok(fashion.sourceIds.includes("hallmark"));
  assert.match(fashion.principle, /decorative status dots/);
  assert.match(fashion.principle, /purple-to-blue/);
  assert.equal(rubric.rules.filter((rule) => rule.sourceIds.includes("hallmark") && rule.severity === "hard").length, 2);
});

test("an invented proof blocks the review", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "design-pipeline-hallmark-"));
  try {
    const observations = rubric.rules.map((rule) => ({
      ruleId: rule.id,
      outcome: rule.id === "no-invented-proof" ? "fail" : rule.severity === "hard" ? "pass" : "accepted-context",
      evidence: [`Reviewed ${rule.id} against the implemented target.`],
      rationale: rule.severity === "hard" ? undefined : `For ${rule.id}: the choice is deliberate and grounded in the product brief.`,
    }));
    const evidence = path.join(root, "evidence.json");
    fs.writeFileSync(evidence, JSON.stringify({ schema: "design-pipeline.anti-slop-evidence.v1", target: { id: "invented-logos", surface: "marketing" }, observations }));
    const result = spawnSync(process.execPath, [path.join(repoRoot, "skill", "scripts", "evaluate-anti-slop.cjs"), "--root", root, "--rubric", rubricPath, "--evidence", evidence, "--json"], {
      cwd: root,
      encoding: "utf8",
      env: { ...process.env, DESIGN_PIPELINE_NOW: "2026-12-11T10:00:00.000Z" },
    });
    assert.equal(result.status, 0, result.stderr || result.stdout);
    const report = JSON.parse(result.stdout).report;
    assert.equal(report.status, "blocked");
    assert.deepEqual(report.findings.filter((finding) => finding.level === "blocker").map((finding) => finding.ruleId), ["no-invented-proof"]);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("the distilled methods land in the existing guides", () => {
  assert.match(read("direction-preview.md"), /mirror test: would a neighbouring brief/);
  assert.match(read("direction-preview.md"), /material inventory/);
  assert.match(read("direction-preview.md"), /what covering it breaks/);
  assert.match(read("craft-density-and-review-loop.md"), /build the first screen alone/);
  assert.match(read("craft-density-and-review-loop.md"), /composition compare\s+--source <preview\.png>/);
  assert.match(read("animation-thinking.md"), /Every layer on one beat/);
  assert.match(read("anti-slop-review.md"), /three consecutive changes/);
  assert.match(read("interface-defaults.md"), /minmax\(0, 1fr\)/);
});

test("the build guide sets no quota of details, looks outside and takes away", () => {
  const guide = read("craft-density-and-review-loop.md");
  assert.doesNotMatch(guide, /at least (?:three|four|five|\d+)\b/i);
  assert.match(guide, /in the world outside this\s+repository/);
  assert.match(guide, /\*\*Take away\.\*\*/);
});
