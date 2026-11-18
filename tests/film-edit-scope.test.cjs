"use strict";

// One-element edits: `film check --edit-scope <handles>` compares the timeline after the edit with
// the one before it and fails when another element's tweens or the film's length changed.

const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { HINTS } = require("../skill/scripts/film-hints.cjs");
const { checkFilmProject } = require("../skill/scripts/film-project-core.cjs");
const { TIMELINE_SCHEMA, compareEditScope } = require("../skill/scripts/film-timeline-core.cjs");

const CLI = path.resolve(__dirname, "../skill/scripts/designer-pipeline.cjs");
const tmp = (prefix) => fs.mkdtempSync(path.join(os.tmpdir(), prefix));
const codes = (findings) => findings.map((finding) => finding.code);

function board() {
  return {
    schema: "design-pipeline.film-storyboard.v1", id: "edit-scope-test", durationSec: 6, grammar: "product-demonstration",
    benefit: "The card shows the price.", proofAction: "The card slides in and the price lands.",
    sound: { mode: "silent", reason: "edit scope test" },
    beats: [
      { id: "card", startSec: 0, endSec: 3, role: "action", subject: "card", productAction: "Card slides in", transformation: { kind: "state-change", from: "off", to: "on" }, handoff: "open", motion: ["travel"] },
      { id: "price", startSec: 3, endSec: 6, role: "action", subject: "price", productAction: "Price lands on the card", transformation: { kind: "state-change", from: "hidden", to: "shown" }, handoff: "hard-cut", motion: ["travel"] },
    ],
  };
}

function timeline({ titleY = 0, priceStart = 3, duration = 6 } = {}) {
  return {
    schema: TIMELINE_SCHEMA, compositionId: "main", durationSec: duration,
    tweens: [
      { targets: ["#card"], startSec: 0, durationSec: 2, props: ["x"], ease: "power2.out" },
      { targets: ["[data-film-id=headline]"], startSec: 0.5, durationSec: 1, props: ["y"], to: { y: titleY } },
      { targets: ["#price"], startSec: priceStart, durationSec: 1.5, props: ["y", "scale"], ease: "back.out" },
    ],
  };
}

function project() {
  const dir = tmp("film-edit-scope-");
  fs.writeFileSync(path.join(dir, "storyboard.json"), JSON.stringify(board()));
  fs.writeFileSync(path.join(dir, "index.html"), "<!doctype html><title>edit scope</title>");
  return dir;
}

const timelineStep = (result) => result.steps.find((step) => step.gate === "timeline");

test("edit scope: changing only the named element passes and names what changed", () => {
  const result = compareEditScope(timeline(), timeline({ titleY: -40 }), ["headline"]);
  assert.equal(result.status, "passed");
  assert.deepEqual(result.findings, []);
  assert.deepEqual(result.metrics.changedTargets, ["[data-film-id=headline]"]);
  assert.deepEqual(result.metrics.spilledTargets, []);
});

test("edit scope: a neighbour whose tweens changed is a spill with a fix", () => {
  const result = compareEditScope(timeline(), timeline({ titleY: -40, priceStart: 3.4 }), ["headline"]);
  assert.equal(result.status, "failed");
  assert.deepEqual(codes(result.findings), ["edit-scope-spill"]);
  assert.equal(result.findings[0].target, "#price");
  assert.ok(result.findings[0].fix);
  // Naming the bound element widens the scope; id, #id and the probe's target form all match.
  assert.equal(compareEditScope(timeline(), timeline({ titleY: -40, priceStart: 3.4 }), ["headline", "#price"]).status, "passed");
  assert.equal(compareEditScope(timeline(), timeline({ priceStart: 3.4 }), ["price"]).status, "passed");
});

test("edit scope: a longer film fails and a handle no target carries is reported, not passed", () => {
  const longer = compareEditScope(timeline(), timeline({ duration: 7 }), ["headline"]);
  assert.ok(codes(longer.findings).includes("edit-scope-duration"));
  assert.equal(longer.status, "failed");
  const canvas = compareEditScope(timeline(), timeline(), ["hello-enter"]);
  assert.deepEqual(codes(canvas.findings), ["edit-scope-unmeasured"]);
  assert.equal(canvas.findings[0].severity, "warn");
  assert.equal(canvas.status, "passed");
  for (const code of ["edit-scope-spill", "edit-scope-duration", "edit-scope-unmeasured", "edit-scope-no-baseline"]) assert.ok(HINTS.timeline[code], code);
});

test("film check --edit-scope keeps the pre-edit baseline until a plain check ends the edit", () => {
  const dir = project();
  try {
    let current = timeline();
    const run = (editScope) => checkFilmProject(dir, { capture: () => current, editScope });
    const baselineFile = path.join(dir, "evidence", "edit-baseline.json");

    run(); // the film as it was: timeline.json records it
    current = timeline({ titleY: -40, priceStart: 3.4 }); // the edit also moved the price
    const spilled = run(["headline"]);
    assert.equal(timelineStep(spilled).status, "failed");
    assert.ok(codes(timelineStep(spilled).findings).includes("edit-scope-spill"));
    assert.equal(timelineStep(spilled).editScope.baseline, path.join("evidence", "edit-baseline.json"));
    assert.ok(fs.existsSync(baselineFile));

    // timeline.json now holds the spilled film; the fix is still compared with the kept baseline.
    current = timeline({ titleY: -40 });
    const fixed = run(["headline"]);
    assert.equal(timelineStep(fixed).editScope.status, "passed");
    assert.deepEqual(timelineStep(fixed).editScope.changedTargets, ["[data-film-id=headline]"]);
    assert.ok(!codes(timelineStep(fixed).findings).some((code) => code.startsWith("edit-scope")));

    // A plain check ends the edit; the next edit starts from the film as it is now.
    run();
    assert.ok(!fs.existsSync(baselineFile));
    current = timeline({ titleY: -40, priceStart: 3.2 });
    assert.equal(timelineStep(run(["price"])).editScope.status, "passed");
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("film check --edit-scope without an earlier timeline fails with edit-scope-no-baseline", () => {
  const dir = project();
  try {
    const result = checkFilmProject(dir, { capture: () => timeline(), editScope: ["headline"] });
    assert.ok(codes(timelineStep(result).findings).includes("edit-scope-no-baseline"));
    assert.equal(timelineStep(result).status, "failed");
    assert.equal(result.status, "failed");
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("CLI: film check registers --edit-scope and documents it", () => {
  const help = spawnSync(process.execPath, [CLI, "film", "--help"], { encoding: "utf8", windowsHide: true });
  assert.match(`${help.stdout}${help.stderr}`, /--edit-scope handle,handle/);
  const dir = project();
  try {
    // No index.html, so nothing is captured: the flag is accepted and the timeline step is skipped.
    fs.rmSync(path.join(dir, "index.html"));
    const result = spawnSync(process.execPath, [CLI, "film", "check", "--root", dir, "--project-root", dir, "--edit-scope", "headline"], { encoding: "utf8", windowsHide: true, timeout: 120000 });
    assert.doesNotMatch(`${result.stdout}${result.stderr}`, /UNKNOWN_OPTION/);
    const envelope = JSON.parse(result.stdout);
    assert.equal(envelope.steps.find((step) => step.gate === "timeline").status, "skipped");
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
