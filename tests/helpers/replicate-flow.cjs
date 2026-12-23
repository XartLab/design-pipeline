"use strict";

// What an agent writes for a replicate project's extract step, so a test about a later stage can
// start where it needs to. The foundations are the repository's own DESIGN.md and MOTION.md with the
// not-borrowed line a replicate extraction adds to Source Decisions; at standard and full a small
// design-system package whose tokens the DESIGN.md front matter carries. A taste canvas is optional
// (writeCanvas): its own index.html beside an unchanged copy of the packaged extract-taste canvas.js.
// writeVideoEvidence registers a video reference the way the reference step leaves it.

const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { canonicalJson, sha256 } = require("../../skill/scripts/contract-utils.cjs");
const { decide, readState } = require("../../skill/scripts/workflow-core.cjs");
const { designMdTokens } = require("../../skill/scripts/design-system-package-core.cjs");
const fixtures = require("./reference-fixtures.cjs");

const repo = path.resolve(__dirname, "..", "..");
const NOT_BORROWED = "- Rejected the reference's content, copy, brand marks and logos.";
const TASTE_CANVAS = path.join(repo, "skill", "vendor", "ibelick-skills", "upstream", "skills", "extract-taste", "canvas");
const CANVAS_PAGE = '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>Taste · Ledger</title>\n<style>:root { --taste-ground: #f5f0e6; --taste-ink: #1f1c17; --taste-line: #d8d0c2; --taste-sans: system-ui, sans-serif; }</style>\n<script src="canvas.js"></script>\n</head>\n<body>\n<!--\nTASTE · LEDGER\nFeels:  quiet ledger paper, ink and hairlines\nRules:  - Ink #1f1c17 on #f5f0e6; hairlines 1px #d8d0c2\n-->\n<template id="entry" data-name="Entry · one record" data-w="420"><style>:host { background: var(--taste-ground); }</style><p>Entry</p></template>\n</body>\n</html>\n';

const TOKENS = {
  name: "Ledger",
  version: 1,
  color: {
    themes: [{ id: "light", name: "Paper" }, { id: "dark", name: "Night" }],
    tokens: [
      { name: "paper", value: { light: "#f5f0e6", dark: "#1d1a16" }, usage: "Page ground." },
      { name: "ink", value: { light: "#1f1c17", dark: "#f3ece3" }, usage: "Text on paper." },
    ],
  },
  type: {
    fonts: [],
    families: { sans: "system-ui, sans-serif" },
    groups: [{ name: "Text", family: "sans", styles: [{ name: "body", fontSize: "15px", lineHeight: 1.6, fontWeight: 400, usage: "Sentences." }] }],
  },
  spacing: { tokens: [{ name: "space-2", value: "8px", usage: "Inline gaps." }] },
  radius: { tokens: [{ name: "radius-none", value: "0px", usage: "Everything." }] },
  contrast: [{ text: "ink", on: ["paper"], min: 4.5 }],
};
const PACKAGE_FILES = {
  "README.md": "Ledger keeps records.\n\n## Content fundamentals\n\n- Plain words.\n\n## Visual foundations\n\nSet text in `ink` on `paper`.\n\n## Iconography\n\nNo icons.\n",
  "tokens.json": JSON.stringify(TOKENS, null, 1),
  "components/bundle.css": ".entry { color: var(--ink); }\n",
  "components/Entry/README.md": "# Entry\n\nOne record with its evidence.\n",
  "components/Entry/preview.html": '<!-- @dsCard group="Status" height=80 -->\n<!doctype html>\n<html>\n<head><meta charset="utf-8"></head>\n<body><div id="root" class="body">Entry</div></body>\n</html>\n',
  "components/Cover/preview.html": '<!-- @dsCard height=288 -->\n<!doctype html>\n<html><head></head><body><h1>Ledger</h1></body></html>\n',
};

function designText(withTokens) {
  const text = fs.readFileSync(path.join(repo, "DESIGN.md"), "utf8");
  if (!text.includes("### Rejected\n")) throw new Error("repository DESIGN.md changed shape; update the replicate fixture");
  const withRejection = text.replace("### Rejected\n", `### Rejected\n\n${NOT_BORROWED}\n`);
  return withTokens ? withRejection.replace(/^omitted:\n(?:[ \t]+.*\n)+/m, designMdTokens(TOKENS)) : withRejection;
}

