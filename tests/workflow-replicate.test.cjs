"use strict";

// Replicate mode for ui and web (OpenSpec change replicate-extract-first): `next` extracts the
// reference into DESIGN.md and MOTION.md before anything is built, runs the existing checks itself,
// asks the owner to confirm, and later stages stay bound to what was confirmed.

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { spawnSync } = require("node:child_process");
const { decide, nextAction, readState, recordGate } = require("../skill/scripts/workflow-core.cjs");
const { initProject: initState } = require("./helpers/decision-receipt.cjs");
const { routeJob } = require("../skill/scripts/job-route-core.cjs");
const { stages: webStages } = require("../skill/scripts/workflows/web.cjs");
const { shellPath } = require("../skill/scripts/workflows/shared.cjs");
const { validateReferenceEvidence } = require("../skill/scripts/reference-evidence-core.cjs");
const fixtures = require("./helpers/reference-fixtures.cjs");
const { TASTE_CANVAS, confirmExtraction, extractReplicate, writeCanvas, writeEvidence, writeFoundations, writeReference, writeVideoEvidence } = require("./helpers/replicate-flow.cjs");
const { approveDescription, confirmPlayback, statedSkip } = require("./helpers/web-flow.cjs");

const cli = path.join(__dirname, "..", "skill", "scripts", "designer-pipeline.cjs");
const roots = [];
test.after(() => { for (const dir of roots) fs.rmSync(dir, { recursive: true, force: true }); });

function project(options) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "workflow-replicate-"));
  roots.push(dir);
  initState(dir, { mode: "replicate", ...options });
  return dir;
}
const codes = action => (action.findings || []).map(finding => finding.code);

const { checkInteractionStateCoverage, STATE_COVERAGE_SCHEMA, APPLICABLE_STATES } = require("../skill/scripts/gate-core.cjs");
const { checkRecordedBehaviourDelivery, recordedBehaviours } = require("../skill/scripts/workflows/replicate.cjs");
const append = (dir, rel, text) => fs.appendFileSync(path.join(dir, rel), text);
const CANVAS = path.join("taste", "ledger", "index.html");
const mediaTools = ["ffmpeg", "ffprobe"].every(bin => spawnSync(bin, ["-version"], { windowsHide: true }).status === 0);
// A quick ui replicate project whose reference is a 1 s, 10 fps video, with everything else the extract step checks.
function withVideo(footage) {
  const dir = project({ deliverable: "ui", tier: "quick" });
  writeReference(dir, { table: true });
  writeVideoEvidence(dir, footage);
  writeFoundations(dir);
  return dir;
}
function setFootage(dir, footage) {
  const file = path.join(dir, "reference-evidence.json");
  const { footage: _old, ...evidence } = JSON.parse(fs.readFileSync(file, "utf8"));
  fs.writeFileSync(file, JSON.stringify(footage ? { ...evidence, footage } : evidence));
}
const SHOT = { startSec: 0.2, endSec: 0.6, reason: "Inventory screen: the densest interface layout in the cut." };
const TASTE_SKILL = path.dirname(TASTE_CANVAS);
// A standard ui replicate project with everything the extract step checks and one taste canvas.
function withCanvas() {
  const dir = project({ deliverable: "ui", tier: "standard" });
  decide(dir, { by: "owner", stage: "intake", answer: "default" });
  writeReference(dir);
  writeEvidence(dir);
  writeFoundations(dir);
  writeCanvas(dir);
  return dir;
}

function stateMatrix(id = "rb-1", { schema = STATE_COVERAGE_SCHEMA, blocked = false } = {}) {
  const states = Object.fromEntries(APPLICABLE_STATES.map(state => [state, { applicable: false, reason: "not exercised by this behavior" }]));
  states.loading = { applicable: true, covered: true, evidence: ["loading"] };
  return {
    schema,
    id: "video-reference",
    entries: [{
      id: "details-button",
      recordedBehaviour: id,
      interactive: false,
      inputs: blocked ? [] : ["pointer"],
      viewports: ["mobile", "desktop"],
      states: { default: { covered: true, evidence: ["capture"] }, ...states },
    }],
  };
}

function writeRecordedVideo(root, { table = true, matrix = stateMatrix(), sourceKind = "video", fullVideo = true } = {}) {
  writeEvidence(root);
  const evidencePath = path.join(root, "reference-evidence.json");
  const evidence = JSON.parse(fs.readFileSync(evidencePath, "utf8"));
  evidence.source = sourceKind === "video" ? { ...evidence.source, kind: "video", path: "reference.mp4", sha256: "b".repeat(64) } : { ...evidence.source, kind: sourceKind };
  evidence.videoAnalysis = { path: "video/report.json", sha256: "c".repeat(64) };
  fs.writeFileSync(evidencePath, JSON.stringify(evidence));
  writeReference(root, { table });
  if (fullVideo) {
    fs.mkdirSync(path.join(root, "video"), { recursive: true });
    fs.writeFileSync(path.join(root, "video", "report.json"), "{}");
  }
  fs.writeFileSync(path.join(root, "component-state-matrix.json"), JSON.stringify(matrix));
}

