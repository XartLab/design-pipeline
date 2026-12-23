"use strict";

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { lockedSource } = require("./helpers/locked-source.cjs");
const { STORED_NAME, upstreamFiles } = require("../skill/scripts/upstream-path.cjs");

const skillRoot = path.join(__dirname, "../skill");
const bundleRoot = path.join(skillRoot, "vendor/gemini-frontend-design");
const manifest = JSON.parse(fs.readFileSync(path.join(bundleRoot, "manifest.json"), "utf8"));
const read = (relative) => fs.readFileSync(path.join(skillRoot, relative), "utf8");

function collectFiles(root, relative = "") {
  return fs.readdirSync(path.join(root, relative), { withFileTypes: true }).flatMap((entry) => {
    const next = path.join(relative, entry.name);
    return entry.isDirectory() ? collectFiles(root, next) : [next];
  });
}

test("bundles the byte-preserved gemini-frontend-design skill the lock names", () => {
  const locked = lockedSource("gemini-frontend-design");
  assert.equal(locked.kind, "vendored");
  assert.equal(manifest.schema, "design-pipeline.gemini-frontend-design-source.v1");
  assert.deepEqual(manifest.source, {
    repository: locked.repo,
    revision: locked.revision,
    license: "Apache-2.0",
    reviewedAt: manifest.source.reviewedAt,
    scope: ["LICENSE", "skills/gemini-frontend-design/**"],
  });
  assert.equal(manifest.snapshot.treeSha256, locked.treeSha256);
  assert.deepEqual(manifest.skills, ["gemini-frontend-design"]);

  const sourceRoot = path.join(bundleRoot, manifest.snapshot.root);
  const stored = collectFiles(sourceRoot).map((relative) => relative.split(path.sep).join("/"));
  const mapped = upstreamFiles(stored);
  assert.deepEqual(mapped.stray, []);
  const records = mapped.files
    .map((upstream, index) => ({ upstream, stored: stored[index] }))
    .sort((a, b) => (a.upstream < b.upstream ? -1 : a.upstream > b.upstream ? 1 : 0))
    .map(({ upstream, stored: relative }) => `${upstream}\0${crypto.createHash("sha256").update(fs.readFileSync(path.join(sourceRoot, relative))).digest("hex")}\n`);
  assert.equal(records.length, manifest.snapshot.fileCount);
  assert.equal(crypto.createHash("sha256").update(records.join(""), "utf8").digest("hex"), manifest.snapshot.treeSha256);

  const entry = fs.readFileSync(path.join(sourceRoot, "skills/gemini-frontend-design", STORED_NAME), "utf8");
  assert.match(entry, /^name: gemini-frontend-design$/m);
  assert.match(entry, /^license: Apache-2.0$/m);
  assert.match(fs.readFileSync(path.join(sourceRoot, "LICENSE"), "utf8"), /Apache License\s+Version 2\.0/);

  const required = JSON.parse(read("references/package-resources.json")).required;
  for (const file of ["references/gemini-frontend-design.md", "vendor/gemini-frontend-design/manifest.json", ...stored.map((file) => `vendor/gemini-frontend-design/upstream/${file}`)]) {
    assert.ok(required.includes(file), `package-resources.json requires ${file}`);
  }
});

test("the guide maps every upstream rule and keeps the bans advisory", () => {
  const guide = read("references/gemini-frontend-design.md");
  assert.match(guide, /never fail a stage or gate on their\nown/);
  for (const heading of ["## 1. Decide the opening format first", "## 2. Hero spatial menu", "## 3. Typography defaults", "## 4. Rule map", "## 5. Pre-delivery pass"]) {
    assert.ok(guide.includes(heading), heading);
  }
  const rows = guide.slice(guide.indexOf("## 4. Rule map"), guide.indexOf("## 5.")).split("\n").filter((line) => line.startsWith("| ") && !line.startsWith("| Upstream") && !line.startsWith("| ---"));
  assert.ok(rows.length >= 25, `rule map has ${rows.length} rows`);
  for (const row of rows) assert.match(row, /\| (covered|default|advisory|not adopted) \|/, row);
  assert.match(guide, /cjk-typography\.md/);
  for (const link of guide.matchAll(/\]\(([a-z0-9-]+\.md)(?:#[^)]*)?\)/g)) {
    assert.ok(fs.existsSync(path.join(skillRoot, "references", link[1])), `broken link ${link[1]}`);
  }
});

test("routing, rubric calibration and the ablation layer reach the guide", () => {
  assert.match(read("references/capability-routing.md"), /\[Gemini frontend design\]\(gemini-frontend-design\.md\)/);

  const rubric = JSON.parse(read("references/anti-slop-rubric.json"));
  const source = rubric.sources.find((item) => item.id === "gemini-frontend-design");
  assert.equal(source.intakeState, "accepted-optional");
  const upstream = fs.readFileSync(path.join(bundleRoot, "upstream/skills/gemini-frontend-design", STORED_NAME));
  assert.equal(source.contentHash, crypto.createHash("sha256").update(upstream).digest("hex"), "the rubric source hash matches the vendored bytes");
  const advisory = rubric.rules.find((rule) => rule.id === "fashion-tell-advisory");
  assert.equal(advisory.severity, "preference");
  assert.ok(advisory.sourceIds.includes("gemini-frontend-design"));
  assert.match(advisory.principle, /dark slate with a neon purple glow/);
  for (const rule of rubric.rules.filter((item) => item.severity === "hard")) {
    assert.ok(!rule.sourceIds.includes("gemini-frontend-design"), `${rule.id} is not hardened from this source`);
  }

  const layers = JSON.parse(fs.readFileSync(path.join(__dirname, "../evals/ablation/layers.json"), "utf8")).layers;
  const layer = layers.find((item) => item.id === "gemini-frontend-design");
  assert.deepEqual(layer.remove, ["references/gemini-frontend-design.md", "vendor/gemini-frontend-design/"]);
});