// reference.md (what the reference step records) and the registered reference evidence.
function writeReference(root, { video = false, table = false } = {}) {
  const observations = table ? "\n## Recorded behaviours\n\n| id | time | change | control | keyboard |\n| --- | --- | --- | --- | --- |\n| rb-1 | 00:04 | Details panel opens | button Details | Tab, Enter |\n" : "";
  fs.writeFileSync(path.join(root, "reference.md"), `# Observed reference\nStructure, rhythm, type scale and timing.${observations}`);
  if (video) {
    const file = path.join(root, "reference-evidence.json");
    const evidence = JSON.parse(fs.readFileSync(file, "utf8"));
    evidence.source = { ...evidence.source, kind: "video", path: "reference.mp4", sha256: "b".repeat(64) };
    fs.writeFileSync(file, JSON.stringify(evidence));
  }
}
function writeEvidence(root) {
  fixtures.writeRaster(root, "reference.png");
  fixtures.writeReference(root, fixtures.planarReference());
}
// A video reference whose reference step is finished: a 1 s, 10 fps clip, its analyze-video report with
// one confirmed shot and one observation over the whole clip, and the evidence binding both. Needs
// ffmpeg and ffprobe. `footage` is written as given; without it the evidence carries none.
function writeVideoEvidence(root, footage) {
  const made = spawnSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "testsrc2=size=32x24:rate=10:duration=1", "-c:v", "ffv1", path.join(root, "input.mkv")], { windowsHide: true, encoding: "utf8" });
  if (made.status !== 0) throw new Error(`ffmpeg could not write the video fixture: ${made.stderr}`);
  const { report, descriptor } = require("../../skill/scripts/reference-video-core.cjs").analyzeVideo(root, { path: "input.mkv", output: "analysis" });
  const span = { startSec: report.sampling.startSec, endSec: report.sampling.endSec, frameIds: report.frames.map(frame => frame.id) };
  report.shots = [{ id: "test-shot", ...span, targets: [{ target: "main-surface", properties: ["geometry.contour"] }] }];
  report.observations = [{ id: "test-contour", target: "main-surface", property: "geometry.contour", ...span, startState: "Visible outline at the first frame", endState: "Visible outline at the last frame", basis: "observed", description: "The test source has visible outlined colour regions.", uncertainties: [] }];
  const text = canonicalJson(report);
  fs.writeFileSync(path.join(root, descriptor.path), text);
  fixtures.writeReference(root, fixtures.planarReference({ source: report.source, videoAnalysis: { path: descriptor.path, sha256: sha256(text) }, ...(footage ? { footage } : {}) }));
  return report;
}
// A taste canvas at taste/<slug>/: its own index.html and the packaged canvas.js, copied unchanged.
function writeCanvas(root, slug = "ledger") {
  const dir = path.join(root, "taste", slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "index.html"), CANVAS_PAGE);
  fs.copyFileSync(path.join(TASTE_CANVAS, "canvas.js"), path.join(dir, "canvas.js"));
}
function writeFoundations(root) {
  const system = readState(root).tier !== "quick";
  fs.writeFileSync(path.join(root, "DESIGN.md"), designText(system));
  fs.copyFileSync(path.join(repo, "MOTION.md"), path.join(root, "MOTION.md"));
  if (!system) return;
  for (const [rel, content] of Object.entries(PACKAGE_FILES)) {
    const file = path.join(root, "design-system", rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  }
}

// The owner's confirmation of the extraction, recorded as the agent records it.
function confirmExtraction(root, answer = "Yes, take the structure and the type scale, leave their copy and logo out.") {
  return decide(root, { by: "owner", stage: "extract", verdict: "accept", answer });
}

// Reference step through the owner's confirmed extraction.
function extractReplicate(root) {
  writeReference(root);
  writeEvidence(root);
  writeFoundations(root);
  return confirmExtraction(root);
}

module.exports = { TASTE_CANVAS, confirmExtraction, extractReplicate, writeCanvas, writeEvidence, writeFoundations, writeReference, writeVideoEvidence };