test("recorded behaviour table parsing is strict and video-source scoped", () => {
  const dir = project({ deliverable: "ui", tier: "quick" });
  writeRecordedVideo(dir);
  assert.deepEqual(recordedBehaviours(dir), { ids: ["rb-1"] });
  fs.writeFileSync(path.join(dir, "reference.md"), "# Ref\n## recorded behaviours\n| id | time | change | control | keyboard |\n| --- | --- | --- | --- | --- |\n| rb-1 | 1s | open | button | Enter |\n");
  assert.match(recordedBehaviours(dir).error, /non-empty ## Recorded behaviours table/);
  fs.writeFileSync(path.join(dir, "reference.md"), "# Ref\n## Recorded behaviours\n| id | time | change | control | keyboard |\n| --- | --- | --- | --- | --- |\n| rb-1 | 1s | open | button | none: |\n");
  assert.match(recordedBehaviours(dir).error, /keyboard path|reason/);
  fs.writeFileSync(path.join(dir, "reference.md"), "# Ref\n## Recorded behaviours\n| id | time | change | control | keyboard |\n| --- | --- | --- | --- | --- |\n| rb-1 | 1s | open | button | Enter |\n");
  const evidencePath = path.join(dir, "reference-evidence.json");
  const evidence = JSON.parse(fs.readFileSync(evidencePath, "utf8"));
  evidence.source.kind = "image";
  fs.writeFileSync(evidencePath, JSON.stringify(evidence));
  assert.equal(recordedBehaviours(dir), null, "selected video frames in an image reference are not eligible");
});

test("video recording delivery distinguishes a missing table from matrix findings", () => {
  const dir = project({ deliverable: "ui", tier: "quick" });
  writeRecordedVideo(dir, { table: false });
  assert.equal(checkRecordedBehaviourDelivery(readState(dir), dir).code, "recorded-behaviours-missing");
  writeRecordedVideo(dir, { matrix: stateMatrix("rb-1", { blocked: true }) });
  assert.equal(checkRecordedBehaviourDelivery(readState(dir), dir).code, "RECORDED_BEHAVIOUR_UNCOVERED");
  writeRecordedVideo(dir, { matrix: stateMatrix("unknown") });
  assert.equal(checkRecordedBehaviourDelivery(readState(dir), dir).code, "RECORDED_BEHAVIOUR_UNKNOWN");
  writeRecordedVideo(dir, { sourceKind: "image", table: false });
  assert.equal(checkRecordedBehaviourDelivery(readState(dir), dir), null, "image references remain outside the recorded-video requirement");
});

test("video table and passing matrix guard UI delivery before state mutation", () => {
  const dir = project({ deliverable: "ui", tier: "quick" });
  statedSkip(dir);
  writeReference(dir);
  writeEvidence(dir);
  writeFoundations(dir);
  confirmExtraction(dir);
  nextAction(dir);
  writeRecordedVideo(dir, { fullVideo: false });
  assert.equal(nextAction(dir).stage, "reference", "incomplete video evidence remains owned by the reference check");
  writeRecordedVideo(dir, { table: false });
  assert.throws(() => decide(dir, { by: "owner", stage: "deliver", answer: "page + evidence" }), error => error.code === "recorded-behaviours-missing");
  assert.equal(readState(dir).decisions.delivered, undefined, "failed delivery writes no state");
  writeRecordedVideo(dir);
  assert.equal(checkRecordedBehaviourDelivery(readState(dir), dir), null, "the current well-formed table and matrix pass the recorded-behaviour check");
  assert.throws(() => decide(dir, { by: "owner", stage: "deliver", answer: "page + evidence" }), error => error.code === "WORKFLOW_NOT_READY");
});

test("quick web video replicate checks coverage before final acceptance", () => {
  const dir = project({ deliverable: "web", tier: "quick" });
  statedSkip(dir);
  writeReference(dir);
  writeEvidence(dir);
  writeFoundations(dir);
  confirmExtraction(dir);
  nextAction(dir);
  decide(dir, { by: "owner", stage: "components", choice: "scratch", answer: "Write from scratch" });
  fs.writeFileSync(path.join(dir, "component-manifest.json"), JSON.stringify({ fromScratch: true, entries: [] }));
  fs.writeFileSync(path.join(dir, "index.html"), "<!doctype html><html><body><main>page</main></body></html>");
  fs.writeFileSync(path.join(dir, "interaction.json"), JSON.stringify({ probes: [{ kind: "audit" }] }));
  recordGate(dir, "interaction", "passed", ["interaction.json", "index.html"], {}, { files: ["index.html"], tokens: ["DESIGN.md", "MOTION.md"], absent: [], remote: [] });
  writeRecordedVideo(dir, { matrix: stateMatrix("rb-1", { blocked: true }) });
  assert.throws(() => decide(dir, { by: "owner", stage: "review", verdict: "accept", answer: "Accepted" }), error => error.code === "RECORDED_BEHAVIOUR_UNCOVERED");
  assert.equal((readState(dir).decisions.drafts || []).length, 0, "failed acceptance writes no state");
});

test("ui replicate holds at extract until the reference is registered and the foundations pass their checks", () => {
  const dir = project({ deliverable: "ui", tier: "quick" });
  const reference = nextAction(dir);
  assert.equal(reference.stage, "reference");
  assert.match(reference.instruction, /reference-evidence\.json/);
  assert.doesNotMatch(reference.instruction, /timed frames|bounded graybox/);
  assert.doesNotMatch(reference.instruction, /analyze-video|--fps 24/, "a page or screenshot reference gets no film analysis");
  writeReference(dir);
  const bare = nextAction(dir);
  assert.deepEqual([bare.stage, bare.type], ["extract", "run"]);
  assert.deepEqual(codes(bare), ["reference-evidence-missing", "design-missing", "motion-missing"]);
  assert.ok(bare.findings.every(finding => finding.fix), "every finding names its fix");
  assert.match(bare.command, /foundation check .*--kind all/);
  assert.match(bare.instruction, /not borrow|content, copy, brand marks and logos/);
  writeEvidence(dir);
  assert.deepEqual(codes(nextAction(dir)), ["design-missing", "motion-missing"]);
  // DESIGN.md that passes foundation check but never says what is not borrowed still blocks.
  writeFoundations(dir);
  const design = fs.readFileSync(path.join(dir, "DESIGN.md"), "utf8");
  fs.writeFileSync(path.join(dir, "DESIGN.md"), design.replace(/^- Rejected the reference's content, copy, brand marks and logos\.\n/m, ""));
  assert.deepEqual(codes(nextAction(dir)), ["design-source-decisions-incomplete"]);
  // An adopted line that names the brand does not reject it; every protected item must be rejected.
  fs.writeFileSync(path.join(dir, "DESIGN.md"), design.replace("- Rejected the reference's content, copy, brand marks and logos.", "- Adopted the reference's brand colours and copy tone."));
  assert.deepEqual(codes(nextAction(dir)), ["design-source-decisions-incomplete"]);
  fs.writeFileSync(path.join(dir, "DESIGN.md"), design.replace("content, copy, brand marks and logos", "content, copy and brand marks"));
  const partial = nextAction(dir).findings.find(item => item.code === "design-source-decisions-incomplete");
  assert.match(partial.message, /logos/);
  assert.doesNotMatch(partial.message, /content|copy|brand/);
  fs.writeFileSync(path.join(dir, "DESIGN.md"), design);
  fs.rmSync(path.join(dir, "MOTION.md"));
  assert.deepEqual(codes(nextAction(dir)), ["motion-missing"]);
  fs.writeFileSync(path.join(dir, "MOTION.md"), "not a motion foundation\n");
  assert.deepEqual(codes(nextAction(dir)), ["motion-invalid"]);
});

test("video replicate extraction lists missing-table and malformed-row findings", () => {
  const dir = project({ deliverable: "ui", tier: "quick" });
  writeReference(dir);
  writeEvidence(dir);
  writeFoundations(dir);
  const evidencePath = path.join(dir, "reference-evidence.json");
  const evidence = JSON.parse(fs.readFileSync(evidencePath, "utf8"));
  evidence.source = { ...evidence.source, kind: "video", path: "reference.mp4", sha256: "b".repeat(64) };
  evidence.videoAnalysis = { path: "video/report.json", sha256: "c".repeat(64) };
  fs.writeFileSync(evidencePath, JSON.stringify(evidence));
  assert.equal(recordedBehaviours(dir).error.includes("non-empty ## Recorded behaviours table"), true);
  writeReference(dir, { table: true });
  fs.writeFileSync(path.join(dir, "reference.md"), fs.readFileSync(path.join(dir, "reference.md"), "utf8").replace("button Details", ""));
  const rowIssue = recordedBehaviours(dir);
  assert.match(rowIssue.error, /rb-1.*real control/);
  const findings = require("../skill/scripts/workflows/replicate.cjs").EXTRACT.action(readState(dir), dir).findings;
  const finding = findings.find(item => item.code === "recorded-behaviours-missing");
  assert.ok(finding);
  assert.match(finding.message, /rb-1/);
  assert.match(finding.fix, /control role and element plus keyboard path/);
});

test("a reference whose approval is pending blocks extract; a pending graybox does not", () => {
  const dir = project({ deliverable: "ui", tier: "quick" });
  writeReference(dir);
  writeEvidence(dir);
  writeFoundations(dir);
  const evidence = JSON.parse(fs.readFileSync(path.join(dir, "reference-evidence.json"), "utf8"));
  fs.writeFileSync(path.join(dir, "reference-evidence.json"), JSON.stringify({ ...evidence, approval: { status: "pending", evidence: "The owner has not confirmed the reading." } }));
  assert.deepEqual(codes(nextAction(dir)), ["reference-approval-pending"]);
  fs.writeFileSync(path.join(dir, "reference-evidence.json"), JSON.stringify(evidence));
  const ask = nextAction(dir);
  assert.deepEqual([ask.stage, ask.type], ["extract", "ask"], "there is no graybox yet, and the build makes it");
});

test("a video reference holds at extract until the designed shots and the source frame rate are recorded", { skip: !mediaTools }, () => {
  const dir = withVideo();
  const bare = nextAction(dir);
  assert.deepEqual([bare.stage, bare.type], ["extract", "run"]);
  assert.deepEqual(codes(bare), ["reference-footage-missing"]);
  const [missing] = bare.findings;
  assert.match(missing.message, /video source and no footage/);
  assert.match(missing.fix, /designed shots you will measure/);
  assert.match(missing.fix, /one-line reason each/);
  assert.match(missing.fix, /whole video is designed footage.*wholeSourceReason/);
  assert.match(missing.fix, /nominalFps in analysis\/report\.json/);
  assert.match(bare.instruction, /This reference is a video \(input\.mkv\): before measuring, record footage/);
  assert.match(bare.instruction, /-vf fps=<sourceFps>/);
  // The designed shots with a reason each, at the rate ffprobe reads, reach the owner.
  setFootage(dir, { sourceFps: 10, ranges: [SHOT] });
  const ask = nextAction(dir);
  assert.deepEqual([ask.stage, ask.type, codes(ask)], ["extract", "ask", []]);
  assert.deepEqual(ask.footage, { sourceFps: 10, ranges: [SHOT] });
  assert.match(ask.instruction, /Read out `footage` too/);
  // The footage is part of the bound evidence: choosing other shots after the confirmation asks again.
  confirmExtraction(dir);
  assert.equal(nextAction(dir).stage, "work");
  setFootage(dir, { sourceFps: 10, ranges: [{ ...SHOT, endSec: 0.7 }] });
  const reopened = nextAction(dir);
  assert.deepEqual([reopened.stage, reopened.type], ["extract", "ask"]);
  assert.match(reopened.first, /reference-evidence\.json changed/);
});

test("footage over the whole video needs a stated reason, and its frame rate is the one ffprobe reads", { skip: !mediaTools }, () => {
  const dir = withVideo({ sourceFps: 10, ranges: [{ startSec: 0, endSec: 1, reason: "The trailer from start to end." }] });
  const whole = nextAction(dir);
  assert.deepEqual([whole.stage, whole.type], ["extract", "run"]);
  assert.deepEqual(codes(whole), ["reference-footage-invalid"]);
  assert.match(whole.findings[0].message, /cover the whole video \(1s of 1s\) and footage\.wholeSourceReason is not stated/);
  assert.match(whole.findings[0].message, /Fix: in footage\.ranges list only the designed shots/);
  assert.match(whole.findings[0].message, /say why in footage\.wholeSourceReason/);
  // Trimming the ends, or splitting the video into adjoining ranges, is still the whole video.
  setFootage(dir, { sourceFps: 10, ranges: [{ ...SHOT, startSec: 0.05, endSec: 0.98 }] });
  assert.deepEqual(codes(nextAction(dir)), ["reference-footage-invalid"]);
  setFootage(dir, { sourceFps: 10, ranges: [{ ...SHOT, startSec: 0, endSec: 0.5 }, { ...SHOT, startSec: 0.5, endSec: 1 }] });
  assert.deepEqual(codes(nextAction(dir)), ["reference-footage-invalid"]);
  // A cut that is designed footage throughout says so.
  setFootage(dir, { sourceFps: 10, ranges: [{ startSec: 0, endSec: 1, reason: "Interface screens from first frame to last." }], wholeSourceReason: "The source is already a cut of interface screens." });
  assert.equal(nextAction(dir).type, "ask");
  // The extract-taste default of 10 fps is not a 24 fps source's rate; here the source is 10 fps.
  setFootage(dir, { sourceFps: 24, ranges: [SHOT] });
  const rate = nextAction(dir);
  assert.deepEqual(codes(rate), ["reference-footage-invalid"]);
  assert.match(rate.findings[0].message, /footage\.sourceFps is 24, but ffprobe reads 10 fps \(r_frame_rate\) from input\.mkv/);
  assert.match(rate.findings[0].message, /Fix: record 10 \(nominalFps in analysis\/report\.json\)/);
  setFootage(dir, { sourceFps: 10, ranges: [{ ...SHOT, endSec: 5 }] });
  assert.match(nextAction(dir).findings[0].message, /footage\.ranges\[0\] ends at 5s, but input\.mkv is 1s long/);
});

test("footage belongs to a video source with its analysis; image and page references carry none and are unchanged", () => {
  const video = footage => fixtures.planarReference({ source: fixtures.resolvedSource({ kind: "video", path: "source.mp4" }), videoAnalysis: { path: "video/report.json", sha256: "a".repeat(64) }, footage });
  assert.doesNotThrow(() => validateReferenceEvidence(video({ sourceFps: 23.976, ranges: [SHOT, { ...SHOT, startSec: 0.6, endSec: 2 }] })));
  assert.throws(() => validateReferenceEvidence(video({ sourceFps: 24, ranges: [] })), /footage\.ranges must list at least one time range\. Fix: in footage\.ranges list only the designed shots/);
  assert.throws(() => validateReferenceEvidence(video({ ranges: [SHOT] })), /footage is missing sourceFps/);
  assert.throws(() => validateReferenceEvidence(video({ sourceFps: 0, ranges: [SHOT] })), /sourceFps must be a positive number/);
  assert.throws(() => validateReferenceEvidence(video({ sourceFps: 24, ranges: [{ startSec: 1, endSec: 2 }] })), /footage\.ranges\[0\] is missing reason/);
  assert.throws(() => validateReferenceEvidence(video({ sourceFps: 24, ranges: [{ ...SHOT, reason: "Title card.\nAnd the menu." }] })), /reason must be one line/);
  assert.throws(() => validateReferenceEvidence(video({ sourceFps: 24, ranges: [{ ...SHOT, reason: "<why this shot>" }] })), /placeholder/);
  assert.throws(() => validateReferenceEvidence(video({ sourceFps: 24, ranges: [{ ...SHOT, endSec: 0.2 }] })), /endSec must be a number of seconds after startSec/);
  assert.throws(() => validateReferenceEvidence(video({ sourceFps: 24, ranges: [SHOT, { ...SHOT, startSec: 0.5, endSec: 0.9 }] })), /time order without overlap/);
  assert.throws(() => validateReferenceEvidence(video({ sourceFps: 24, ranges: [SHOT], wholeSourceReason: " " })), /wholeSourceReason must be a non-empty string/);
  const { videoAnalysis: _report, ...unanalysed } = video({ sourceFps: 24, ranges: [SHOT] });
  assert.throws(() => validateReferenceEvidence(unanalysed), /footage requires videoAnalysis[\s\S]*Fix: run reference analyze-video/);
  assert.throws(() => validateReferenceEvidence(fixtures.planarReference({ footage: { sourceFps: 24, ranges: [SHOT] } })), /footage requires a video source/);
  const schema = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "skill", "references", "schemas", "reference-evidence.schema.json"), "utf8"));
  assert.deepEqual(schema.properties.footage.required, ["sourceFps", "ranges"]);
  assert.ok(schema.allOf.some(rule => rule.if?.required?.includes("footage") && rule.then.required.includes("videoAnalysis")));
  // An image reference: no footage finding, no footage wording, nothing extra in the ask.
  const dir = project({ deliverable: "ui", tier: "quick" });
  writeReference(dir);
  writeEvidence(dir);
  const run = nextAction(dir);
  assert.deepEqual(codes(run), ["design-missing", "motion-missing"]);
  assert.doesNotMatch(run.instruction, /footage|This reference is a video/);
  writeFoundations(dir);
  const ask = nextAction(dir);
  assert.deepEqual([ask.stage, ask.type], ["extract", "ask"]);
  assert.ok(!Object.hasOwn(ask, "footage"));
  assert.doesNotMatch(ask.instruction, /footage/);
});

