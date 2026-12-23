"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const test = require("node:test");
const { readLock } = require("../scripts/sources-lock.cjs");

const repoRoot = path.resolve(__dirname, "..");
const registryPath = path.join(repoRoot, "skill", "references", "companion-capabilities.json");
const auditScript = path.join(repoRoot, "skill", "scripts", "audit-capabilities.cjs");
const sourceRefs = {
  "skill/references/ux-research-methods.md": {
    sourceId: "awesome-ux-research-methods",
    revision: "4e5d0925e1a0d34894734611b225205aa10e5a2f",
    contentHash: "396572fd3133134972196037484def6b553fa28a2b69a7aba2f3aceeaf1cf711",
    license: "unverified",
    reviewedAt: "2026-08-26T00:00:00.000Z",
  },
  "skill/references/ai-interaction-patterns.md": {
    sourceId: "awesome-ux-ai-interaction",
    revision: "4e5d0925e1a0d34894734611b225205aa10e5a2f",
    contentHash: "a9733a2e6b2f1dd11fa00216ebd2e5e66cced4c98d9dcb980c6ceb778bb93808",
    license: "unverified",
    reviewedAt: "2026-08-26T00:00:00.000Z",
  },
  "skill/references/animation-opportunity-and-review.md": {
    sourceId: "emilkowalski-animation-review",
    revision: "82d613b20ae1ef6e8c1951232d8f8edabf784f95",
    contentHash: "bf5dc19b3b9f3f8af33fe489c09985ff837cfe90d6998b7d581a86ad4bad04ac",
    license: "MIT",
    reviewedAt: "2026-08-26T00:00:00.000Z",
    sourceFiles: [
      "skills/improve-animations/SKILL.md",
      "skills/find-animation-opportunities/SKILL.md",
      "skills/animation-vocabulary/SKILL.md",
      "skills/review-animations/SKILL.md",
    ],
  },
  "skill/references/react-doctor.md": {
    sourceId: "millionco-react-doctor",
    revision: "6477745de287cea9bae6aecf6d8847d280ba5ee3",
    contentHash: "c236df922b03490e8808b06bb52f4cbbe55eed542b67f3667f042e66a7f24332",
    license: "LicenseRef-Million-Modified-MIT",
    reviewedAt: "2026-10-13T00:00:00.000Z",
    sourceFiles: ["skills/react-doctor/SKILL.md", "skills/react-doctor/references/explain.md"],
  },
  "skill/references/web-interface-guidelines.md": {
    sourceId: "web-interface-guidelines",
    revision: "434b7f91364665f2f733b310ec54809bf8f37937",
    contentHash: "af6d9829e75ca2d5ed28cc2ded53b81a321bfc905f36302c795c0bbcbf509238",
    license: "MIT",
    reviewedAt: "2026-11-11T00:00:00.000Z",
    sourceFiles: ["command.md", "README.md"],
  },
  "skill/references/ibelick-ui-skills.md": {
    sourceId: "ibelick-ui-skills-rules",
    revision: "9cbc21ecaadc099e4ba6478b051b615cbe9d066a",
    contentHash: "d74377eed8c3234594d7236d216aeba4f7bb01dcbdd22139f2b69d094b5578bb",
    license: "MIT",
    reviewedAt: "2026-11-11T00:00:00.000Z",
    sourceFiles: ["skills/baseline-ui/SKILL.md", "skills/fixing-metadata/SKILL.md", "skills/fixing-motion-performance/SKILL.md"],
  },
  "skill/references/animate-ui.md": {
    sourceId: "animate-ui",
    revision: "6659948381592860f8ae780e4cc009b0df6424f2",
    contentHash: "2e08566e6e50483f5a59ecdf9885679cbad922c3c686ce3fe079aca0d77d9df4",
    license: "LicenseRef-MIT-Commons-Clause",
    reviewedAt: "2026-11-12T00:00:00.000Z",
    sourceFiles: ["skills/animate-ui/SKILL.md", "skills/animate-ui/references/catalog.md", "skills/animate-ui/references/vue.md", "skills/animate-ui/references/migrate.md", "skills/animate-ui/references/review.md", "LICENSE.md"],
  },
  "skill/references/industrial-document-sheets.md": {
    sourceId: "arknights-printer",
    revision: "20336d598f4848a257ce36002f339655c8655351",
    contentHash: "e4ed7106ca0c081e6029c8b21806b21853a43b2eb8cb2c24ffd1dc4f18d8dcb3",
    license: "MIT",
    reviewedAt: "2026-11-12T00:00:00.000Z",
    sourceFiles: [
      "arknights-printer/SKILL.md",
      "arknights-printer/references/techniques.md",
      "arknights-printer/references/parameters.md",
      "arknights-printer/references/outputs.md",
      "arknights-printer/references/cjk-typography.md",
      "arknights-printer/scripts/render_check.py",
      "LICENSE",
    ],
  },
  "skill/references/tactile-product-ui.md": {
    sourceId: "tactile-design",
    revision: "30495a2db7cb59a72bacea106118ffeab7af00d9",
    contentHash: "155cc17823beda7a87d9f2b69197ba13d19dc78888fee5b7d25f9de9b4563fb6",
    license: "MIT",
    reviewedAt: "2026-11-12T00:00:00.000Z",
    sourceFiles: [
      "skills/tactile-design/SKILL.md",
      "skills/tactile-design/references/tokens.md",
      "skills/tactile-design/references/buttons-and-controls.md",
      "skills/tactile-design/references/surfaces-and-layering.md",
      "skills/tactile-design/references/layout-and-hierarchy.md",
      "skills/tactile-design/references/motion.md",
      "skills/tactile-design/references/mobile.md",
      "skills/tactile-design/references/decisions.md",
      "LICENSE",
    ],
  },
};
const motionProfileSourceFiles = [
  "skills/improve-animations/SKILL.md",
  "skills/find-animation-opportunities/SKILL.md",
  "skills/animation-vocabulary/SKILL.md",
  "skills/review-animations/SKILL.md",
];
const auditedProfiles = {
  "ux-research-method-reference": "awesome-ux-research-methods",
  "ai-interaction-pattern-reference": "awesome-ux-ai-interaction",
  "animation-opportunity-reference": "emilkowalski-animation-review",
  "motion-accessibility-review": "motion-review-skill-contracts",
  "ui-ux-pro-max-companion": "ui-ux-pro-max",
};