test("standard replicate also requires the design-system package", () => {
  const dir = project({ deliverable: "ui", tier: "standard" });
  decide(dir, { by: "owner", stage: "intake", answer: "default" });
  writeReference(dir);
  writeEvidence(dir);
  writeFoundations(dir);
  assert.equal(nextAction(dir).type, "ask", "the fixture package is ready");
  fs.rmSync(path.join(dir, "design-system"), { recursive: true });
  const missing = nextAction(dir);
  assert.deepEqual([missing.stage, missing.type], ["extract", "run"]);
  assert.deepEqual(codes(missing), ["design-system-missing"]);
  assert.match(missing.instruction, /design-system compile/);
});

test("the owner confirms the extraction: the ask shows tokens, previews and the borrowed list; only the owner records it", () => {
  const dir = project({ deliverable: "ui", tier: "standard" });
  decide(dir, { by: "owner", stage: "intake", answer: "default" });
  writeReference(dir);
  writeEvidence(dir);
  writeFoundations(dir);
  const previews = path.join(dir, ".design-pipeline", "design-system", "previews");
  fs.mkdirSync(previews, { recursive: true });
  fs.writeFileSync(path.join(previews, "Entry.html"), "<p>Entry</p>");
  fs.writeFileSync(path.join(previews, "Cover.html"), "<p>Cover</p>");
  const ask = nextAction(dir);
  assert.deepEqual([ask.stage, ask.type], ["extract", "ask"]);
  assert.ok(ask.show.includes(path.join(dir, "DESIGN.md")) && ask.show.includes(path.join(dir, "MOTION.md")));
  assert.equal(ask.show.find(file => file.includes("previews")), path.join(previews, "Cover.html"), "the cover comes first");
  assert.ok(ask.tokens.colors > 0 && ask.tokens.typography > 0, "token summary: " + JSON.stringify(ask.tokens));
  assert.match(ask.borrowed, /Adopted/);
  assert.match(ask.borrowed, /content, copy, brand marks and logos/);
  assert.match(ask.record, /--by owner --stage extract --verdict accept/);
  assert.throws(() => decide(dir, { by: "agent", stage: "extract", verdict: "accept", answer: "Looks fine to me" }), /stays with the owner/);
  assert.throws(() => decide(dir, { by: "owner", stage: "extract", verdict: "accept", answer: "<the owner's words>" }), /placeholder/);
  assert.throws(() => decide(dir, { by: "owner", stage: "extract", answer: "Yes" }), /accept\|reject/);
  const recorded = confirmExtraction(dir);
  assert.equal(recorded.next.stage, "work");
  const [entry] = readState(dir).decisions.extractions;
  assert.equal(entry.by, "owner");
  assert.deepEqual(Object.keys(entry.inputs), ["DESIGN.md", "MOTION.md", "reference.md", "reference-evidence.json"]);
  assert.ok(Object.values(entry.inputs).every(hash => /^sha256:[0-9a-f]{64}$/.test(hash)));
});

test("a taste canvas is optional: without taste/ the extract step reaches the owner's confirmation at every tier", () => {
  for (const tier of ["quick", "standard", "full"]) {
    const dir = project({ deliverable: "ui", tier });
    if (tier !== "quick") decide(dir, { by: "owner", stage: "intake", answer: "default" });
    writeReference(dir);
    writeEvidence(dir);
    writeFoundations(dir);
    assert.ok(!fs.existsSync(path.join(dir, "taste")));
    const ask = nextAction(dir);
    assert.deepEqual([ask.stage, ask.type, codes(ask)], ["extract", "ask", []], tier);
    assert.ok(!ask.show.some(file => file.includes(`${path.sep}taste${path.sep}`)), tier);
    assert.doesNotMatch(`${ask.question} ${ask.instruction} ${ask.why}`, /taste canvas/, tier);
    confirmExtraction(dir);
    const work = nextAction(dir);
    assert.equal(work.stage, "work", tier);
    assert.doesNotMatch(work.instruction, /Building with a taste/, `${tier}: no canvas, nothing to build with`);
  }
});

test("the extract instruction measures a live page with the packaged measure.mjs site beside reference extract", () => {
  const dir = project({ deliverable: "ui", tier: "standard" });
  decide(dir, { by: "owner", stage: "intake", answer: "default" });
  writeReference(dir);
  const run = nextAction(dir);
  assert.deepEqual([run.stage, run.type], ["extract", "run"]);
  const measure = shellPath(path.join(TASTE_SKILL, "measure.mjs"));
  for (const command of [`${measure} site <page url> <tmp>`, `${measure} image <file> <tmp>`, `${measure} check taste/<slug>/index.html <tmp>`]) {
    assert.ok(run.instruction.includes(`node ${command}`), `instruction names ${command}`);
  }
  assert.match(run.instruction, /letter spacing, radii, shadows, gradients, transitions and keyframes/);
  assert.match(run.instruction, /only source of palette-evidence\.json/);
  assert.match(run.instruction, /rather than by eye/);
  assert.match(run.instruction, /Optionally[^.]*taste canvas/);
  assert.ok(run.guides.includes("vendor/ibelick-skills/upstream/skills/extract-taste/UPSTREAM-SKILL.md"));
});