function read(relativePath) {
  return fs.readFileSync(path.join(repoRoot, relativePath), "utf8");
}

function frontmatter(relativePath) {
  const content = read(relativePath);
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  assert.ok(match, `${relativePath} must start with YAML frontmatter`);
  const values = Object.fromEntries(
    [...match[1].matchAll(/^  ([A-Za-z][A-Za-z0-9]*):\s*(.+)$/gm)].map(([, key, value]) => [
      key,
      value.replace(/^['"]|['"]$/g, ""),
    ]),
  );
  return values;
}

function writeJson(root, name, value) {
  const target = path.join(root, name);
  fs.writeFileSync(target, `${JSON.stringify(value, null, 2)}\n`);
  return target;
}

function runAudit(root, sourceEvidence) {
  return spawnSync(
    process.execPath,
    [
      auditScript,
      "--root",
      root,
      "--registry",
      registryPath,
      "--source-evidence",
      writeJson(root, "source-evidence.json", sourceEvidence),
      "--json",
    ],
    {
      cwd: root,
      encoding: "utf8",
      env: { ...process.env, DESIGN_PIPELINE_NOW: "2026-08-26T00:00:00.000Z" },
    },
  );
}

test("reference files carry one fixed source evidence shape", () => {
  for (const [relativePath, expected] of Object.entries(sourceRefs)) {
    const metadata = frontmatter(relativePath);
    assert.equal(metadata.id, expected.sourceId);
    assert.equal(metadata.kind, "github");
    assert.equal(metadata.reviewedRevision, expected.revision);
    assert.equal(metadata.reviewedContentHash, expected.contentHash);
    // sources:update moves reviewedAt whenever it confirms the locked revision is still upstream HEAD.
    assert.match(metadata.reviewedAt, /^\d{4}-\d{2}-\d{2}T00:00:00\.000Z$/);
    assert.ok(metadata.reviewedAt >= expected.reviewedAt, relativePath);
    assert.equal(metadata.license, expected.license);
    assert.match(metadata.contentHashScope, /sourceFiles|single-source/i);
    if (expected.sourceFiles) {
      assert.deepEqual(metadata.sourceFiles.split(", "), expected.sourceFiles);
    }
    assert.match(metadata.useBoundary, /reference-only/i);
    assert.match(read(relativePath), /do not (?:install|execute|copy|import)/i);
  }
});

test("React Doctor stays a pinned reference-only record outside the package", () => {
  const metadata = frontmatter("skill/references/react-doctor.md");
  assert.equal(metadata.url, `https://github.com/millionco/react-doctor/tree/${metadata.reviewedRevision}`);
  assert.equal(metadata.freshnessDays, "365");
  assert.match(metadata.useBoundary, /^reference-only;/);
  assert.notEqual(metadata.license, "MIT");
  assert.equal(fs.existsSync(path.join(repoRoot, "skill", "vendor", "react-doctor")), false);
  const resources = JSON.parse(read("skill/references/package-resources.json"));
  assert.equal(resources.required.some((file) => /react-doctor\//.test(file)), false);
  assert.doesNotMatch(read("skill/references/react-doctor.md"), /react\.doctor\/prompts/);
});

test("tracked companion sources expose the same baseline metadata", () => {
  const registry = JSON.parse(read("skill/references/companion-capabilities.json"));
  for (const [profileId, sourceId] of Object.entries(auditedProfiles)) {
    const profile = registry.profiles.find((item) => item.id === profileId);
    assert.ok(profile, `missing profile ${profileId}`);
    assert.equal(profile.sourceMeta.id, sourceId);
    assert.match(profile.sourceMeta.reviewedRevision, /^[0-9a-f]{40}$/);
    assert.match(profile.sourceMeta.reviewedAt, /^\d{4}-\d{2}-\d{2}T00:00:00\.000Z$/);
    assert.ok(profile.sourceMeta.reviewedAt >= "2026-08-26T00:00:00.000Z", profileId);
    assert.ok(profile.sourceMeta.license);
    const expected = Object.values(sourceRefs).find(
      (reference) => reference.sourceId === sourceId,
    );
    const expectedSourceFiles =
      expected?.sourceFiles ??
      (sourceId === "motion-review-skill-contracts" ? motionProfileSourceFiles : undefined);
    if (expectedSourceFiles) {
      assert.equal(
        profile.sourceMeta.contentHashScope,
        "ordered UTF-8 sourceFiles with path-and-newline separators",
      );
      assert.deepEqual(profile.sourceMeta.sourceFiles, expectedSourceFiles);
    }
    assert.match(profile.sourceMeta.useBoundary, /companion|reference-only/i);
  }
});

test("the existing audit reports current, drifted, and missing evidence deterministically", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "design-pipeline-source-governance-"));
  try {
    const registry = JSON.parse(read("skill/references/companion-capabilities.json"));
    const profiles = registry.profiles.filter((profile) => Object.hasOwn(auditedProfiles, profile.id));
    const sourceEvidence = {
      schema: "design-pipeline.source-evidence.v1",
      generatedAt: "2026-08-26T00:00:00.000Z",
      sources: profiles.map(({ sourceMeta }) => ({
        sourceId: sourceMeta.id,
        observedAt: "2026-08-26T00:00:00.000Z",
        revision: sourceMeta.reviewedRevision,
        ...(sourceMeta.reviewedContentHash ? { contentHash: sourceMeta.reviewedContentHash } : {}),
        ...(sourceMeta.reviewedMarkers ? { markers: sourceMeta.reviewedMarkers } : {}),
      })),
    };

    const current = runAudit(root, sourceEvidence);
    assert.equal(current.status, 0, current.stderr || current.stdout);
    const currentSnapshot = JSON.parse(current.stdout).snapshot;
    assert.deepEqual(
      Object.fromEntries(
        currentSnapshot.profiles
          .filter(({ profileId }) => Object.hasOwn(auditedProfiles, profileId))
          .map(({ profileId, status }) => [profileId, status]),
      ),
      {
        "ux-research-method-reference": "CURRENT",
        "ai-interaction-pattern-reference": "CURRENT",
        "animation-opportunity-reference": "CURRENT",
        "motion-accessibility-review": "CURRENT",
        "ui-ux-pro-max-companion": "CURRENT",
      },
    );

    const driftedEvidence = {
      ...sourceEvidence,
      sources: sourceEvidence.sources.map((source) =>
        source.sourceId === auditedProfiles["motion-accessibility-review"]
          ? { ...source, revision: "f".repeat(40) }
          : source,
      ),
    };
    const drifted = runAudit(root, driftedEvidence);
    assert.equal(drifted.status, 0, drifted.stderr || drifted.stdout);
    assert.equal(JSON.parse(drifted.stdout).snapshot.profiles.find((item) => item.profileId === "motion-accessibility-review").status, "CHANGED");

    const contentHashDriftedEvidence = {
      ...sourceEvidence,
      sources: sourceEvidence.sources.map((source) =>
        source.sourceId === auditedProfiles["animation-opportunity-reference"]
          ? { ...source, contentHash: "f".repeat(64) }
          : source,
      ),
    };
    const contentHashDrifted = runAudit(root, contentHashDriftedEvidence);
    assert.equal(contentHashDrifted.status, 0, contentHashDrifted.stderr || contentHashDrifted.stdout);
    assert.equal(
      JSON.parse(contentHashDrifted.stdout).snapshot.profiles.find(
        (item) => item.profileId === "animation-opportunity-reference",
      ).status,
      "CHANGED",
    );

    const missing = runAudit(root, {
      ...sourceEvidence,
      sources: sourceEvidence.sources.filter(
        (source) => source.sourceId !== auditedProfiles["motion-accessibility-review"],
      ),
    });
    assert.equal(missing.status, 0, missing.stderr || missing.stdout);
    assert.equal(
      JSON.parse(missing.stdout).snapshot.profiles.find((item) => item.profileId === "motion-accessibility-review").status,
      "UNKNOWN",
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// Reference skills studied for ideas only (non-commercial licenses); see
// openspec/changes/archive/2026-10-15-pin-film-reference-provenance.
const referenceSkills = {
  "skill/references/reference-skill-motion-web.md": {
    sourceId: "motion-web-reference-skill",
    url: "https://github.com/feitangyuan/motion-web/tree/536ef6551530ff0c6b091e2b7786d3ecc21f26fa",
    revision: "536ef6551530ff0c6b091e2b7786d3ecc21f26fa",
    contentHash: "872f0816f29cb301d4b750c7a562a0c19e7d591853c7d80c0ae495995158e180",
    license: "CC-BY-NC-4.0",
  },
  "skill/references/reference-skill-onetake.md": {
    sourceId: "onetake-reference-skill",
    url: "https://github.com/feitangyuan/onetake/tree/10ca725efa17697e31fd48394df0921b18509d97",
    revision: "10ca725efa17697e31fd48394df0921b18509d97",
    contentHash: "01531f94e10dc6a53270f450e7a8cfab9f4fd52baa9af52aad14685cc2ce727c",
    license: "PolyForm-Noncommercial-1.0.0",
  },
  "skill/references/reference-skill-lieflat-charts.md": {
    sourceId: "lieflat-charts-reference-skill",
    url: "https://github.com/larashero3-dotcom/lieflat-charts/tree/4b4e75bde11cbef44263de769f3705db54bbb277",
    revision: "4b4e75bde11cbef44263de769f3705db54bbb277",
    contentHash: "5c41aa6fd48f3480e2f72926a54724c05f1e0616170ea9b37c599b589bfdedf2",
    license: "PolyForm-Noncommercial-1.0.0",
    sourceFiles: ["README.md", "SKILL.md", "LICENSE"],
  },
};

test("non-commercial reference skills are pinned, ideas-only and fresh", () => {
  for (const [relativePath, expected] of Object.entries(referenceSkills)) {
    const metadata = frontmatter(relativePath);
    assert.equal(metadata.id, expected.sourceId);
    assert.equal(metadata.url, expected.url);
    assert.doesNotMatch(metadata.url, /2233admin/, "cite the canonical repository, not a fork");
    assert.equal(metadata.reviewedRevision, expected.revision);
    assert.equal(metadata.reviewedContentHash, expected.contentHash);
    assert.equal(metadata.contentHashScope, "ordered UTF-8 sourceFiles with path-and-newline separators");
    assert.deepEqual(metadata.sourceFiles.split(", "), expected.sourceFiles || ["README.md", "LICENSE"]);
    assert.equal(metadata.license, expected.license);
    assert.equal(metadata.codeCopied, "false");
    assert.match(metadata.useBoundary, /reference-only; ideas only/);
    // Freshness is the lock's job now: the weekly sources:update compares the locked revision with
    // upstream HEAD and moves reviewedAt only when the revision moves, so a quiet upstream is current.
    assert.equal(metadata.reviewedRevision, readLock(repoRoot).sources.find((entry) => (entry.documents || []).includes(relativePath)).revision);
    assert.ok(Number.isFinite(Date.parse(metadata.reviewedAt)), relativePath);
  }
});

// text=auto once rewrote line endings inside upstream GIFs, PNGs and SVGs (iart, holosticker) and the
// manifests were regenerated from the damaged bytes. Every upstream snapshot is stored unconverted.
test("every vendored upstream file is stored without line-ending conversion", () => {
  const bundles = fs.readdirSync(path.join(repoRoot, "skill", "vendor"), { withFileTypes: true }).filter((entry) => entry.isDirectory() && fs.existsSync(path.join(repoRoot, "skill", "vendor", entry.name, "upstream")));
  assert.ok(bundles.length >= 13);
  const probes = bundles.map((entry) => `skill/vendor/${entry.name}/upstream/probe.gif`);
  const result = spawnSync("git", ["check-attr", "text", "--", ...probes], { cwd: repoRoot, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  for (const line of result.stdout.trim().split("\n")) assert.match(line, /: text: unset$/, line);
});