test("a taste canvas runs on the packaged canvas.js, unchanged, and is more than the example template", () => {
  const dir = withCanvas();
  assert.equal(nextAction(dir).type, "ask", "the fixture canvas passes");
  const folder = path.join(dir, "taste", "ledger");
  fs.appendFileSync(path.join(folder, "canvas.js"), "\n// tuned\n");
  const edited = nextAction(dir);
  assert.deepEqual([edited.stage, edited.type], ["extract", "run"]);
  assert.deepEqual(codes(edited), ["taste-canvas-script-edited"]);
  assert.match(edited.findings[0].message, /taste\/ledger\/canvas\.js differs/);
  fs.rmSync(path.join(folder, "canvas.js"));
  assert.deepEqual(codes(nextAction(dir)), ["taste-canvas-script-edited"], "a missing canvas.js is not an unchanged one");
  fs.copyFileSync(path.join(TASTE_CANVAS, "canvas.js"), path.join(folder, "canvas.js"));
  fs.copyFileSync(path.join(TASTE_CANVAS, "index.html"), path.join(folder, "index.html"));
  const template = nextAction(dir);
  assert.deepEqual(codes(template), ["taste-canvas-template"]);
  assert.match(template.findings[0].message, /taste\/ledger\/index\.html/);
  // Every canvas is checked, not only the first.
  writeCanvas(dir, "ledger");
  writeCanvas(dir, "night");
  fs.copyFileSync(path.join(TASTE_CANVAS, "index.html"), path.join(dir, "taste", "night", "index.html"));
  assert.deepEqual(codes(nextAction(dir)), ["taste-canvas-template"]);
});

test("the extraction ask shows each taste canvas before the design-system previews", () => {
  const dir = withCanvas();
  writeCanvas(dir, "night");
  const previews = path.join(dir, ".design-pipeline", "design-system", "previews");
  fs.mkdirSync(previews, { recursive: true });
  fs.writeFileSync(path.join(previews, "Cover.html"), "<p>Cover</p>");
  const ask = nextAction(dir);
  assert.deepEqual([ask.stage, ask.type], ["extract", "ask"]);
  const at = file => ask.show.indexOf(file);
  const canvases = [path.join(dir, CANVAS), path.join(dir, "taste", "night", "index.html")];
  assert.ok(canvases.every(file => at(file) >= 0), JSON.stringify(ask.show));
  assert.ok(at(canvases[0]) < at(canvases[1]) && at(canvases[1]) < at(path.join(previews, "Cover.html")), JSON.stringify(ask.show));
  assert.match(ask.question, /taste canvas/);
  assert.match(ask.instruction, /taste canvas/);
  assert.match(ask.why, /taste canvas/);
});

test("editing, adding or removing a taste canvas after the confirmation reopens it and what was built on it", () => {
  const dir = withCanvas();
  confirmExtraction(dir);
  const work = nextAction(dir);
  assert.equal(work.stage, "work");
  assert.match(work.instruction, /Building with a taste/);
  assert.ok(work.instruction.includes("taste/ledger/index.html"));
  fs.writeFileSync(path.join(dir, "index.html"), "<main>Ledger</main>");
  decide(dir, { by: "owner", stage: "deliver", answer: "index.html at 390px and 1280px, checked", files: ["index.html"] });
  assert.equal(nextAction(dir).stage, "review");
  append(dir, CANVAS, "<!-- a later piece -->\n");
  const edited = nextAction(dir);
  assert.deepEqual([edited.stage, edited.type], ["extract", "ask"]);
  assert.match(edited.first, /taste\/ledger\/index\.html changed/);
  assert.doesNotMatch(edited.first, /DESIGN\.md|MOTION\.md/);
  confirmExtraction(dir);
  assert.equal(nextAction(dir).stage, "work", "the delivery was bound to the old extraction");
  writeCanvas(dir, "night");
  assert.match(nextAction(dir).first, /taste\/night\/index\.html changed/);
  confirmExtraction(dir);
  fs.rmSync(path.join(dir, "taste", "night"), { recursive: true });
  assert.match(nextAction(dir).first, /taste\/night\/index\.html changed/);
  // A confirmation recorded before canvases were bound never judged one.
  confirmExtraction(dir);
  const state = readState(dir);
  delete state.decisions.extractions.at(-1).inputs[CANVAS.split(path.sep).join("/")];
  fs.writeFileSync(path.join(dir, ".design-pipeline", "state.json"), JSON.stringify(state));
  assert.match(nextAction(dir).first, /taste\/ledger\/index\.html changed/);
});

test("a missing packaged extract-taste file fails next with its fix instead of skipping the canvas checks", t => {
  const dir = withCanvas();
  const existsSync = fs.existsSync;
  t.mock.method(fs, "existsSync", file => !String(file).includes(`${path.sep}extract-taste${path.sep}`) && existsSync(file));
  assert.throws(() => nextAction(dir), /extract-taste skill has no canvas[\\/]canvas\.js[\s\S]*Fix: reinstall the design-pipeline skill/);
});

test("editing DESIGN.md after the confirmation reopens it, and a ui delivery and review bound to the old one reopen with it", () => {
  const dir = project({ deliverable: "ui", tier: "quick" });
  extractReplicate(dir);
  assert.equal(nextAction(dir).stage, "work");
  fs.writeFileSync(path.join(dir, "index.html"), "<!doctype html><title>Replicated</title>\n");
  decide(dir, { by: "owner", stage: "deliver", answer: "index.html at 390px and 1280px, checked", files: ["index.html"] });
  assert.equal(nextAction(dir).stage, "review");
  append(dir, "DESIGN.md", "\nAn edit after the owner confirmed.\n");
  const reopened = nextAction(dir);
  assert.deepEqual([reopened.stage, reopened.type], ["extract", "ask"]);
  assert.match(reopened.first, /DESIGN\.md changed/);
  assert.throws(() => decide(dir, { by: "owner", stage: "review", verdict: "accept", answer: "Looks right to me" }), /Cannot record review while extract is unfinished/);
  confirmExtraction(dir);
  const rebuilt = nextAction(dir);
  assert.equal(rebuilt.stage, "work", "the delivery was bound to the old extraction");
  decide(dir, { by: "owner", stage: "deliver", answer: "index.html rebuilt on the new extraction", files: ["index.html"] });
  assert.equal(nextAction(dir).stage, "review");
  decide(dir, { by: "owner", stage: "review", verdict: "accept", answer: "Looks right to me" });
  assert.equal(nextAction(dir).type, "done");
  // reference.md and the evidence are bound too.
  append(dir, "reference.md", "A late note.\n");
  assert.equal(nextAction(dir).stage, "extract");
  confirmExtraction(dir);
  assert.equal(nextAction(dir).stage, "work");
});

test("the owner's rejection becomes a rule and sends the files back for revision", () => {
  const dir = project({ deliverable: "ui", tier: "quick" });
  writeReference(dir);
  writeEvidence(dir);
  writeFoundations(dir);
  const recorded = decide(dir, { by: "owner", stage: "extract", verdict: "reject", answer: "The type scale is too large; keep the headline under 48px" });
  assert.equal(recorded.next.stage, "extract");
  assert.equal(recorded.next.type, "run");
  assert.match(recorded.next.instruction, /rejected this extraction/);
  assert.ok(readState(dir).rules.some(rule => /48px/.test(rule.text) && rule.from === "extraction 1"));
  assert.ok(nextAction(dir).rules.some(rule => /48px/.test(rule)), "the rule comes back with the next actions");
  append(dir, "DESIGN.md", "\nHeadline capped at 48px.\n");
  const again = nextAction(dir);
  assert.deepEqual([again.stage, again.type], ["extract", "ask"]);
  assert.match(again.first, /rejected the earlier extraction/);
});

test("--stage extract applies only to ui and web replicate projects", () => {
  const dir = project({ deliverable: "ui", tier: "quick", mode: "brief" });
  assert.throws(() => decide(dir, { by: "owner", stage: "extract", verdict: "accept", answer: "Yes please" }), /only to ui and web replicate/);
  const film = project({ deliverable: "film", tier: "quick" });
  assert.throws(() => decide(film, { by: "owner", stage: "extract", verdict: "accept", answer: "Yes please" }), /only to ui and web replicate/);
});

test("web replicate lists extract after the reference and binds the description approval to the extraction", () => {
  assert.deepEqual(webStages({ tier: "quick", mode: "replicate" }).map(stage => stage.id), ["intake", "reference", "extract", "components", "build", "probe", "review"]);
  const dir = project({ deliverable: "web", tier: "standard" });
  confirmPlayback(dir);
  assert.equal(nextAction(dir).stage, "reference");
  extractReplicate(dir);
  decide(dir, { by: "owner", stage: "components", choice: "scratch", answer: "Write from scratch" });
  approveDescription(dir);
  assert.equal(nextAction(dir).stage, "build");
  append(dir, "DESIGN.md", "\nA type-scale correction after approval.\n");
  assert.equal(nextAction(dir).stage, "extract");
  confirmExtraction(dir, "Yes, with the corrected type scale");
  const stale = nextAction(dir);
  assert.equal(stale.stage, "description", "the approval was given under the old extraction");
  assert.match(stale.first || stale.instruction || "", /confirmed extraction/);
  assert.throws(() => decide(dir, { by: "owner", stage: "description", verdict: "accept", choice: "first-screen" }), /--revision/);
  decide(dir, { by: "owner", stage: "description", verdict: "accept", choice: "first-screen", revision: "commitment", affects: "all" });
  assert.equal(nextAction(dir).stage, "build");
});

test("a web interaction pass binds the reference files and taste canvases, so editing either makes the probe stale", () => {
  const dir = project({ deliverable: "web", tier: "quick" });
  statedSkip(dir);
  writeCanvas(dir);
  extractReplicate(dir);
  decide(dir, { by: "owner", stage: "components", choice: "scratch", answer: "Write from scratch" });
  const build = nextAction(dir);
  assert.equal(build.stage, "build");
  assert.match(build.instruction, /Building with a taste/);
  assert.ok(build.instruction.includes("taste/ledger/index.html"));
  fs.writeFileSync(path.join(dir, "component-manifest.json"), JSON.stringify({ fromScratch: true, entries: [] }));
  fs.writeFileSync(path.join(dir, "index.html"), "<!doctype html><html><body><main>page</main></body></html>");
  fs.writeFileSync(path.join(dir, "interaction.json"), JSON.stringify({ probes: [{ kind: "audit" }] }));
  const pass = () => recordGate(dir, "interaction", "passed", ["interaction.json", "index.html"], {}, { files: ["index.html"], tokens: ["DESIGN.md", "MOTION.md"], absent: [], remote: [] });
  pass();
  const hashes = readState(dir).gates.interaction.inputHashes;
  assert.ok(hashes["reference.md"] && hashes["reference-evidence.json"] && hashes["DESIGN.md"] && hashes["MOTION.md"] && hashes["taste/ledger/index.html"]);
  assert.equal(nextAction(dir).stage, "review");
  // The reference note changes after the pass; the confirmation reopens first.
  append(dir, "reference.md", "More observations.\n");
  assert.equal(nextAction(dir).stage, "extract");
  confirmExtraction(dir);
  const probe = nextAction(dir);
  assert.equal(probe.stage, "probe", "the pass was recorded over the old reference notes");
  assert.equal(probe.verification.status, "stale");
  // So does a canvas the owner confirmed again.
  pass();
  assert.equal(nextAction(dir).stage, "review");
  append(dir, CANVAS, "<!-- a later piece -->\n");
  assert.equal(nextAction(dir).stage, "extract");
  confirmExtraction(dir);
  const again = nextAction(dir);
  assert.equal(again.stage, "probe", "the pass was recorded over the old canvas");
  assert.equal(again.verification.status, "stale");
});

test("a website-cloning manifest that is not complete keeps the probe open and names the evaluator", () => {
  const dir = project({ deliverable: "web", tier: "quick" });
  statedSkip(dir);
  extractReplicate(dir);
  decide(dir, { by: "owner", stage: "components", choice: "scratch", answer: "Write from scratch" });
  fs.writeFileSync(path.join(dir, "component-manifest.json"), JSON.stringify({ fromScratch: true, entries: [] }));
  fs.writeFileSync(path.join(dir, "index.html"), "<!doctype html><html><body><main>page</main></body></html>");
  fs.writeFileSync(path.join(dir, "interaction.json"), JSON.stringify({ probes: [{ kind: "audit" }] }));
  const lineage = { files: ["index.html"], tokens: ["DESIGN.md", "MOTION.md"], absent: [], remote: [] };
  recordGate(dir, "interaction", "passed", ["interaction.json", "index.html"], {}, lineage);
  assert.equal(nextAction(dir).stage, "review", "without a manifest the pass finishes the probe");
  const change = path.join(dir, "design", "changes", "clone-example");
  fs.mkdirSync(change, { recursive: true });
  const manifest = { status: "fidelity-limited", verification: { status: "failed", reasons: ["landing: hero spacing differs from the reference"] }, implementationAuthority: { protectedInvariants: ["component topology"], allowedDifferences: ["brand marks"] } };
  fs.writeFileSync(path.join(change, "website-cloning.json"), JSON.stringify(manifest));
  const probe = nextAction(dir);
  assert.deepEqual([probe.stage, probe.type], ["probe", "run"]);
  assert.match(probe.command, /evaluate-website-clone\.cjs --change-root .*clone-example --evidence/);
  assert.match(probe.instruction, /fidelity-limited/);
  assert.match(probe.instruction, /hero spacing differs/);
  assert.match(probe.instruction, /component topology/);
  assert.match(probe.instruction, /brand marks/);
  // A complete verdict evaluated before the latest page check judged an older page.
  fs.writeFileSync(path.join(change, "website-cloning.json"), JSON.stringify({ ...manifest, status: "complete", verification: { status: "passed", reasons: [], evaluatedAt: "2000-01-01T00:00:00.000Z" } }));
  const old = nextAction(dir);
  assert.deepEqual([old.stage, old.type], ["probe", "run"]);
  assert.match(old.instruction, /evaluated before the latest page check/);
  fs.writeFileSync(path.join(change, "website-cloning.json"), JSON.stringify({ ...manifest, status: "complete", verification: { status: "passed", reasons: [], evaluatedAt: new Date(Date.now() + 1000).toISOString() } }));
  assert.equal(nextAction(dir).stage, "review");
  const other = path.join(dir, "design", "changes", "clone-older");
  fs.mkdirSync(other, { recursive: true });
  fs.writeFileSync(path.join(other, "website-cloning.json"), JSON.stringify(manifest));
  const ambiguous = nextAction(dir);
  assert.deepEqual([ambiguous.stage, ambiguous.type], ["probe", "blocked"], "two clone manifests never pick one silently");
  assert.match(ambiguous.blocker, /clone-example.*clone-older|clone-older.*clone-example/);
});

test("natural reference phrasings route to the clone and reconstruction jobs", () => {
  for (const query of ["copy this page", "make it like this", "like this site", "照着做", "照这个做", "像这个网站", "仿照", "参考这个页面"]) {
    assert.equal(routeJob({ query }).job, "website-clone", query);
  }
  assert.equal(routeJob({ query: "screenshot to code" }).job, "reference-reconstruction");
  const result = spawnSync(process.execPath, [cli, "route", "--query", "照这个做", "--json"], { encoding: "utf8", windowsHide: true });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /website-clone/);
  const skill = fs.readFileSync(path.join(__dirname, "..", "skill", "SKILL.md"), "utf8");
  assert.match(skill, /reference page or screenshot to follow.*next --project-root <project> --deliverable web\\\|ui --mode replicate/);
});

test("freeform is not a mode, and web intake accepts default like ui and film", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "workflow-replicate-"));
  roots.push(dir);
  assert.throws(() => initState(dir, { deliverable: "ui", tier: "quick", mode: "freeform" }), /mode has invalid value freeform; allowed: brief, replicate/);
  const result = spawnSync(process.execPath, [cli, "next", "--root", dir, "--project-root", dir, "--deliverable", "ui", "--tier", "quick", "--mode", "freeform", "--json"], { encoding: "utf8", windowsHide: true });
  assert.notEqual(result.status, 0);
  assert.match(result.stdout + result.stderr, /freeform/);
  assert.doesNotMatch(fs.readFileSync(path.join(__dirname, "..", "skill", "SKILL.md"), "utf8"), /freeform/);

  const web = fs.mkdtempSync(path.join(os.tmpdir(), "workflow-replicate-"));
  roots.push(web);
  initState(web, { deliverable: "web", tier: "standard" });
  const ask = nextAction(web);
  assert.match(ask.default, /--stage intake --answer default/);
  assert.throws(() => decide(web, { by: "owner", stage: "intake", choice: "skip", answer: "default" }), /at least 6 words/);
  const recorded = decide(web, { by: "owner", stage: "intake", answer: "default" });
  assert.deepEqual(readState(web).decisions.intake, { answer: "default", defaulted: true, by: "owner" });
  assert.equal(recorded.next.stage, "reference");
  const quick = fs.mkdtempSync(path.join(os.tmpdir(), "workflow-replicate-"));
  roots.push(quick);
  initState(quick, { deliverable: "web", tier: "quick" });
  assert.throws(() => decide(quick, { by: "owner", stage: "intake", answer: "default" }), /web intake records/);
});

test("a replicate's final review asks for the account without asking to take anything away", () => {
  const { recordSelfReport } = require("../skill/scripts/workflow-core.cjs");
  const dir = project({ deliverable: "ui", tier: "quick" });
  extractReplicate(dir);
  assert.doesNotMatch(nextAction(dir).instruction, /take away/i);
  fs.writeFileSync(path.join(dir, "index.html"), "<!doctype html><title>Replicated</title>\n");
  decide(dir, { by: "owner", stage: "deliver", answer: "index.html at 390px and 1280px, checked", files: ["index.html"] });
  const asked = nextAction(dir).selfReportMissing;
  assert.match(asked, /--weakest .* --gave-up .* --unsure/);
  assert.doesNotMatch(asked, /--removed|take things away|took away/i);
  const report = { weakest: "the shadow under the header", gaveUp: "the original licensed typeface", unsure: "whether the easing matches" };
  assert.throws(() => recordSelfReport(dir, { ...report, unsure: "" }), /--unsure needs at least three words.*first three options/);
  recordSelfReport(dir, report);
  const ready = nextAction(dir);
  assert.deepEqual(ready.selfReport, report);
  assert.equal("selfReportMissing" in ready, false);
  assert.doesNotMatch(ready.instruction, /took away/);
});
