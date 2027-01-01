"use strict";

// The audit probe of `verify interaction`: the contract without a browser, the in-page engine on the
// violating, clean and undeclared fixtures at two viewports, the CLI exit codes, the web probe
// stage's audit requirement, and the interaction gate's rendered-dependency lineage.

const assert = require("node:assert/strict");
const nodeTest = require("node:test");
// The audit suite takes about twenty minutes in one process, longer than a CI shard allows, so the
// interaction-audit-<i>.test.cjs files each run every sixth test (DP_TEST_PART="i/6"). Run this
// file directly to run all of them.
const part = /^(\d+)\/(\d+)$/.exec(process.env.DP_TEST_PART || "");
let seen = 0;
const test = part ? (...args) => (seen++ % Number(part[2]) === Number(part[1]) - 1 ? nodeTest(...args) : undefined) : nodeTest;
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const audit = require("../skill/scripts/interaction-audit.cjs");
const { SCHEMA, auditResultFailure, evaluateProbeFile, validateProbeFile } = require("../skill/scripts/interaction-core.cjs");
const { restingViews } = require("./helpers/audit-views.cjs");
const { captureInteraction } = require("../skill/scripts/interaction-capture-core.cjs");
const { resolvePuppeteer } = require("../skill/scripts/film-capture-core.cjs");
const { resolveBrowser } = require("../skill/scripts/browser-locate.cjs");
const { decide, nextAction, readState, recordGate } = require("../skill/scripts/workflow-core.cjs");
const { initProject: initState } = require("./helpers/decision-receipt.cjs");
const { acceptSections, toBuild, toComponents } = require("./helpers/web-flow.cjs");

const repoRoot = path.resolve(__dirname, "..");
const cli = path.join(repoRoot, "skill/scripts/designer-pipeline.cjs");
const fixtures = path.join(__dirname, "fixtures", "ui-audit");
const PROBES = JSON.parse(fs.readFileSync(path.join(fixtures, "probes.json"), "utf8"));
// The bundled OFL Inter (proportional default figures, tabular ones on request).
const FONT = path.join(repoRoot, "skill/tools/art-motion/fonts/Inter-var.woff");
const VIEWPORTS = ["1280x800", "390x844"];
const LINEAGE = { files: ["index.html"], tokens: [], absent: [], remote: [] };

// Only a missing tool skips, with the resolver's reason; anything else thrown here is a bug.
function browserTools() {
  try {
    resolvePuppeteer(repoRoot, process.env.DESIGN_PIPELINE_PUPPETEER_MODULE);
    const puppeteerModule = process.env.DESIGN_PIPELINE_PUPPETEER_MODULE ? path.resolve(process.env.DESIGN_PIPELINE_PUPPETEER_MODULE) : require.resolve("puppeteer-core", { paths: [repoRoot] });
    return { chrome: resolveBrowser(), puppeteerModule, skip: false };
  } catch (error) {
    if (error.code !== "TOOL_MISSING") throw error;
    return { skip: `no browser for the audit probe (${error.message})` };
  }
}
const tools = browserTools();

const clone = (value) => JSON.parse(JSON.stringify(value));
const probeDoc = (id, ...probes) => ({ schema: SCHEMA, id, url: "index.html", probes });
function tmp(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "interaction-audit-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

// Everything before the components decision, then the decision and manifest the web build stage
// requires (written from scratch).
function prepareWebComponents(dir) {
  toComponents(dir);
  decide(dir, { by: "owner", stage: "components", choice: "scratch", answer: "Write from scratch" });
  fs.writeFileSync(path.join(dir, "component-manifest.json"), JSON.stringify({ fromScratch: true, entries: [] }));
}

// A fixture page staged as a project's index.html with the font beside it.
function stage(t, name, doc, { web = false, html = null } = {}) {
  const dir = tmp(t);
  fs.mkdirSync(path.join(dir, "fonts"));
  fs.copyFileSync(FONT, path.join(dir, "fonts/Inter-var.woff"));
  if (html) fs.writeFileSync(path.join(dir, "index.html"), html);
  else fs.copyFileSync(path.join(fixtures, `${name}.html`), path.join(dir, "index.html"));
  if (name === "clean") fs.copyFileSync(path.join(fixtures, "clean.css"), path.join(dir, "clean.css"));
  if (web) {
    initState(dir, { deliverable: "web", tier: "quick" });
    prepareWebComponents(dir);
  }
  fs.writeFileSync(path.join(dir, "interaction.json"), `${JSON.stringify(doc, null, 2)}\n`);
  return dir;
}

// The real capture layer, in process, evaluated against the staged project.
async function measure(t, name, probes, { html = null } = {}) {
  const doc = probeDoc(`audit-${name}`, ...probes);
  const dir = stage(t, name, doc, { html });
  const recorded = await captureInteraction(path.join(dir, "interaction.json"), { doc: validateProbeFile(doc), chrome: tools.chrome, puppeteerModule: tools.puppeteerModule });
  return evaluateProbeFile(doc, recorded, { project: dir });
}

function run(args) {
  const child = spawnSync(process.execPath, [cli, ...args, "--json"], { encoding: "utf8", windowsHide: true, timeout: 120000 });
  let output = null;
  try { output = JSON.parse(child.stdout); } catch { output = null; }
  return { status: child.status, output, text: child.stdout + child.stderr };
}
const verify = (dir) => run(["verify", "interaction", "--root", dir, "--project-root", dir, "--probe", "interaction.json", "--chrome", tools.chrome, "--puppeteer-module", tools.puppeteerModule]);
const statuses = (row, viewport) => Object.fromEntries(row.coverage.find((entry) => `${entry.viewport.width}x${entry.viewport.height}` === viewport).checks.map((check) => [check.code, check.status]));

// A standard web project up to its probe stage, with a page that loads one stylesheet and whose
// approved section the owner accepted.
function webProject(t) {
  const dir = tmp(t);
  initState(dir, { deliverable: "web", tier: "standard" });
  prepareWebComponents(dir);
  toBuild(dir);
  fs.writeFileSync(path.join(dir, "index.html"), '<!doctype html><link rel="stylesheet" href="site.css"><p>Page</p>');
  fs.writeFileSync(path.join(dir, "site.css"), "html { background: #fff; }\n");
  assert.equal(acceptSections(dir).stage, "probe");
  return dir;
}

test("the audit contract has 52 codes, thirty-four optional checks and the documented defaults", () => {
  assert.equal(audit.AUDIT_CODES.length, 52);
  assert.deepEqual([audit.AUDIT_CODES[0], audit.AUDIT_CODES[5], audit.AUDIT_CODES[11], audit.AUDIT_CODES[16]], ["audit.font-family", "audit.text-contrast", "audit.target-size", "audit.nested-radius"]);
  assert.deepEqual(audit.AUDIT_CODES.slice(17), ["audit.line-length", "audit.line-height", "audit.heading-levels", "audit.reduced-motion", "audit.state-contrast", "audit.motion-properties", "audit.state-room", "audit.feedback-entry", "audit.overlay-room", "audit.scale-adherence", "audit.primary-count", "audit.neutral-gray", "audit.text-wrap", "audit.last-line", "audit.touch-hover", "audit.transition-continuity", "audit.metamorphic", "audit.page-metadata", "audit.share-card", "audit.dead-zone", "audit.boundary-contrast", "audit.focus-obscured", "audit.label-proximity", "audit.cursor", "audit.even-inset", "audit.type-curve", "audit.view-transition-names", "audit.error-reference", "audit.skeleton-match", "audit.keyboard-walk", "audit.accessible-name", "audit.role-match", "audit.state-announced", "audit.chart-scale", "audit.chart-hues"]);
  assert.equal(audit.OPTIONAL_CODES.includes("audit.motion-properties"), false, "the motion check always runs");
  const { essential, layout, blur } = audit.MOTION_PROPERTIES;
  assert.equal(essential, audit.STILL_MOVING.essential, "loading indicators are exempt by the reduced-motion definition");
  for (const property of ["width", "height", "top", "left", "margin", "padding", "inset", "margin-top", "padding-inline-start", "inline-size"]) assert.ok(layout.includes(property), property);
  for (const property of ["transform", "opacity", "max-height", "border-width", "grid-template-rows"]) assert.equal(layout.includes(property), false, property);
  assert.deepEqual([...blur], ["filter", "backdrop-filter"]);
  assert.deepEqual(audit.auditPass("audit").motion, { essential, layout: [...layout], blur: [...blur] }, "the page receives the one definition");
  assert.equal(Object.hasOwn(audit.auditPass("reduced-motion"), "motion"), false);
  assert.deepEqual(audit.OPTIONAL_CODES, ["audit.tabular-numbers", "audit.content-overflow", "audit.control-inset", "audit.layout-gap", "audit.layout-alignment", "audit.nested-radius", "audit.line-length", "audit.line-height", "audit.state-room", "audit.feedback-entry", "audit.overlay-room", "audit.scale-adherence", "audit.primary-count", "audit.neutral-gray", "audit.text-wrap", "audit.last-line", "audit.touch-hover", "audit.transition-continuity", "audit.metamorphic", "audit.share-card", "audit.dead-zone", "audit.boundary-contrast", "audit.focus-obscured", "audit.label-proximity", "audit.cursor", "audit.even-inset", "audit.type-curve", "audit.skeleton-match", "audit.keyboard-walk", "audit.accessible-name", "audit.role-match", "audit.state-announced", "audit.chart-scale", "audit.chart-hues"]);
  const { minFontPx, minTargetPx, minControlGapPx, minControlInsetPx, minLayoutGapPx, contrastNormal, contrastLarge, contrastFocus, contrastBoundary, contrastMax, maxLineCh, minLineHeight, fontSizes, tolerances } = audit.AUDIT_DEFAULTS;
  assert.deepEqual([minFontPx, minTargetPx, minControlGapPx, minControlInsetPx, minLayoutGapPx, contrastNormal, contrastLarge, contrastFocus, contrastBoundary, maxLineCh, minLineHeight], [12, 24, 8, 8, 8, 4.5, 3, 3, 3, 80, 1.3]);
  assert.equal(contrastMax, null, "the contrast cap is the owner's number and has no default");
  assert.deepEqual([...fontSizes], []);
  assert.deepEqual({ ...tolerances }, { alignmentPx: 1, radiusPx: 1, boundsPx: 1, fontSizePx: 0.1, digitWidthPx: 0.5, lineCh: 0.1, lineHeight: 0.005, roomPx: 0.5, skeletonPx: 4, skeletonRatio: 0.05, chartLengthPx: 1, chartLengthRatio: 0.01, chartAreaPx: 2, chartAreaRatio: 0.02 });
  assert.equal(audit.AUDIT_DEFAULTS.maxCategoryHues, 6);
  assert.deepEqual(Object.keys(audit.STATE_PSEUDO_CLASSES), ["hover", "focus-visible"], ":active is not measured");
  assert.equal(audit.REDUCED_MOTION_SETTLE_MS, 1000);
  assert.equal(audit.STILL_MOVING.settleMs, 1000);
  assert.equal(audit.STILL_MOVING.essential, '[role="status"], [role="progressbar"], [role="alert"], [aria-busy="true"]');
  assert.ok(audit.STILL_MOVING.fades.includes("opacity") && !audit.STILL_MOVING.fades.includes("transform") && !audit.STILL_MOVING.fades.includes("background-position"));
  assert.deepEqual(audit.auditPass("reduced-motion").stillMoving, { ...audit.STILL_MOVING, fades: [...audit.STILL_MOVING.fades] }, "the page receives the one definition");
  assert.throws(() => audit.auditPass("snapshot"), /unknown audit pass snapshot/);
  assert.throws(() => audit.auditPass("state", { state: "visited" }), /unknown state visited/);
  assert.equal(audit.auditPass("rest").control, audit.CONTROL_SELECTOR, "the page and the driver's DOM query share one control selector");
});

test("the state passes sum into one audit.state-contrast check and a row without them is incomplete", (t) => {
  const part = (checked, failed = []) => ({ declared: true, checked, failedCount: failed.length, indeterminateCount: 0, failed, indeterminate: [] });
  const finding = { code: "audit.state-contrast", selector: "button", expected: "at least 4.5:1", actual: "2.1:1 (#6b8cf0 on #1d4ed8) in :hover", message: "text contrast in :hover is 2.1:1, below 4.5:1", fix: "Keep the text readable in this state." };
  const combined = audit.combineStateChecks([part(3, [finding]), { ...part(4), notMeasured: [{ selector: ".f", actual: "not measurable in :hover: .f applies a filter" }] }]);
  assert.deepEqual([combined.checked, combined.failedCount, combined.failed.length, combined.notMeasured.length], [7, 1, 1, 1]);
  assert.throws(() => audit.combineStateChecks([part(1)]), /one result per state/);
  const project = tmp(t);
  const viewport = { width: 1280, height: 800 };
  const checks = Object.fromEntries(audit.AUDIT_CODES.map((code) => [code, part(1)]));
  checks["audit.state-contrast"] = null;
  assert.throws(() => audit.summarizeAudit("page-audit", [{ viewport, requests: [], result: { viewport, elements: 1, checks, contractErrors: [] } }], project), /incomplete audit\.state-contrast check/);
});

test("audit options are plain JSON with defaults applied, lists replaced and the file viewport as default", () => {
  const options = audit.auditOptions({ id: "a", kind: "audit", thresholds: { fonts: ["Inter"], minTargetPx: 44, fontSizes: [14, 18] }, declare: { stacks: [".list"] } });
  assert.deepEqual(JSON.parse(JSON.stringify(audit.auditPass("audit", { contract: {} }))).contract, { codes: audit.AUDIT_CODES, optional: audit.OPTIONAL_CODES, maxItems: 100 });
  assert.deepEqual(Object.keys(options), ["thresholds", "declare"], "nothing in the options can skip or waive a result");
  assert.equal(options.thresholds.minTargetPx, 44);
  assert.equal(options.thresholds.minFontPx, 12);
  assert.deepEqual(options.thresholds.fontSizes, [14, 18]);
  assert.deepEqual(options.thresholds.fonts, ["Inter"]);
  assert.deepEqual(options.declare, { numbers: [], stacks: [".list"], controlContainers: [], contentBoxes: [], bodyText: [], alignGroups: [], radiusPairs: [], stateRooms: [], feedbackEntry: null, overlays: [], scales: [], primaryZones: [], neutralSurfaces: [], wrapText: [], headings: [], touch: [], transitions: [], metamorphic: [], metadata: null, hoverLists: [], boundaries: [], scrollers: [], fieldGroups: [], cursors: [], evenBoxes: [], skeletons: [], keyboard: null, a11yTree: null, announce: [], charts: [], typeCurve: [] });
  assert.equal(options.thresholds.contrastMax, null, "no cap unless the probe sets one");
  assert.deepEqual(audit.auditOptions({ id: "a", kind: "audit", thresholds: { fonts: ["Inter"] }, declare: { boundaries: [{ selector: ".check" }], scrollers: [{ container: ".tabs", items: "a", fadePx: 24 }], alignGroups: [{ selector: "header", items: "a, h1", edge: "start", measure: "text" }] } }).declare, { ...options.declare, stacks: [], boundaries: [{ selector: ".check", within: null }], scrollers: [{ container: ".tabs", items: "a", covers: [], fadePx: 24 }], alignGroups: [{ selector: "header", items: "a, h1", edge: "start", measure: "text" }] }, "optional keys become null or empty, and an alignment group measures boxes unless it says text");
  assert.deepEqual(audit.auditOptions({ id: "a", kind: "audit", thresholds: { fonts: ["Inter"] }, declare: { feedbackEntry: { selector: "#report" } } }).declare.feedbackEntry, { selector: "#report", panel: null }, "an undeclared panel is null, not undefined, so the options stay plain JSON");
  assert.deepEqual(clone(options), options, "page.evaluate receives plain JSON");
  assert.deepEqual(validateProbeFile(probeDoc("defaults", { id: "page-audit", kind: "audit", thresholds: { fonts: ["Inter"] } })).probes[0].viewports, [{ width: 1280, height: 800 }]);
  assert.deepEqual(audit.auditViewports(PROBES.clean, { width: 1, height: 1 }), PROBES.clean.viewports);
});

const metaEntry = (relation, more = {}) => ({ relation, ...({ "theme-invariant": { selector: ".card", attribute: "data-theme", values: ["light", "dark"] }, idempotent: { selector: ".card" }, "text-fits": { selector: ".label", texts: ["long"], container: ".row" }, "density-ordered": { selector: ".row", attribute: "data-density", values: ["compact", "roomy"], metric: "height" } })[relation], ...more });
const transitionEntry = (more = {}) => ({ trigger: "button", action: "click", target: "#panel", neighbours: [".next"], maxStepPx: 10, ...more });

test("malformed audit probes are rejected before any browser starts; motion and journey probes keep their contract", (t) => {
  const designExample = { id: "page-audit", kind: "audit", viewports: [{ width: 1280, height: 800 }, { width: 390, height: 844 }], thresholds: { fonts: ["Inter", "system-ui"], fontSizes: [12, 14, 16, 20, 24, 32, 48] }, declare: { numbers: [".price"], stacks: [".card-list"], controlContainers: [".toolbar"], alignGroups: [{ selector: ".hero", items: ".hero > *", edge: "start" }], radiusPairs: [{ outer: ".card", inner: ".card > img" }], contentBoxes: [".card"] } };
  assert.deepEqual(audit.validateAuditProbe(designExample), [], "the design example is a valid probe");
  assert.deepEqual(audit.validateAuditProbe({ ...designExample, declare: { radiusPairs: [{ outer: ".card", inner: ".card > button", own: 8 }] } }), [], "a radius pair may declare the inner surface's own radius");
  assert.deepEqual(audit.auditOptions({ ...designExample, declare: { radiusPairs: [{ outer: ".card", inner: ".card > img" }, { outer: ".dialog", inner: ".dialog > button", own: 6 }] } }).declare.radiusPairs, [{ outer: ".card", inner: ".card > img", own: null }, { outer: ".dialog", inner: ".dialog > button", own: 6 }], "an undeclared own radius is null");
  for (const relation of ["theme-invariant", "idempotent", "text-fits", "density-ordered"]) assert.deepEqual(audit.validateAuditProbe({ ...designExample, declare: { metamorphic: [metaEntry(relation)] } }), [], `a valid ${relation} entry`);
  const noWaiver = /unsupported properties: (exclude|exceptions).*No probe field can skip or waive a result/;
  for (const [label, mutate, pattern] of [
    ["unknown field", (probe) => { probe.colour = "red"; }, /unsupported properties: colour/],
    ["exceptions", (probe) => { probe.exceptions = [{ selector: ".card", codes: ["audit.text-contrast"], reason: "Checked by hand" }]; }, noWaiver],
    ["exclude", (probe) => { probe.exclude = [".chat-widget"]; }, noWaiver],
    ["missing fonts", (probe) => { delete probe.thresholds.fonts; }, /thresholds\.fonts is missing/],
    ["missing thresholds", (probe) => { delete probe.thresholds; }, /thresholds\.fonts is missing/],
    ["empty fonts", (probe) => { probe.thresholds.fonts = []; }, /thresholds\.fonts must be a non-empty list of font family names/],
    ["empty selector", (probe) => { probe.declare.stacks = [" "]; }, /declare\.stacks\[0\] must be a non-empty selector/],
    ["non-positive threshold", (probe) => { probe.thresholds.minTargetPx = 0; }, /minTargetPx must be a positive number/],
    ["negative own radius", (probe) => { probe.declare.radiusPairs = [{ outer: ".card", inner: ".card > img", own: -2 }]; }, /declare\.radiusPairs\[0\]\.own must be the inner surface's own radius in px, 0 or more/],
    ["own radius as text", (probe) => { probe.declare.radiusPairs = [{ outer: ".card", inner: ".card > img", own: "8px" }]; }, /declare\.radiusPairs\[0\]\.own must be the inner surface's own radius in px/],
    ["duplicate viewport", (probe) => { probe.viewports.push({ width: 390, height: 844 }); }, /duplicates viewport 390x844/],
    ["empty body text selector", (probe) => { probe.declare.bodyText = [""]; }, /declare\.bodyText\[0\] must be a non-empty selector/],
    ["non-positive line height", (probe) => { probe.thresholds.minLineHeight = 0; }, /minLineHeight must be a positive number/],
    ["focus contrast above 21", (probe) => { probe.thresholds.contrastFocus = 22; }, /contrastFocus cannot exceed 21/],
    ["empty state rooms", (probe) => { probe.declare.stateRooms = []; }, /declare\.stateRooms must be a list of 1 to 20/],
    ["twenty-one state rooms", (probe) => { probe.declare.stateRooms = Array.from({ length: 21 }, () => ({ selector: ".tab", states: [{ name: "rest" }, { name: "on", classes: ["on"] }] })); }, /declare\.stateRooms must be a list of 1 to 20/],
    ["one state", (probe) => { probe.declare.stateRooms = [{ selector: ".tab", states: [{ name: "rest" }] }]; }, /declare\.stateRooms\[0\]\.states must list 2 to 8 states/],
    ["nine states", (probe) => { probe.declare.stateRooms = [{ selector: ".tab", states: Array.from({ length: 9 }, (_, index) => ({ name: `s${index}` })) }]; }, /declare\.stateRooms\[0\]\.states must list 2 to 8 states/],
    ["repeated state name", (probe) => { probe.declare.stateRooms = [{ selector: ".tab", states: [{ name: "rest" }, { name: "rest", classes: ["on"] }] }]; }, /declare\.stateRooms\[0\]\.states\[1\]\.name repeats the state name rest/],
    ["attribute value that is not a string", (probe) => { probe.declare.stateRooms = [{ selector: ".tab", states: [{ name: "rest" }, { name: "on", attributes: { "aria-selected": true } }] }]; }, /declare\.stateRooms\[0\]\.states\[1\]\.attributes\.aria-selected must be a string/],
    ["baseline that sets something", (probe) => { probe.declare.stateRooms = [{ selector: ".tab", states: [{ name: "rest", classes: ["on"] }, { name: "on" }] }]; }, /declare\.stateRooms\[0\]\.states\[0\] is the baseline and sets nothing/],
    ["empty state room selector", (probe) => { probe.declare.stateRooms = [{ selector: " ", states: [{ name: "rest" }, { name: "on", classes: ["on"] }] }]; }, /declare\.stateRooms\[0\]\.selector must be a non-empty selector/],
    ["state room without states", (probe) => { probe.declare.stateRooms = [{ selector: ".tab" }]; }, /declare\.stateRooms\[0\] is missing states/],
    ["feedback entry that is a string", (probe) => { probe.declare.feedbackEntry = "[data-feedback-entry]"; }, /declare\.feedbackEntry must be \{ "selector", "panel" \}/],
    ["feedback entry without a selector", (probe) => { probe.declare.feedbackEntry = { panel: "[data-feedback-panel]" }; }, /declare\.feedbackEntry is missing selector/],
    ["feedback entry with an empty selector", (probe) => { probe.declare.feedbackEntry = { selector: " " }; }, /declare\.feedbackEntry\.selector must be a non-empty selector/],
    ["feedback entry with an empty panel", (probe) => { probe.declare.feedbackEntry = { selector: "button", panel: "" }; }, /declare\.feedbackEntry\.panel must be a non-empty selector/],
    ["feedback entry with an unknown key", (probe) => { probe.declare.feedbackEntry = { selector: "button", clicks: 1 }; }, /declare\.feedbackEntry has unsupported properties: clicks/],
    ["empty overlays", (probe) => { probe.declare.overlays = []; }, /declare\.overlays must be a list of 1 to 20/],
    ["twenty-one overlays", (probe) => { probe.declare.overlays = Array.from({ length: 21 }, () => ({ trigger: "button", overlay: "#o", action: "click" })); }, /declare\.overlays must be a list of 1 to 20/],
    ["overlay without an action", (probe) => { probe.declare.overlays = [{ trigger: "button", overlay: "#o" }]; }, /declare\.overlays\[0\] is missing action/],
    ["overlay with an unknown action", (probe) => { probe.declare.overlays = [{ trigger: "button", overlay: "#o", action: "drag" }]; }, /declare\.overlays\[0\]\.action must be one of hover, focus, click/],
    ["overlay with an empty trigger", (probe) => { probe.declare.overlays = [{ trigger: " ", overlay: "#o", action: "click" }]; }, /declare\.overlays\[0\]\.trigger must be a non-empty selector/],
    ["overlay without an overlay selector", (probe) => { probe.declare.overlays = [{ trigger: "button", action: "click" }]; }, /declare\.overlays\[0\] is missing overlay/],
    ["overlay with an empty sticky list", (probe) => { probe.declare.overlays = [{ trigger: "button", overlay: "#o", action: "click", sticky: [] }]; }, /declare\.overlays\[0\]\.sticky must be a list of 1 to 4 selectors/],
    ["overlay with an empty sticky selector", (probe) => { probe.declare.overlays = [{ trigger: "button", overlay: "#o", action: "click", sticky: [""] }]; }, /declare\.overlays\[0\]\.sticky\[0\] must be a non-empty selector/],
    ["overlay with an unknown key", (probe) => { probe.declare.overlays = [{ trigger: "button", overlay: "#o", action: "click", delay: 5 }]; }, /declare\.overlays\[0\] has unsupported properties: delay/],
    ["empty scales", (probe) => { probe.declare.scales = []; }, /declare\.scales must be a list of 1 to 10/],
    ["eleven scales", (probe) => { probe.declare.scales = Array.from({ length: 11 }, () => ({ property: "padding", values: [4] })); }, /declare\.scales must be a list of 1 to 10/],
    ["scale without a property", (probe) => { probe.declare.scales = [{ values: [4] }]; }, /declare\.scales\[0\] is missing property/],
    ["scale without values", (probe) => { probe.declare.scales = [{ property: "padding" }]; }, /declare\.scales\[0\] is missing values/],
    ["scale of an unknown property", (probe) => { probe.declare.scales = [{ property: "margin", values: [4] }]; }, /declare\.scales\[0\]\.property must be one of font-size, gap, padding, border-radius, transition-duration/],
    ["scale with no values", (probe) => { probe.declare.scales = [{ property: "padding", values: [] }]; }, /declare\.scales\[0\]\.values must be a list of 1 to 64 positive numbers/],
    ["scale with a zero step", (probe) => { probe.declare.scales = [{ property: "padding", values: [0, 4] }]; }, /declare\.scales\[0\]\.values must be a list of 1 to 64 positive numbers/],
    ["scale with a text step", (probe) => { probe.declare.scales = [{ property: "padding", values: ["4px"] }]; }, /declare\.scales\[0\]\.values must be a list of 1 to 64 positive numbers/],
    ["scale with a negative tolerance", (probe) => { probe.declare.scales = [{ property: "padding", values: [4], tolerance: -1 }]; }, /declare\.scales\[0\]\.tolerance must be a number of 0 or more/],
    ["scale with an empty selector", (probe) => { probe.declare.scales = [{ property: "padding", values: [4], selector: " " }]; }, /declare\.scales\[0\]\.selector must be a non-empty selector/],
    ["scale with an unknown key", (probe) => { probe.declare.scales = [{ property: "padding", values: [4], preset: "grid-4" }]; }, /declare\.scales\[0\] has unsupported properties: preset/],
    ["scales that is not a list", (probe) => { probe.declare.scales = { property: "padding" }; }, /declare\.scales must be a list of 1 to 10/],
    ["empty primaryZones", (probe) => { probe.declare.primaryZones = []; }, /declare\.primaryZones must be a list of 1 to 20/],
    ["twenty-one primaryZones", (probe) => { probe.declare.primaryZones = Array.from({ length: 21 }, () => ({ zone: ".a", primary: ".b" })); }, /declare\.primaryZones must be a list of 1 to 20/],
    ["primary zone without a primary", (probe) => { probe.declare.primaryZones = [{ zone: ".a" }]; }, /declare\.primaryZones\[0\] is missing primary/],
    ["primary zone without a zone", (probe) => { probe.declare.primaryZones = [{ primary: ".b" }]; }, /declare\.primaryZones\[0\] is missing zone/],
    ["primary zone with an empty zone", (probe) => { probe.declare.primaryZones = [{ zone: " ", primary: ".b" }]; }, /declare\.primaryZones\[0\]\.zone must be a non-empty selector/],
    ["primary zone with an unknown key", (probe) => { probe.declare.primaryZones = [{ zone: ".a", primary: ".b", max: 2 }]; }, /declare\.primaryZones\[0\] has unsupported properties: max/],
    ["neutral surface without maxChroma", (probe) => { probe.declare.neutralSurfaces = [{ selector: ".a" }]; }, /declare\.neutralSurfaces\[0\] is missing maxChroma/],
    ["neutral surface with a negative maxChroma", (probe) => { probe.declare.neutralSurfaces = [{ selector: ".a", maxChroma: -0.01 }]; }, /declare\.neutralSurfaces\[0\]\.maxChroma must be a number of 0 or more/],
    ["neutral surface with a text maxChroma", (probe) => { probe.declare.neutralSurfaces = [{ selector: ".a", maxChroma: "0.02" }]; }, /declare\.neutralSurfaces\[0\]\.maxChroma must be a number of 0 or more/],
    ["neutral surface with an infinite maxChroma", (probe) => { probe.declare.neutralSurfaces = [{ selector: ".a", maxChroma: Infinity }]; }, /declare\.neutralSurfaces\[0\]\.maxChroma must be a number of 0 or more/],
    ["neutral surfaces that is not a list", (probe) => { probe.declare.neutralSurfaces = { selector: ".a" }; }, /declare\.neutralSurfaces must be a list of 1 to 20/],
    ["wrap text without expect", (probe) => { probe.declare.wrapText = [{ selector: ".a" }]; }, /declare\.wrapText\[0\] is missing expect/],
    ["wrap text expecting something else", (probe) => { probe.declare.wrapText = [{ selector: ".a", expect: "stable" }]; }, /declare\.wrapText\[0\]\.expect must be one of balance, pretty/],
    ["wrap text with an empty selector", (probe) => { probe.declare.wrapText = [{ selector: "", expect: "balance" }]; }, /declare\.wrapText\[0\]\.selector must be a non-empty selector/],
    ["heading without minLastLineChars", (probe) => { probe.declare.headings = [{ selector: "h1" }]; }, /declare\.headings\[0\] is missing minLastLineChars/],
    ["heading with a zero minimum", (probe) => { probe.declare.headings = [{ selector: "h1", minLastLineChars: 0 }]; }, /declare\.headings\[0\]\.minLastLineChars must be a positive whole number/],
    ["heading with a fractional minimum", (probe) => { probe.declare.headings = [{ selector: "h1", minLastLineChars: 1.5 }]; }, /declare\.headings\[0\]\.minLastLineChars must be a positive whole number/],
    ["heading with an unknown key", (probe) => { probe.declare.headings = [{ selector: "h1", minLastLineChars: 2, maxLines: 3 }]; }, /declare\.headings\[0\] has unsupported properties: maxLines/],
    ["touch with expectTapHighlight other than none", (probe) => { probe.declare.touch = [{ selector: "button", expectTapHighlight: "transparent" }]; }, /declare\.touch\[0\]\.expectTapHighlight must be none/],
    ["touch with an unknown key", (probe) => { probe.declare.touch = [{ selector: "button", hover: true }]; }, /declare\.touch\[0\] has unsupported properties: hover/],
    ["touch that is empty", (probe) => { probe.declare.touch = []; }, /declare\.touch must be a list of 1 to 20/],
    ["a contrast cap of 1", (probe) => { probe.thresholds.contrastMax = 1; }, /thresholds\.contrastMax must be above 1/],
    ["a contrast cap above 21", (probe) => { probe.thresholds.contrastMax = 22; }, /thresholds\.contrastMax cannot exceed 21/],
    ["a boundary contrast of 0", (probe) => { probe.declare.boundaries = [{ selector: ".a" }]; probe.thresholds.contrastBoundary = 0; }, /thresholds\.contrastBoundary must be a positive number/],
    ["an alignment group measuring ink", (probe) => { probe.declare.alignGroups = [{ selector: ".a", items: ".b", edge: "start", measure: "ink" }]; }, /declare\.alignGroups\[0\]\.measure has invalid value ink; allowed: box, text/],
    ["a hover list without items", (probe) => { probe.declare.hoverLists = [{ list: "nav" }]; }, /declare\.hoverLists\[0\] is missing items/],
    ["a boundary with an empty within", (probe) => { probe.declare.boundaries = [{ selector: ".a", within: " " }]; }, /declare\.boundaries\[0\]\.within must be a non-empty selector/],
    ["a field group without a control", (probe) => { probe.declare.fieldGroups = [{ selector: ".field", label: "label" }]; }, /declare\.fieldGroups\[0\] is missing control/],
    ["a cursor that is not a keyword", (probe) => { probe.declare.cursors = [{ selector: "a", expect: "hand" }]; }, /declare\.cursors\[0\]\.expect must be one of auto, default, pointer/],
    ["even boxes that is empty", (probe) => { probe.declare.evenBoxes = []; }, /declare\.evenBoxes must be a list of 1 to 20/],
    ["a type curve with neither curve", (probe) => { probe.declare.typeCurve = [{ selector: "p" }]; }, /declare\.typeCurve\[0\] needs tracking, leading or both/],
    ["a rising tracking curve", (probe) => { probe.declare.typeCurve = [{ selector: "p", tracking: { a: 0, b: 0.1, c: 0.1 } }]; }, /declare\.typeCurve\[0\]\.tracking must be/],
    ["a looser display leading", (probe) => { probe.declare.typeCurve = [{ selector: "p", leading: { body: { size: 16, ratio: 1.4 }, display: { size: 48, ratio: 1.6 } } }]; }, /declare\.typeCurve\[0\]\.leading must be/],
    ["empty skeletons", (probe) => { probe.declare.skeletons = []; }, /declare\.skeletons must be a list of 1 to 20/],
    ["a skeleton without loading", (probe) => { probe.declare.skeletons = [{ selector: ".card" }]; }, /declare\.skeletons\[0\] is missing loading/],
    ["a loading state that sets nothing", (probe) => { probe.declare.skeletons = [{ selector: ".card", loading: {} }]; }, /declare\.skeletons\[0\]\.loading sets nothing/],
    ["a skeleton class with a space", (probe) => { probe.declare.skeletons = [{ selector: ".card", loading: { classes: ["is loading"] } }]; }, /declare\.skeletons\[0\]\.loading\.classes must be a list of class names without spaces/],
    ["a skeleton attribute that is not a string", (probe) => { probe.declare.skeletons = [{ selector: ".card", loading: { attributes: { "aria-busy": true } } }]; }, /declare\.skeletons\[0\]\.loading\.attributes\.aria-busy must be a string/],
    ["keyboard that is false", (probe) => { probe.declare.keyboard = false; }, /declare\.keyboard must be true or \{ "within": selector \}/],
    ["keyboard with an empty within", (probe) => { probe.declare.keyboard = { within: " " }; }, /declare\.keyboard\.within must be a non-empty selector/],
    ["keyboard with an unknown key", (probe) => { probe.declare.keyboard = { inside: "main" }; }, /declare\.keyboard has unsupported properties: inside/],
    ["a11yTree that is false", (probe) => { probe.declare.a11yTree = false; }, /declare\.a11yTree must be true or \{ "within": selector \}/],
    ["a11yTree with an empty within", (probe) => { probe.declare.a11yTree = { within: " " }; }, /declare\.a11yTree\.within must be a non-empty selector/],
    ["a11yTree with an unknown key", (probe) => { probe.declare.a11yTree = { inside: "main" }; }, /declare\.a11yTree has unsupported properties: inside/],
    ["announce that is not a list", (probe) => { probe.declare.announce = { selector: ".t" }; }, /declare\.announce must be a list of 1 to 20/],
    ["an announce entry with neither expect nor message", (probe) => { probe.declare.announce = [{ selector: ".t", states: [{ name: "a" }, { name: "b", classes: ["on"] }] }]; }, /declare\.announce\[0\] needs expect \(with selector and states\) or message \(with live\), and not both/],
    ["an announce entry with expect and message", (probe) => { probe.declare.announce = [{ message: ".t", live: true, expect: { expanded: true } }]; }, /declare\.announce\[0\] needs expect .* and not both/],
    ["an expectation without states", (probe) => { probe.declare.announce = [{ selector: ".t", expect: { expanded: true } }]; }, /declare\.announce\[0\] is missing states/],
    ["an expectation of an unknown state", (probe) => { probe.declare.announce = [{ selector: ".t", states: [{ name: "a" }, { name: "b", classes: ["on"] }], expect: { open: true } }]; }, /declare\.announce\[0\]\.expect has unsupported properties: open/],
    ["an expectation that is not a boolean", (probe) => { probe.declare.announce = [{ selector: ".t", states: [{ name: "a" }, { name: "b", classes: ["on"] }], expect: { expanded: "yes" } }]; }, /declare\.announce\[0\]\.expect\.expanded must be true or false/],
    ["mixed on a state without one", (probe) => { probe.declare.announce = [{ selector: ".t", states: [{ name: "a" }, { name: "b", classes: ["on"] }], expect: { expanded: "mixed" } }]; }, /declare\.announce\[0\]\.expect\.expanded must be true or false/],
    ["an announce baseline that sets something", (probe) => { probe.declare.announce = [{ selector: ".t", states: [{ name: "a", classes: ["on"] }, { name: "b" }], expect: { checked: true } }]; }, /declare\.announce\[0\]\.states\[0\] is the baseline and sets nothing/],
    ["a message that is not live", (probe) => { probe.declare.announce = [{ message: ".toast", live: false }]; }, /declare\.announce\[0\]\.live must be true/],
    ["a message with a selector and no states", (probe) => { probe.declare.announce = [{ message: ".toast", live: true, selector: "button" }]; }, /declare\.announce\[0\] needs selector and states together/],
    ["a scroller with nothing to stay clear of", (probe) => { probe.declare.scrollers = [{ container: ".tabs", items: "a" }]; }, /declare\.scrollers\[0\] needs covers, fadePx or both/],
    ["a scroller with a fade of 0", (probe) => { probe.declare.scrollers = [{ container: ".tabs", items: "a", fadePx: 0 }]; }, /declare\.scrollers\[0\]\.fadePx must be the width of the fade/],
    ["a scroller with seven covers", (probe) => { probe.declare.scrollers = [{ container: ".tabs", items: "a", covers: Array.from({ length: 7 }, (_, at) => `.c${at}`) }]; }, /declare\.scrollers\[0\]\.covers must be a list of 1 to 6 selectors/],
    ["scrollers that is not a list", (probe) => { probe.declare.scrollers = { container: ".tabs" }; }, /declare\.scrollers must be a list of 1 to 20/],
    ["overlays that is not a list", (probe) => { probe.declare.overlays = { trigger: "button" }; }, /declare\.overlays must be a list of 1 to 20/],
    ["empty transitions", (probe) => { probe.declare.transitions = []; }, /declare\.transitions must be a list of 1 to 10/],
    ["eleven transitions", (probe) => { probe.declare.transitions = Array.from({ length: 11 }, () => transitionEntry()); }, /declare\.transitions must be a list of 1 to 10/],
    ["transitions that is not a list", (probe) => { probe.declare.transitions = transitionEntry(); }, /declare\.transitions must be a list of 1 to 10/],
    ["transition without maxStepPx", (probe) => { const entry = transitionEntry(); delete entry.maxStepPx; probe.declare.transitions = [entry]; }, /declare\.transitions\[0\] is missing maxStepPx/],
    ["transition without a target", (probe) => { const entry = transitionEntry(); delete entry.target; probe.declare.transitions = [entry]; }, /declare\.transitions\[0\] is missing target/],
    ["transition without neighbours", (probe) => { const entry = transitionEntry(); delete entry.neighbours; probe.declare.transitions = [entry]; }, /declare\.transitions\[0\] is missing neighbours/],
    ["transition with an empty neighbour list", (probe) => { probe.declare.transitions = [transitionEntry({ neighbours: [] })]; }, /declare\.transitions\[0\]\.neighbours must be a list of 1 to 6 selectors/],
    ["transition with seven neighbours", (probe) => { probe.declare.transitions = [transitionEntry({ neighbours: Array.from({ length: 7 }, (_, at) => `.n${at}`) })]; }, /declare\.transitions\[0\]\.neighbours must be a list of 1 to 6 selectors/],
    ["transition with an empty neighbour selector", (probe) => { probe.declare.transitions = [transitionEntry({ neighbours: [" "] })]; }, /declare\.transitions\[0\]\.neighbours\[0\] must be a non-empty selector/],
    ["transition with an unknown action", (probe) => { probe.declare.transitions = [transitionEntry({ action: "drag" })]; }, /declare\.transitions\[0\]\.action must be one of click, hover, focus/],
    ["transition with a zero maxStepPx", (probe) => { probe.declare.transitions = [transitionEntry({ maxStepPx: 0 })]; }, /declare\.transitions\[0\]\.maxStepPx must be a positive number of pixels/],
    ["transition with a text maxStepPx", (probe) => { probe.declare.transitions = [transitionEntry({ maxStepPx: "5" })]; }, /declare\.transitions\[0\]\.maxStepPx must be a positive number of pixels/],
    ["transition with an infinite maxStepPx", (probe) => { probe.declare.transitions = [transitionEntry({ maxStepPx: Infinity })]; }, /declare\.transitions\[0\]\.maxStepPx must be a positive number of pixels/],
    ["transition with a text endShiftPx", (probe) => { probe.declare.transitions = [transitionEntry({ endShiftPx: "0" })]; }, /declare\.transitions\[0\]\.endShiftPx must be a number of pixels/],
    ["transition with an anchor and no originMaxPx", (probe) => { probe.declare.transitions = [transitionEntry({ anchor: "button" })]; }, /declare\.transitions\[0\] needs anchor and originMaxPx together/],
    ["transition with originMaxPx and no anchor", (probe) => { probe.declare.transitions = [transitionEntry({ originMaxPx: 4 })]; }, /declare\.transitions\[0\] needs anchor and originMaxPx together/],
    ["transition with a negative originMaxPx", (probe) => { probe.declare.transitions = [transitionEntry({ anchor: "button", originMaxPx: -1 })]; }, /declare\.transitions\[0\]\.originMaxPx must be a number of 0 or more/],
    ["transition with a text requireEaseOut", (probe) => { probe.declare.transitions = [transitionEntry({ requireEaseOut: "yes" })]; }, /declare\.transitions\[0\]\.requireEaseOut must be true or false/],
    ["transition with a retrace and no reverse", (probe) => { probe.declare.transitions = [transitionEntry({ retrace: 3 })]; }, /declare\.transitions\[0\] retrace needs reverse/],
    ["transition with a negative retrace", (probe) => { probe.declare.transitions = [transitionEntry({ reverse: "button", retrace: -1 })]; }, /declare\.transitions\[0\]\.retrace must be a tolerance of 0 or more pixels/],
    ["transition with an empty reverse", (probe) => { probe.declare.transitions = [transitionEntry({ reverse: "" })]; }, /declare\.transitions\[0\]\.reverse must be a non-empty selector/],
    ["transition with an empty trigger", (probe) => { probe.declare.transitions = [transitionEntry({ trigger: " " })]; }, /declare\.transitions\[0\]\.trigger must be a non-empty selector/],
    ["transition with an unknown key", (probe) => { probe.declare.transitions = [transitionEntry({ duration: 200 })]; }, /declare\.transitions\[0\] has unsupported properties: duration/],
    ["empty metamorphic", (probe) => { probe.declare.metamorphic = []; }, /declare\.metamorphic must be a list of 1 to 20/],
    ["twenty-one metamorphic", (probe) => { probe.declare.metamorphic = Array.from({ length: 21 }, () => metaEntry("idempotent")); }, /declare\.metamorphic must be a list of 1 to 20/],
    ["metamorphic that is not a list", (probe) => { probe.declare.metamorphic = metaEntry("idempotent"); }, /declare\.metamorphic must be a list of 1 to 20/],
    ["metamorphic entry that is not an object", (probe) => { probe.declare.metamorphic = ["idempotent"]; }, /declare\.metamorphic\[0\] must be \{ "relation"/],
    ["metamorphic without a relation", (probe) => { const entry = metaEntry("idempotent"); delete entry.relation; probe.declare.metamorphic = [entry]; }, /declare\.metamorphic\[0\] is missing relation/],
    ["metamorphic with an unknown relation", (probe) => { probe.declare.metamorphic = [metaEntry("idempotent", { relation: "viewport-widening" })]; }, /declare\.metamorphic\[0\]\.relation must be one of theme-invariant, idempotent, text-fits, density-ordered/],
    ["theme-invariant without values", (probe) => { const entry = metaEntry("theme-invariant"); delete entry.values; probe.declare.metamorphic = [entry]; }, /declare\.metamorphic\[0\] is missing values \(theme-invariant needs selector, attribute, values\)/],
    ["theme-invariant without an attribute", (probe) => { const entry = metaEntry("theme-invariant"); delete entry.attribute; probe.declare.metamorphic = [entry]; }, /declare\.metamorphic\[0\] is missing attribute/],
    ["theme-invariant with one value", (probe) => { probe.declare.metamorphic = [metaEntry("theme-invariant", { values: ["light"] })]; }, /declare\.metamorphic\[0\]\.values must be a list of 2 to 8 non-empty strings/],
    ["theme-invariant with nine values", (probe) => { probe.declare.metamorphic = [metaEntry("theme-invariant", { values: Array.from({ length: 9 }, (_, at) => `t${at}`) })]; }, /declare\.metamorphic\[0\]\.values must be a list of 2 to 8 non-empty strings/],
    ["theme-invariant with an empty value", (probe) => { probe.declare.metamorphic = [metaEntry("theme-invariant", { values: ["light", " "] })]; }, /declare\.metamorphic\[0\]\.values must be a list of 2 to 8 non-empty strings/],
    ["theme-invariant with a number value", (probe) => { probe.declare.metamorphic = [metaEntry("theme-invariant", { values: ["light", 2] })]; }, /declare\.metamorphic\[0\]\.values must be a list of 2 to 8 non-empty strings/],
    ["theme-invariant with a repeated value", (probe) => { probe.declare.metamorphic = [metaEntry("theme-invariant", { values: ["light", "light"] })]; }, /declare\.metamorphic\[0\]\.values repeats a value/],
    ["theme-invariant with a bad attribute name", (probe) => { probe.declare.metamorphic = [metaEntry("theme-invariant", { attribute: "data theme" })]; }, /declare\.metamorphic\[0\]\.attribute must be an attribute name/],
    ["theme-invariant with an empty selector", (probe) => { probe.declare.metamorphic = [metaEntry("theme-invariant", { selector: " " })]; }, /declare\.metamorphic\[0\]\.selector must be a non-empty selector/],
    ["theme-invariant with a key of another relation", (probe) => { probe.declare.metamorphic = [metaEntry("theme-invariant", { metric: "height" })]; }, /declare\.metamorphic\[0\] has unsupported properties: metric; allowed: relation, selector, attribute, values/],
    ["idempotent with an attribute", (probe) => { probe.declare.metamorphic = [metaEntry("idempotent", { attribute: "data-theme" })]; }, /declare\.metamorphic\[0\] has unsupported properties: attribute; allowed: relation, selector/],
    ["idempotent without a selector", (probe) => { const entry = metaEntry("idempotent"); delete entry.selector; probe.declare.metamorphic = [entry]; }, /declare\.metamorphic\[0\] is missing selector/],
    ["text-fits without texts", (probe) => { const entry = metaEntry("text-fits"); delete entry.texts; probe.declare.metamorphic = [entry]; }, /declare\.metamorphic\[0\] is missing texts/],
    ["text-fits without a container", (probe) => { const entry = metaEntry("text-fits"); delete entry.container; probe.declare.metamorphic = [entry]; }, /declare\.metamorphic\[0\] is missing container/],
    ["text-fits with an empty text list", (probe) => { probe.declare.metamorphic = [metaEntry("text-fits", { texts: [] })]; }, /declare\.metamorphic\[0\]\.texts must be a list of 1 to 8 non-empty strings/],
    ["text-fits with nine texts", (probe) => { probe.declare.metamorphic = [metaEntry("text-fits", { texts: Array.from({ length: 9 }, (_, at) => `text ${at}`) })]; }, /declare\.metamorphic\[0\]\.texts must be a list of 1 to 8 non-empty strings/],
    ["text-fits with an empty text", (probe) => { probe.declare.metamorphic = [metaEntry("text-fits", { texts: ["long", ""] })]; }, /declare\.metamorphic\[0\]\.texts must be a list of 1 to 8 non-empty strings/],
    ["text-fits with a text that is a string", (probe) => { probe.declare.metamorphic = [metaEntry("text-fits", { texts: "long" })]; }, /declare\.metamorphic\[0\]\.texts must be a list of 1 to 8 non-empty strings/],
    ["text-fits with an empty container", (probe) => { probe.declare.metamorphic = [metaEntry("text-fits", { container: "" })]; }, /declare\.metamorphic\[0\]\.container must be a non-empty selector/],
    ["density-ordered without a metric", (probe) => { const entry = metaEntry("density-ordered"); delete entry.metric; probe.declare.metamorphic = [entry]; }, /declare\.metamorphic\[0\] is missing metric/],
    ["density-ordered with an unknown metric", (probe) => { probe.declare.metamorphic = [metaEntry("density-ordered", { metric: "margin" })]; }, /declare\.metamorphic\[0\]\.metric must be one of height, gap, padding/],
    ["density-ordered with a tolerance", (probe) => { probe.declare.metamorphic = [metaEntry("density-ordered", { tolerance: 1 })]; }, /declare\.metamorphic\[0\] has unsupported properties: tolerance/],
    ["the second entry is the one that is wrong", (probe) => { probe.declare.metamorphic = [metaEntry("idempotent"), metaEntry("density-ordered", { values: ["compact"] })]; }, /declare\.metamorphic\[1\]\.values must be a list of 2 to 8/],
  ]) {
    const probe = clone(PROBES.clean);
    mutate(probe);
    assert.ok(audit.validateAuditProbe(probe).some((error) => pattern.test(error)), label);
    assert.throws(() => validateProbeFile(probeDoc("bad", probe)), pattern, label);
  }
  // The canonical motion probe is unchanged by normalization, and a stray kind is still refused.
  const motion = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "interaction-samples.json"), "utf8")).document;
  const normalized = validateProbeFile(motion);
  assert.equal(Object.hasOwn(normalized.probes[0], "viewports"), false);
  assert.throws(() => validateProbeFile({ ...motion, probes: [{ ...motion.probes[0], kind: "motion" }] }), /kind has invalid value motion/);

  // Through the CLI: each contract error exits 1 although the browser given could never start,
  // and leaves no gate and no evidence behind.
  const unreachable = ["--chrome", process.execPath, "--puppeteer-module", path.join(os.tmpdir(), "no-puppeteer-core-here")];
  const rejectedBeforeBrowser = (label, doc, pattern, code = null) => {
    const dir = tmp(t);
    initState(dir, { deliverable: "web", tier: "quick" });
    fs.writeFileSync(path.join(dir, "index.html"), "<p>page</p>");
    fs.writeFileSync(path.join(dir, "interaction.json"), JSON.stringify(doc));
    const rejected = run(["verify", "interaction", "--root", dir, "--project-root", dir, "--probe", "interaction.json", ...unreachable]);
    assert.equal(rejected.status, 1, `${label}: ${rejected.text}`);
    assert.match(rejected.output.error.message, pattern, label);
    if (code) assert.equal(rejected.output.error.code, code, label);
    assert.equal(readState(dir).gates?.interaction, undefined, `${label}: no gate is recorded`);
    assert.equal(fs.existsSync(path.join(dir, "evidence")), false, `${label}: no evidence is written`);
  };
  const broken = clone(PROBES.clean);
  broken.viewports.push({ width: 1280, height: 800 });
  rejectedBeforeBrowser("duplicate viewport", probeDoc("bad", broken), /^interaction probe: .*duplicates viewport 1280x800/);
  rejectedBeforeBrowser("exceptions", probeDoc("bad", { ...clone(PROBES.clean), exceptions: [{ codes: ["audit.nested-radius"], reason: "No nested surfaces" }] }), /^interaction probe: .*unsupported properties: exceptions/);
  rejectedBeforeBrowser("exclude", probeDoc("bad", { ...clone(PROBES.clean), exclude: [".chat-widget"] }), /^interaction probe: .*unsupported properties: exclude/);
  const fontless = clone(PROBES.clean);
  delete fontless.thresholds.fonts;
  rejectedBeforeBrowser("no fonts", probeDoc("bad", fontless), /^interaction probe: .*thresholds\.fonts is missing/);
  rejectedBeforeBrowser("remote page", { ...probeDoc("remote", clone(PROBES.clean)), url: "http://127.0.0.1:8080/index.html" }, /audit probe measures a local page inside the project.*Fix: set "url" to the project's local index\.html/, "AUDIT_PAGE_NOT_LOCAL");

  // A local page outside the project cannot be named at all: the probe sits in the project and its
  // url may not escape the probe's directory.
  const dir = tmp(t);
  fs.mkdirSync(path.join(dir, "project"));
  fs.writeFileSync(path.join(dir, "index.html"), "<p>page</p>");
  fs.writeFileSync(path.join(dir, "project", "interaction.json"), JSON.stringify({ ...probeDoc("outside", clone(PROBES.clean)), url: "../index.html" }));
  const outside = run(["verify", "interaction", "--root", dir, "--project-root", "project", "--probe", "project/interaction.json", ...unreachable]);
  assert.equal(outside.status, 1, outside.text);
  assert.match(outside.output.error.message, /url must not escape the probe file's directory/);
  assert.equal(fs.existsSync(path.join(dir, "project", "evidence")), false);
  // The gate's project must contain the probe file; that is checked before the browser too.
  fs.writeFileSync(path.join(dir, "interaction.json"), JSON.stringify(probeDoc("escaped", clone(PROBES.clean))));
  const escaped = run(["verify", "interaction", "--root", dir, "--project-root", "project", "--probe", "interaction.json", ...unreachable]);
  assert.equal(escaped.status, 1, escaped.text);
  assert.equal(escaped.output.error.code, "PATH_ESCAPE");
});

test("summaries fail on failed and indeterminate results, report not-declared without passing it and bind every request", (t) => {
  const project = tmp(t);
  const outsider = tmp(t);
  const fileUrl = (...parts) => require("node:url").pathToFileURL(path.join(...parts)).href;
  const check = (extra = {}) => ({ declared: true, checked: 1, failedCount: 0, indeterminateCount: 0, failed: [], indeterminate: [], ...extra });
  const viewport = { width: 1280, height: 800 };
  const entry = (checks, requests = [fileUrl(project, "index.html")]) => ({ viewport, views: restingViews(), requests, result: { viewport, elements: 10, checks, contractErrors: [] } });
  const passing = () => Object.fromEntries(audit.AUDIT_CODES.map((code) => [code, check()]));
  const statusOf = (summary) => Object.fromEntries(summary.coverage[0].checks.map((item) => [item.code, item.status]));

  // Optional checks left undeclared are listed with a hint; they neither pass nor fail the audit.
  const undeclared = passing();
  for (const code of audit.OPTIONAL_CODES) undeclared[code] = check({ declared: false, checked: 0 });
  undeclared["audit.root-background"] = check({ checked: 0 });
  const quiet = audit.summarizeAudit("page-audit", [entry(undeclared, [fileUrl(project, "index.html"), fileUrl(project, "site.css"), fileUrl(project, "missing.webp")])], project);
  assert.equal(quiet.status, "passed", "files inside the project, present or not, are bindable");
  assert.deepEqual(quiet.findings, []);
  for (const code of audit.OPTIONAL_CODES) {
    const item = quiet.coverage[0].checks.find((entry) => entry.code === code);
    assert.equal(item.status, "not-declared", code);
    assert.match(item.hint, /^Declare /, code);
    assert.doesNotMatch(item.hint, /exception/i, code);
  }
  assert.equal(statusOf(quiet)["audit.root-background"], "not-applicable", "nothing checked is never passed");
  assert.equal(Object.hasOwn(quiet, "exceptions"), false);

  // A required check is never not-declared; an indeterminate result fails with its finding.
  const unresolved = passing();
  unresolved["audit.font-family"] = check({ declared: false, checked: 0 });
  unresolved["audit.text-contrast"] = check({ checked: 2, indeterminateCount: 1, indeterminate: [{ code: "audit.text-contrast", selector: ".hero h1", expected: "at least 4.5:1", actual: "not measurable: .hero has a background image or gradient", message: "the contrast of .hero h1 cannot be measured", fix: "Put the text on a measurable solid surface or scrim: an opaque background color directly behind the text." }] });
  const failed = audit.summarizeAudit("page-audit", [entry(unresolved)], project);
  assert.equal(failed.status, "failed");
  assert.deepEqual([statusOf(failed)["audit.font-family"], statusOf(failed)["audit.text-contrast"]], ["not-declared", "indeterminate"]);
  assert.deepEqual(failed.findings.map((finding) => finding.code), ["audit.text-contrast"]);
  assert.match(failed.findings[0].fix, /measurable solid surface or scrim/);
  assert.ok(failed.findings.every((finding) => finding.severity === "error" && finding.probeId === "page-audit" && finding.viewport === "1280x800" && finding.fix && finding.expected && finding.actual));

  // Remote, dev-server and outside-project resources cannot be hashed by the gate. Each is listed
  // once for the probe, in request order, however many viewports requested it.
  const requests = [fileUrl(project, "index.html"), "https://cdn.example/font.woff2", "http://localhost:5173/app.js", fileUrl(outsider, "brand.css")];
  const unbound = audit.summarizeAudit("page-audit", [entry(passing(), requests), entry(passing(), [...requests].reverse())], project);
  assert.equal(unbound.status, "failed");
  assert.deepEqual(unbound.findings.map((finding) => [finding.code, finding.severity, finding.probeId, finding.urls]), [["external-request", "error", "page-audit", ["https://cdn.example/font.woff2", "http://localhost:5173/app.js", fileUrl(outsider, "brand.css")]]]);
  assert.match(unbound.findings[0].fix, /^Copy every listed resource into the project/);
  // The probe's whole log counts too: a file the page loaded while the viewport was restored, after
  // the last viewport's measurement, is in no viewport log.
  const restored = audit.summarizeAudit("page-audit", [entry(passing())], project, [fileUrl(project, "index.html"), fileUrl(outsider, "wide.css")]);
  assert.equal(restored.status, "failed");
  assert.deepEqual(restored.findings.map((finding) => [finding.code, finding.urls]), [["external-request", [fileUrl(outsider, "wide.css")]]]);

  assert.throws(() => audit.summarizeAudit("page-audit", [{ viewport, result: { viewport, elements: 1, checks: passing(), contractErrors: [] } }], project), /has no request log/);
  // A result from a page function that lacks a check is rejected, never passed without it.
  const short = passing();
  delete short["audit.motion-properties"];
  assert.throws(() => audit.summarizeAudit("page-audit", [entry(short)], project), /did not report exactly the 52 audit checks/);
  const rejected = audit.summarizeAudit("page-audit", [{ viewport, result: { viewport, contractErrors: ['declare.stacks[0] "[" is not a selector this page accepts'] } }], project);
  assert.equal(rejected.status, "failed");
  assert.equal(rejected.contractErrors.length, 1);
});

test("every audit code fires on the violating page at both viewports", { skip: tools.skip }, async (t) => {
  const result = await measure(t, "violating", [PROBES.violating]);
  const row = result.probes[0];
  assert.equal(result.status, "failed");
  for (const viewport of VIEWPORTS) {
    const status = statuses(row, viewport);
    for (const code of audit.AUDIT_CODES) assert.equal(status[code], "failed", `${code} at ${viewport}`);
    assert.deepEqual([...new Set(row.findings.filter((finding) => finding.viewport === viewport).map((finding) => finding.code))].sort(), [...audit.AUDIT_CODES].sort());
  }
  for (const finding of row.findings.filter((finding) => finding.code !== "external-request")) {
    for (const field of ["code", "selector", "expected", "actual", "message", "fix", "viewport"]) assert.equal(typeof finding[field], "string", `${finding.code} ${field}`);
  }
  assert.ok(row.findings.some((finding) => finding.code === "audit.text-contrast" && /^not measurable: .*background image or gradient/.test(finding.actual) && /measurable solid surface or scrim/.test(finding.fix)), "text on a gradient is indeterminate, with the scrim fix");
  assert.ok(row.findings.some((finding) => finding.code === "audit.text-contrast" && /:1 \(#b4b4b4 on #ffffff\)$/.test(finding.actual)));
  assert.ok(row.findings.some((finding) => finding.code === "audit.layout-gap" && finding.selector === ".no-such-stack" && finding.actual === "no element matches"), "a declared selector that matches nothing fails");
  assert.ok(row.findings.some((finding) => finding.code === "audit.font-loading" && /Broken Face/.test(finding.actual)));
  assert.ok(row.findings.some((finding) => finding.code === "audit.tabular-numbers" && /digit widths differ/.test(finding.actual)), "proportional figures are measured, not read from a style flag");
  assert.ok(row.findings.some((finding) => finding.code === "audit.nested-radius" && /^12px inner radius/.test(finding.expected)));
  for (const viewport of VIEWPORTS) {
    const rooms = row.findings.filter((finding) => finding.code === "audit.state-room" && finding.viewport === viewport);
    assert.ok(rooms.some((finding) => /^selected \d+(\.\d+)?x\d+(\.\d+)? against rest /.test(finding.actual)), `the tab that turns heavy and grows fails by its measured size, not only by a missing selector at ${viewport}`);
    assert.ok(rooms.some((finding) => finding.selector === ".no-such-tab" && finding.actual === "no element matches"), `a declared selector that matches nothing fails at ${viewport}`);
  }
  for (const viewport of VIEWPORTS) {
    const entry = row.findings.filter((finding) => finding.code === "audit.feedback-entry" && finding.viewport === viewport);
    assert.ok(entry.some((finding) => finding.actual === "the entry has no name"), `the unnamed icon entry fails at ${viewport}`);
    assert.ok(entry.some((finding) => /^2 required controls: /.test(finding.actual)), `a panel with two required controls fails at ${viewport}`);
  }
  for (const viewport of VIEWPORTS) {
    const rooms = row.findings.filter((finding) => finding.code === "audit.overlay-room" && finding.viewport === viewport);
    assert.ok(rooms.some((finding) => finding.selector === "#tip" && /^the overlay spans x \d+ to \d+ and y 120 to \d+$/.test(finding.actual)), `the overlay that opens past the edge fails by its measured span at ${viewport}`);
    assert.ok(rooms.some((finding) => finding.selector === ".no-such-overlay" && finding.actual === "no element matches"), `a declared overlay selector that matches nothing fails at ${viewport}`);
  }
  for (const viewport of VIEWPORTS) {
    const scales = row.findings.filter((finding) => finding.code === "audit.scale-adherence" && finding.viewport === viewport);
    assert.ok(scales.some((finding) => finding.actual === "padding-top, padding-right, padding-bottom, padding-left are 2px; nearest step 4px, off by 2px"), `the padding that sits between steps fails by its nearest step at ${viewport}`);
    assert.ok(scales.some((finding) => finding.selector === ".no-such-scale" && finding.actual === "no element matches"), `a declared scale selector that matches nothing fails at ${viewport}`);
  }
  for (const viewport of VIEWPORTS) {
    const at = (code) => row.findings.filter((finding) => finding.code === code && finding.viewport === viewport);
    const primary = at("audit.primary-count");
    assert.ok(primary.some((finding) => finding.expected === "one visible p in .group" && /^2 visible p in the zone: /.test(finding.actual)), `two primary controls in one zone fail by their count at ${viewport}`);
    assert.ok(primary.some((finding) => finding.expected === "one visible .shifted in .tight" && finding.actual === "0 visible .shifted in the zone" && finding.message === `${viewport}: the zone holds no primary control`), `a zone with no primary control fails at ${viewport}`);
    assert.ok(primary.some((finding) => finding.selector === ".no-such-zone" && finding.actual === "no element matches"), `a zone that matches nothing fails at ${viewport}`);
    const gray = at("audit.neutral-gray");
    assert.ok(gray.some((finding) => /^background-color with an OKLCH chroma of at most 0\.02$/.test(finding.expected) && /^background-color is rgb\(224, 236, 255\), chroma 0\.0\d+; the maximum is 0\.02$/.test(finding.actual)), `the tinted surface fails by its chroma at ${viewport}`);
    assert.ok(gray.some((finding) => finding.selector === ".no-such-surface" && finding.actual === "no element matches"), `a surface that matches nothing fails at ${viewport}`);
    const wrap = at("audit.text-wrap");
    assert.ok(wrap.some((finding) => finding.actual === "text-wrap: wrap" && finding.expected === "text-wrap: balance"), `a heading that does not balance fails at ${viewport}`);
    assert.ok(wrap.some((finding) => finding.selector === ".no-such-wrap" && finding.actual === "no element matches"), `a wrap selector that matches nothing fails at ${viewport}`);
    const last = at("audit.last-line");
    assert.ok(last.some((finding) => finding.expected === "at least 2 characters on the last line" && finding.actual === 'the last line holds 1 character: "a"'), `the one-character last line fails by its count at ${viewport}`);
    assert.ok(last.some((finding) => finding.selector === ".no-such-heading" && finding.actual === "no element matches"), `a heading that matches nothing fails at ${viewport}`);
    const touch = at("audit.touch-hover");
    assert.ok(touch.some((finding) => /^\.states \.pale:hover is outside @media \(hover: hover\)$/.test(finding.actual)), `a hover rule outside (hover: hover) fails at ${viewport}`);
    assert.ok(touch.some((finding) => /^-webkit-tap-highlight-color is rgba\(0, 0, 0, 0\.18\)$/.test(finding.actual)), `a tap highlight that is not transparent fails at ${viewport}`);
    assert.ok(touch.some((finding) => finding.selector === ".no-such-touch" && finding.actual === "no element matches"), `a touch selector that matches nothing fails at ${viewport}`);
  }
  for (const viewport of VIEWPORTS) {
    const meta = row.findings.filter((finding) => finding.code === "audit.metamorphic" && finding.viewport === viewport);
    assert.ok(meta.some((finding) => finding.selector === "body > main:nth-of-type(1) > div:nth-of-type(10)" && finding.expected === ".tight boxes equal across data-theme = light, dense within 0.5px" && /^a box differs between data-theme="light" \(.*\) and data-theme="dense" \(.*\)$/.test(finding.actual)), `the box that moves with the theme fails by both boxes at ${viewport}`);
    assert.ok(meta.some((finding) => finding.selector === ".no-such-metamorphic" && finding.actual === "no element matches"), `a metamorphic selector that matches nothing fails at ${viewport}`);
  }
  // The remote stylesheet fails the verifier's external-request finding once for the probe, not
  // once per viewport.
  const external = row.findings.filter((finding) => finding.code === "external-request");
  assert.deepEqual(external.map((finding) => [finding.severity, finding.actual, finding.urls]), [["error", "http://127.0.0.1:9/cdn.css", ["http://127.0.0.1:9/cdn.css"]]]);
  assert.match(external[0].fix, /^Copy every listed resource into the project/);
});

test("an undeclared page passes with its twenty-nine optional checks reported as not-declared, never passed", { skip: tools.skip }, async (t) => {
  const result = await measure(t, "undeclared", [PROBES.undeclared]);
  const row = result.probes[0];
  assert.equal(row.status, "passed", JSON.stringify(row.findings, null, 2));
  assert.deepEqual(row.findings, []);
  for (const viewport of VIEWPORTS) {
    const entry = row.coverage.find((item) => `${item.viewport.width}x${item.viewport.height}` === viewport);
    for (const code of audit.OPTIONAL_CODES) {
      const check = entry.checks.find((item) => item.code === code);
      assert.equal(check.status, "not-declared", `${code} at ${viewport}`);
      assert.equal(check.checked, 0, `${code} at ${viewport}`);
      assert.match(check.hint, /^Declare .*declare\./, `${code} at ${viewport}`);
    }
    for (const check of entry.checks.filter((item) => !audit.OPTIONAL_CODES.includes(item.code))) assert.ok(["passed", "not-applicable"].includes(check.status), `${check.code} at ${viewport}: ${check.status}`);
    // The page has no transition and no animation: nothing to measure is not a pass.
    const motion = entry.checks.find((item) => item.code === "audit.motion-properties");
    assert.deepEqual([motion.status, motion.checked], ["not-applicable", 0], `audit.motion-properties at ${viewport}`);
  }
  const probe = validateProbeFile(probeDoc("undeclared", PROBES.undeclared)).probes[0];
  assert.equal(auditResultFailure(probe, row), null, "native completion accepts not-declared optional checks");
});

test("the clean page passes every check at both viewports and native completion re-reads its coverage", { skip: tools.skip }, async (t) => {
  const result = await measure(t, "clean", [PROBES.clean]);
  const row = result.probes[0];
  assert.equal(result.status, "passed", JSON.stringify(result.findings, null, 2));
  assert.deepEqual(row.findings, []);
  const absent = new Set(["audit.view-transition-names", "audit.error-reference"]);
  for (const viewport of VIEWPORTS) for (const [code, status] of Object.entries(statuses(row, viewport))) assert.equal(status, absent.has(code) ? "not-applicable" : "passed", `${code} at ${viewport}`);
  const probe = validateProbeFile(probeDoc("clean", PROBES.clean)).probes[0];
  assert.equal(auditResultFailure(probe, row), null);
  const failedCheck = clone(row);
  failedCheck.coverage[1].checks[2].status = "failed";
  assert.match(auditResultFailure(probe, failedCheck), /390x844/);
  const unmeasured = clone(row);
  unmeasured.coverage[0].checks[0].checked = 0;
  assert.match(auditResultFailure(probe, unmeasured), /1280x800/);
  const requiredUndeclared = clone(row);
  Object.assign(requiredUndeclared.coverage[0].checks[0], { status: "not-declared", checked: 0 });
  assert.match(auditResultFailure(probe, requiredUndeclared), /1280x800/, "a required check is never not-declared");
  const waived = clone(row);
  waived.coverage[0].checks[5].status = "waived";
  assert.match(auditResultFailure(probe, waived), /1280x800/, "there is no waived status");
  assert.match(auditResultFailure(probe, { ...clone(row), coverage: [row.coverage[0]] }), /failed or incomplete/);
});

test("aria-hidden text, clipped screen-reader text and content parked off screen are not measured", { skip: tools.skip }, async (t) => {
  const html = `<!doctype html><html lang="en" style="background:#fff;color:#18181b;font:16px/1.5 sans-serif"><body style="margin:0;padding:16px">
<p>Main text <span aria-hidden="true" style="font-size:10px">*</span> and <span id="visible-mark" style="font-size:10px">*</span></p>
<span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;font-size:10px">Screen reader text</span>
<div id="clipped" style="width:40px;overflow:hidden;white-space:nowrap">Clipped visible text that is long</div>
<div style="position:absolute;left:-9999px;font-size:10px">Parked off screen</div>
<div id="nudged" style="position:relative;left:-40px;font-size:10px">Pushed past the edge</div>
</body></html>`;
  const probe = { id: "guards", kind: "audit", thresholds: { fonts: ["sans-serif"] } };
  const result = await measure(t, "guards", [probe], { html });
  const selectors = (code) => result.findings.filter((finding) => finding.code === code).map((finding) => finding.selector).sort();
  assert.deepEqual(selectors("audit.font-size"), ["#nudged", "#visible-mark"], "only the visible 10px text fails");
  assert.deepEqual(selectors("audit.content-clipping"), ["#clipped"]);
  assert.deepEqual(selectors("audit.viewport-bounds"), ["#nudged"]);
});

test("spacing measures the hit areas target-size counts and diagonal neighbours of controls and stacks", { skip: tools.skip }, async (t) => {
  // 16px icons whose ::after widens the target to 32px sit 8px apart by layout, but their targets
  // overlap by 8px; two 24px buttons, and two tiles of a declared grid stack, offset 2px on each
  // axis are 2.83px apart along the diagonal. A 16px button whose 2px ::after over-constrains its
  // -8px insets is not widened, since CSS drops an inset and pins it to a corner; an inline link
  // whose ::after reaches 4px past each edge is widened past 24px.
  const html = `<!doctype html><html lang="en" style="background:#fff;color:#18181b;font:16px/1.5 sans-serif"><head>
<style>button{padding:0;border:0;background:#1d4ed8}.hit::after{content:"";position:absolute;top:-8px;right:-8px;bottom:-8px;left:-8px}.pin::after{width:2px;height:2px}.near::after{content:"";position:absolute;top:-4px;right:-4px;bottom:-4px;left:-4px}#tiles{display:grid;grid-template-columns:24px 24px;grid-template-rows:24px 24px;gap:2px}#tiles span{background:#e4e4e7;font-size:16px;line-height:24px}</style>
</head><body style="margin:0;padding:32px">
<div style="position:relative;height:48px"><button id="icon-a" class="hit" aria-label="Back" style="position:absolute;left:8px;top:8px;width:16px;height:16px"></button><button id="icon-b" class="hit" aria-label="Next" style="position:absolute;left:32px;top:8px;width:16px;height:16px"></button></div>
<div style="position:relative;height:64px"><button id="corner-a" aria-label="Up" style="position:absolute;left:0;top:0;width:24px;height:24px"></button><button id="corner-b" aria-label="Down" style="position:absolute;left:26px;top:26px;width:24px;height:24px"></button></div>
<div id="tiles"><span id="tile-a" style="grid-area:1/1">A</span><span id="tile-b" style="grid-area:2/2">B</span></div>
<div style="position:relative;height:40px"><button id="pinned" class="hit pin" aria-label="Close" style="position:absolute;left:0;top:8px;width:16px;height:16px"></button></div>
<p><a id="inline-near" class="near" href="#more" style="position:relative">Go</a></p>
</body></html>`;
  const probe = { id: "spacing", kind: "audit", thresholds: { fonts: ["sans-serif"] }, declare: { stacks: ["#tiles"] } };
  const result = await measure(t, "spacing", [probe], { html });
  const gaps = (code) => result.findings.filter((finding) => finding.code === code).map((finding) => [finding.selector, finding.actual]);
  assert.deepEqual(gaps("audit.control-gap"), [["#icon-a", "overlapping it by 8px"], ["#corner-a", "2.83px from it"]]);
  assert.deepEqual(gaps("audit.layout-gap"), [["#tile-a", "2.83px from it"]]);
  assert.deepEqual(result.findings.filter((finding) => finding.code === "audit.target-size").map((finding) => finding.selector), ["#pinned"], "the widened icons and inline link meet the 24px floor; the pinned button does not");
});

test("generated text is measured for contrast on its own background or the one behind its box", { skip: tools.skip }, async (t) => {
  // A pale required marker in flow, a badge whose text barely differs from its own fill, readable
  // generated text, generated text fixed to the viewport with no background of its own, generated
  // text moved off its box by a transform, translucent generated text, white generated text that a
  // relative offset moves off its dark host onto the white page, sticky generated text, which
  // scrolling can move even at top: 0, white generated text that its margins move off its dark host,
  // measured where they put it, a badge under a translucent veil, a transformed badge, a badge under
  // a positioned child of its host or under its host's other pseudo-element and, measured as usual,
  // badges over an in-flow child or over a ::before layer. The badge hosts have no text, which their
  // painted pseudo-elements would leave indeterminate.
  const html = `<!doctype html><html lang="en" style="background:#fff;color:#18181b;font:16px/1.5 sans-serif"><head>
<style>#email::after{content:" *";color:#d4d4d8}#inbox{position:relative}#inbox::after{content:"New";position:absolute;top:-8px;left:56px;padding:0 4px;background:#fef08a;color:#fde047}#note::before{content:"Note: ";color:#3f3f46}#draft::after{content:"Saved";position:fixed;bottom:0;left:0;color:#3f3f46}#lift{position:relative;height:24px}#lift::after{content:"Up";position:absolute;top:0;right:0;bottom:0;left:0;color:#3f3f46;transform:translateY(-200%)}#soft::after{content:" soft";color:#3f3f46;opacity:.8}#shift{background:#18181b;color:#fff;padding:4px 8px;margin-bottom:96px}#shift::after{content:" moved";color:#fff;position:relative;top:64px}#stick::after{content:" pinned";color:#3f3f46;position:sticky;top:0}#slip{position:relative;width:120px;height:32px;margin-left:240px;background:#18181b}#slip::after{content:"Out";color:#fff;position:absolute;top:0;right:0;bottom:0;left:0;margin-left:-200px;margin-right:200px}#mail{position:relative;height:24px}#mail::after{content:"9";position:absolute;top:0;left:0;padding:0 4px;background:#18181b;color:#fff}#tag{position:relative;height:24px;margin-top:24px}#tag::after{content:"Hot";position:absolute;top:0;left:0;padding:0 4px;background:#18181b;color:#fff;transform:translate(50%,-50%)}</style>
<style>#bell,#ring,#chip,#pill{position:relative;height:24px}#bell::before,#chip::before,#ring::after,#pill::after{position:absolute;top:0;left:0;padding:0 4px;background:#18181b;color:#fff}#bell::before{content:"5"}#ring::after{content:"7"}#chip::before{content:"8"}#chip::after{content:"";position:absolute;top:0;right:0;bottom:0;left:0;background:rgba(255,255,255,.8)}#pill::before{content:"";position:absolute;top:0;right:0;bottom:0;left:0;background:#e4e4e7}#pill::after{content:"9"}</style>
</head><body style="margin:0;padding:32px">
<p id="email">Email</p>
<div id="inbox" style="height:24px"></div>
<p id="note">Read this first</p>
<p id="draft">Draft</p>
<div id="lift"></div>
<p id="soft">Text</p>
<p id="shift">Dark</p>
<p id="stick">Stick</p>
<div id="slip"></div>
<div style="position:relative"><div id="mail"></div><div id="veil" style="position:absolute;top:0;left:0;width:48px;height:24px;background:rgba(255,255,255,.8)"></div></div>
<div id="tag"></div>
<div id="bell"><span id="bell-veil" style="position:absolute;top:0;left:0;width:48px;height:24px;background:rgba(255,255,255,.8)"></span></div>
<div id="ring"><span style="display:inline-block;width:48px;height:24px;background:#e4e4e7"></span></div>
<div id="chip"></div>
<div id="pill"></div>
</body></html>`;
  const result = await measure(t, "generated", [{ id: "generated", kind: "audit", thresholds: { fonts: ["sans-serif"] } }], { html });
  assert.deepEqual(result.findings.filter((finding) => finding.code === "audit.text-contrast").map((finding) => [finding.selector, finding.actual]), [
    ["#email::after", "1.47:1 (#d4d4d8 on #ffffff)"],
    ["#inbox::after", "1.13:1 (#fde047 on #fef08a)"],
    ["#slip::after", "1:1 (#ffffff on #ffffff)"],
    ["#draft::after", "not measurable: the box of #draft::after cannot be located"],
    ["#lift::after", "not measurable: #lift::after is transformed"],
    ["#soft::after", "not measurable: #soft::after is translucent (opacity 0.8)"],
    ["#shift::after", "not measurable: #shift::after is relatively positioned"],
    ["#stick::after", "not measurable: #stick::after is sticky"],
    ["#mail::after", "not measurable: #veil paints over or under the text"],
    ["#tag::after", "not measurable: #tag::after is transformed"],
    ["#bell::before", "not measurable: #bell-veil paints over or under the text"],
    ["#chip::before", "not measurable: #chip::after paints over or under the text"],
  ]);
});

test("text on an embedded picture is held to its darkest and lightest points, text beside a curve to the ink", { skip: tools.skip }, async (t) => {
  // A white 1×1 PNG that says it is animated (the acTL chunk).
  const movingPng = () => {
    const zlib = require("node:zlib");
    const chunk = (type, body) => { const named = Buffer.concat([Buffer.from(type), body]); const out = Buffer.alloc(8); out.writeUInt32BE(body.length); out.writeUInt32BE(zlib.crc32(named), 4); return Buffer.concat([out.subarray(0, 4), named, out.subarray(4)]); };
    return Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), chunk("IHDR", Buffer.from("00000001000000010800000000", "hex")), chunk("acTL", Buffer.from("0000000100000000", "hex")), chunk("IDAT", zlib.deflateSync(Buffer.from([0, 255]))), chunk("IEND", Buffer.alloc(0))]).toString("base64");
  };
  const svg = (size, body) => `#fff url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" ${size}>${body}</svg>`)}")`;
  const tile = (...colors) => svg('width="40" height="40"', colors.map((color, n) => `<rect x="${n * 20}" width="20" height="40" fill="${color}"/>`).join(""));
  const html = `<!doctype html><html lang="en" style="background:#fff;color:#18181b;font:16px/1.5 sans-serif"><head>
<style>p{margin:0;padding:8px}#grain{background:${tile("#f4f4f5", "#e4e4e7")}}#dark{background:${tile("#ffffff", "#52525b")}}#between{color:#71717a;background:${tile("#ffffff", "#000000")}}#fade{background:linear-gradient(#fff,#eee)}#loose{background:${svg('width="100%" height="100%"', '<rect x="600" width="400" height="100%" fill="#18181b"/>')}}#fine{background:${svg('width="8192" height="600"', '<rect width="4" height="600"/>')}}#sized{background:${tile("#f4f4f5")};background-size:cover}#moving{background:#fff url("data:image/png;base64,${movingPng()}")}svg{display:block}</style>
</head><body style="margin:0;padding:32px">
<p id="grain">Grain</p><p id="dark">Dark</p><p id="between">Between</p><p id="fade">Fade</p><p id="loose">Loose</p><p id="fine">Fine</p><p id="sized">Sized</p><p id="moving">Moving</p>
<svg width="300" height="160"><path d="M10 150A140 140 0 0 1 290 150" fill="none" stroke="#18181b"/><text id="inside" x="120" y="120">Inside</text><text id="struck" x="125" y="16">Struck</text><path d="M100 76.3L200 84.3" stroke="#18181b" stroke-width="0.4"/><text id="thin" x="120" y="85">Thin</text></svg>
</body></html>`;
  const result = await measure(t, "embedded", [{ id: "embedded", kind: "audit", thresholds: { fonts: ["sans-serif"] } }], { html });
  const seen = Object.fromEntries(result.findings.filter((finding) => finding.code === "audit.text-contrast").map((finding) => [finding.selector, finding.actual]));
  assert.deepEqual(Object.keys(seen), ["#dark", "#between", "#fade", "#loose", "#fine", "#sized", "#moving", "#struck", "#thin"]);
  assert.match(seen["#dark"], /^2\.\d+:1 \(#18181b on #52525b\)/);
  assert.match(seen["#between"], /^1:1/);
  for (const id of ["#fade", "#loose", "#fine", "#sized", "#moving"]) assert.match(seen[id], /background image or gradient/);
  assert.match(seen["#struck"], /paints over or under the text/);
});

test("opacity above the text or its background leaves contrast indeterminate", { skip: tools.skip }, async (t) => {
  // A badge on a half-transparent host, and text on an opaque card inside a half-transparent
  // wrapper: both read 17:1 or more against their own backgrounds, but neither is rendered that way.
  const html = `<!doctype html><html lang="en" style="background:#fff;color:#18181b;font:16px/1.5 sans-serif"><head>
<style>#beta{position:relative;height:24px;opacity:.5}#beta::after{content:"Beta";background:#18181b;color:#fff;padding:0 4px}</style>
</head><body style="margin:0;padding:32px">
<div id="beta"></div>
<div id="fade" style="opacity:.5"><p id="dim" style="background:#fff;color:#000">Dim</p></div>
</body></html>`;
  const result = await measure(t, "translucent", [{ id: "translucent", kind: "audit", thresholds: { fonts: ["sans-serif"] } }], { html });
  assert.deepEqual(result.findings.filter((finding) => finding.code === "audit.text-contrast").map((finding) => [finding.selector, finding.actual]), [
    ["#beta::after", "not measurable: #beta is translucent (opacity 0.5)"],
    ["#dim", "not measurable: #fade is translucent (opacity 0.5)"],
  ]);
});

// The pages below set their own text in the system sans-serif, so only the code under test fails.
const page = (style, body) => `<!doctype html><html lang="en" style="background:#fff;color:#18181b;font:16px/1.5 sans-serif"><head><style>${style}</style></head><body style="margin:0;padding:32px">${body}</body></html>`;
const findingsOf = (result, code) => result.findings.filter((finding) => finding.code === code);
const statusAt = (result, code, viewport = "1280x800") => statuses(result.probes[0], viewport)[code];

test("nested radius: concentric up to half the outer radius, then the floor and the control's own radius; past half without own it is indeterminate", { skip: tools.skip }, async (t) => {
  const { nestedRadius } = require("../skill/tools/room-model/room-model.cjs");
  // Every card has a 12px radius and a 1px border, so the inset is the border plus the padding.
  // Expected (room-model nestedRadius): #tight 12 - 5 = 7; #floor (inset 13, own 12) 6; #ramp (inset 19, own 12) 8.67;
  // #roomy (inset 25, own 6) 6; #flat is #tight at 2px, #off is #ramp at 6px, #unknown has no own radius.
  const style = `.card { border: 1px solid #a1a1aa; border-radius: 12px; margin: 0 0 16px; background: #f4f4f5; }
.card > div { background: #fff; height: 24px; }
#tight, #flat { padding: 4px; } #tight > div { border-radius: 7px; } #flat > div { border-radius: 2px; }
#floor { padding: 12px; } #floor > div { border-radius: 6px; }
#ramp, #off, #unknown { padding: 18px; } #ramp > div { border-radius: ${nestedRadius(12, 19, 12)}px; } #off > div { border-radius: 6px; } #unknown > div { border-radius: 4px; }
#roomy { padding: 24px; } #roomy > div { border-radius: 6px; }`;
  const ids = ["tight", "flat", "floor", "ramp", "off", "unknown", "roomy"];
  const body = ids.map((id) => `<div class="card" id="${id}"><div></div></div>`).join("");
  const own = { floor: 12, ramp: 12, off: 12, roomy: 6 };
  const radiusPairs = ids.map((id) => ({ outer: `#${id}`, inner: `#${id} > div`, ...(own[id] === undefined ? {} : { own: own[id] }) }));
  const result = await measure(t, "nested", [{ id: "nested", kind: "audit", thresholds: { fonts: ["sans-serif"] }, declare: { radiusPairs } }], { html: page(style, body) });
  const found = findingsOf(result, "audit.nested-radius").filter((finding) => finding.viewport === "1280x800");
  assert.deepEqual(found.map((finding) => [finding.selector, finding.expected]), [
    ["#flat > div:nth-of-type(1)", "7px inner radius (outer 12px minus the 5px inset)"],
    ["#off > div:nth-of-type(1)", "8.67px inner radius (a 19px inset past half the outer 12px, own radius 12px)"],
    ["#unknown > div:nth-of-type(1)", "the inner surface's own radius, declared as own"],
  ]);
  assert.match(found[2].fix, /own in declare\.radiusPairs/);
});

test("reading: running text longer than 80ch or set tighter than 1.3 fails, and DESIGN.md thresholds move both limits", { skip: tools.skip }, async (t) => {
  const text = "Running text needs a measure the eye can travel and return from without losing its place on the page. ".repeat(3);
  const html = page("body{font-family:Arial,'Liberation Sans',sans-serif}.wide{max-width:none;width:1000px;line-height:1.5}.solid{max-width:60ch;line-height:1.1}.normal{max-width:60ch;line-height:normal}.good{max-width:65ch;line-height:1.5}", `<p class="wide">${text}</p><p class="solid">${text}</p><p class="normal">${text}</p><p class="good">${text}</p>`);
  const declare = { bodyText: [".wide", ".solid", ".normal", ".good"] };
  const result = await measure(t, "reading", [{ id: "reading", kind: "audit", thresholds: { fonts: ["sans-serif"] }, declare }], { html });
  const lengths = findingsOf(result, "audit.line-length");
  assert.deepEqual(lengths.map((finding) => finding.selector), ["body > p:nth-of-type(1)"]);
  assert.match(lengths[0].actual, /^\d+(\.\d+)?ch \(\d+(\.\d+)?px at \d+(\.\d+)?px per ch\)$/);
  assert.ok(parseFloat(lengths[0].actual) > 80, lengths[0].actual);
  assert.equal(lengths[0].expected, "lines of at most 80ch");
  assert.match(lengths[0].fix, /max-width/);
  const heights = findingsOf(result, "audit.line-height");
  assert.deepEqual(heights.map((finding) => [finding.selector, finding.actual.split(" ")[0]]), [["body > p:nth-of-type(2)", "1.1"], ["body > p:nth-of-type(3)", heights[1]?.actual.split(" ")[0]]]);
  assert.ok(parseFloat(heights[1].actual) < 1.3, `line-height: normal is measured from the font: ${heights[1].actual}`);
  assert.match(heights[1].actual, /\(normal on 16px text\)$/);
  // Raised and lowered limits from DESIGN.md: 1000px of 16px sans is under 130ch, 1.1 meets 1.05.
  const relaxed = await measure(t, "reading-relaxed", [{ id: "reading", kind: "audit", thresholds: { fonts: ["sans-serif"], maxLineCh: 130, minLineHeight: 1.05 }, declare }], { html });
  assert.deepEqual([...findingsOf(relaxed, "audit.line-length"), ...findingsOf(relaxed, "audit.line-height")], []);
  assert.deepEqual([statusAt(relaxed, "audit.line-length"), statusAt(relaxed, "audit.line-height")], ["passed", "passed"]);
  // Undeclared, neither is measured; a declared selector that matches nothing fails both.
  const undeclared = await measure(t, "reading-undeclared", [{ id: "reading", kind: "audit", thresholds: { fonts: ["sans-serif"] } }], { html });
  assert.deepEqual([statusAt(undeclared, "audit.line-length"), statusAt(undeclared, "audit.line-height")], ["not-declared", "not-declared"]);
  const typo = await measure(t, "reading-typo", [{ id: "reading", kind: "audit", thresholds: { fonts: ["sans-serif"] }, declare: { bodyText: [".article p"] } }], { html });
  assert.deepEqual(typo.findings.filter((finding) => finding.actual === "no element matches").map((finding) => finding.code), ["audit.line-length", "audit.line-height"]);
});

test("reading: a heading that skips a level fails; going back up, screen-reader headings and hidden ones follow the outline", { skip: tools.skip }, async (t) => {
  const sr = "position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)";
  const skipping = page("", `<h1>Title</h1><h2>Section</h2><h4 id="deep">Too deep</h4><h2>Back up</h2><div role="heading" aria-level="4" id="aria-deep">Aria too deep</div>`);
  const result = await measure(t, "headings", [{ id: "headings", kind: "audit", thresholds: { fonts: ["sans-serif"] } }], { html: skipping });
  assert.deepEqual(findingsOf(result, "audit.heading-levels").map((finding) => [finding.selector, finding.actual, finding.related]), [["#deep", "level 4", "body > h2:nth-of-type(1)"], ["#aria-deep", "level 4", "body > h2:nth-of-type(2)"]]);
  assert.match(findingsOf(result, "audit.heading-levels")[0].fix, /next heading level/);
  const outline = page("", `<h1>Title</h1><h2 style="${sr}">Hidden for sight only</h2><h3>Detail</h3><h2>Next</h2><h3>Detail</h3><h5 hidden>Not rendered</h5><h1>Another title</h1><h2>Section</h2>`);
  const clean = await measure(t, "headings-clean", [{ id: "headings", kind: "audit", thresholds: { fonts: ["sans-serif"] } }], { html: outline });
  assert.deepEqual(findingsOf(clean, "audit.heading-levels"), []);
  assert.equal(statusAt(clean, "audit.heading-levels"), "passed");
});

test("reduced motion: content hidden or motion still running under prefers-reduced-motion: reduce fails; a fade substitute passes", { skip: tools.skip }, async (t) => {
  // Opacity, visibility and a transform each keep content hidden only under reduce; the slider
  // keeps moving; the closed menu is hidden in both renderings and the pulse only fades.
  const style = `
@keyframes in { from { opacity: 0; } to { opacity: 1; } }
@keyframes show { from { visibility: hidden; } to { visibility: visible; } }
@keyframes slide { from { transform: translateX(-200vw); } to { transform: none; } }
@keyframes drift { to { transform: translateX(40px); } }
@keyframes pulse { 50% { opacity: .6; } }
.fade { opacity: 0; animation: in 200ms forwards; }
.pop { visibility: hidden; animation: show 200ms forwards; }
.slide { transform: translateX(-200vw); animation: slide 200ms forwards; }
.drift { display: inline-block; animation: drift 3s linear infinite alternate; }
.pulse { animation: pulse 2s infinite; }
.menu { opacity: 0; visibility: hidden; }
@media (prefers-reduced-motion: reduce) { .fade, .pop, .slide { animation: none; } }`;
  const html = page(style, `<section id="cards" class="fade"><p>One</p><p>Two</p></section><p id="pop" class="pop">Popped</p><p id="slide" class="slide">Slid</p><p><span id="drift" class="drift">Drifting</span></p><p id="pulse" class="pulse">Pulsing</p><ul class="menu"><li>Closed menu</li></ul>`);
  const result = await measure(t, "reduced", [{ id: "reduced", kind: "audit", thresholds: { fonts: ["sans-serif"] } }], { html });
  const found = findingsOf(result, "audit.reduced-motion");
  assert.deepEqual(found.map((finding) => finding.selector), ["#cards", "#pop", "#slide", "#drift"]);
  assert.match(found[0].actual, /^opacity 0 on #cards with prefers-reduced-motion: reduce, hiding 2 elements shown without it \(first #cards > p:nth-of-type\(1\)\)$/);
  assert.match(found[1].actual, /^visibility: hidden on #pop /);
  assert.match(found[2].actual, /^transform .* on #slide moves it out of view /);
  assert.match(found[3].actual, /^animation drift still moves transform in an infinite loop, 1000ms after load$/);
  assert.match(found[0].fix, /skip the entrance and show the element in the final state/);
  assert.match(found[3].fix, /animation: none/);

  // The repaired page: reduce keeps a fade (or nothing) and every end state visible.
  const repaired = style.replace("@media (prefers-reduced-motion: reduce) { .fade, .pop, .slide { animation: none; } }", "@media (prefers-reduced-motion: reduce) { .fade, .pop, .slide { animation: none; opacity: 1; visibility: visible; transform: none; } .drift { animation: none; } }");
  const clean = await measure(t, "reduced-clean", [{ id: "reduced", kind: "audit", thresholds: { fonts: ["sans-serif"] } }], { html: html.replace(style, repaired) });
  assert.deepEqual(findingsOf(clean, "audit.reduced-motion"), []);
  assert.equal(statusAt(clean, "audit.reduced-motion"), "passed");
});

test("state contrast: pale hover text, a missing or faint focus indicator fail; readable states, the browser ring and presses pass", { skip: tools.skip }, async (t) => {
  const style = `
button { min-height: 40px; padding: 0 16px; border: 0; background: #1d4ed8; color: #fff; font: inherit; margin-right: 12px; transition: color 300ms; }
#pale:hover { color: #6b8cf0; }
#pressed:active { background: #93c5fd; }
#bare:focus-visible { outline: none; }
#faint:focus-visible { outline: 2px solid #e4e4e7; outline-offset: 2px; }
#ring:focus-visible { outline: none; box-shadow: 0 0 0 3px #1e3a8a; }
#good:hover { background: #1e40af; }
#good:focus-visible { outline: 2px solid #1d4ed8; outline-offset: 2px; }
a:hover { color: #1e3a8a; }`;
  const html = page(style, `<p><button id="pale">Pale</button><button id="pressed">Pressed</button><button id="bare">Bare</button><button id="faint">Faint</button></p><p><button id="ring">Ring</button><button id="good">Good</button><button id="native">Native</button> <a href="#top" id="link">Read more</a></p>`);
  const result = await measure(t, "states", [{ id: "states", kind: "audit", thresholds: { fonts: ["sans-serif"] } }], { html });
  const found = findingsOf(result, "audit.state-contrast");
  // :active is not measured, so the pale pressed background of #pressed is not a finding.
  assert.deepEqual(found.map((finding) => [finding.selector, finding.actual]), [
    ["#pale", "2.11:1 (#6b8cf0 on #1d4ed8) in :hover"],
    ["#bare", "no outline, ring, border or background change in :focus-visible"],
    ["#faint", "outline 1.26:1 (#e4e4e7 on #ffffff)"],
  ]);
  assert.match(found[0].fix, /:hover or :focus-visible text/);
  assert.match(found[1].fix, /outline: 2px solid/);
  assert.equal(found[1].expected, "a :focus-visible indicator (outline, ring, border or background change) at least 3:1 against what it sits on");
  assert.equal(findingsOf(result, "audit.text-contrast").length, 0, "the resting page passes; only the states fail");
  // The resting contrast audit reads the page as loaded: no forced state is left behind.
  const clean = await measure(t, "states-clean", [{ id: "states", kind: "audit", thresholds: { fonts: ["sans-serif"] } }], { html: page(style.replace(/#(pale|pressed|bare|faint)[^}]*}/g, ""), `<p><button id="ring">Ring</button><button id="good">Good</button><button id="native">Native</button> <a href="#top" id="link">Read more</a></p>`) });
  assert.deepEqual(findingsOf(clean, "audit.state-contrast"), []);
  assert.equal(statusAt(clean, "audit.state-contrast"), "passed");
  // A focus floor raised in DESIGN.md: the navy ring (10.35:1 on white) passes 3:1 but not 12:1.
  const strict = await measure(t, "states-strict", [{ id: "states", kind: "audit", thresholds: { fonts: ["sans-serif"], contrastFocus: 12 } }], { html: page(style, `<p><button id="ring">Ring</button></p>`) });
  assert.deepEqual(findingsOf(strict, "audit.state-contrast").map((finding) => [finding.selector, finding.actual]), [["#ring", "ring (box-shadow) 10.35:1 (#1e3a8a on #ffffff)"]]);
});

// The review pages of PR #252, kept as fixtures: each was a false or missing result before its fix.
const reviewPage = (name) => fs.readFileSync(path.join(fixtures, `review-${name}.html`), "utf8");
const reviewProbe = { id: "review", kind: "audit", viewports: [{ width: 1280, height: 800 }], thresholds: { fonts: ["Arial", "Liberation Sans"] } };

test("state contrast re-measures only color changes; a changed color it cannot measure is listed as not measured and passes", { skip: tools.skip }, async (t) => {
  // st3: hovers that filter, fade, lift, scale or blur keep every color, so nothing is re-measured.
  const result = await measure(t, "review-st3", [reviewProbe], { html: reviewPage("st3") });
  assert.deepEqual(findingsOf(result, "audit.state-contrast"), [], "no :active activelink red on the plain link, no indeterminate hover");
  const check = (row) => row.probes[0].coverage[0].checks.find((item) => item.code === "audit.state-contrast");
  assert.equal(check(result).status, "passed");
  assert.equal(check(result).notMeasured, undefined);
  // A hover that changes the background and also filters or fades cannot be measured: it is listed
  // in the check's details and the required check still passes.
  const html = reviewPage("st3").replace(".f:hover{filter:brightness(1.1)}", ".f:hover{filter:brightness(1.1);background:#1e40af}").replace(".o:hover{opacity:.85}", ".o:hover{opacity:.85;color:#e0e7ff}");
  const mixed = await measure(t, "review-st3-color", [reviewProbe], { html });
  assert.deepEqual(findingsOf(mixed, "audit.state-contrast"), []);
  assert.equal(check(mixed).status, "passed");
  assert.deepEqual(check(mixed).notMeasured, [
    { selector: "body > button:nth-of-type(1)", actual: "not measurable in :hover: body > button:nth-of-type(1) applies a filter" },
    { selector: "body > button:nth-of-type(2)", actual: "not measurable in :hover: body > button:nth-of-type(2) is translucent (opacity 0.85)" },
  ]);
});

test("state contrast: Tailwind's ring-blue-500/50 and Bootstrap's focus border fail 3:1; a link's :active red is not judged", { skip: tools.skip }, async (t) => {
  const result = await measure(t, "review-st2", [reviewProbe], { html: reviewPage("st2") });
  assert.deepEqual(findingsOf(result, "audit.state-contrast").map((finding) => [finding.selector, finding.actual]), [
    ["body > p:nth-of-type(2) > input:nth-of-type(1)", "ring (box-shadow) 1.84:1 (#9dc1fb on #ffffff)"],
    ["body > p:nth-of-type(2) > input:nth-of-type(3)", "border 2.05:1 (#86b7fe on #ffffff)"],
  ]);
  assert.ok(result.findings.every((finding) => !/:active/.test(finding.actual)));
});

test("reduced motion: spinners and busy regions are essential motion, a carousel is not; both renderings are read at the same moment", { skip: tools.skip }, async (t) => {
  // rm4: the role=status spinner is exempt; the aria-hidden skeleton outside a busy region and the
  // auto-advancing carousel are still moving; the carousel's clipped slides are hidden in both.
  const motion = await measure(t, "review-rm4", [reviewProbe], { html: reviewPage("rm4") });
  const moving = findingsOf(motion, "audit.reduced-motion");
  assert.deepEqual(moving.map((finding) => [finding.selector, finding.actual.split(" still")[0]]), [["body > div:nth-of-type(1)", "animation sh"], ["body > div:nth-of-type(2) > div:nth-of-type(1)", "animation slide"]]);
  assert.match(moving[0].fix, /aria-busy="true"/);
  const busy = await measure(t, "review-rm4-busy", [reviewProbe], { html: reviewPage("rm4").replace('<div class="sk" aria-hidden="true"></div>', '<div aria-busy="true"><div class="sk" aria-hidden="true"></div></div>') });
  assert.deepEqual(findingsOf(busy, "audit.reduced-motion").map((finding) => finding.actual.split(" still")[0]), ["animation slide"]);
  // rm5 (a preloader and a toast dismissed by timers) and rm6 (an 800ms crossfade rotator) behave the
  // same with or without the preference, and are read at the same moment in both loads.
  for (const name of ["rm5", "rm6"]) {
    const result = await measure(t, `review-${name}`, [reviewProbe], { html: reviewPage(name) });
    assert.deepEqual(findingsOf(result, "audit.reduced-motion"), [], name);
    assert.equal(statusAt(result, "audit.reduced-motion"), "passed", name);
  }
});

test("motion properties: transition all, a layout property, an endless blur and a loop running off screen fail; named compositor motion, a paused loop and a spinner pass", { skip: tools.skip }, async (t) => {
  // Every pair is the defect and its repair. The transitions are never triggered: they are read
  // from computed style. #far holds the loops 2400px below the fold.
  const style = `
@keyframes grow { to { height: 60px; } }
@keyframes nudge { to { transform: translateX(12px); } }
@keyframes haze { 50% { filter: blur(6px); } }
@keyframes soften { from { filter: blur(6px); } }
@keyframes turn { to { transform: rotate(360deg); } }
p, span { margin: 0 0 8px; }
span { display: inline-block; }
html { transition: all 250ms; }
#every { transition: all 200ms; }
#named { transition: opacity 200ms, transform 200ms; }
#instant { transition: all 0s; }
#tall { transition: height 300ms ease-out, margin 300ms ease-out; }
#moved { transition: transform 300ms ease-out; }
#underline::after { content: ""; display: block; height: 2px; background: #18181b; transition: all 150ms, width 150ms; }
#grow { height: 24px; animation: grow 2s infinite alternate; }
#nudge { animation: nudge 2s infinite alternate; }
#haze { animation: haze 3s infinite; }
#soften { animation: soften 300ms both; }
#far { margin-top: 2400px; }
#loop { animation: turn 2s linear infinite; }
#held { animation: turn 2s linear infinite paused; }
#watched { animation: turn 2s linear infinite; }
#lazy { content-visibility: auto; contain-intrinsic-size: auto 40px; }
#skipped { animation: turn 2s linear infinite; }
#deco::before { content: ""; position: fixed; top: 0; left: 0; width: 8px; height: 8px; background: #18181b; animation: turn 2s linear infinite; }
#busy span { animation: turn 1s linear infinite; }`;
  const body = `<p id="every">Every property</p><p id="named">Named properties</p><p id="instant">No duration</p><p id="tall">Height and margin</p><p id="moved">Transform</p><p id="underline">Underline</p>
<p id="grow">Grows</p><p><span id="nudge">Nudges</span></p><p id="haze">Hazes</p><p id="soften">Softens once</p>
<div id="far"><p><span id="loop">Loops unseen</span></p><p><span id="held">Held</span></p><p><span id="watched">Watched</span></p><div id="lazy"><p><span id="skipped">Skipped</span></p></div><p id="deco">Decorated</p><p id="busy" role="status"><span>Loading</span></p></div>
<script>new IntersectionObserver((entries) => { for (const entry of entries) entry.target.style.animationPlayState = entry.isIntersecting ? "running" : "paused"; }).observe(document.getElementById("watched"));</script>`;
  const probe = { id: "motion", kind: "audit", thresholds: { fonts: ["sans-serif"] } };
  const result = await measure(t, "motion", [probe], { html: page(style, body) });
  const found = findingsOf(result, "audit.motion-properties");
  assert.deepEqual(found.slice(0, -1).map((finding) => [finding.selector, finding.actual]), [
    ["html", "transition-property: all over 250ms"],
    ["#every", "transition-property: all over 200ms"],
    ["#tall", "transition of height over 300ms, margin over 300ms"],
    ["#underline::after", "transition-property: all over 150ms"],
    ["#underline::after", "transition of width over 150ms"],
    ["#grow", "animation grow animates height"],
    ["#haze", "animation haze animates filter blur() in an infinite loop"],
  ]);
  assert.equal(found.at(-1).selector, "#loop", "the held loop, the watched loop, the loop skipped by content-visibility and the role=status spinner are not reported");
  assert.match(found.at(-1).actual, /^animation turn runs in an infinite loop \d+(\.\d+)?px below the 1280x800 viewport$/);
  assert.match(found[0].fix, /^Name the properties that change/);
  assert.match(found[2].fix, /scale\(\) for width or height, translate\(\) for top, left or margin/);
  assert.match(found[6].fix, /^Run the blur once/);
  assert.match(found.at(-1).fix, /IntersectionObserver.*role="status"/);
  assert.equal(statusAt(result, "audit.motion-properties"), "failed");
  for (const finding of found) assert.equal(finding.severity, "error", finding.selector);
  // #deco is 2400px below the fold but its ::before is fixed at the top of the viewport. A
  // pseudo-element has no box the page can read, so its off-screen state is listed, never failed.
  const unread = [{ selector: "#deco::before", actual: "off-screen state not measurable: animation turn runs in an infinite loop on ::before, whose box the page cannot read" }];
  const motionCoverage = (measured) => measured.probes[0].coverage[0].checks.find((check) => check.code === "audit.motion-properties");
  assert.deepEqual(motionCoverage(result).notMeasured, unread);

  // The repaired page: named compositor properties, a one-shot blur, and loops paused out of view.
  const repaired = style
    .replace("html { transition: all 250ms; }", "html { transition: background-color 250ms; }")
    .replace("#every { transition: all 200ms; }", "#every { transition: opacity 200ms; }")
    .replace("#tall { transition: height 300ms ease-out, margin 300ms ease-out; }", "#tall { transition: transform 300ms ease-out; }")
    .replace("transition: all 150ms, width 150ms;", "transform-origin: left; transition: transform 150ms;")
    .replace("@keyframes grow { to { height: 60px; } }", "@keyframes grow { to { transform: scaleY(1.5); } }")
    .replace("#haze { animation: haze 3s infinite; }", "#haze { animation: haze 600ms 1; }")
    .replace("#loop { animation: turn 2s linear infinite; }", "#loop { animation: turn 2s linear infinite paused; }");
  const clean = await measure(t, "motion-clean", [probe], { html: page(repaired, body) });
  assert.deepEqual(findingsOf(clean, "audit.motion-properties"), []);
  assert.equal(statusAt(clean, "audit.motion-properties"), "passed");
  const coverage = motionCoverage(clean);
  assert.ok(coverage.checked >= 10, `transitions and animations are counted (${coverage.checked})`);
  assert.deepEqual(coverage.notMeasured, unread, "what cannot be measured is still listed on a passing page");
});

test("state room: a box that changes size between states fails with both sizes; a reserved, sub-tolerance or transformed one does not fail; a selector without a match fails", { skip: tools.skip }, async (t) => {
  // Each element is a defect or its repair. The states are applied by the audit; nothing here is
  // clicked. Inter is the staged bundled font, so the heavy weight is a real, wider face.
  const style = `
@font-face { font-family: "Inter"; src: url("fonts/Inter-var.woff") format("woff"); font-weight: 100 900; font-display: block; }
body { font-family: Inter, sans-serif; } p { margin: 0 0 16px; } .tab { display: inline-block; }
.tab[aria-selected="true"] { font-weight: 800; }
#reserved { display: inline-grid; }
#reserved::after { content: attr(data-label); height: 0; overflow: hidden; visibility: hidden; font-weight: 800; }
#fixed { display: inline-block; width: 160px; } #fixed span { display: inline-block; } #fixed.on span { padding-right: 12px; }
#within { display: inline-block; } #within.on { padding-right: 0.3px; }
#over { display: inline-block; } #over.on { padding-right: 0.7px; }
#taller { display: block; } #taller[data-more] { padding-bottom: 8px; }
#scaled { display: inline-block; } #scaled.on { transform: scale(1.2); }`;
  const body = `<p><span class="tab" id="grows">Overview</span></p><p><span class="tab" id="reserved" data-label="Overview">Overview</span></p>
<p id="fixedbox"><span id="fixed"><span>Child</span></span></p><p><span id="within">Within</span></p><p><span id="over">Over</span></p><p id="taller">Taller</p><p><span id="scaled">Scaled</span></p>`;
  const rooms = (...entries) => entries.map(([selector, on]) => ({ selector, states: [{ name: "rest" }, { name: "on", ...on }] }));
  const selected = { attributes: { "aria-selected": "true" } };
  const probe = (...entries) => ({ id: "rooms", kind: "audit", viewports: [{ width: 1280, height: 800 }, { width: 390, height: 844 }], thresholds: { fonts: ["Inter"] }, declare: { stateRooms: rooms(...entries) } });
  const html = page(style, body);

  const failing = await measure(t, "rooms-failing", [probe(["#grows", selected], ["#fixed", { classes: ["on"] }], ["#over", { classes: ["on"] }], ["#taller", { attributes: { "data-more": "" } }], ["#no-such-tab", selected])], { html });
  const found = findingsOf(failing, "audit.state-room").filter((finding) => finding.viewport === "1280x800");
  assert.deepEqual(found.map((finding) => finding.selector), ["#grows", "#fixed", "#over", "#taller", "#no-such-tab"]);
  assert.match(found[0].actual, /^on \d+(\.\d+)?x\d+(\.\d+)? against rest \d+(\.\d+)?x\d+(\.\d+)? \(the element \d+(\.\d+)?x\d+(\.\d+)? to \d+(\.\d+)?x\d+(\.\d+)?/);
  const widths = found[0].actual.match(/^on (\d+(?:\.\d+)?)x\d+(?:\.\d+)? against rest (\d+(?:\.\d+)?)x/).slice(1).map(Number);
  assert.ok(widths[0] - widths[1] > 0.5, "the heavy tab is wider than the resting one");
  assert.match(found[0].message, /^1280x800: the box changes size between rest and on$/);
  assert.match(found[0].fix, /^Reserve the largest state's size/);
  assert.match(found[1].actual, /\(child 1 \d+(\.\d+)?x\d+(\.\d+)? to /, "a direct child that grows fails although the parent does not");
  assert.ok(!/the element/.test(found[1].actual), "the fixed-width parent did not change");
  assert.match(found[2].actual, /^on /, "0.7px is over the 0.5px tolerance");
  assert.match(found[3].actual, /the element \d+(\.\d+)?x\d+(\.\d+)? to \d+(\.\d+)?x\d+(\.\d+)?/, "height counts too");
  assert.equal(found[4].actual, "no element matches", "a declared selector that matches nothing fails");
  assert.equal(statusAt(failing, "audit.state-room"), "failed");
  assert.equal(statusAt(failing, "audit.state-room", "390x844"), "failed");

  // The repairs: the heavy width is reserved, and 0.3px is inside the tolerance.
  const passing = await measure(t, "rooms-passing", [probe(["#reserved", selected], ["#within", { classes: ["on"] }])], { html });
  assert.deepEqual(findingsOf(passing, "audit.state-room"), []);
  assert.equal(statusAt(passing, "audit.state-room"), "passed");
  assert.equal(passing.probes[0].coverage[0].checks.find((check) => check.code === "audit.state-room").checked, 2);

  // A transform changes the measured box and not the layout: indeterminate, neither passed nor failed.
  const scaled = await measure(t, "rooms-scaled", [probe(["#scaled", { classes: ["on"] }])], { html });
  const indeterminate = findingsOf(scaled, "audit.state-room").filter((finding) => finding.viewport === "1280x800");
  assert.equal(indeterminate.length, 1);
  assert.match(indeterminate[0].actual, /^transform matrix\(.*\) in on$/);
  assert.match(indeterminate[0].message, /a transform is set/);
  assert.equal(statusAt(scaled, "audit.state-room"), "indeterminate");
  assert.equal(scaled.status, "failed", "an indeterminate result does not pass the row");
});

// Feedback entry: one fixture page, one case per probe. The audit never clicks, so every case is
// read from the page as loaded; the covered, off-edge, unnamed and two-required cases are each a
// defect, and "ok", "labelled" and "referenced" are their repairs.
const entryProbe = (id, entry) => ({ id, kind: "audit", viewports: [{ width: 1280, height: 800 }, { width: 390, height: 844 }], thresholds: { fonts: ["sans-serif"] }, declare: { feedbackEntry: entry } });
const entryOf = (name) => ({ selector: `[data-case="${name}"]` });
const entryRow = (result, id) => result.probes.find((row) => row.id === id);
const entryFindings = (row, viewport) => row.findings.filter((finding) => finding.code === "audit.feedback-entry" && finding.viewport === viewport);

test("feedback entry: a visible, uncovered, named entry in the viewport passes; each defect fails with its measured cause", { skip: tools.skip }, async (t) => {
  const probes = [
    entryProbe("ok", entryOf("ok")),
    entryProbe("covered", entryOf("covered")),
    entryProbe("far", entryOf("far")),
    entryProbe("unnamed", entryOf("unnamed")),
    entryProbe("labelled", entryOf("labelled")),
    entryProbe("referenced", entryOf("referenced")),
    entryProbe("hidden", entryOf("hidden")),
    entryProbe("missing", { selector: '[data-case="no-such-entry"]' }),
  ];
  const result = await measure(t, "feedback-entry", probes);
  const check = (id, viewport) => entryRow(result, id).coverage.find((item) => `${item.viewport.width}x${item.viewport.height}` === viewport).checks.find((item) => item.code === "audit.feedback-entry");

  for (const id of ["ok", "labelled", "referenced"]) for (const viewport of VIEWPORTS) {
    assert.deepEqual(entryFindings(entryRow(result, id), viewport), [], `${id} at ${viewport}`);
    assert.deepEqual([check(id, viewport).status, check(id, viewport).checked], ["passed", 1], `${id} at ${viewport}`);
  }
  for (const viewport of VIEWPORTS) {
    const covered = entryFindings(entryRow(result, "covered"), viewport);
    assert.equal(covered.length, 1, viewport);
    assert.match(covered[0].message, new RegExp(`^${viewport}: the feedback entry is covered by #veil$`), "the finding names the viewport and the covering element");
    assert.equal(covered[0].actual, "#veil covers its centre");
    assert.equal(covered[0].related, "#veil");
    assert.equal(check("covered", viewport).status, "failed");

    const unnamed = entryFindings(entryRow(result, "unnamed"), viewport);
    assert.deepEqual(unnamed.map((finding) => finding.actual), ["the entry has no name"], viewport);
    assert.match(unnamed[0].fix, /accessible name/);

    const hidden = entryFindings(entryRow(result, "hidden"), viewport);
    assert.deepEqual(hidden.map((finding) => finding.actual), ["the entry is not visible"], viewport);

    const missing = entryFindings(entryRow(result, "missing"), viewport);
    assert.deepEqual(missing.map((finding) => [finding.selector, finding.actual]), [['[data-case="no-such-entry"]', "no element matches"]], "a selector that matches nothing fails like every declared selector");
  }
  // The same entry is inside a 1280 wide viewport and past the edge of a 390 wide one.
  assert.deepEqual(entryFindings(entryRow(result, "far"), "1280x800"), []);
  const far = entryFindings(entryRow(result, "far"), "390x844");
  assert.equal(far.length, 1);
  assert.match(far[0].actual, /^the entry spans x 500 to 660 and y 360 to 400$/);
  assert.equal(far[0].expected, "the entry inside the 390x844 viewport");
  assert.deepEqual([check("far", "1280x800").status, check("far", "390x844").status], ["passed", "failed"]);
  // Nothing is clicked: the fixture has no script, and the covered and ok entries are measured alike.
  assert.equal(result.status, "failed");
});

test("feedback entry: a panel with two required controls fails and names both; one required control, a missing panel and no declaration do not fail", { skip: tools.skip }, async (t) => {
  const probes = [
    entryProbe("two", { ...entryOf("ok"), panel: "#panel-two" }),
    entryProbe("one", { ...entryOf("ok"), panel: "#panel-one" }),
    entryProbe("closed", { ...entryOf("ok"), panel: "#panel-rendered-on-open" }),
    entryProbe("bare", entryOf("ok")),
    { id: "undeclared", kind: "audit", viewports: [{ width: 1280, height: 800 }], thresholds: { fonts: ["sans-serif"] } },
  ];
  const result = await measure(t, "feedback-entry", probes);
  const two = entryFindings(entryRow(result, "two"), "1280x800");
  assert.equal(two.length, 1);
  assert.equal(two[0].actual, "2 required controls: #what, #where", "required and aria-required=true both count; the optional email does not");
  assert.equal(two[0].selector, "#panel-two");
  assert.match(two[0].fix, /at most one required control/);
  for (const id of ["one", "closed", "bare"]) {
    assert.deepEqual(entryFindings(entryRow(result, id), "1280x800"), [], id);
    assert.equal(statusAt({ probes: [entryRow(result, id)] }, "audit.feedback-entry"), "passed", id);
  }
  // The panel that is not in the document adds nothing to what was checked: only the entry.
  const checked = (id) => entryRow(result, id).coverage[0].checks.find((item) => item.code === "audit.feedback-entry").checked;
  assert.deepEqual([checked("two"), checked("one"), checked("closed"), checked("bare")], [2, 2, 1, 1]);
  const undeclared = entryRow(result, "undeclared").coverage[0].checks.find((item) => item.code === "audit.feedback-entry");
  assert.deepEqual([undeclared.status, undeclared.checked], ["not-declared", 0], "without the declaration the check neither passes nor fails");
  assert.match(undeclared.hint, /^Declare .*declare\.feedbackEntry/);
});

// Overlay room: one fixture page, one case per probe. Each overlay is a defect or its repair; the
// page's own script answers the events the audit sends (click, pointer enter, focus), as a real
// component's handlers do.
const overlayStyle = `
body { height: 1200px; } button { display: block; min-height: 40px; margin: 0 0 12px; padding: 0 16px; }
.o { position: fixed; width: 200px; height: 80px; background: #e4e4e7; }
#bar { position: fixed; left: 0; right: 0; top: 0; height: 60px; background: #d4d4d8; }
#o-ok, #o-hover, #o-focus, #o-hidden-never, #o-slow, #o-restore { left: 16px; top: 100px; }
#o-right { left: 100%; top: 100px; } #o-bottom { left: 16px; top: 100%; }
#o-sticky-bad { left: 16px; top: 20px; } #o-sticky-ok { left: 16px; top: 80px; }
#o-transform { left: 50%; top: 100px; transform: translateX(-50%); }
#o-slow { left: -400px; visibility: hidden; transition: left 3s linear; } #o-slow[data-open] { left: 16px; visibility: visible; }
#o-css { left: 16px; top: 100px; } #t-css:hover + #o-css { display: block; } #o-css[hidden] { display: none; }`;
const overlayBody = `<div id="bar"></div><main style="padding-top:64px">
${["ok", "hover", "focus", "right", "bottom", "sticky-bad", "sticky-ok", "transform", "slow", "hidden-never", "restore", "css"].map((name) => `<button type="button" id="t-${name}" data-case="${name}">Open ${name}</button><div class="o" id="o-${name}"${name === "slow" ? "" : " hidden"}>Overlay ${name}</div>`).join("\n")}
</main>`;
const overlayScript = `
const show = (name) => { document.getElementById("o-" + name).hidden = false; };
document.getElementById("t-slow").addEventListener("click", () => { document.getElementById("o-slow").toggleAttribute("data-open"); });
for (const name of ["ok", "right", "bottom", "sticky-bad", "sticky-ok", "transform", "restore"]) {
  const trigger = document.getElementById("t-" + name);
  trigger.addEventListener("click", () => { const open = document.getElementById("o-" + name).hidden; document.getElementById("o-" + name).hidden = !open; trigger.setAttribute("aria-expanded", String(open)); });
}
const hoverTrigger = document.getElementById("t-hover");
hoverTrigger.addEventListener("pointerenter", () => show("hover"));
hoverTrigger.addEventListener("pointerleave", () => { document.getElementById("o-hover").hidden = true; });
const focusTrigger = document.getElementById("t-focus");
focusTrigger.addEventListener("focus", () => show("focus"));
focusTrigger.addEventListener("blur", () => { document.getElementById("o-focus").hidden = true; });
document.addEventListener("keydown", (event) => { if (event.key === "Escape") for (const o of document.querySelectorAll(".o:not(#o-slow)")) o.hidden = true; });`;
const overlayHtml = `<!doctype html><html lang="en" style="background:#fff;color:#18181b;font:16px/1.5 sans-serif"><head><style>${overlayStyle}</style></head><body style="margin:0;padding:32px">${overlayBody}<script>${overlayScript}</script></body></html>`;
const overlayProbe = (id, ...overlays) => ({ id, kind: "audit", viewports: [{ width: 1280, height: 800 }, { width: 390, height: 844 }], thresholds: { fonts: ["sans-serif"] }, declare: { overlays } });
const overlayFor = (name, action = "click", sticky) => ({ trigger: `[data-case="${name}"]`, overlay: `#o-${name}`, action, ...(sticky ? { sticky } : {}) });
const overlayRow = (result, id) => result.probes.find((row) => row.id === id);
const overlayFindings = (row, viewport) => row.findings.filter((finding) => finding.code === "audit.overlay-room" && finding.viewport === viewport);
const overlayCheck = (row, viewport) => row.coverage.find((item) => `${item.viewport.width}x${item.viewport.height}` === viewport).checks.find((item) => item.code === "audit.overlay-room");

test("overlay room: an overlay inside the viewport passes after a click, a hover and a focus; one past an edge fails with its measured span", { skip: tools.skip }, async (t) => {
  const result = await measure(t, "overlay-room", [
    overlayProbe("ok", overlayFor("ok")),
    overlayProbe("hover", overlayFor("hover", "hover")),
    overlayProbe("focus", overlayFor("focus", "focus")),
    overlayProbe("right", overlayFor("right")),
    overlayProbe("bottom", overlayFor("bottom")),
    overlayProbe("slow", overlayFor("slow")),
  ], { html: overlayHtml });
  for (const id of ["ok", "hover", "focus", "slow"]) for (const viewport of VIEWPORTS) {
    const row = overlayRow(result, id);
    assert.deepEqual(overlayFindings(row, viewport), [], `${id} at ${viewport}`);
    assert.deepEqual([overlayCheck(row, viewport).status, overlayCheck(row, viewport).checked], ["passed", 1], `${id} at ${viewport}`);
  }
  // A 3 s slide-in from outside the window is read at its end: transitions are switched off for the reading.
  for (const viewport of VIEWPORTS) {
    const right = overlayFindings(overlayRow(result, "right"), viewport);
    assert.equal(right.length, 1, viewport);
    const [width] = viewport.split("x").map(Number);
    assert.equal(right[0].actual, `the overlay spans x ${width} to ${width + 200} and y 100 to 180`);
    assert.equal(right[0].selector, "#o-right");
    assert.match(right[0].expected, new RegExp(`^the overlay inside the ${viewport} viewport after click$`));
    assert.match(right[0].message, new RegExp(`^${viewport}: the overlay leaves the viewport$`));
    assert.match(right[0].fix, /^Keep the overlay inside the window/);
    const bottom = overlayFindings(overlayRow(result, "bottom"), viewport);
    assert.deepEqual(bottom.map((finding) => finding.message), [`${viewport}: the overlay leaves the viewport`]);
    assert.equal(overlayCheck(overlayRow(result, "right"), viewport).status, "failed");
  }
});

test("overlay room: an overlay over a declared sticky bar fails by more than 0.5 px and clears it when it does not overlap", { skip: tools.skip }, async (t) => {
  const result = await measure(t, "overlay-sticky", [
    overlayProbe("bad", overlayFor("sticky-bad", "click", ["#bar"])),
    overlayProbe("ok", overlayFor("sticky-ok", "click", ["#bar"])),
    overlayProbe("undeclared-bar", overlayFor("sticky-bad")),
    overlayProbe("missing-bar", overlayFor("sticky-ok", "click", ["#no-such-bar"])),
  ], { html: overlayHtml });
  for (const viewport of VIEWPORTS) {
    const bad = overlayFindings(overlayRow(result, "bad"), viewport);
    assert.equal(bad.length, 1, viewport);
    assert.match(bad[0].actual, /^the overlay \(x \d+ to \d+ and y 20 to 100\) overlaps #bar \(x 0 to \d+ and y 0 to 60\) by 40px$/);
    assert.equal(bad[0].related, "#bar");
    assert.match(bad[0].fix, /^Take the sticky bar's height off the room/);
    assert.deepEqual(overlayFindings(overlayRow(result, "ok"), viewport), [], "an overlay that starts 20 px under the bar passes");
    assert.deepEqual(overlayFindings(overlayRow(result, "undeclared-bar"), viewport), [], "a bar the probe does not declare is not measured");
    assert.deepEqual(overlayFindings(overlayRow(result, "missing-bar"), viewport).map((finding) => [finding.selector, finding.actual]), [["#no-such-bar", "no element matches"]]);
  }
});

test("overlay room: a transform is indeterminate, a selector that matches nothing fails, an overlay that never opens fails, and no declaration is not-declared", { skip: tools.skip }, async (t) => {
  const result = await measure(t, "overlay-edges", [
    overlayProbe("transform", overlayFor("transform")),
    overlayProbe("no-trigger", { trigger: "#no-such-trigger", overlay: "#o-ok", action: "click" }),
    overlayProbe("no-overlay", { trigger: '[data-case="ok"]', overlay: "#no-such-overlay", action: "click" }),
    overlayProbe("never", overlayFor("hidden-never")),
    overlayProbe("css-only", overlayFor("css", "hover")),
    { id: "undeclared", kind: "audit", viewports: [{ width: 1280, height: 800 }], thresholds: { fonts: ["sans-serif"] } },
  ], { html: overlayHtml });
  const transform = overlayFindings(overlayRow(result, "transform"), "1280x800");
  assert.equal(transform.length, 1);
  assert.match(transform[0].actual, /^the overlay has transform matrix\(.*\)$/);
  assert.match(transform[0].message, /a transform is set/);
  assert.equal(overlayCheck(overlayRow(result, "transform"), "1280x800").status, "indeterminate", "neither passed nor failed");
  assert.equal(overlayRow(result, "transform").status, "failed", "an indeterminate result does not pass the row");
  assert.deepEqual(overlayFindings(overlayRow(result, "no-trigger"), "1280x800").map((finding) => [finding.selector, finding.actual]), [["#no-such-trigger", "no element matches"]]);
  assert.deepEqual(overlayFindings(overlayRow(result, "no-overlay"), "1280x800").map((finding) => [finding.selector, finding.actual]), [["#no-such-overlay", "no element matches"]]);
  const never = overlayFindings(overlayRow(result, "never"), "1280x800");
  assert.deepEqual(never.map((finding) => finding.actual), ["the overlay matches an element that stays hidden"]);
  assert.match(never[0].fix, /^Make the overlay appear for the declared action/);
  // A CSS-only :hover rule is not sent from the page: it reads as an overlay that did not open.
  assert.deepEqual(overlayFindings(overlayRow(result, "css-only"), "1280x800").map((finding) => finding.message), ["1280x800: the overlay #o-css did not appear after hover"]);
  const undeclared = overlayCheck(overlayRow(result, "undeclared"), "1280x800");
  assert.deepEqual([undeclared.status, undeclared.checked], ["not-declared", 0]);
  assert.match(undeclared.hint, /^Declare .*declare\.overlays/);
});

test("overlay room: the page is left as found after a passing, a failing and a never-opening measurement", { skip: tools.skip }, async (t) => {
  const puppeteer = require(tools.puppeteerModule);
  const browser = await puppeteer.launch({ executablePath: tools.chrome, headless: true });
  t.after(() => browser.close());
  const probe = overlayProbe("restore", overlayFor("restore"), overlayFor("right"), overlayFor("hidden-never"), overlayFor("hover", "hover"), overlayFor("focus", "focus"));
  assert.deepEqual(audit.validateAuditProbe(probe), []);
  const view = await browser.newPage();
  await view.setViewport({ width: 1280, height: 800 });
  await view.setContent(overlayHtml);
  const options = audit.auditOptions(probe);
  const before = await view.evaluate(() => document.documentElement.outerHTML);
  const reduced = await view.evaluate(audit.auditPage, options, audit.auditPass("reduced-motion"));
  const outcome = await view.evaluate(audit.auditPage, options, audit.auditPass("audit", { reducedMotion: { hidden: reduced.hidden, moving: reduced.moving, animations: reduced.animations } }));
  const after = await view.evaluate(() => document.documentElement.outerHTML);
  assert.equal(after, before, "the attributes the page's handlers set are back, and the transition-off style sheet is gone");
  const room = outcome.checks["audit.overlay-room"];
  assert.equal(room.checked, 5);
  assert.equal(room.failedCount, 2, "the overlay past the edge and the one that never opens");
  assert.equal(await view.evaluate(() => document.getElementById("o-restore").hidden), true);
  assert.equal(await view.evaluate(() => document.activeElement === document.body), true, "focus is back where it was");
});

// Transition continuity: one fixture page, one case per declaration. Each component is a passing version and the
// ways it fails; the page's own handlers answer the events the audit sends, as a real component's do.
const transitionStyle = `
body { margin: 0; padding: 16px; }
.case { position: relative; height: 260px; margin: 0 0 8px; }
button.t { display: block; width: 100px; height: 40px; margin: 0; padding: 0; }
.menu { position: absolute; left: 0; top: 44px; width: 160px; height: 100px; background: #e4e4e7; visibility: hidden; opacity: 0; transform: translateY(-60px); transform-origin: 50px -24px; }
.menu.open { visibility: visible; opacity: 1; transform: none; }
.after { position: absolute; left: 0; top: 160px; width: 160px; height: 40px; background: #d4d4d8; }
/* dropdown, the passing one: it eases out on the way in and eases in on the way out, along the same path */
.dd-ok .menu { transition: transform 300ms ease-in, opacity 300ms ease-in, visibility 300ms; }
.dd-ok .menu.open { transition: transform 300ms ease-out, opacity 300ms ease-out, visibility 300ms; }
/* 0 ms: the same change with nothing animated */
.dd-jump .menu, .dd-jump .menu.open { transition: none; }
/* opacity only: the box appears at once, only its opacity is animated */
.dd-fade .menu { transform: none; max-height: 0; overflow: hidden; transition: opacity 300ms ease-out, visibility 300ms; }
.dd-fade .menu.open { max-height: 100px; }
/* a neighbour that holds still and jumps at the end */
.dd-step .menu { transition: transform 300ms ease-in, opacity 300ms ease-in, visibility 300ms; }
.dd-step .menu.open { transition: transform 300ms ease-out, opacity 300ms ease-out, visibility 300ms; }
.dd-step .after { transition: transform 300ms steps(1, jump-end); }
.dd-step .menu.open ~ .after { transform: translateY(120px); }
/* a keyframe entrance: undoing it half way restarts from the first frame */
.dd-restart .menu.open { animation: dd-in 300ms ease-out forwards; }
@keyframes dd-in { from { opacity: 0; transform: translateY(-60px); } to { opacity: 1; transform: none; } }
/* the way out has the same curve as the way in: it does not retrace */
.dd-samecurve .menu, .dd-samecurve .menu.open { transition: transform 300ms ease-out, opacity 300ms ease-out, visibility 300ms; }
/* the origin is far from the anchor */
.dd-origin .menu { transform-origin: 160px 100px; transition: transform 300ms ease-out, opacity 300ms ease-out, visibility 300ms; }
.dd-origin .menu.open { transform: none; }
.dd-ok .menu.open, .dd-origin .menu.open { transition-timing-function: ease-out; }
/* a transform that stays at the end */
.dd-scaled .menu { transform: scale(0.9); transition: transform 300ms ease-out, opacity 300ms ease-out, visibility 300ms; }
.dd-scaled .menu.open { transform: scale(1.05); }
/* easing cases: only the curve changes */
.e0 .menu, .e1 .menu, .e2 .menu, .e3 .menu, .e4 .menu, .e5 .menu, .e6 .menu, .e7 .menu, .e8 .menu, .e9 .menu, .e10 .menu, .e11 .menu { transition: transform 300ms, opacity 300ms, visibility 300ms; }
.e0 .menu { transition-timing-function: linear; }
.e1 .menu { transition-timing-function: ease; }
.e2 .menu { transition-timing-function: ease-in; }
.e3 .menu { transition-timing-function: ease-out; }
.e4 .menu { transition-timing-function: ease-in-out; }
.e5 .menu { transition-timing-function: cubic-bezier(0.16, 1, 0.3, 1); }
.e6 .menu { transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1); }
.e7 .menu { transition-timing-function: cubic-bezier(0.2, 0, 0, 1); }
.e8 .menu { transition-timing-function: steps(4, end); }
.e9 .menu { transition-timing-function: cubic-bezier(0, 1, 1, 0); }
.e10 .menu { transition-timing-function: cubic-bezier(0, 0.5, 1, 1); }
.e11 .menu { transition-timing-function: cubic-bezier(0.3, 0.1, 0.7, 0.9); }
/* drawer: slides in from the right edge of its frame */
.frame { position: relative; width: 300px; height: 120px; overflow: hidden; background: #f4f4f5; }
.drawer { position: absolute; right: 0; top: 0; width: 160px; height: 120px; background: #e4e4e7; transform: translateX(100%); }
.drawer.open { transform: none; }
.rest { position: absolute; left: 0; top: 0; width: 100px; height: 120px; background: #d4d4d8; }
.dr-ok .drawer { transition: transform 250ms ease-in; }
.dr-ok .drawer.open { transition: transform 250ms ease-out; }
.dr-jump .drawer, .dr-jump .drawer.open { transition: transform 0ms; }
.dr-fade .drawer { opacity: 0; transition: opacity 250ms ease-out; }
.dr-fade .drawer.open { opacity: 1; }
/* accordion: an in-flow panel; the next block is pushed down by its height */
.panel { height: 0; overflow: hidden; background: #e4e4e7; }
.panel.open { height: 120px; }
.next { height: 40px; background: #d4d4d8; }
.ac-ok .panel { transition: height 300ms ease-in; }
.ac-ok .panel.open { transition: height 300ms ease-out; }
.ac-jump .panel, .ac-jump .panel.open { transition: none; }
.ac-fade .panel { opacity: 0; transition: opacity 300ms ease-out; }
.ac-fade .panel.open { opacity: 1; }
.ac-step .panel { transition: height 300ms ease-in; }
.ac-step .panel.open { transition: height 300ms ease-out; }
.ac-step .next { position: absolute; top: 40px; left: 0; width: 100%; transition: top 300ms steps(1, jump-end); }
.ac-step .panel.open + .next { top: 160px; }
.ac-open .panel { transition: height 300ms ease-out; }
.ac-samecurve .panel, .ac-samecurve .panel.open { transition: height 300ms ease-out; }
.ac-restart .panel.open { animation: ac-in 300ms ease-out forwards; }
@keyframes ac-in { from { height: 0; } to { height: 120px; } }
.ac-clip .box { height: 100px; overflow: hidden; }
.ac-clip .panel { transition: height 300ms ease-in; }
.ac-clip .panel.open { transition: height 300ms ease-out; }
/* hover and focus triggers; a script-driven one; a trigger that does nothing */
.sc-box { position: absolute; left: 0; top: 44px; width: 160px; height: 40px; background: #e4e4e7; }
/* a pre-existing endless animation: held during the reading and running again after it */
#spin { display: inline-block; animation: spin 1s linear infinite; } @keyframes spin { to { transform: rotate(360deg); } }
/* the way in and out of the passing dropdown, for the hover, focus, deferred and unclosed cases */
.dd-plain .menu { transition: transform 300ms ease-in, opacity 300ms ease-in, visibility 300ms; }
.dd-plain .menu.open { transition: transform 300ms ease-out, opacity 300ms ease-out, visibility 300ms; }
/* fade only, and its box stays where it is: nothing jumps */
.dd-still .menu { transform: none; transition: opacity 300ms ease-out, visibility 300ms; }
/* a fade that jumps its box while the trigger's own mark turns: the animation that runs is not the target's */
.dd-decoy .menu { transform: none; max-height: 0; overflow: hidden; transition: opacity 300ms ease-out, visibility 300ms; }
.dd-decoy .menu.open { max-height: 100px; }
.dd-decoy .t { transition: transform 300ms ease-out; } .dd-decoy .t[aria-expanded="true"] { transform: rotate(8deg); }
/* the neighbour is cut by its clipping box before the change starts */
.ac-preclip .box { height: 20px; overflow: hidden; }
.ac-preclip .panel { transition: height 300ms ease-in; } .ac-preclip .panel.open { transition: height 300ms ease-out; }
/* opens with a transition and closes at once */
.dd-instant .menu { transition: none; }
.dd-instant .menu.open { transition: transform 300ms ease-out, opacity 300ms ease-out, visibility 300ms; }
.dd-scripted .menu, .dd-scripted .menu.open { transition: none; }
.dd-nothing .menu, .dd-nothing .menu.open { transition: none; }
`;

const DROPDOWNS = ["dd-ok", "dd-jump", "dd-fade", "dd-still", "dd-decoy", "dd-instant", "dd-step", "dd-restart", "dd-samecurve", "dd-origin", "dd-scaled"];
const EASINGS = ["linear", "ease", "ease-in", "ease-out", "ease-in-out", "cubic-bezier(0.16, 1, 0.3, 1)", "cubic-bezier(0.4, 0, 0.2, 1)", "cubic-bezier(0.2, 0, 0, 1)", "steps(4, end)", "cubic-bezier(0, 1, 1, 0)", "cubic-bezier(0, 0.5, 1, 1)", "cubic-bezier(0.3, 0.1, 0.7, 0.9)"];
const dropdown = (name, classes = name) => `<div class="case ${classes}" id="c-${name}"><button type="button" class="t" id="t-${name}" aria-expanded="false">Open</button><div class="menu" id="m-${name}">Menu ${name}</div><div class="after" id="a-${name}">After</div></div>`;
const drawer = (name) => `<div class="case ${name}" id="c-${name}"><button type="button" class="t" id="t-${name}">Open</button><div class="frame"><div class="rest" id="a-${name}">Page</div><div class="drawer" id="m-${name}">Drawer</div></div></div>`;
const accordion = (name, wrap = false) => `<div class="case ${name}" id="c-${name}"><button type="button" class="t" id="t-${name}">Toggle</button>${wrap ? '<div class="box">' : ""}<div class="panel" id="m-${name}">Panel</div><div class="next" id="a-${name}">Next</div>${wrap ? "</div>" : ""}</div>`;
const transitionBody = [
  '<span id="spin">o</span>',
  ...DROPDOWNS.map((name) => dropdown(name)),
  ...EASINGS.map((_, at) => dropdown(`e${at}`)),
  ...["hover", "focus", "deferred", "unclosed", "closure"].map((name) => dropdown(name, "dd-plain")),
  dropdown("deferred-jump", "dd-jump"),
  dropdown("ext", "dd-plain").replace(/<\/div>$/, '<button type="button" id="x-ext">Close</button></div>'),
  dropdown("scripted", "dd-scripted"), dropdown("nothing", "dd-nothing"),
  ...["dr-ok", "dr-jump", "dr-fade"].map(drawer),
  ...["ac-ok", "ac-jump", "ac-fade", "ac-step", "ac-restart", "ac-samecurve"].map((name) => accordion(name)),
  accordion("ac-open").replace('class="panel"', 'class="panel open"'),
  accordion("ac-clip", true), accordion("ac-preclip", true),
  '<button type="button" id="elsewhere">Elsewhere</button>',
].join("\n");
// The page's own script answers the events the audit sends. "hover" opens on pointer enter and closes on
// leave, "focus" on focus and blur, "deferred" applies its change on the next frame, "unclosed" can only
// open ("ext" is closed by a control of its own, "deferred-jump" applies a change that is not animated one frame
// late), "closure" keeps its state in a variable (a put-back of the class alone leaves it open), "scripted" moves
// its menu by script one pixel per frame, "nothing" has no handler.
const transitionScript = `
const toggle = (name) => { const menu = document.getElementById("m-" + name); const open = !menu.classList.contains("open"); menu.classList.toggle("open", open); document.getElementById("t-" + name).setAttribute("aria-expanded", String(open)); };
const by = (id) => document.getElementById(id);
for (const trigger of document.querySelectorAll("button.t")) {
  const name = trigger.id.slice(2);
  if (["hover", "focus", "deferred", "deferred-jump", "ext", "unclosed", "closure", "scripted", "nothing"].includes(name)) continue;
  trigger.addEventListener("click", () => toggle(name));
}
by("t-hover").addEventListener("pointerenter", () => by("m-hover").classList.add("open"));
by("t-hover").addEventListener("pointerleave", () => by("m-hover").classList.remove("open"));
by("t-focus").addEventListener("focus", () => by("m-focus").classList.add("open"));
by("t-focus").addEventListener("blur", () => by("m-focus").classList.remove("open"));
by("t-deferred").addEventListener("click", () => requestAnimationFrame(() => by("m-deferred").classList.toggle("open")));
by("t-unclosed").addEventListener("click", () => by("m-unclosed").classList.add("open"));
by("t-deferred-jump").addEventListener("click", () => requestAnimationFrame(() => by("m-deferred-jump").classList.toggle("open")));
by("t-ext").addEventListener("click", () => by("m-ext").classList.add("open"));
by("x-ext").addEventListener("click", () => by("m-ext").classList.remove("open"));
let closureOpen = false;
by("t-closure").addEventListener("click", () => { closureOpen = !closureOpen; by("m-closure").classList.toggle("open", closureOpen); });
by("t-scripted").addEventListener("click", () => {
  const menu = by("m-scripted"); let y = -60; menu.classList.add("open");
  const step = () => { y = Math.min(0, y + 1); menu.style.transform = "translateY(" + y + "px)"; if (y < 0) requestAnimationFrame(step); };
  requestAnimationFrame(step);
});`;
const transitionHtml = `<!doctype html><html lang="en" style="background:#fff;color:#18181b;font:16px/1.5 sans-serif"><head><style>${transitionStyle}</style></head><body>${transitionBody}<script>${transitionScript}</script></body></html>`;

const transitionProbe = (id, ...transitions) => ({ id, kind: "audit", viewports: [{ width: 1280, height: 800 }, { width: 390, height: 844 }], thresholds: { fonts: ["sans-serif"] }, declare: { transitions } });
const transitionOne = (id, ...transitions) => ({ ...transitionProbe(id, ...transitions), viewports: [{ width: 1280, height: 800 }] });
const transitionFor = (name, more = {}) => ({ trigger: `#t-${name}`, action: "click", target: `#m-${name}`, neighbours: [`#a-${name}`], maxStepPx: 20, ...more });
const transitionFindings = (row, viewport = "1280x800") => row.findings.filter((finding) => finding.code === "audit.transition-continuity" && finding.viewport === viewport);
const transitionCheck = (row, viewport = "1280x800") => row.coverage.find((item) => `${item.viewport.width}x${item.viewport.height}` === viewport).checks.find((item) => item.code === "audit.transition-continuity");
const transitionMessages = (row, viewport) => transitionFindings(row, viewport).map((finding) => finding.message.replace(`${viewport || "1280x800"}: `, ""));
const FULL = { endShiftPx: 0, anchor: null, requireEaseOut: true };
// ease-out progress at a fraction of the time: the oracle for what a seeked transition must read.
function progressAt(curve, time) {
  const at = (a, b, t) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * b + t ** 3;
  let low = 0; let high = 1;
  for (let i = 0; i < 80; i += 1) { const mid = (low + high) / 2; if (at(curve[0], curve[2], mid) < time) low = mid; else high = mid; }
  return at(curve[1], curve[3], (low + high) / 2);
}
const EASE_OUT = [0, 0, 0.58, 1];

test("transition continuity: a dropdown, a drawer and an accordion that ease out, retrace and reverse cleanly pass every measurement at both viewports", { skip: tools.skip }, async (t) => {
  const result = await measure(t, "transition-pass", [
    transitionProbe("dropdown", transitionFor("dd-ok", { endShiftPx: 0, anchor: "#t-dd-ok", originMaxPx: 10, requireEaseOut: true, reverse: "#t-dd-ok", retrace: 3 })),
    transitionProbe("drawer", transitionFor("dr-ok", { endShiftPx: 0, requireEaseOut: true, reverse: "#t-dr-ok", retrace: 3 })),
    transitionProbe("accordion", transitionFor("ac-ok", { maxStepPx: 15, endShiftPx: 120, requireEaseOut: true, reverse: "#t-ac-ok", retrace: 3 })),
    transitionOne("closing", transitionFor("ac-open", { maxStepPx: 15, endShiftPx: -120, requireEaseOut: true })),
    transitionOne("still", transitionFor("dd-still")),
    transitionOne("target-not-judged", transitionFor("dd-ok", { maxStepPx: 3 })),
    transitionOne("preclip", transitionFor("ac-preclip", { maxStepPx: 15, endShiftPx: 120 })),
    transitionOne("closure", transitionFor("closure"), transitionFor("closure")),
    // overlay-room runs first and its put-back leaves a closing transition running; the reading starts from the settled page.
    { ...transitionProbe("after-overlay", transitionFor("dd-ok", { reverse: "#t-dd-ok", retrace: 3 })), declare: { overlays: [{ trigger: "#t-dd-ok", overlay: "#m-dd-ok", action: "click" }], transitions: [transitionFor("dd-ok", { reverse: "#t-dd-ok", retrace: 3 })] } },
  ], { html: transitionHtml });
  for (const id of ["dropdown", "drawer", "accordion", "after-overlay"]) for (const viewport of VIEWPORTS) {
    const row = overlayRow(result, id);
    assert.deepEqual(transitionFindings(row, viewport), [], `${id} at ${viewport}`);
    assert.deepEqual([transitionCheck(row, viewport).status, transitionCheck(row, viewport).checked], ["passed", 1], `${id} at ${viewport}`);
  }
  // A fade that moves nothing is a fade; the neighbour alone is judged for steps; a neighbour already cut is not newly clipped;
  // two readings of a control that keeps its state in a variable both see it closed again.
  for (const id of ["closing", "still", "target-not-judged", "preclip"]) assert.deepEqual([transitionFindings(overlayRow(result, id)), transitionCheck(overlayRow(result, id)).status], [[], "passed"], id);
  assert.deepEqual([transitionFindings(overlayRow(result, "closure")), transitionCheck(overlayRow(result, "closure")).checked], [[], 2]);
});

test("transition continuity: each failing component fails by the measurement it breaks and by nothing else", { skip: tools.skip }, async (t) => {
  const result = await measure(t, "transition-fail", [
    transitionProbe("dd-jump", transitionFor("dd-jump")),
    transitionOne("dr-jump", transitionFor("dr-jump")),
    transitionOne("ac-jump", transitionFor("ac-jump", { maxStepPx: 15 })),
    transitionProbe("dd-fade", transitionFor("dd-fade")),
    transitionOne("dr-fade", transitionFor("dr-fade")),
    transitionOne("ac-fade", transitionFor("ac-fade", { maxStepPx: 15 })),
    transitionOne("dd-decoy", transitionFor("dd-decoy")),
    transitionOne("dd-instant", transitionFor("dd-instant", { reverse: "#t-dd-instant", retrace: 3 })),
    transitionProbe("dd-step", transitionFor("dd-step")),
    transitionOne("ac-step", transitionFor("ac-step", { maxStepPx: 15 })),
    transitionProbe("dd-restart", transitionFor("dd-restart", { reverse: "#t-dd-restart" })),
    transitionOne("ac-restart", transitionFor("ac-restart", { maxStepPx: 15, reverse: "#t-ac-restart" })),
  ], { html: transitionHtml });
  const messages = (id, viewport = "1280x800") => transitionMessages(overlayRow(result, id), viewport);
  for (const viewport of VIEWPORTS) {
    // A change that applies in one frame: no animation at all, however large the jump.
    assert.deepEqual(messages("dd-jump", viewport), ["the state change has no transition"], viewport);
    assert.equal(transitionFindings(overlayRow(result, "dd-jump"), viewport)[0].actual, "no animation runs; the boxes change by 60px at once");
    assert.equal(transitionFindings(overlayRow(result, "dr-jump"))[0].actual, "no animation runs; the boxes change by 160px at once");
    assert.equal(transitionFindings(overlayRow(result, "ac-jump"))[0].actual, "no animation runs; the boxes change by 120px at once");
    assert.match(transitionFindings(overlayRow(result, "dd-jump"), viewport)[0].fix, /^Animate the change/);
    // The box changes and only opacity (and visibility) is animated.
    assert.deepEqual(messages("dd-fade", viewport), ["the box changes but its movement is not animated"], viewport);
    assert.equal(transitionFindings(overlayRow(result, "dd-fade"), viewport)[0].actual, "the box changes and only opacity, visibility is animated");
    assert.deepEqual(messages("dr-fade"), ["the box changes but its movement is not animated"]);
    assert.equal(transitionFindings(overlayRow(result, "dr-fade"))[0].actual, "the box changes and only opacity is animated");
    assert.deepEqual(messages("ac-fade"), ["the box changes but its movement is not animated", "the neighbour #a-ac-fade jumps by 120px"], "the accordion that fades its panel also pushes its neighbour by 120px in one frame");
    // The animation that turns the trigger's mark is not the target's.
    assert.deepEqual(messages("dd-decoy"), ["the box changes but its movement is not animated"]);
    assert.equal(transitionFindings(overlayRow(result, "dd-decoy"))[0].actual, "the box changes and only opacity, visibility is animated");
    // Opens with a transition and closes at once: the way back has none, and half way it jumps to closed.
    assert.deepEqual(messages("dd-instant"), ["the way back has no transition", "#m-dd-instant jumps by 41.08px when the transition is interrupted"]);
    // A neighbour that holds still and then takes the whole step in the last interval.
    assert.deepEqual(messages("dd-step", viewport), ["the neighbour #a-dd-step jumps by 120px"], viewport);
    assert.equal(transitionFindings(overlayRow(result, "dd-step"), viewport)[0].actual, "#a-dd-step steps 120px between 95% and 100%");
    assert.deepEqual(messages("ac-step"), ["the neighbour #a-ac-step jumps by 120px"]);
    // A reversal that jumps: the keyframe entrance restarts from its first frame.
    const restart = transitionFindings(overlayRow(result, "dd-restart"), viewport);
    assert.deepEqual(restart.map((finding) => finding.selector), ["#m-dd-restart"], "only the menu moves; its neighbour stays");
    assert.match(restart[0].fix, /^Let a transition be reversed from where it is/);
    assert.deepEqual(messages("ac-restart"), ["#m-ac-restart jumps by 82.16px when the transition is interrupted", "#a-ac-restart jumps by 82.16px when the transition is interrupted"]);
    for (const id of ["dd-jump", "dd-fade", "dd-step", "dd-restart"]) assert.equal(transitionCheck(overlayRow(result, id), viewport).status, "failed", id);
    for (const finding of transitionFindings(overlayRow(result, "dd-step"), viewport)) for (const field of ["selector", "expected", "actual", "message", "fix"]) assert.equal(typeof finding[field], "string", field);
  }
});

test("transition continuity: the sampled paths equal the arithmetic of the curves and of room-model", { skip: tools.skip }, async (t) => {
  const { stepContinuity, retraces } = require("../skill/tools/room-model/room-model.cjs");
  const result = await measure(t, "transition-numbers", [
    transitionOne("restart", transitionFor("dd-restart", { reverse: "#t-dd-restart" })),
    transitionOne("samecurve", transitionFor("dd-samecurve", { reverse: "#t-dd-samecurve", retrace: 3 })),
    transitionOne("step", transitionFor("ac-step", { maxStepPx: 15 })),
  ], { html: transitionHtml });
  const number = (text) => Number(/(\d+(?:\.\d+)?)px/.exec(text)[1]);
  // 60px of ease-out travel reversed half way: the keyframe restarts, so the box steps back by 60 times its progress at half time.
  const half = progressAt(EASE_OUT, 0.5);
  const restart = transitionFindings(overlayRow(result, "restart"));
  assert.ok(Math.abs(number(restart[0].actual) - 60 * half) < 0.05, `${restart[0].actual} against ${60 * half}`);
  // Forward and backward ease out on the same 60px: the mirrored samples at half time are 60 * |2p - 1| apart.
  const same = transitionFindings(overlayRow(result, "samecurve"));
  assert.equal(same.length, 1);
  assert.ok(Math.abs(number(same[0].actual) - 60 * Math.abs(2 * half - 1)) < 0.05, `${same[0].actual} against ${60 * Math.abs(2 * half - 1)}`);
  assert.match(same[0].actual, /at 50% of the way in$/);
  // room-model reads the same path the same way: 21 still samples (before the action and 0 to 95%) and the last one 120px away.
  const path = [...Array(21).fill(0), 120];
  const step = stepContinuity(path, 15);
  assert.deepEqual([step.ok, step.step, step.index], [false, 120, 21]);
  assert.equal(transitionFindings(overlayRow(result, "step"))[0].actual, "#a-ac-step steps 120px between 95% and 100%");
  const forward = Array.from({ length: 21 }, (_, at) => -60 + 60 * progressAt(EASE_OUT, at / 20));
  const backward = Array.from({ length: 21 }, (_, at) => -60 * progressAt(EASE_OUT, at / 20));
  assert.equal(retraces(forward, backward, 3), false, "the same curve both ways does not retrace");
  assert.equal(retraces(forward, backward, 23), true);
});

test("transition continuity: end shift, clipping, origin and easing are each measured against the declared number", { skip: tools.skip }, async (t) => {
  const { easesOut } = require("../skill/tools/room-model/room-model.cjs");
  const result = await measure(t, "transition-numbers-2", [
    transitionOne("shift", transitionFor("ac-ok", { maxStepPx: 15, endShiftPx: 100 })),
    transitionOne("shift-ok", transitionFor("ac-ok", { maxStepPx: 15, endShiftPx: 120.4 })),
    transitionOne("shift-off", transitionFor("ac-ok", { maxStepPx: 15, endShiftPx: 119.4 })),
    transitionOne("step-at-limit", transitionFor("dd-step", { maxStepPx: 120 })),
    transitionOne("step-over", transitionFor("dd-step", { maxStepPx: 119.9 })),
    transitionOne("retrace-wide", transitionFor("dd-samecurve", { reverse: "#t-dd-samecurve", retrace: 23 })),
    transitionOne("clip", transitionFor("ac-clip", { maxStepPx: 15, endShiftPx: 120 })),
    transitionOne("clip-undeclared", transitionFor("ac-clip", { maxStepPx: 15 })),
    transitionOne("origin", transitionFor("dd-origin", { anchor: "#t-dd-origin", originMaxPx: 10 })),
    transitionOne("origin-wide", transitionFor("dd-origin", { anchor: "#t-dd-origin", originMaxPx: 170 })),
    transitionOne("origin-ok", transitionFor("dd-ok", { anchor: "#t-dd-ok", originMaxPx: 1 })),
    transitionOne("scaled", transitionFor("dd-scaled", { anchor: "#t-dd-scaled", originMaxPx: 10 })),
    transitionOne("ease-a", ...EASINGS.slice(0, 6).map((_, at) => transitionFor(`e${at}`, { requireEaseOut: true }))),
    transitionOne("ease-b", ...EASINGS.slice(6).map((_, at) => transitionFor(`e${at + 6}`, { requireEaseOut: true }))),
    transitionOne("ease-unasked", transitionFor("e0")),
    transitionOne("keyframe-ease", transitionFor("dd-restart", { requireEaseOut: true })),
    transitionOne("ac-samecurve", transitionFor("ac-samecurve", { maxStepPx: 15, reverse: "#t-ac-samecurve", retrace: 3 })),
  ], { html: transitionHtml });
  const one = (id) => transitionMessages(overlayRow(result, id));
  assert.deepEqual(one("shift"), ["the neighbour #a-ac-ok ends 20px away from the declared shift"]);
  assert.equal(transitionFindings(overlayRow(result, "shift"))[0].actual, "#a-ac-ok ends 120px from where it started");
  assert.deepEqual(one("shift-ok"), [], "0.4px off is inside the 0.5px tolerance");
  assert.deepEqual(one("shift-off"), ["the neighbour #a-ac-ok ends 0.6px away from the declared shift"], "0.6px off the other way is outside it");
  assert.deepEqual(one("step-at-limit"), [], "a step of exactly the limit passes");
  assert.deepEqual(one("step-over"), ["the neighbour #a-dd-step jumps by 120px"], "a step of 120 against a limit of 119.9 fails");
  assert.deepEqual(one("retrace-wide"), [], "22.16px apart is within a tolerance of 23");
  assert.deepEqual(one("clip"), ["the neighbour #a-ac-clip is clipped"]);
  assert.deepEqual(one("clip-undeclared"), [], "clipping is read with the end shift");
  assert.deepEqual(one("origin"), ["the transition does not start at its anchor"]);
  assert.match(transitionFindings(overlayRow(result, "origin"))[0].actual, /^the transform origin is 165\.\d+px from the centre of #t-dd-origin$/);
  assert.deepEqual(one("origin-wide"), []);
  assert.deepEqual(one("origin-ok"), [], "an origin on the anchor's centre is within 1px");
  assert.deepEqual(one("scaled"), ["the origin cannot be read: a transform remains at the end"]);
  assert.equal(overlayRow(result, "scaled").status, "failed", "an indeterminate origin does not pass the row");
  // The page reads each curve as room-model does, the degenerate ones (a vertical first leg, a zero leg) included.
  const eased = [...transitionFindings(overlayRow(result, "ease-a")), ...transitionFindings(overlayRow(result, "ease-b"))];
  EASINGS.forEach((easing, at) => {
    const found = eased.filter((finding) => finding.selector === `#m-e${at}`);
    if (easing.startsWith("steps")) {
      assert.match(found[0].actual, /^opacity, transform on #m-e\d+ uses steps\(4\)$/, easing);
      assert.equal(found[0].message.endsWith("cannot be judged"), true);
    } else {
      assert.equal(found.length > 0, !easesOut(easing), `${easing}: the page and room-model agree`);
      if (found.length) assert.equal(found[0].actual, `opacity, transform on #m-e${at} uses ${easing}, which does not start faster than it ends`);
    }
  });
  assert.equal(transitionCheck(overlayRow(result, "ease-a")).status, "failed");
  assert.deepEqual(one("ease-unasked"), [], "the easing is judged only when it is required");
  assert.deepEqual(one("keyframe-ease"), [], "a keyframe entrance reads the easing of its keyframes, not the linear of the animation");
  assert.deepEqual(one("ac-samecurve"), ["#m-ac-samecurve does not retrace its entrance", "#a-ac-samecurve does not retrace its entrance"], "the neighbour that the panel pushes is a path too");
});

test("transition continuity: hover, focus and a handler that waits a frame are driven as events; motion by script is indeterminate; nothing to animate, an unclosable control and a missing selector fail by their cause", { skip: tools.skip }, async (t) => {
  const result = await measure(t, "transition-edges", [
    transitionOne("hover", transitionFor("hover", { action: "hover", reverse: "#t-hover", retrace: 3 })),
    transitionOne("focus", transitionFor("focus", { action: "focus", reverse: "#t-focus", retrace: 3 })),
    transitionOne("deferred", transitionFor("deferred", { reverse: "#t-deferred", retrace: 3 })),
    transitionOne("deferred-jump", transitionFor("deferred-jump")),
    transitionOne("external-close", transitionFor("ext", { reverse: "#x-ext", retrace: 3 })),
    transitionOne("scripted", transitionFor("scripted")),
    transitionOne("nothing", transitionFor("nothing")),
    transitionOne("unclosed", transitionFor("unclosed", { reverse: "#elsewhere" })),
    transitionOne("unclosed-no-reverse", transitionFor("unclosed")),
    transitionOne("missing", { trigger: "#no-such-trigger", action: "click", target: "#no-such-target", neighbours: ["#a-dd-ok", "#no-such-neighbour"], maxStepPx: 20, anchor: "#no-such-anchor", originMaxPx: 5, reverse: "#no-such-reverse" }),
    transitionOne("hidden-trigger", transitionFor("dd-ok", { trigger: "#spin-hidden" })),
    transitionOne("reverse-gone", transitionFor("dd-ok", { reverse: "#spin-hidden" })),
    { id: "undeclared", kind: "audit", viewports: [{ width: 1280, height: 800 }], thresholds: { fonts: ["sans-serif"] } },
  ], { html: transitionHtml.replace('<span id="spin">', '<span id="spin-hidden" style="display:none">x</span><span id="spin">') });
  for (const id of ["hover", "focus", "deferred", "external-close"]) assert.deepEqual(transitionFindings(overlayRow(result, id)), [], `${id} passes`);
  // One jump a frame late is a jump, not motion by script: only a box that moves on each of two frames is.
  const late = transitionFindings(overlayRow(result, "deferred-jump"));
  assert.deepEqual([late[0].message, late[0].actual], ["1280x800: the state change has no transition", "no animation runs; the boxes change by 60px at once"]);
  const scripted = transitionFindings(overlayRow(result, "scripted"));
  assert.deepEqual(scripted.map((finding) => finding.message), ["1280x800: the transition cannot be judged: it is driven by script, not by an animation the audit can seek"]);
  assert.equal(transitionCheck(overlayRow(result, "scripted")).status, "indeterminate", "neither passed nor failed");
  assert.equal(overlayRow(result, "scripted").status, "failed", "an indeterminate result does not pass the row");
  assert.match(scripted[0].fix, /^Move the element with a CSS transition/);
  const nothing = transitionFindings(overlayRow(result, "nothing"));
  assert.deepEqual([nothing[0].message, nothing[0].actual], ["1280x800: the state change has no transition", "no animation runs and no declared box changes"]);
  assert.deepEqual(transitionFindings(overlayRow(result, "unclosed")).map((finding) => finding.message), ["1280x800: the interruption cannot be measured: the repeated action ran no animation"]);
  assert.deepEqual(transitionFindings(overlayRow(result, "unclosed-no-reverse")), [], "without a reverse the unclosable control is measured on the way in only");
  assert.deepEqual(transitionFindings(overlayRow(result, "missing")).map((finding) => [finding.selector, finding.actual]), [
    ["#no-such-trigger", "no element matches"], ["#no-such-target", "no element matches"], ["#no-such-neighbour", "no element matches"], ["#no-such-anchor", "no element matches"], ["#no-such-reverse", "no element matches"],
  ]);
  assert.equal(transitionCheck(overlayRow(result, "missing")).checked, 0, "a declaration with a missing selector measures nothing");
  assert.deepEqual(transitionFindings(overlayRow(result, "hidden-trigger")).map((finding) => finding.message), ["1280x800: the transition trigger #spin-hidden is not visible"]);
  assert.deepEqual(transitionFindings(overlayRow(result, "reverse-gone")).map((finding) => finding.message), ["1280x800: the reverse control #spin-hidden is not visible"]);
  const undeclared = transitionCheck(overlayRow(result, "undeclared"));
  assert.deepEqual([undeclared.status, undeclared.checked], ["not-declared", 0]);
  assert.match(undeclared.hint, /^Declare .*declare\.transitions.*no default/);
});

// The audit reads a page and leaves it as found: attributes, focus, its own endless animation and the animations it started.
async function readTransitions(t, probe, { throttle = 1 } = {}) {
  const puppeteer = require(tools.puppeteerModule);
  const browser = await puppeteer.launch({ executablePath: tools.chrome, headless: true });
  t.after(() => browser.close());
  const view = await browser.newPage();
  await view.setViewport({ width: 1280, height: 800 });
  await view.setContent(transitionHtml);
  if (throttle > 1) await (await view.createCDPSession()).send("Emulation.setCPUThrottlingRate", { rate: throttle });
  assert.deepEqual(audit.validateAuditProbe(probe), []);
  const options = audit.auditOptions(probe);
  const state = () => view.evaluate(() => ({ html: document.documentElement.outerHTML, focus: document.activeElement?.id || "body", animations: document.getAnimations().map((animation) => [animation.id || animation.animationName || animation.transitionProperty, animation.playState]) }));
  const before = await state();
  const reduced = await view.evaluate(audit.auditPage, options, audit.auditPass("reduced-motion"));
  const outcome = await view.evaluate(audit.auditPage, options, audit.auditPass("audit", { reducedMotion: { hidden: reduced.hidden, moving: reduced.moving, animations: reduced.animations } }));
  const after = await state();
  return { view, outcome, before, after };
}

// Where two documents first differ, with context: a full-document diff is cut off before it.
function firstDifference(expected, actual) {
  let index = 0;
  while (index < expected.length && expected[index] === actual[index]) index += 1;
  if (index === expected.length && index === actual.length) return "identical";
  return `at ${index}: expected …${JSON.stringify(expected.slice(Math.max(0, index - 120), index + 120))}… actual …${JSON.stringify(actual.slice(Math.max(0, index - 120), index + 120))}…`;
}

test("transition continuity: the page is left as found after a passing, a failing, a never-animating, a scripted and an interrupted measurement", { skip: tools.skip }, async (t) => {
  const probe = transitionOne("restore", transitionFor("dd-ok", { reverse: "#t-dd-ok", retrace: 3 }), transitionFor("dd-jump"), transitionFor("dd-restart", { reverse: "#t-dd-restart" }), transitionFor("ac-step", { maxStepPx: 15 }), transitionFor("unclosed"), transitionFor("hover", { action: "hover" }), transitionFor("focus", { action: "focus" }), transitionFor("scripted"), transitionFor("nothing"), transitionFor("deferred"));
  const { view, outcome, before, after } = await readTransitions(t, probe);
  assert.equal(after.html, before.html, `the attributes the page's handlers set are back and the document is the same: ${firstDifference(before.html, after.html)}`);
  assert.deepEqual(before.animations, [["spin", "running"]], "the page's own endless animation is the only one before");
  assert.deepEqual(after.animations, [["spin", "running"]], "it is running again, and every animation the audit started is gone");
  assert.equal(after.focus, "body", "focus is back where it was");
  const check = outcome.checks["audit.transition-continuity"];
  assert.deepEqual([check.checked, check.failedCount, check.indeterminateCount], [10, 4, 1], "jump, restart, step and nothing fail; the script-driven one is indeterminate");
  assert.equal(await view.evaluate(() => document.getElementById("m-unclosed").classList.contains("open")), false, "a control that can only open is put back");
  assert.equal(await view.evaluate(() => document.getElementById("t-dd-ok").getAttribute("aria-expanded")), "false");
});

test("transition continuity: the numbers do not depend on the clock: three readings and one under a 6x slower CPU give the same findings", { skip: tools.skip }, async (t) => {
  const probe = transitionOne("clock", transitionFor("dd-restart", { reverse: "#t-dd-restart" }), transitionFor("ac-step", { maxStepPx: 15 }), transitionFor("dd-samecurve", { reverse: "#t-dd-samecurve", retrace: 3 }), transitionFor("dd-ok", { endShiftPx: 0, requireEaseOut: true, reverse: "#t-dd-ok", retrace: 3 }));
  const readings = [];
  for (const throttle of [1, 1, 1, 6]) readings.push((await readTransitions(t, probe, { throttle })).outcome.checks["audit.transition-continuity"].failed.map((finding) => finding.actual));
  assert.equal(readings[0].length, 3, JSON.stringify(readings[0]));
  for (const reading of readings.slice(1)) assert.deepEqual(reading, readings[0]);
});

test("transition continuity: a selector the page rejects is a contract error, not a measurement", { skip: tools.skip }, async (t) => {
  for (const field of ["trigger", "target", "anchor", "reverse"]) {
    const entry = transitionFor("dd-ok", { anchor: "#t-dd-ok", originMaxPx: 5, reverse: "#t-dd-ok" });
    entry[field] = "div[[";
    const { outcome } = await readTransitions(t, transitionOne("bad", entry));
    assert.deepEqual(outcome.contractErrors, [`declare.transitions[0].${field} "div[[" is not a selector this page accepts (${outcome.contractErrors[0].match(/\((.*)\)$/)[1]})`], field);
  }
  const { outcome } = await readTransitions(t, transitionOne("bad", transitionFor("dd-ok", { neighbours: ["#a-dd-ok", "p::["] })));
  assert.match(outcome.contractErrors[0], /^declare\.transitions\[0\]\.neighbours\[1\] "p::\[" is not a selector this page accepts/);
});

// Metamorphic: one fixture page, one case per element. Each component is a version that keeps the relation
// and the ways it breaks; the page is compared with itself under a change the probe declares.
const metaStyle = `
body { margin: 0; padding: 16px; } .row { height: 56px; margin: 0 0 8px; }
.pill { display: inline-block; padding: 8px 12px; background: #e4e4e7; color: #18181b; }
html[data-theme="dark"] .pill-ok { background: #27272a; color: #fafafa; box-shadow: 0 1px 2px rgba(0, 0, 0, 0.4); }
html[data-theme="dark"] .pill-pad { padding: 8px 20px; }
html[data-theme="dark"] .pill-border { border: 2px solid #52525b; }
html[data-theme="dark"] .pill-under { padding-left: 12.4px; }
html[data-theme="dark"] .pill-edge { padding-left: 12.5px; }
html[data-theme="dark"] .pill-over { padding-left: 12.6px; }
html[data-theme="contrast"] .pill-third { padding-top: 12px; }
html[data-theme="dark"] .pill-chain { padding-left: 12.4px; } html[data-theme="contrast"] .pill-chain { padding-left: 12.8px; }
html[data-theme="dark"] .pill-fan { padding-left: 12.4px; } html[data-theme="contrast"] .pill-fan { padding-left: 11.6px; }
.d { box-sizing: border-box; background: #d4d4d8; margin: 0 0 4px; }
.d-ok { height: 40px; } html[data-density="compact"] .d-ok { height: 24px; } html[data-density="comfortable"] .d-ok { height: 32px; }
.d-flat { height: 32px; }
.d-bad { height: 24px; } html[data-density="compact"] .d-bad { height: 40px; } html[data-density="comfortable"] .d-bad { height: 32px; }
.d-near { height: 40px; } html[data-density="compact"] .d-near { height: 32px; } html[data-density="comfortable"] .d-near { height: 31.6px; }
.d-far { height: 40px; } html[data-density="compact"] .d-far { height: 32px; } html[data-density="comfortable"] .d-far { height: 31.4px; }
.d-drift { height: 40px; } html[data-density="compact"] .d-drift { height: 32px; } html[data-density="comfortable"] .d-drift { height: 31.6px; } html[data-density="roomy"] .d-drift { height: 31.2px; }
.g { display: flex; margin: 0 0 4px; }
.g-ok { gap: 12px; } html[data-density="compact"] .g-ok { gap: normal; } html[data-density="comfortable"] .g-ok { gap: 8px; }
.g-bad { gap: 12px; } html[data-density="compact"] .g-bad { gap: 16px; } html[data-density="comfortable"] .g-bad { gap: 8px; }
.g-block { display: block; }
.p { background: #d4d4d8; margin: 0 0 4px; }
.p-ok { padding: 12px 16px; } html[data-density="compact"] .p-ok { padding: 4px 8px; } html[data-density="comfortable"] .p-ok { padding: 8px 12px; }
.p-bad { padding: 12px 16px; } html[data-density="compact"] .p-bad { padding: 4px 16px; } html[data-density="comfortable"] .p-bad { padding: 8px 12px; }
.tf { position: relative; width: 320px; margin: 0 0 12px; background: #f4f4f5; }
.tf .lab { padding: 4px 8px; background: #d4d4d8; }
.tf-wrap .lab { display: inline-block; max-width: 100%; box-sizing: border-box; overflow-wrap: anywhere; }
.tf-nowrap .lab { display: inline-block; white-space: nowrap; }
.tf-overlap { width: 700px; height: 40px; } .tf-overlap .lab { position: absolute; top: 0; white-space: nowrap; }
.tf-overlap .lab-a { left: 0; } .tf-overlap .lab-b { left: 90px; }
.tf-fx { height: 40px; } .tf-fx .lab { position: absolute; top: 0; left: 0; display: block; box-sizing: border-box; height: 20px; padding: 0; overflow: hidden; white-space: nowrap; }
.tf-fx-04 .lab { width: 320.4px; } .tf-fx-05 .lab { width: 320.5px; } .tf-fx-06 .lab { width: 320.6px; }
.tf-ov { width: 700px; height: 40px; } .tf-ov .lab { position: absolute; top: 0; display: block; box-sizing: border-box; height: 20px; padding: 0; overflow: hidden; white-space: nowrap; }
.tf-ov .lab-a { left: 0; } .tf-ov .lab-b { left: 100px; width: 100px; }
.tf-ov-04 .lab-a { width: 100.4px; } .tf-ov-05 .lab-a { width: 100.5px; } .tf-ov-06 .lab-a { width: 100.6px; }
.tf-cousin { width: 700px; height: 40px; } .tf-cousin .cz { position: absolute; top: 8px; white-space: nowrap; } .tf-cousin .cz-a { left: 0; } .tf-cousin .cz-b { left: 90px; }
.tf-tall { height: 40px; } .tf-tall .lab { display: block; }
.tf-turned { transform: translateX(0); }
.tf-hidden { display: none; }`;
const metaBody = `
<div class="row"><span class="pill pill-ok">Ok</span></div>
<div class="row"><span class="pill pill-pad">Padding</span></div>
<div class="row"><span class="pill pill-border">Border</span></div>
<div class="row"><span class="pill pill-under">Under</span></div>
<div class="row"><span class="pill pill-edge">Edge</span></div>
<div class="row"><span class="pill pill-over">Over</span></div>
<div class="row"><span class="pill pill-third">Third</span></div>
<div class="row"><span class="pill pill-chain">Chain</span></div>
<div class="row"><span class="pill pill-fan">Fan</span></div>
<div class="d d-ok">ok</div><div class="d d-flat">flat</div><div class="d d-bad">bad</div><div class="d d-near">near</div><div class="d d-far">far</div><div class="d d-drift">drift</div>
<div class="g g-ok"><span>a</span><span>b</span></div><div class="g g-bad"><span>a</span><span>b</span></div><div class="g-block"><span>a</span> <span>b</span></div>
<div class="p p-ok">ok</div><div class="p p-bad">bad</div>
<div class="tf tf-wrap" id="tf-wrap"><span class="lab"><i class="ic">*</i>Name</span> <span class="lab">Role</span></div>
<div class="tf tf-nowrap" id="tf-nowrap"><span class="lab">Name</span></div>
<div class="tf tf-overlap" id="tf-overlap"><span class="lab lab-a">Name</span><span class="lab lab-b">Role</span></div>
<div class="tf tf-fx tf-fx-04" id="tf-fx-04"><span class="lab">Name</span></div><div class="tf tf-fx tf-fx-05" id="tf-fx-05"><span class="lab">Name</span></div><div class="tf tf-fx tf-fx-06" id="tf-fx-06"><span class="lab">Name</span></div>
<div class="tf tf-ov tf-ov-04" id="tf-ov-04"><span class="lab lab-a">Name</span><span class="lab lab-b">Role</span></div><div class="tf tf-ov tf-ov-05" id="tf-ov-05"><span class="lab lab-a">Name</span><span class="lab lab-b">Role</span></div><div class="tf tf-ov tf-ov-06" id="tf-ov-06"><span class="lab lab-a">Name</span><span class="lab lab-b">Role</span></div>
<div class="tf tf-cousin" id="tf-cousin"><span class="cz cz-a"><span class="lab">Name</span></span><span class="cz cz-b"><span class="lab">Role</span></span></div>
<div class="tf tf-tall" id="tf-tall"><span class="lab">Name</span></div>
<div class="tf tf-turned" id="tf-turned"><span class="lab">Name</span></div>
<div class="tf tf-hidden" id="tf-hidden"><span class="lab">Name</span></div>
<div class="tf" id="tf-nest"><span class="lab">Outer <span class="lab">inner</span></span></div>
<span class="lab" id="tf-lone">No container</span>`;
const metaHtml = `<!doctype html><html lang="en" data-theme="light" style="background:#fff;color:#18181b;font:16px/1.5 sans-serif"><head><style>${metaStyle}</style></head><body>${metaBody}</body></html>`;
// The probe's own strings: a long Latin one, a CJK one and a right-to-left one.
const LONG = "Quarterly revenue reconciliation for the enterprise accounts";
const CJK = "这是一个很长很长的中文标签用来测试布局是否会溢出它的容器";
const RTL = "هذا نص طويل جدا مكتوب من اليمين إلى اليسار لاختبار التخطيط";
const metaProbe = (id, ...metamorphic) => ({ id, kind: "audit", viewports: [{ width: 1280, height: 800 }, { width: 390, height: 844 }], thresholds: { fonts: ["sans-serif"] }, declare: { metamorphic } });
const metaOne = (id, ...metamorphic) => ({ ...metaProbe(id, ...metamorphic), viewports: [{ width: 1280, height: 800 }] });
const metaRow = (result, id) => result.probes.find((row) => row.id === id);
const metaFindings = (row, viewport = "1280x800") => row.findings.filter((finding) => finding.code === "audit.metamorphic" && finding.viewport === viewport);
const metaCheck = (row, viewport = "1280x800") => row.coverage.find((item) => `${item.viewport.width}x${item.viewport.height}` === viewport).checks.find((item) => item.code === "audit.metamorphic");
const themeOf = (name, more = {}) => ({ relation: "theme-invariant", selector: `.pill-${name}`, attribute: "data-theme", values: ["light", "dark"], ...more });
const densityOf = (selector, metric, values = ["compact", "comfortable", "roomy"]) => ({ relation: "density-ordered", selector, attribute: "data-density", values, metric });
const fitsOf = (name, texts, more = {}) => ({ relation: "text-fits", selector: `#tf-${name} .lab`, texts, container: ".tf", ...more });
const metaMessage = (finding, viewport = "1280x800") => finding.message.replace(`${viewport}: `, "");

test("metamorphic theme-invariant: a recolour passes; padding, a border and a third theme that moves fail with both boxes; the slack is 0.5 px", { skip: tools.skip }, async (t) => {
  const result = await measure(t, "meta-theme", [
    metaProbe("ok", themeOf("ok")),
    metaProbe("pad", themeOf("pad")),
    metaProbe("border", themeOf("border")),
    metaProbe("under", themeOf("under")),
    metaProbe("edge", themeOf("edge")),
    metaProbe("over", themeOf("over")),
    metaProbe("third-two", themeOf("third")),
    metaProbe("third-three", themeOf("third", { values: ["light", "dark", "contrast"] })),
    metaProbe("all", themeOf("pad", { selector: ".pill" })),
    metaProbe("chain-pair", themeOf("chain")),
    metaProbe("chain", themeOf("chain", { values: ["light", "dark", "contrast"] })),
    metaProbe("fan", themeOf("fan", { values: ["light", "dark", "contrast"] })),
  ], { html: metaHtml });
  for (const id of ["ok", "under", "edge", "third-two", "chain-pair"]) for (const viewport of VIEWPORTS) {
    const row = metaRow(result, id);
    assert.deepEqual(metaFindings(row, viewport), [], `${id} at ${viewport}`);
    assert.deepEqual([metaCheck(row, viewport).status, metaCheck(row, viewport).checked], ["passed", 1], `${id} at ${viewport}`);
  }
  for (const viewport of VIEWPORTS) {
    const [pad] = metaFindings(metaRow(result, "pad"), viewport);
    assert.equal(metaFindings(metaRow(result, "pad"), viewport).length, 1);
    assert.equal(pad.selector, "body > div:nth-of-type(2) > span:nth-of-type(1)");
    assert.equal(pad.expected, ".pill-pad boxes equal across data-theme = light, dark within 0.5px");
    assert.match(pad.actual, /^a box differs between data-theme="light" \(x \d+(\.\d+)? to \d+(\.\d+)? and y \d+(\.\d+)? to \d+(\.\d+)?\) and data-theme="dark" \(x \d+(\.\d+)? to \d+(\.\d+)? and y \d+(\.\d+)? to \d+(\.\d+)?\)$/);
    assert.equal(pad.message, `${viewport}: the box moves when data-theme changes from light to dark`);
    assert.match(pad.fix, /^Change only paint when the theme changes/);
    const [border] = metaFindings(metaRow(result, "border"), viewport);
    assert.match(border.actual, /^a box differs between data-theme="light"/);
    assert.equal(metaCheck(metaRow(result, "over"), viewport).status, "failed", "0.6 px is past the slack");
    assert.equal(metaFindings(metaRow(result, "over"), viewport).length, 1);
    const [third] = metaFindings(metaRow(result, "third-three"), viewport);
    assert.match(third.actual, /^a box differs between data-theme="light" .* and data-theme="contrast" /, "light and dark agree; the third theme is the one that moves");
    assert.match(third.message, /changes from light to contrast$/);
    const [all] = metaFindings(metaRow(result, "all"), viewport);
    const [chain] = metaFindings(metaRow(result, "chain"), viewport);
    assert.equal(metaFindings(metaRow(result, "chain"), viewport).length, 1, "each step is within 0.5 px of the next, but light and contrast are 0.8 px apart: every pair is compared, not each neighbour");
    assert.match(chain.message, /changes from light to contrast$/);
    assert.deepEqual(metaFindings(metaRow(result, "fan"), viewport).map((finding) => finding.message.replace(`${viewport}: `, "")), ["the box moves when data-theme changes from dark to contrast"], "light is within 0.4 px of both, but dark and contrast are 0.8 px apart: the pair that differs is named");
    assert.match(all.actual, /; 2 more elements differ$/, "the first element is named and the others counted");
    assert.equal(all.selector, "body > div:nth-of-type(2) > span:nth-of-type(1)");
  }
});

test("metamorphic theme-invariant: the widths it reports are the ones room-model's rectsEqual decides on", { skip: tools.skip }, async (t) => {
  const puppeteer = require(tools.puppeteerModule);
  const browser = await puppeteer.launch({ executablePath: tools.chrome, headless: true });
  t.after(() => browser.close());
  const view = await browser.newPage();
  await view.setViewport({ width: 1280, height: 800 });
  await view.setContent(metaHtml);
  const boxes = (theme) => view.evaluate((value) => { document.documentElement.setAttribute("data-theme", value); return [...document.querySelectorAll(".pill")].map((el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; }); }, theme);
  const [light, dark] = [await boxes("light"), await boxes("dark")];
  const roomModel = require("../skill/tools/room-model/room-model.cjs");
  const verdicts = light.map((box, at) => roomModel.rectsEqual(box, dark[at], 0.5));
  // ok, pad, border, under, edge, over, third, chain, fan: the same verdicts the page function reaches one element at a time.
  assert.deepEqual(verdicts, [true, false, false, true, true, false, true, true, true]);
  const options = audit.auditOptions(metaOne("parity", ...["ok", "pad", "border", "under", "edge", "over", "third"].map((name) => themeOf(name))));
  const reduced = await view.evaluate(audit.auditPage, options, audit.auditPass("reduced-motion"));
  const outcome = await view.evaluate(audit.auditPage, options, audit.auditPass("audit", { reducedMotion: { hidden: reduced.hidden, moving: reduced.moving, animations: reduced.animations } }));
  const check = outcome.checks["audit.metamorphic"];
  assert.deepEqual(check.failed.map((finding) => finding.selector), ["body > div:nth-of-type(2) > span:nth-of-type(1)", "body > div:nth-of-type(3) > span:nth-of-type(1)", "body > div:nth-of-type(6) > span:nth-of-type(1)"]);
});

// A page whose layout is measured and written back one frame at a time: its box is not the same twice.
const metaIdleHtml = `<!doctype html><html lang="en" style="background:#fff;color:#18181b;font:16px/1.5 sans-serif"><head><style>.box { display: inline-block; height: 24px; width: 100px; background: #d4d4d8; } #drifts, #breathes { display: block; animation: breathe 1s infinite alternate; } @keyframes breathe { from { width: 100px; } to { width: 140px; } }</style></head><body>
<div class="box" id="settled">Settled</div> <div class="box" id="grows">Grows</div> <div class="box" id="shrinks">Shrinks</div> <div class="box" id="breathes">Breathes</div> <div class="box" id="drifts">Drifts</div>
<script>
const grows = document.getElementById("grows"); const shrinks = document.getElementById("shrinks"); const drifts = document.getElementById("drifts"); let drift = 0;
// Keep both boxes changing even if the probe starts after 90 frames. The complementary
// widths also keep the row from wrapping on the narrow viewport.
const measure = () => {
  const a = grows.getBoundingClientRect().width, b = shrinks.getBoundingClientRect().width;
  grows.style.width = (a >= 120 ? 100 : a + 1) + "px";
  shrinks.style.width = (b <= 80 ? 100 : b - 1) + "px";
  drift += 0.02; drifts.style.width = 100 + drift + "px";
  requestAnimationFrame(measure);
};
requestAnimationFrame(measure);
</script></body></html>`;

test("metamorphic idempotent: boxes that read the same twice pass; a layout that writes back what it measures on each frame fails with both reads", { skip: tools.skip }, async (t) => {
  const result = await measure(t, "meta-idle", [
    metaProbe("settled", { relation: "idempotent", selector: "#settled" }),
    metaProbe("grows", { relation: "idempotent", selector: "#grows" }),
    metaProbe("shrinks", { relation: "idempotent", selector: "#shrinks" }),
    metaProbe("breathes", { relation: "idempotent", selector: "#breathes" }),
    metaProbe("drifts", { relation: "idempotent", selector: "#drifts" }),
    metaProbe("all", { relation: "idempotent", selector: ".box" }),
  ], { html: metaIdleHtml });
  for (const viewport of VIEWPORTS) {
    assert.deepEqual(metaFindings(metaRow(result, "settled"), viewport), [], viewport);
    assert.deepEqual([metaCheck(metaRow(result, "settled"), viewport).status, metaCheck(metaRow(result, "settled"), viewport).checked], ["passed", 1]);
    assert.deepEqual(metaFindings(metaRow(result, "breathes"), viewport), [], "a CSS animation is switched off for the reading, so a box that only breathes is the same twice");
    assert.deepEqual(metaFindings(metaRow(result, "drifts"), viewport), [], "a box that creeps 0.02 px a frame moves less than the 0.5 px slack between the reads");
    for (const id of ["grows", "shrinks"]) {
      const [finding] = metaFindings(metaRow(result, id), viewport);
      assert.equal(metaFindings(metaRow(result, id), viewport).length, 1, `${id} at ${viewport}`);
      assert.equal(finding.selector, `#${id}`);
      assert.equal(finding.expected, `#${id} boxes equal when read twice with nothing done, within 0.5px`);
      assert.match(finding.actual, /^a box reads x \d+(\.\d+)? to \d+(\.\d+)? and y \d+(\.\d+)? to \d+(\.\d+)? and then x \d+(\.\d+)? to \d+(\.\d+)? and y \d+(\.\d+)? to \d+(\.\d+)? two frames later$/);
      assert.equal(finding.message, `${viewport}: the box changes between two reads with nothing done`);
      assert.match(finding.fix, /^Make the layout settle/);
    }
    assert.match(metaFindings(metaRow(result, "all"), viewport)[0].actual, /; 1 more element differs$/);
  }
});

test("metamorphic text-fits: wrapping text passes; a label that leaves its container and one that runs into its sibling fail, each naming the text", { skip: tools.skip }, async (t) => {
  const texts = [LONG, CJK, RTL];
  const result = await measure(t, "meta-fits", [
    metaProbe("wrap", fitsOf("wrap", texts)),
    metaProbe("nowrap", fitsOf("nowrap", texts)),
    metaProbe("overlap", fitsOf("overlap", texts)),
    metaProbe("short", fitsOf("nowrap", ["Short"])),
    metaProbe("tall", fitsOf("tall", texts)),
    metaProbe("tall-short", fitsOf("tall", ["Short"])),
  ], { html: metaHtml });
  for (const viewport of VIEWPORTS) {
    assert.deepEqual(metaFindings(metaRow(result, "wrap"), viewport), [], `wrap at ${viewport}`);
    assert.deepEqual([metaCheck(metaRow(result, "wrap"), viewport).status, metaCheck(metaRow(result, "wrap"), viewport).checked], ["passed", 1]);
    assert.deepEqual(metaFindings(metaRow(result, "short"), viewport), [], "a text that fits passes, so the failure is the text and not the case");
    const outside = metaFindings(metaRow(result, "nowrap"), viewport);
    assert.equal(outside.length, 3, `one finding per text at ${viewport}`);
    assert.deepEqual(outside.map((finding) => finding.expected), texts.map((text) => `#tf-nowrap .lab inside .tf for the text ${JSON.stringify(text.length > 40 ? `${text.slice(0, 40)}...` : text)}`));
    for (const finding of outside) {
      assert.match(finding.actual, /^the element spans x \d+(\.\d+)? to \d+(\.\d+)? and y \d+(\.\d+)? to \d+(\.\d+)?, outside its container x \d+(\.\d+)? to \d+(\.\d+)? and y \d+(\.\d+)? to \d+(\.\d+)?$/);
      assert.match(finding.message, /^\d+x\d+: the element leaves its container for the text "/);
      assert.match(finding.fix, /^Let the element stay inside its container for longer text/);
      assert.equal(finding.selector, "#tf-nowrap > span:nth-of-type(1)");
    }
    assert.deepEqual(metaFindings(metaRow(result, "tall-short"), viewport), [], "a text that fits passes in the same box");
    const tall = metaFindings(metaRow(result, "tall"), viewport);
    assert.equal(tall.length, 3, `a label that wraps past the bottom of its container fails once per text at ${viewport}`);
    for (const finding of tall) assert.match(finding.actual, /^the element spans x 16 to 336 and y \d+(\.\d+)? to \d+(\.\d+)?, outside its container x 16 to 336 and y \d+(\.\d+)? to \d+(\.\d+)?$/, "inside on the sides, past the bottom edge");
    const overlap = metaFindings(metaRow(result, "overlap"), viewport);
    assert.equal(overlap.length, 3, `at ${viewport}`);
    assert.deepEqual(overlap.map((finding) => finding.expected.replace(/for the text .*$/, "")), Array(3).fill("#tf-overlap .lab elements that do not overlap, by more than 0.5px, "));
    for (const finding of overlap) {
      assert.match(finding.actual, /^the element \(x 16 to \d+(\.\d+)? and y \d+(\.\d+)? to \d+(\.\d+)?\) overlaps the next one \(x 106 to \d+(\.\d+)? and y \d+(\.\d+)? to \d+(\.\d+)?\) over \d+(\.\d+)?px2$/);
      assert.match(finding.message, /^\d+x\d+: the element overlaps its sibling for the text "/);
      assert.match(finding.fix, /^Give the neighbours room for longer text/);
    }
  }
});

test("metamorphic text-fits: a box 0.4 or 0.5 px outside its container, or overlapping by that much, passes and 0.6 px fails; boxes with different parents are not compared", { skip: tools.skip }, async (t) => {
  const result = await measure(t, "meta-fits-slack", [
    ...["04", "05", "06"].map((tail) => metaProbe(`out-${tail}`, fitsOf(`fx-${tail}`, ["Short"]))),
    ...["04", "05", "06"].map((tail) => metaProbe(`ov-${tail}`, fitsOf(`ov-${tail}`, ["Short"]))),
    metaProbe("cousin", fitsOf("cousin", [LONG, CJK])),
  ], { html: metaHtml });
  for (const viewport of VIEWPORTS) {
    for (const id of ["out-04", "out-05", "ov-04", "ov-05", "cousin"]) assert.deepEqual(metaFindings(metaRow(result, id), viewport), [], `${id} at ${viewport}`);
    assert.deepEqual(metaFindings(metaRow(result, "out-06"), viewport).map((finding) => finding.message.replace(`${viewport}: `, "")), ['the element leaves its container for the text "Short"']);
    assert.deepEqual(metaFindings(metaRow(result, "ov-06"), viewport).map((finding) => finding.message.replace(`${viewport}: `, "")), ['the element overlaps its sibling for the text "Short"']);
    assert.match(metaFindings(metaRow(result, "ov-06"), viewport)[0].actual, /over 11\.88px2$/, "0.59375 px of width over the 20 px height");
  }
});

test("metamorphic text-fits: the area it reports is overlapArea of the two boxes and the containment is containsRect, read from the same page", { skip: tools.skip }, async (t) => {
  const puppeteer = require(tools.puppeteerModule);
  const roomModel = require("../skill/tools/room-model/room-model.cjs");
  const browser = await puppeteer.launch({ executablePath: tools.chrome, headless: true });
  t.after(() => browser.close());
  const view = await browser.newPage();
  await view.setViewport({ width: 1280, height: 800 });
  await view.setContent(metaHtml);
  const probe = metaOne("parity", fitsOf("overlap", [CJK]), fitsOf("nowrap", [CJK]));
  const options = audit.auditOptions(probe);
  const reduced = await view.evaluate(audit.auditPage, options, audit.auditPass("reduced-motion"));
  const outcome = await view.evaluate(audit.auditPage, options, audit.auditPass("audit", { reducedMotion: { hidden: reduced.hidden, moving: reduced.moving, animations: reduced.animations } }));
  const [overlap, outside] = outcome.checks["audit.metamorphic"].failed.filter((finding) => /overlap|inside/.test(finding.expected));
  const boxes = await view.evaluate((text) => {
    const read = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; };
    const labs = [...document.querySelectorAll("#tf-overlap .lab")]; const lone = document.querySelector("#tf-nowrap .lab");
    const kept = [...labs, lone].map((el) => [el, [...el.childNodes]]);
    for (const [el] of kept) el.textContent = text;
    void document.body.offsetWidth;
    const out = { labs: labs.map(read), lone: read(lone), frame: read(document.getElementById("tf-nowrap")) };
    for (const [el, nodes] of kept) el.replaceChildren(...nodes);
    return out;
  }, CJK);
  const area = roomModel.overlapArea(boxes.labs[0], boxes.labs[1]);
  assert.ok(area > 0);
  assert.ok(overlap.actual.endsWith(`over ${Math.round(area * 100) / 100}px2`), `${overlap.actual} against ${area}`);
  assert.equal(roomModel.containsRect(boxes.frame, boxes.lone, 0.5), false);
  assert.match(outside.actual, new RegExp(`^the element spans x ${Math.round(boxes.lone.left * 100) / 100} to ${Math.round(boxes.lone.right * 100) / 100} and `));
});

test("metamorphic text-fits: a transformed container and a nested match are indeterminate, a hidden element has nothing to fit, a missing container or selector fails", { skip: tools.skip }, async (t) => {
  const result = await measure(t, "meta-fits-edges", [
    metaOne("turned", fitsOf("turned", [CJK])),
    metaOne("hidden", fitsOf("hidden", [CJK])),
    metaOne("nest", fitsOf("nest", [CJK])),
    metaOne("lone", { relation: "text-fits", selector: "#tf-lone", texts: [CJK], container: ".tf" }),
    metaOne("missing", { relation: "text-fits", selector: "#tf-nope .lab", texts: [CJK], container: ".tf" }),
    metaOne("no-box", { relation: "text-fits", selector: "#tf-wrap .lab", texts: [CJK], container: ".no-such-container" }),
  ], { html: metaHtml });
  const turned = metaFindings(metaRow(result, "turned"));
  assert.deepEqual(turned.map((finding) => finding.actual), ["the container has transform matrix(1, 0, 0, 1, 0, 0)"]);
  assert.match(turned[0].message, /a transform is set on the container/);
  assert.equal(metaCheck(metaRow(result, "turned")).status, "indeterminate");
  assert.equal(metaRow(result, "turned").status, "failed", "an indeterminate result does not pass the row");
  assert.deepEqual(metaFindings(metaRow(result, "hidden")).map((finding) => finding.actual), ["no match is visible"]);
  assert.deepEqual(metaFindings(metaRow(result, "nest")).map((finding) => finding.actual), ["one match contains another"]);
  for (const id of ["lone", "no-box"]) assert.equal(metaCheck(metaRow(result, id)).status, "failed", id);
  assert.deepEqual(metaFindings(metaRow(result, "lone")).map((finding) => [finding.selector, finding.actual]), [[".tf", "no element matches"]]);
  assert.match(metaFindings(metaRow(result, "lone"))[0].message, /declare\.metamorphic container selector \(an ancestor of every match\) \.tf matches no element/);
  assert.deepEqual(metaFindings(metaRow(result, "missing")).map((finding) => [finding.selector, finding.actual]), [["#tf-nope .lab", "no element matches"]]);
  assert.deepEqual(metaFindings(metaRow(result, "no-box")).map((finding) => [finding.selector, finding.actual]), [[".no-such-container", "no element matches"]]);
});

test("metamorphic density-ordered: heights, gaps and paddings that grow with the density pass; a compact that is roomier fails with the series; the slack is 0.5 px", { skip: tools.skip }, async (t) => {
  const result = await measure(t, "meta-density", [
    metaProbe("height-ok", densityOf(".d-ok", "height")),
    metaProbe("height-flat", densityOf(".d-flat", "height")),
    metaProbe("height-bad", densityOf(".d-bad", "height")),
    metaProbe("height-near", densityOf(".d-near", "height")),
    metaProbe("height-far", densityOf(".d-far", "height")),
    metaProbe("gap-ok", densityOf(".g-ok", "gap")),
    metaProbe("gap-bad", densityOf(".g-bad", "gap")),
    metaProbe("padding-ok", densityOf(".p-ok", "padding")),
    metaProbe("padding-bad", densityOf(".p-bad", "padding")),
    metaProbe("two", densityOf(".d-ok", "height", ["comfortable", "compact"])),
    metaProbe("drift", densityOf(".d-drift", "height")),
  ], { html: metaHtml });
  for (const id of ["height-ok", "height-flat", "height-near", "gap-ok", "padding-ok"]) for (const viewport of VIEWPORTS) {
    assert.deepEqual(metaFindings(metaRow(result, id), viewport), [], `${id} at ${viewport}`);
    assert.deepEqual([metaCheck(metaRow(result, id), viewport).status, metaCheck(metaRow(result, id), viewport).checked], ["passed", 1], id);
  }
  for (const viewport of VIEWPORTS) {
    const [bad] = metaFindings(metaRow(result, "height-bad"), viewport);
    assert.equal(metaFindings(metaRow(result, "height-bad"), viewport).length, 1);
    assert.equal(bad.expected, 'height of .d-bad not smaller at a roomier density (compact then comfortable then roomy) by more than 0.5px');
    assert.equal(bad.actual, 'height reads 40px at data-density="compact", 32px at data-density="comfortable", 24px at data-density="roomy"');
    assert.equal(bad.message, `${viewport}: the height gets smaller as the density gets roomier`);
    assert.match(bad.fix, /^Make every step roomier than the one before/);
    assert.equal(metaFindings(metaRow(result, "height-far"), viewport).length, 1, "31.4 px under 32 is past the slack");
    assert.deepEqual(metaFindings(metaRow(result, "drift"), viewport).map((finding) => finding.actual), ['height reads 32px at data-density="compact", 31.59px at data-density="comfortable", 31.19px at data-density="roomy"'], "each step down is within 0.5 px, but the last is 0.81 px under the largest before it");
    assert.deepEqual(metaFindings(metaRow(result, "gap-bad"), viewport).map((finding) => finding.message), [`${viewport}: the row-gap gets smaller as the density gets roomier`, `${viewport}: the column-gap gets smaller as the density gets roomier`]);
    assert.match(metaFindings(metaRow(result, "gap-bad"), viewport)[0].actual, /^row-gap reads 16px at data-density="compact", 8px at data-density="comfortable", 12px at data-density="roomy"$/);
    assert.deepEqual(metaFindings(metaRow(result, "padding-bad"), viewport).map((finding) => finding.message.replace(`${viewport}: `, "")), ["the padding-right gets smaller as the density gets roomier", "the padding-left gets smaller as the density gets roomier"], "each side is its own series: the sides that grew pass, the ones that shrank fail");
    assert.deepEqual(metaFindings(metaRow(result, "two"), viewport).map((finding) => finding.actual), ['height reads 32px at data-density="comfortable", 24px at data-density="compact"'], "the order is the probe's: listing them the other way round is the failure");
  }
});

test("metamorphic density-ordered: a gap that is normal in a block cannot be read, so it is indeterminate; flex and grid read normal as 0", { skip: tools.skip }, async (t) => {
  const result = await measure(t, "meta-density-edges", [
    metaOne("block", densityOf(".g-block", "gap")),
    metaOne("flex", densityOf(".g-ok", "gap", ["compact", "comfortable"])),
  ], { html: metaHtml });
  const block = metaFindings(metaRow(result, "block"));
  assert.deepEqual(block.map((finding) => finding.actual), ["the gap of one element cannot be read as a length in px in one of compact, comfortable, roomy"]);
  assert.equal(metaCheck(metaRow(result, "block")).status, "indeterminate");
  assert.deepEqual(metaFindings(metaRow(result, "flex")), [], "normal in a flex row is 0 and 0 to 8 is roomier");
});

test("metamorphic: no declaration is not-declared, a selector that matches nothing fails, and a selector the page rejects is a contract error", { skip: tools.skip }, async (t) => {
  const result = await measure(t, "meta-edges", [
    metaOne("none", themeOf("none")),
    metaOne("density-none", densityOf(".no-such", "height")),
    { id: "undeclared", kind: "audit", viewports: [{ width: 1280, height: 800 }], thresholds: { fonts: ["sans-serif"] } },
  ], { html: metaHtml });
  assert.deepEqual(metaFindings(metaRow(result, "none")).map((finding) => [finding.selector, finding.actual]), [[".pill-none", "no element matches"]]);
  assert.equal(metaCheck(metaRow(result, "none")).status, "failed");
  assert.deepEqual(metaFindings(metaRow(result, "density-none")).map((finding) => finding.selector), [".no-such"]);
  const undeclared = metaCheck(metaRow(result, "undeclared"));
  assert.deepEqual([undeclared.status, undeclared.checked], ["not-declared", 0]);
  assert.match(undeclared.hint, /^Declare .*declare\.metamorphic.*invents none/);
  const puppeteer = require(tools.puppeteerModule);
  const browser = await puppeteer.launch({ executablePath: tools.chrome, headless: true });
  t.after(() => browser.close());
  const view = await browser.newPage();
  await view.setContent(metaHtml);
  for (const [field, entry] of [["selector", themeOf("ok", { selector: "div[[" })], ["container", fitsOf("wrap", [CJK], { container: "p::[" })]]) {
    const probe = metaOne("bad", entry);
    assert.deepEqual(audit.validateAuditProbe(probe), []);
    const options = audit.auditOptions(probe);
    const reduced = await view.evaluate(audit.auditPage, options, audit.auditPass("reduced-motion"));
    const outcome = await view.evaluate(audit.auditPage, options, audit.auditPass("audit", { reducedMotion: { hidden: reduced.hidden, moving: reduced.moving, animations: reduced.animations } }));
    assert.match(outcome.contractErrors[0], new RegExp(`^declare\\.metamorphic\\[0\\]\\.${field} ".*" is not a selector this page accepts`), field);
  }
});

test("metamorphic: the page is left as found: attributes, the text it replaced (the same nodes), the style sheet it added and focus", { skip: tools.skip }, async (t) => {
  const puppeteer = require(tools.puppeteerModule);
  const browser = await puppeteer.launch({ executablePath: tools.chrome, headless: true });
  t.after(() => browser.close());
  const probe = metaOne("restore",
    themeOf("ok"), themeOf("pad"), themeOf("third", { values: ["light", "dark", "contrast"] }),
    { relation: "idempotent", selector: ".d" },
    fitsOf("wrap", [CJK, RTL]), fitsOf("nowrap", [CJK]), fitsOf("overlap", [LONG]), fitsOf("turned", [CJK]), fitsOf("nest", [CJK]),
    densityOf(".d-bad", "height"), densityOf(".g-ok", "gap"), densityOf(".p-bad", "padding"), densityOf(".g-block", "gap"),
    themeOf("none"),
  );
  assert.deepEqual(audit.validateAuditProbe(probe), []);
  const view = await browser.newPage();
  await view.setViewport({ width: 1280, height: 800 });
  await view.setContent(metaHtml);
  await view.evaluate(() => { document.querySelector("#tf-wrap .ic").__mark = "kept"; document.querySelector("#tf-wrap .lab").__mark = "label"; document.getElementById("tf-wrap").insertAdjacentHTML("afterend", '<button id="keep" type="button">Keep</button>'); document.getElementById("keep").focus(); });
  const state = () => view.evaluate(() => ({ html: document.documentElement.outerHTML, theme: document.documentElement.getAttribute("data-theme"), density: document.documentElement.hasAttribute("data-density"), icon: document.querySelector("#tf-wrap .ic").__mark, label: document.querySelector("#tf-wrap .lab").__mark, focus: document.activeElement?.id, sheets: document.querySelectorAll("head > style").length }));
  const before = await state();
  const options = audit.auditOptions(probe);
  const reduced = await view.evaluate(audit.auditPage, options, audit.auditPass("reduced-motion"));
  const outcome = await view.evaluate(audit.auditPage, options, audit.auditPass("audit", { reducedMotion: { hidden: reduced.hidden, moving: reduced.moving, animations: reduced.animations } }));
  const after = await state();
  assert.deepEqual(after, before, "the markup is byte for byte the same; the icon and label nodes are the ones the page had");
  assert.equal(after.theme, "light");
  assert.equal(after.density, false, "an attribute the page did not have is removed again");
  assert.equal(after.icon, "kept");
  assert.equal(after.focus, "keep");
  const check = outcome.checks["audit.metamorphic"];
  assert.deepEqual([check.checked, check.failedCount, check.indeterminateCount], [13, 8, 3], "13 entries measured; pad, the third theme, nowrap, overlap, height, two paddings and the missing selector fail; transform, nesting and a block gap are indeterminate");
});

test("state room: the page is left as found, including after a failing measurement", { skip: tools.skip }, async (t) => {
  const puppeteer = require(tools.puppeteerModule);
  const browser = await puppeteer.launch({ executablePath: tools.chrome, headless: true });
  t.after(() => browser.close());
  const tab = page('.tab { display: inline-block; } .tab[aria-selected="true"], .tab.heavy { font-weight: 800; } .plain { display: inline-block; } .plain[data-x] { width: 90px; }',
    '<p><span class="tab keep" id="a" aria-selected="false" data-keep="1">Overview</span> <span class="tab" id="b" style="color:#111">Activity</span> <span class="plain" id="c">Plain</span></p>');
  const probe = { id: "restore", kind: "audit", thresholds: { fonts: ["sans-serif"] }, declare: { stateRooms: [
    { selector: ".tab", states: [{ name: "rest" }, { name: "selected", attributes: { "aria-selected": "true", "data-extra": "x", id: "renamed" }, classes: ["heavy", "keep"] }] },
    { selector: ".plain", states: [{ name: "rest" }, { name: "on", attributes: { "data-x": "", class: "other", style: "outline: 1px solid red" } }] },
    { selector: ".no-match", states: [{ name: "rest" }, { name: "on", classes: ["x"] }] },
  ] } };
  assert.deepEqual(audit.validateAuditProbe(probe), []);
  const tabPage = await browser.newPage();
  await tabPage.setViewport({ width: 800, height: 600 });
  await tabPage.setContent(tab);
  const options = audit.auditOptions(probe);
  const before = await tabPage.evaluate(() => document.documentElement.outerHTML);
  const reduced = await tabPage.evaluate(audit.auditPage, options, audit.auditPass("reduced-motion"));
  const result = await tabPage.evaluate(audit.auditPage, options, audit.auditPass("audit", { reducedMotion: { hidden: reduced.hidden, moving: reduced.moving, animations: reduced.animations } }));
  const after = await tabPage.evaluate(() => document.documentElement.outerHTML);
  assert.equal(after, before, "every attribute, class and style the check set is back, and its transition-off style sheet is gone");
  const room = result.checks["audit.state-room"];
  assert.ok(room.failedCount >= 2, "the tabs grew and a selector matched nothing, so the measurement ran and restored");
  assert.equal(await tabPage.evaluate(() => document.getElementById("b").getAttribute("style")), "color:#111");
  assert.equal(await tabPage.evaluate(() => document.getElementById("a").className), "tab keep");
});

test("an inline link is exempt from target size only beside text in its own inline formatting context", { skip: tools.skip }, async (t) => {
  // A link after a paragraph, a link after a line break, and links beside text that is not
  // displayed, invisible, transparent, clipped away, drawn in a transparent color (with or without a
  // transparent shadow), or transparent over a background that covers its ancestor's gradient clipped
  // to text, stand alone. A link inside a sentence, even one whose words are hidden only from
  // assistive technology, outlined by a stroke, drawn by a shadow, painted by an ancestor's
  // background clipped to text, or on the line after a break, is constrained by the line around it.
  // Named fonts: on a Chinese Windows `sans-serif` is Noto Sans SC, whose 24px line box alone meets the target size.
  const html = `<!doctype html><html lang="en" style="background:#fff;color:#18181b;font:16px/1.5 Arial,'Liberation Sans',sans-serif"><body style="margin:0;padding:32px">
<div><p>Read the release notes before you upgrade.</p><a id="after-paragraph" href="#next">Next</a></div>
<div><span style="display:none">Hidden words</span><a id="beside-hidden" href="#more">More</a></div>
<div><span style="visibility:hidden">Invisible words</span><a id="beside-invisible" href="#a">Go</a></div>
<div><span style="opacity:0">Transparent words</span><a id="beside-transparent" href="#b">Go</a></div>
<div><span style="clip-path:inset(50%)">Screen reader words</span><a id="beside-clipped" href="#c">Go</a></div>
<div><span style="color:transparent">Clear words</span><a id="beside-clear" href="#e">Go</a></div>
<div style="background:linear-gradient(#18181b,#3f3f46);-webkit-background-clip:text;background-clip:text;color:transparent"><div style="background:#fff"><span>Covered words</span><a id="beside-covered" href="#g">Go</a></div></div>
<div><span style="color:transparent;text-shadow:0 0 transparent">Shadowless words</span><a id="beside-shadowless" href="#i">Go</a></div>
<p>Read the notes<br><a id="after-break" href="#k">Go</a></p>
<p>Read the <a id="in-sentence" href="#terms">terms</a> first.</p>
<p><span aria-hidden="true">Read the</span> <a id="beside-decorative" href="#d">notes</a></p>
<p style="background:linear-gradient(#18181b,#3f3f46);-webkit-background-clip:text;background-clip:text;color:transparent"><span>Read the</span> <a id="beside-gradient" href="#f">guide</a></p>
<p><span style="color:transparent;-webkit-text-stroke:1px #18181b">Read the</span> <a id="beside-outlined" href="#h">notes</a></p>
<p><span style="color:transparent;text-shadow:0 0 2px #18181b">Read the</span> <a id="beside-shadowed" href="#j">notes</a></p>
<p>Read the notes<br>then the <a id="on-next-line" href="#l">guide</a></p>
</body></html>`;
  const result = await measure(t, "sentence", [{ id: "sentence", kind: "audit", thresholds: { fonts: ["sans-serif"] } }], { html });
  assert.deepEqual(result.findings.filter((finding) => finding.code === "audit.target-size").map((finding) => finding.selector), ["#after-paragraph", "#beside-hidden", "#beside-invisible", "#beside-transparent", "#beside-clipped", "#beside-clear", "#beside-covered", "#beside-shadowless", "#after-break"]);
});

test("verify interaction exits 2 on the violating page, 0 on the clean and undeclared pages and 1 on a selector the page rejects", { skip: tools.skip }, (t) => {
  const lineages = {
    clean: { files: ["clean.css", "fonts/Inter-var.woff", "index.html"], tokens: [], absent: [], remote: [] },
    undeclared: { files: ["fonts/Inter-var.woff", "index.html"], tokens: [], absent: [], remote: [] },
  };
  for (const [name, exitCode] of [["violating", 2], ["undeclared", 0], ["clean", 0]]) {
    const dir = stage(t, name, probeDoc(`audit-${name}`, PROBES[name]), { web: true });
    const result = verify(dir);
    assert.equal(result.status, exitCode, result.text);
    assert.equal(result.output.status, exitCode ? "failed" : "passed");
    assert.equal(JSON.parse(fs.readFileSync(path.join(dir, "evidence/interaction.json"), "utf8")).probes[0].kind, "audit");
    const gate = readState(dir).gates.interaction;
    assert.equal(gate.status, exitCode ? "failed" : "passed");
    if (exitCode) {
      const page = gate.findings.filter((finding) => finding.code !== "external-request");
      assert.ok(page.length > 0 && page.every((finding) => finding.code.startsWith("audit.") && VIEWPORTS.includes(finding.viewport) && typeof finding.expected === "string" && typeof finding.actual === "string"), "recorded findings keep the viewport and the measurement");
      assert.deepEqual(gate.findings.filter((finding) => finding.code === "external-request").map((finding) => finding.actual), ["http://127.0.0.1:9/cdn.css"], "the remote stylesheet is recorded once, with its URL");
      assert.equal(nextAction(dir).stage, "probe");
    } else {
      assert.deepEqual(gate.findings, []);
      assert.deepEqual(gate.lineage, lineages[name]);
      assert.equal(nextAction(dir).stage, "review");
    }
  }
  const rejectedProbe = clone(PROBES.clean);
  rejectedProbe.declare.stacks = [".stack", "div[["];
  const dir = stage(t, "clean", probeDoc("audit-rejected", rejectedProbe), { web: true });
  const rejected = verify(dir);
  assert.equal(rejected.status, 1, rejected.text);
  assert.equal(rejected.output.error.code, "AUDIT_SELECTOR_INVALID");
  assert.match(rejected.output.error.message, /declare\.stacks\[1\] "div\[\[" is not a selector this page accepts/);
  assert.equal(readState(dir).gates?.interaction, undefined, "no gate is recorded");
  assert.equal(fs.existsSync(path.join(dir, "evidence")), false, "no evidence is written");
});

test("an audited page that loads a stylesheet from outside the project fails external-request and records no pass", { skip: tools.skip }, (t) => {
  const outside = tmp(t);
  fs.writeFileSync(path.join(outside, "brand.css"), "p { letter-spacing: 0; }\n");
  const brand = require("node:url").pathToFileURL(path.join(outside, "brand.css")).href;
  const html = fs.readFileSync(path.join(fixtures, "clean.html"), "utf8").replace('<link rel="stylesheet" href="clean.css">', `<link rel="stylesheet" href="clean.css">\n<link rel="stylesheet" href="${brand}">`);
  assert.ok(html.includes(brand));
  const dir = stage(t, "clean", probeDoc("audit-outside", PROBES.clean), { web: true, html });
  const result = verify(dir);
  assert.equal(result.status, 2, result.text);
  const gate = readState(dir).gates.interaction;
  assert.equal(gate.status, "failed");
  assert.equal(gate.lineage, undefined, "a failed audit binds no lineage");
  assert.deepEqual(gate.findings.map((finding) => [finding.code, finding.probeId, finding.actual]), [["external-request", "page-audit", brand]]);
  assert.match(gate.findings[0].fix, /^Copy every listed resource into the project/);
  assert.equal(nextAction(dir).stage, "probe");
});

test("a journey that loads a file outside the project on click fails verify interaction and records no pass", { skip: tools.skip }, (t) => {
  const outside = tmp(t);
  fs.writeFileSync(path.join(outside, "brand.css"), "p { letter-spacing: 0; }\n");
  const brand = require("node:url").pathToFileURL(path.join(outside, "brand.css")).href;
  // The journey's own origin check alone accepts any file: request; the project bound it carries
  // fails the probe whose click loaded a file the gate could neither hash nor watch.
  const html = `<!doctype html><html lang="en"><body><div id="wrapper"><button id="load" type="button">Load</button><p id="status">idle</p></div>
<script>document.getElementById("load").addEventListener("click", () => { const link = document.createElement("link"); link.rel = "stylesheet"; link.href = ${JSON.stringify(brand)}; document.head.appendChild(link); document.getElementById("status").textContent = "loaded"; });</script></body></html>`;
  const journey = { id: "load", target: "#wrapper", steps: [
    { id: "initial", timeoutMs: 200, assertions: [{ selector: "#status", kind: "text", equals: "idle" }] },
    { id: "click", input: { kind: "click", selector: "#load" }, timeoutMs: 1000, assertions: [{ selector: "#status", kind: "text", equals: "loaded" }] },
  ] };
  const dir = stage(t, "journey", probeDoc("journey-outside", journey), { web: true, html });
  const result = verify(dir);
  assert.equal(result.status, 2, result.text);
  assert.deepEqual(result.output.probes.map((probe) => probe.status), ["failed"], "the journey that loaded the file fails");
  const gate = readState(dir).gates.interaction;
  assert.equal(gate.status, "failed");
  assert.equal(gate.lineage, undefined, "a failed run binds no lineage");
  assert.deepEqual(gate.findings.map((finding) => [finding.code, finding.probeId, finding.actual]), [["external-request", "load", brand]]);
  assert.match(gate.findings[0].message, /went outside the project/);
  assert.match(gate.findings[0].fix, /^Copy every listed resource into the project/);
});

test("verify interaction refuses a report destination the page loaded and leaves it unchanged", { skip: tools.skip }, (t) => {
  const loaded = '<link rel="stylesheet" href="evidence/interaction.json">';
  const html = fs.readFileSync(path.join(fixtures, "clean.html"), "utf8").replace('<link rel="stylesheet" href="clean.css">', `<link rel="stylesheet" href="clean.css">\n${loaded}`);
  assert.ok(html.includes(loaded));
  const dir = stage(t, "clean", probeDoc("audit-report-loaded", PROBES.clean), { web: true, html });
  const report = path.join(dir, "evidence/interaction.json");
  fs.mkdirSync(path.dirname(report));
  fs.writeFileSync(report, "{}\n");
  const result = verify(dir);
  assert.equal(result.status, 1, result.text);
  assert.equal(result.output.error.code, "OUTPUT_COLLISION");
  assert.match(result.output.error.message, /evidence\/interaction\.json, which the page loaded/);
  assert.equal(fs.readFileSync(report, "utf8"), "{}\n", "the loaded bytes stay as they were measured");
  assert.equal(readState(dir).gates?.interaction, undefined, "no gate is recorded");
});

test("a request that resolves to the report only once it is written stays absent and is refused on the next run", { skip: tools.skip }, (t) => {
  const html = fs.readFileSync(path.join(fixtures, "clean.html"), "utf8").replace('<link rel="stylesheet" href="clean.css">', '<link rel="stylesheet" href="clean.css">\n<link rel="stylesheet" href="ev/interaction.json">');
  assert.ok(html.includes('href="ev/interaction.json"'));
  const dir = stage(t, "clean", probeDoc("audit-report-link", PROBES.clean), { web: true, html });
  // ev links to the report's directory: nothing is there at capture, and the report lands behind it.
  fs.mkdirSync(path.join(dir, "evidence"));
  fs.symlinkSync(path.join(dir, "evidence"), path.join(dir, "ev"), process.platform === "win32" ? "junction" : "dir");
  const first = verify(dir);
  assert.equal(first.status, 0, first.text);
  const lineage = readState(dir).gates.interaction.lineage;
  assert.deepEqual(lineage.absent, ["ev/interaction.json"], "the request found nothing at capture");
  assert.ok(!lineage.files.includes("ev/interaction.json"), "the report is not bound as something the page loaded");
  assert.equal(nextAction(dir).stage, "probe", "the report arriving behind the link reopens the gate");
  const rerun = verify(dir);
  assert.equal(rerun.status, 1, rerun.text);
  assert.equal(rerun.output.error.code, "OUTPUT_COLLISION");
});

test("editing a loaded stylesheet or DESIGN.md makes the gate stale; a pass without lineage is stale", { skip: tools.skip }, (t) => {
  const dir = stage(t, "clean", probeDoc("audit-clean", PROBES.clean), { web: true });
  assert.equal(verify(dir).status, 0);
  assert.equal(nextAction(dir).stage, "review");
  const css = path.join(dir, "clean.css");
  const original = fs.readFileSync(css, "utf8");
  fs.writeFileSync(css, original.replace("gap: 32px", "gap: 4px"));
  let pending = nextAction(dir);
  assert.equal(pending.stage, "probe");
  assert.ok(pending.verification.findings.some((finding) => finding.code === "workflow-input-changed" && finding.path === "clean.css"));
  fs.writeFileSync(css, original);
  assert.equal(nextAction(dir).stage, "review", "the verified bytes are current again");
  fs.writeFileSync(path.join(dir, "DESIGN.md"), "# Design\n\nType: Inter at 12, 14, 16, 20, 24 and 32 px.\n");
  pending = nextAction(dir);
  assert.equal(pending.stage, "probe");
  assert.ok(pending.verification.findings.some((finding) => finding.code === "workflow-input-unbound" && finding.path === "DESIGN.md"), "a token source that appeared reopens the gate");
  assert.equal(verify(dir).status, 0);
  assert.deepEqual(readState(dir).gates.interaction.lineage.tokens, ["DESIGN.md"]);
  assert.equal(nextAction(dir).stage, "review");
  fs.appendFileSync(path.join(dir, "DESIGN.md"), "Targets: at least 44 px.\n");
  assert.ok(nextAction(dir).verification.findings.some((finding) => finding.code === "workflow-input-changed" && finding.path === "DESIGN.md"));
  const state = readState(dir);
  delete state.gates.interaction.lineage;
  fs.writeFileSync(path.join(dir, ".design-pipeline/state.json"), JSON.stringify(state));
  pending = nextAction(dir);
  assert.equal(pending.stage, "probe");
  assert.deepEqual(pending.verification.findings.map((finding) => finding.code), ["workflow-lineage-missing"]);
});

test("the web probe stage refuses a probe file without an audit and keeps review and delivery closed", (t) => {
  const dir = webProject(t);
  const legacy = probeDoc("legacy", { id: "tap", target: "#cta", input: { kind: "click", at: [10, 10] }, expect: {} });
  fs.writeFileSync(path.join(dir, "interaction.json"), JSON.stringify(legacy));
  // Even a pass recorded for that file cannot finish the stage.
  recordGate(dir, "interaction", "passed", ["interaction.json", "index.html"], {}, LINEAGE);
  const action = nextAction(dir);
  assert.equal(action.stage, "probe");
  assert.equal(action.command, undefined, "no verify command until the page audit exists");
  assert.match(action.instruction, /^Add an audit probe to interaction\.json/);
  assert.equal(action.guide, "references/workflow-web.md#probe");
  assert.throws(() => decide(dir, { by: "owner", stage: "review", verdict: "accept", answer: "Looks right to me" }), /Cannot record review while probe is unfinished/);
  assert.throws(() => decide(dir, { by: "owner", stage: "deliver", answer: "https://example.test" }), /Cannot record delivery while probe is unfinished/);
  legacy.probes.push({ id: "page-audit", kind: "audit", thresholds: { fonts: ["Inter"] } });
  fs.writeFileSync(path.join(dir, "interaction.json"), JSON.stringify(legacy));
  const verifyAction = nextAction(dir);
  assert.equal(verifyAction.stage, "probe", "the edited probe file must be verified again");
  assert.match(verifyAction.command, / verify interaction --root ("[^"]+"|\S+) --project-root \1 --probe interaction\.json$/);
});

test("rendered-dependency lineage reopens review and delivery and binds files that were missing", (t) => {
  const dir = webProject(t);
  fs.writeFileSync(path.join(dir, "interaction.json"), JSON.stringify(probeDoc("lineage", { id: "page-audit", kind: "audit", thresholds: { fonts: ["Inter"] } })));
  const pass = () => recordGate(dir, "interaction", "passed", ["interaction.json", "index.html"], {}, { files: ["index.html", "site.css"], tokens: [], absent: ["hero.webp"], remote: ["https://cdn.example/font.woff2"] });
  pass();
  const gate = readState(dir).gates.interaction;
  assert.match(gate.inputHashes["site.css"], /^sha256:[0-9a-f]{64}$/);
  assert.deepEqual(gate.lineage.remote, ["https://cdn.example/font.woff2"], "remote URLs are recorded, not hashed");
  assert.equal(Object.keys(gate.inputHashes).some((key) => key.startsWith("http")), false);
  assert.equal(nextAction(dir).stage, "review");
  decide(dir, { by: "owner", stage: "review", verdict: "accept", answer: "Looks right to me" });
  decide(dir, { by: "owner", stage: "deliver", answer: "https://example.test" });
  assert.equal(nextAction(dir).type, "done");
  fs.writeFileSync(path.join(dir, "site.css"), "html { background: #000; }\n");
  assert.equal(nextAction(dir).stage, "probe", "a changed stylesheet reopens probe");
  pass();
  assert.equal(nextAction(dir).stage, "review", "the re-verified page needs a new review");
  decide(dir, { by: "owner", stage: "review", verdict: "accept", answer: "Looks right to me" });
  assert.equal(nextAction(dir).stage, "deliver", "and a new delivery");
  decide(dir, { by: "owner", stage: "deliver", answer: "https://example.test" });
  assert.equal(nextAction(dir).type, "done");
  fs.writeFileSync(path.join(dir, "hero.webp"), "image");
  const pending = nextAction(dir);
  assert.equal(pending.stage, "probe", "a file the page asked for that has since appeared reopens probe");
  assert.ok(pending.verification.findings.some((finding) => finding.code === "workflow-input-unbound" && finding.path === "hero.webp"));
});

// Scale adherence: one fixture page, one probe per case. Each element carries one value; the page is
// never changed by the reading.
const scaleCases = [
  ["on", "padding: 12px"], ["off", "padding: 13px"], ["tie", "padding: 6px"], ["near", "padding: 12.4px"],
  ["sides", "padding: 0 16px 8px 13px"], ["zero", "padding: 0"], ["auto", "margin: 0 auto"],
  ["gap-on", "display: flex; gap: 8px 16px"], ["gap-off", "display: flex; gap: 8px 15px"], ["gap-normal", "display: flex"],
  ["radius-on", "border-radius: 8px"], ["radius-off", "border-radius: 8px 8px 5px 8px"], ["radius-percent", "border-radius: 50%"],
  ["font-on", "font-size: 16px"], ["font-off", "font-size: 17px"],
  ["time-on", "transition: color 200ms"], ["time-off", "transition: color 180ms, background-color 0.4s"], ["time-none", "transition: none"],
];
const scaleHtml = `<!doctype html><html lang="en" style="background:#fff;color:#18181b;font:16px/1.5 sans-serif"><head><style>
.c { margin: 0 0 4px; } #hidden-off { display: none; padding: 13px; }
${Array.from({ length: 40 }, (_, i) => `#p${i + 1} { padding-left: ${i + 1}px; }`).join(" ")}
</style></head><body style="margin:0;padding:0">
<main>${scaleCases.map(([name, style]) => `<div class="c" id="s-${name}" data-case="${name}" style="${style}">Case ${name}</div>`).join("\n")}
<div class="c" id="hidden-off">Hidden</div>
${Array.from({ length: 40 }, (_, i) => `<div class="c p" id="p${i + 1}">p${i + 1}</div>`).join("")}</main></body></html>`;
const scaleProbe = (id, ...scales) => ({ id, kind: "audit", viewports: [{ width: 1280, height: 800 }, { width: 390, height: 844 }], thresholds: { fonts: ["sans-serif"] }, declare: { scales } });
const GRID4 = [4, 8, 12, 16, 20, 24];
const scaleFindings = (row, viewport) => row.findings.filter((finding) => finding.code === "audit.scale-adherence" && finding.viewport === viewport);
const scaleCheck = (row, viewport) => row.coverage.find((item) => `${item.viewport.width}x${item.viewport.height}` === viewport).checks.find((item) => item.code === "audit.scale-adherence");

test("scale adherence: values on the scale pass; off the scale fail with the nearest step and the deviation; ties go to the lower step", { skip: tools.skip }, async (t) => {
  const result = await measure(t, "scale-padding", [
    scaleProbe("on", { property: "padding", values: GRID4, selector: "#s-on" }),
    scaleProbe("off", { property: "padding", values: GRID4, selector: "#s-off" }),
    scaleProbe("tie", { property: "padding", values: [4, 8], selector: "#s-tie" }),
    scaleProbe("near", { property: "padding", values: GRID4, selector: "#s-near" }),
    scaleProbe("near-tight", { property: "padding", values: GRID4, selector: "#s-near", tolerance: 0.2 }),
    scaleProbe("sides", { property: "padding", values: GRID4, selector: "#s-sides" }),
    scaleProbe("skipped", { property: "padding", values: GRID4, selector: "#s-zero, #s-auto" }),
    scaleProbe("hidden", { property: "padding", values: GRID4, selector: "#s-on, #hidden-off" }),
  ], { html: scaleHtml });
  const rows = Object.fromEntries(result.probes.map((row) => [row.id, row]));
  for (const viewport of VIEWPORTS) {
    assert.deepEqual(scaleFindings(rows.on, viewport), [], viewport);
    assert.deepEqual([scaleCheck(rows.on, viewport).status, scaleCheck(rows.on, viewport).checked], ["passed", 1]);
    const off = scaleFindings(rows.off, viewport);
    assert.equal(off.length, 1, "four sides of one value are one finding");
    assert.equal(off[0].selector, "#s-off");
    assert.equal(off[0].actual, "padding-top, padding-right, padding-bottom, padding-left are 13px; nearest step 12px, off by 1px");
    assert.equal(off[0].expected, "padding on the scale 4, 8, 12, 16, 20, 24 px within 0.5px");
    assert.match(off[0].message, new RegExp(`^${viewport}: padding 13px is off the declared scale \\(nearest step 12px\\)$`));
    assert.match(off[0].fix, /^Use the nearest step of the declared scale/);
    assert.equal(scaleCheck(rows.off, viewport).status, "failed");
    assert.match(scaleFindings(rows.tie, viewport)[0].actual, /are 6px; nearest step 4px, off by 2px$/, "6 is as near 4 as 8, and the lower step is named");
    assert.deepEqual(scaleFindings(rows.near, viewport), [], "12.4px is within the default 0.5px");
    assert.equal(scaleFindings(rows["near-tight"], viewport).length, 1, "the declared tolerance replaces the default");
    assert.deepEqual(scaleFindings(rows.sides, viewport).map((finding) => finding.actual), ["padding-left is 13px; nearest step 12px, off by 1px"], "only the side that is off is named; 0 is skipped");
    assert.deepEqual([scaleCheck(rows.skipped, viewport).status, scaleCheck(rows.skipped, viewport).checked], ["not-applicable", 0], "0 and auto are not measured, and nothing measured is never passed");
    assert.deepEqual(scaleFindings(rows.hidden, viewport), [], "a hidden element is not measured");
    assert.equal(scaleCheck(rows.hidden, viewport).checked, 1);
  }
});

test("scale adherence: gap, radius, font size and duration are read in their own units; percentages, normal and none are skipped", { skip: tools.skip }, async (t) => {
  const result = await measure(t, "scale-properties", [
    scaleProbe("gap", { property: "gap", values: [4, 8, 12, 16], selector: "#s-gap-on, #s-gap-off, #s-gap-normal" }),
    scaleProbe("radius", { property: "border-radius", values: [4, 8, 12], selector: "#s-radius-on, #s-radius-off, #s-radius-percent" }),
    scaleProbe("font", { property: "font-size", values: [12, 14, 16, 20], selector: "#s-font-on, #s-font-off" }),
    scaleProbe("time", { property: "transition-duration", values: [100, 200, 400], selector: "#s-time-on, #s-time-off, #s-time-none" }),
    scaleProbe("time-wide", { property: "transition-duration", values: [100, 200, 400], selector: "#s-time-off", tolerance: 25 }),
  ], { html: scaleHtml });
  const rows = Object.fromEntries(result.probes.map((row) => [row.id, row]));
  for (const viewport of VIEWPORTS) {
    assert.deepEqual(scaleFindings(rows.gap, viewport).map((finding) => [finding.selector, finding.actual]), [["#s-gap-off", "column-gap is 15px; nearest step 16px, off by 1px"]]);
    assert.equal(scaleCheck(rows.gap, viewport).checked, 2, "a gap of normal is not measured");
    assert.deepEqual(scaleFindings(rows.radius, viewport).map((finding) => [finding.selector, finding.actual]), [["#s-radius-off", "border-bottom-right-radius is 5px; nearest step 4px, off by 1px"]]);
    assert.equal(scaleCheck(rows.radius, viewport).checked, 2, "a percentage radius is not measured");
    assert.deepEqual(scaleFindings(rows.font, viewport).map((finding) => [finding.selector, finding.actual]), [["#s-font-off", "font-size is 17px; nearest step 16px, off by 1px"]]);
    assert.deepEqual(scaleFindings(rows.time, viewport).map((finding) => [finding.selector, finding.actual]), [["#s-time-off", "transition-duration is 180ms; nearest step 200ms, off by 20ms"]], "0.4s is 400ms and on the scale");
    assert.equal(scaleFindings(rows.time, viewport)[0].expected, "transition-duration on the scale 100, 200, 400 ms within 1ms");
    assert.equal(scaleCheck(rows.time, viewport).checked, 2, "a transition of none is not measured");
    assert.deepEqual(scaleFindings(rows["time-wide"], viewport), [], "180ms is within a declared 25ms");
  }
});

test("scale adherence: a selector that matches nothing fails, no selector reads every visible element, and no declaration is not-declared", { skip: tools.skip }, async (t) => {
  const result = await measure(t, "scale-edges", [
    scaleProbe("none", { property: "padding", values: GRID4, selector: "#no-such-element" }),
    scaleProbe("all", { property: "padding", values: GRID4 }),
    { id: "undeclared", kind: "audit", viewports: [{ width: 1280, height: 800 }], thresholds: { fonts: ["sans-serif"] } },
  ], { html: scaleHtml });
  const rows = Object.fromEntries(result.probes.map((row) => [row.id, row]));
  assert.deepEqual(scaleFindings(rows.none, "1280x800").map((finding) => [finding.selector, finding.actual]), [["#no-such-element", "no element matches"]]);
  const everywhere = scaleFindings(rows.all, "1280x800").map((finding) => finding.selector);
  assert.ok(everywhere.includes("#s-off") && everywhere.includes("#s-sides") && everywhere.includes("#p1"), "every visible element is read");
  assert.ok(!everywhere.includes("#s-on") && !everywhere.includes("#hidden-off"), "an element on the scale or hidden is not a finding");
  const undeclared = scaleCheck(rows.undeclared, "1280x800");
  assert.deepEqual([undeclared.status, undeclared.checked], ["not-declared", 0], "no scale is assumed");
  assert.match(undeclared.hint, /^Declare .*declare\.scales/);
});

test("scale adherence: the page names the same nearest step as scale-model snap for every whole padding, and is left as found", { skip: tools.skip }, async (t) => {
  const { snap } = require("../skill/tools/scale-model/scale-model.cjs");
  const scale = [3, 8, 14, 22];
  const probe = scaleProbe("agree", { property: "padding", values: scale, selector: ".p", tolerance: 0 });
  const result = await measure(t, "scale-agree", [probe], { html: scaleHtml });
  const found = new Map(scaleFindings(result.probes[0], "1280x800").map((finding) => [finding.selector, finding.actual]));
  for (let value = 1; value <= 40; value += 1) {
    const nearest = snap(value, scale);
    const actual = found.get(`#p${value}`);
    if (scale.includes(value)) assert.equal(actual, undefined, `${value}px is on the scale`);
    else assert.equal(actual, `padding-left is ${value}px; nearest step ${nearest}px, off by ${Math.abs(value - nearest)}px`, `${value}px`);
  }
  const puppeteer = require(tools.puppeteerModule);
  const browser = await puppeteer.launch({ executablePath: tools.chrome, headless: true });
  t.after(() => browser.close());
  const view = await browser.newPage();
  await view.setViewport({ width: 1280, height: 800 });
  await view.setContent(scaleHtml);
  const options = audit.auditOptions(probe);
  const before = await view.evaluate(() => document.documentElement.outerHTML);
  const reduced = await view.evaluate(audit.auditPage, options, audit.auditPass("reduced-motion"));
  const outcome = await view.evaluate(audit.auditPage, options, audit.auditPass("audit", { reducedMotion: { hidden: reduced.hidden, moving: reduced.moving, animations: reduced.animations } }));
  assert.equal(await view.evaluate(() => document.documentElement.outerHTML), before, "the reading changes nothing on the page");
  assert.ok(outcome.checks["audit.scale-adherence"].failedCount > 0);
});

// Page style checks (audit.primary-count, audit.neutral-gray, audit.text-wrap, audit.last-line,
// audit.touch-hover): one fixture page per check, one probe per case. Each check reads style and
// geometry only, so every fixture is compared before and after the reading.
const styleProbe = (id, key, ...entries) => ({ id, kind: "audit", viewports: [{ width: 1280, height: 800 }, { width: 390, height: 844 }], thresholds: { fonts: ["sans-serif", "monospace"] }, declare: { [key]: entries } });
const styleRows = (result) => Object.fromEntries(result.probes.map((row) => [row.id, row]));
const styleFindings = (row, code, viewport) => row.findings.filter((finding) => finding.code === code && finding.viewport === viewport);
const styleCheck = (row, code, viewport) => row.coverage.find((item) => `${item.viewport.width}x${item.viewport.height}` === viewport).checks.find((item) => item.code === code);
const stylePage = (css, body) => `<!doctype html><html lang="en" style="background:#fff;color:#18181b;font:16px/1.5 sans-serif"><head><style>body { margin: 0; padding: 8px; } ${css}</style></head><body><main>${body}</main></body></html>`;
// Runs the real page function on a page and returns its checks and whether the document is as it was.
async function readOnce(t, html, probe) {
  const puppeteer = require(tools.puppeteerModule);
  const browser = await puppeteer.launch({ executablePath: tools.chrome, headless: true });
  t.after(() => browser.close());
  const view = await browser.newPage();
  await view.setViewport({ width: 1280, height: 800 });
  await view.setContent(html);
  assert.deepEqual(audit.validateAuditProbe(probe), []);
  const options = audit.auditOptions(probe);
  const before = await view.evaluate(() => document.documentElement.outerHTML);
  const reduced = await view.evaluate(audit.auditPage, options, audit.auditPass("reduced-motion"));
  const outcome = await view.evaluate(audit.auditPage, options, audit.auditPass("audit", { reducedMotion: { hidden: reduced.hidden, moving: reduced.moving, animations: reduced.animations } }));
  const after = await view.evaluate(() => document.documentElement.outerHTML);
  return { outcome, unchanged: before === after };
}

const primaryHtml = stylePage(".zone { margin: 0 0 8px; }", `
<div class="zone" id="z-one"><button class="primary">A</button><button>B</button></div>
<div class="zone" id="z-two"><button class="primary">A</button><button class="primary">B</button></div>
<div class="zone" id="z-none"><button>A</button><button>B</button></div>
<div class="zone" id="z-hidden"><button class="primary">A</button><button class="primary" style="display:none">B</button></div>
<div class="zone" id="z-gone" style="display:none"><button class="primary">A</button><button class="primary">B</button></div>
<div class="zone" id="z-many"><button class="primary">1</button><button class="primary">2</button><button class="primary">3</button><button class="primary">4</button><button class="primary">5</button><button class="primary">6</button></div>`);

test("primary count: one visible primary passes; two, none or six fail by their count; hidden ones are not counted", { skip: tools.skip }, async (t) => {
  const zone = (id) => ({ zone: `#z-${id}`, primary: ".primary" });
  const result = await measure(t, "primary-count", [
    styleProbe("one", "primaryZones", zone("one")),
    styleProbe("two", "primaryZones", zone("two")),
    styleProbe("none", "primaryZones", zone("none")),
    styleProbe("hidden", "primaryZones", zone("hidden")),
    styleProbe("gone", "primaryZones", zone("gone")),
    styleProbe("many", "primaryZones", zone("many")),
    styleProbe("each", "primaryZones", { zone: ".zone", primary: ".primary" }),
    styleProbe("typo-zone", "primaryZones", { zone: "#no-such-zone", primary: ".primary" }),
    styleProbe("typo-primary", "primaryZones", { zone: "#z-one", primary: ".no-such-primary" }),
    { id: "undeclared", kind: "audit", viewports: [{ width: 1280, height: 800 }], thresholds: { fonts: ["sans-serif"] } },
  ], { html: primaryHtml });
  const rows = styleRows(result);
  const code = "audit.primary-count";
  for (const viewport of VIEWPORTS) {
    for (const id of ["one", "hidden"]) {
      assert.deepEqual(styleFindings(rows[id], code, viewport), [], `${id} at ${viewport}`);
      assert.deepEqual([styleCheck(rows[id], code, viewport).status, styleCheck(rows[id], code, viewport).checked], ["passed", 1], `${id} at ${viewport}`);
    }
    const two = styleFindings(rows.two, code, viewport);
    assert.equal(two.length, 1);
    assert.equal(two[0].selector, "#z-two");
    assert.equal(two[0].expected, "one visible .primary in #z-two");
    assert.equal(two[0].actual, "2 visible .primary in the zone: #z-two > button:nth-of-type(1), #z-two > button:nth-of-type(2)");
    assert.equal(two[0].message, `${viewport}: the zone holds 2 primary controls, not one`);
    assert.match(two[0].fix, /^Keep one primary control in the zone/);
    const none = styleFindings(rows.none, code, viewport);
    assert.deepEqual(none.map((finding) => [finding.actual, finding.message]), [["0 visible .primary in the zone", `${viewport}: the zone holds no primary control`]]);
    assert.match(none[0].fix, /^Give the zone its one primary control/);
    assert.deepEqual([styleCheck(rows.gone, code, viewport).status, styleCheck(rows.gone, code, viewport).checked], ["not-applicable", 0], "a zone that is not visible is not measured, and nothing measured is never passed");
    assert.match(styleFindings(rows.many, code, viewport)[0].actual, /^6 visible \.primary in the zone: .*, \.\.\.$/, "six primaries are counted, five are named");
    const each = styleFindings(rows.each, code, viewport);
    assert.deepEqual(each.map((finding) => finding.selector).sort(), ["#z-many", "#z-none", "#z-two"], "every visible zone is judged on its own");
    assert.equal(styleCheck(rows.each, code, viewport).checked, 5, "the hidden zone is not counted");
    assert.deepEqual(styleFindings(rows["typo-zone"], code, viewport).map((finding) => [finding.selector, finding.actual]), [["#no-such-zone", "no element matches"]]);
    assert.deepEqual(styleFindings(rows["typo-primary"], code, viewport).map((finding) => [finding.selector, finding.actual]), [[".no-such-primary", "no element matches"]]);
  }
  const undeclared = styleCheck(rows.undeclared, code, "1280x800");
  assert.deepEqual([undeclared.status, undeclared.checked], ["not-declared", 0]);
  assert.match(undeclared.hint, /^Declare .*declare\.primaryZones/);
});

const grayCases = [
  ["grey", "background: #808080"], ["zinc", "background: #f4f4f5"], ["red", "background: #ff0000"], ["blue", "background: #0000ff"],
  ["clear", "background: rgba(255, 0, 0, 0)"], ["translucent", "background: rgba(255, 0, 0, 0.5)"],
  ["border", "background: transparent; border: 2px solid #0000ff"], ["one-side", "background: transparent; border: 0 solid #ff0000; border-left-width: 1px"],
  ["no-border", "background: transparent; border: 0 solid #ff0000"], ["oklch", "background: oklch(0.7 0.1 200)"],
  ["both", "background: #ff0000; border: 1px solid #ff0000"], ["hidden", "background: #ff0000; display: none"],
];
const grayHtml = stylePage(".g { height: 16px; margin: 0 0 4px; }", grayCases.map(([name, style]) => `<div class="g" id="g-${name}" style="${style}">${name}</div>`).join("\n"));

test("neutral gray: chroma is computed from the colour, compared with the declared maximum, and a surface's border colour counts", { skip: tools.skip }, async (t) => {
  const surface = (name, maxChroma) => ({ selector: `#g-${name}`, maxChroma });
  const result = await measure(t, "neutral-gray", [
    styleProbe("grey-zero", "neutralSurfaces", surface("grey", 0)),
    styleProbe("zinc", "neutralSurfaces", surface("zinc", 0.02)),
    styleProbe("zinc-zero", "neutralSurfaces", surface("zinc", 0)),
    styleProbe("red-below", "neutralSurfaces", surface("red", 0.2576)),
    styleProbe("red-above", "neutralSurfaces", surface("red", 0.2578)),
    styleProbe("blue", "neutralSurfaces", surface("blue", 0.3)),
    styleProbe("clear", "neutralSurfaces", surface("clear", 0)),
    styleProbe("translucent", "neutralSurfaces", surface("translucent", 0.2)),
    styleProbe("border", "neutralSurfaces", surface("border", 0.1)),
    styleProbe("one-side", "neutralSurfaces", surface("one-side", 0.1)),
    styleProbe("no-border", "neutralSurfaces", surface("no-border", 0)),
    styleProbe("oklch-loose", "neutralSurfaces", surface("oklch", 0.2)),
    styleProbe("oklch-tight", "neutralSurfaces", surface("oklch", 0.05)),
    styleProbe("both", "neutralSurfaces", surface("both", 0.1)),
    styleProbe("hidden", "neutralSurfaces", surface("hidden", 0)),
    styleProbe("typo", "neutralSurfaces", { selector: "#g-nothing", maxChroma: 0.02 }),
    { id: "undeclared", kind: "audit", viewports: [{ width: 1280, height: 800 }], thresholds: { fonts: ["sans-serif"] } },
  ], { html: grayHtml });
  const rows = styleRows(result);
  const code = "audit.neutral-gray";
  for (const viewport of VIEWPORTS) {
    for (const id of ["grey-zero", "zinc", "red-above", "clear", "oklch-loose"]) assert.deepEqual(styleFindings(rows[id], code, viewport), [], `${id} at ${viewport}`);
    assert.deepEqual([styleCheck(rows["grey-zero"], code, viewport).status, styleCheck(rows["grey-zero"], code, viewport).checked], ["passed", 1], "a grey of chroma 0 passes a maximum of 0");
    // sRGB red is OKLCH chroma 0.2577 and blue 0.3132 (CSS Color 4 reference values).
    assert.deepEqual(styleFindings(rows["red-below"], code, viewport).map((finding) => finding.actual), ["background-color is rgb(255, 0, 0), chroma 0.2577; the maximum is 0.2576"]);
    assert.equal(styleFindings(rows["red-below"], code, viewport)[0].expected, "background-color with an OKLCH chroma of at most 0.2576");
    assert.equal(styleFindings(rows["red-below"], code, viewport)[0].message, `${viewport}: background-color is tinted: chroma 0.2577 is above 0.2576`);
    assert.match(styleFindings(rows["red-below"], code, viewport)[0].fix, /^Take the hue out of the neutral/);
    assert.deepEqual(styleFindings(rows.blue, code, viewport).map((finding) => finding.actual), ["background-color is rgb(0, 0, 255), chroma 0.3132; the maximum is 0.3"]);
    assert.equal(styleFindings(rows["zinc-zero"], code, viewport).length, 1, "a faintly tinted zinc fails a maximum of 0");
    assert.match(styleFindings(rows["zinc-zero"], code, viewport)[0].actual, /^background-color is rgb\(244, 244, 245\), chroma 0\.00\d\d; the maximum is 0$/);
    assert.deepEqual([styleCheck(rows.clear, code, viewport).status, styleCheck(rows.clear, code, viewport).checked], ["not-applicable", 0], "a transparent colour is skipped, and nothing measured is never passed");
    assert.deepEqual(styleFindings(rows.translucent, code, viewport).map((finding) => finding.actual), ["background-color is rgba(255, 0, 0, 0.5), chroma 0.2577; the maximum is 0.2"], "the colour's own channels are read; its alpha is not composited");
    assert.deepEqual(styleFindings(rows.border, code, viewport).map((finding) => finding.actual), ["border-top-color, border-right-color, border-bottom-color, border-left-color are rgb(0, 0, 255), chroma 0.3132; the maximum is 0.1"], "a colour shared by four borders is one finding naming each");
    assert.deepEqual(styleFindings(rows["one-side"], code, viewport).map((finding) => finding.actual), ["border-left-color is rgb(255, 0, 0), chroma 0.2577; the maximum is 0.1"], "only a border that is drawn is read");
    assert.deepEqual([styleCheck(rows["no-border"], code, viewport).status, styleCheck(rows["no-border"], code, viewport).checked], ["not-applicable", 0], "a border of width 0 is not read");
    assert.equal(styleFindings(rows["oklch-tight"], code, viewport).length, 1);
    assert.match(styleFindings(rows["oklch-tight"], code, viewport)[0].actual, /chroma 0\.(09|10|11)\d\d; the maximum is 0\.05$/, "an oklch() colour is read through its sRGB value");
    assert.deepEqual(styleFindings(rows.both, code, viewport).map((finding) => finding.actual), ["background-color, border-top-color, border-right-color, border-bottom-color, border-left-color are rgb(255, 0, 0), chroma 0.2577; the maximum is 0.1"], "one colour on the background and the borders is one finding naming each");
    assert.deepEqual([styleCheck(rows.hidden, code, viewport).status, styleCheck(rows.hidden, code, viewport).checked], ["not-applicable", 0], "an element that is not visible is not measured");
    assert.deepEqual(styleFindings(rows.typo, code, viewport).map((finding) => [finding.selector, finding.actual]), [["#g-nothing", "no element matches"]]);
  }
  const undeclared = styleCheck(rows.undeclared, code, "1280x800");
  assert.deepEqual([undeclared.status, undeclared.checked], ["not-declared", 0]);
  assert.match(undeclared.hint, /^Declare .*declare\.neutralSurfaces.*no default/);
});

const wrapCases = [
  ["balance", "text-wrap: balance"], ["pretty", "text-wrap: pretty"], ["wrap", ""], ["nowrap", "text-wrap: nowrap"],
  ["stable", "text-wrap: stable"], ["balance-nowrap", "text-wrap: balance; white-space: nowrap"], ["hidden", "display: none"],
];
const wrapHtml = stylePage("p { margin: 0 0 4px; }", wrapCases.map(([name, style]) => `<p id="w-${name}" style="${style}">Case ${name} of text</p>`).join("\n"));

test("text wrap: the computed text-wrap must be the expected value; wrap, nowrap, stable and a balance that cannot wrap fail by their value", { skip: tools.skip }, async (t) => {
  const wrapped = (name, expect) => ({ selector: `#w-${name}`, expect });
  const result = await measure(t, "text-wrap", [
    styleProbe("balance", "wrapText", wrapped("balance", "balance")),
    styleProbe("pretty", "wrapText", wrapped("pretty", "pretty")),
    styleProbe("balance-as-pretty", "wrapText", wrapped("balance", "pretty")),
    styleProbe("pretty-as-balance", "wrapText", wrapped("pretty", "balance")),
    styleProbe("wrap", "wrapText", wrapped("wrap", "balance")),
    styleProbe("nowrap", "wrapText", wrapped("nowrap", "pretty")),
    styleProbe("stable", "wrapText", wrapped("stable", "balance")),
    styleProbe("balance-nowrap", "wrapText", wrapped("balance-nowrap", "balance")),
    styleProbe("hidden", "wrapText", wrapped("hidden", "balance")),
    styleProbe("typo", "wrapText", wrapped("nothing", "balance")),
    styleProbe("two", "wrapText", wrapped("balance", "balance"), wrapped("wrap", "pretty")),
    { id: "undeclared", kind: "audit", viewports: [{ width: 1280, height: 800 }], thresholds: { fonts: ["sans-serif"] } },
  ], { html: wrapHtml });
  const rows = styleRows(result);
  const code = "audit.text-wrap";
  for (const viewport of VIEWPORTS) {
    for (const id of ["balance", "pretty"]) {
      assert.deepEqual(styleFindings(rows[id], code, viewport), [], `${id} at ${viewport}`);
      assert.deepEqual([styleCheck(rows[id], code, viewport).status, styleCheck(rows[id], code, viewport).checked], ["passed", 1]);
    }
    const actual = (id) => styleFindings(rows[id], code, viewport).map((finding) => finding.actual);
    assert.deepEqual(actual("balance-as-pretty"), ["text-wrap: balance"], "balance is not pretty");
    assert.deepEqual(actual("pretty-as-balance"), ["text-wrap: pretty"]);
    assert.deepEqual(actual("wrap"), ["text-wrap: wrap"]);
    assert.deepEqual(actual("nowrap"), ["text-wrap: nowrap"]);
    assert.deepEqual(actual("stable"), ["text-wrap: stable"]);
    assert.deepEqual(actual("balance-nowrap"), ["text-wrap: nowrap balance"], "a line that cannot wrap is not balanced");
    const finding = styleFindings(rows.wrap, code, viewport)[0];
    assert.equal(finding.expected, "text-wrap: balance");
    assert.equal(finding.message, `${viewport}: text-wrap is wrap, not balance`);
    assert.equal(finding.selector, "#w-wrap");
    assert.match(finding.fix, /^Set text-wrap on the declared text/);
    assert.deepEqual([styleCheck(rows.hidden, code, viewport).status, styleCheck(rows.hidden, code, viewport).checked], ["not-applicable", 0]);
    assert.deepEqual(styleFindings(rows.typo, code, viewport).map((item) => [item.selector, item.actual]), [["#w-nothing", "no element matches"]]);
    assert.deepEqual([styleCheck(rows.two, code, viewport).checked, styleCheck(rows.two, code, viewport).failed], [2, 1]);
  }
  const undeclared = styleCheck(rows.undeclared, code, "1280x800");
  assert.deepEqual([undeclared.status, undeclared.checked], ["not-declared", 0]);
  assert.match(undeclared.hint, /^Declare .*declare\.wrapText/);
});

const lastCases = [
  ["br-orphan", "", "Hello world<br>x"], ["br-two", "", "Hello world<br>xy"], ["wrap-orphan", "width: 10ch", "aaaa bbbb c"], ["wrap-two", "width: 10ch", "aaaa bbbb cc"],
  ["balanced", "width: 10ch; text-wrap: balance", "aaaa bbbb c"], ["short", "", "Hi"], ["inline", "width: 10ch", "aaaa <b>bbbb</b> <i>c</i>"],
  ["emoji", "", "abc<br>\u{1F468}‍\u{1F469}‍\u{1F467}"], ["accent", "", "abc<br>é"], ["cjk", "", "你好世界<br>你好"],
  ["nbsp", "", "aaaa<br>b&nbsp;&nbsp;"], ["gone", "display: none", "Hello<br>x"], ["scaled", "transform: scale(1)", "Hello<br>x"], ["rotated", "rotate: 3deg", "Hello<br>x"],
  ["vertical", "writing-mode: vertical-rl", "Hello"], ["blank", "", '<span style="display:inline-block;width:10px;height:10px"></span>'], ["long", "", "word ".repeat(500)],
];
const lastHtml = stylePage("h2 { margin: 0 0 8px; font: 16px/1.5 monospace; } .turned { transform: rotate(2deg); }", `${lastCases.map(([name, style, text]) => `<h2 id="l-${name}" style="${style}">${text}</h2>`).join("\n")}\n<div class="turned"><h2 id="l-inherited">Hello<br>x</h2></div>`);

test("last line: the characters on the last rendered line are counted by grapheme; a transform, a vertical mode, no text or too much text is indeterminate", { skip: tools.skip }, async (t) => {
  const heading = (name, minLastLineChars) => ({ selector: `#l-${name}`, minLastLineChars });
  const result = await measure(t, "last-line", [
    styleProbe("br-orphan", "headings", heading("br-orphan", 2)),
    styleProbe("br-orphan-one", "headings", heading("br-orphan", 1)),
    styleProbe("br-two", "headings", heading("br-two", 2)),
    styleProbe("br-two-three", "headings", heading("br-two", 3)),
    styleProbe("wrap-orphan", "headings", heading("wrap-orphan", 2)),
    styleProbe("wrap-two", "headings", heading("wrap-two", 2)),
    styleProbe("balanced", "headings", heading("balanced", 2)),
    styleProbe("short", "headings", heading("short", 2)),
    styleProbe("short-three", "headings", heading("short", 3)),
    styleProbe("inline", "headings", heading("inline", 2)),
    styleProbe("emoji", "headings", heading("emoji", 2)),
    styleProbe("accent", "headings", heading("accent", 2)),
    styleProbe("cjk", "headings", heading("cjk", 2)),
    styleProbe("cjk-three", "headings", heading("cjk", 3)),
    styleProbe("nbsp", "headings", heading("nbsp", 2)),
    styleProbe("gone", "headings", heading("gone", 2)),
    styleProbe("scaled", "headings", heading("scaled", 2)),
    styleProbe("rotated", "headings", heading("rotated", 2)),
    styleProbe("inherited", "headings", heading("inherited", 2)),
    styleProbe("vertical", "headings", heading("vertical", 2)),
    styleProbe("blank", "headings", heading("blank", 2)),
    styleProbe("long", "headings", heading("long", 2)),
    styleProbe("typo", "headings", heading("nothing", 2)),
    { id: "undeclared", kind: "audit", viewports: [{ width: 1280, height: 800 }], thresholds: { fonts: ["sans-serif"] } },
  ], { html: lastHtml });
  const rows = styleRows(result);
  const code = "audit.last-line";
  for (const viewport of VIEWPORTS) {
    const actual = (id) => styleFindings(rows[id], code, viewport).map((finding) => finding.actual);
    assert.deepEqual(actual("br-orphan"), ['the last line holds 1 character: "x"']);
    assert.deepEqual(styleFindings(rows["br-orphan"], code, viewport)[0].expected, "at least 2 characters on the last line");
    assert.equal(styleFindings(rows["br-orphan"], code, viewport)[0].message, `${viewport}: the last line holds 1 character, fewer than 2`);
    assert.match(styleFindings(rows["br-orphan"], code, viewport)[0].fix, /^Stop the last line from holding a single orphan/);
    assert.deepEqual(actual("br-orphan-one"), [], "a minimum of 1 accepts one character");
    assert.deepEqual(actual("br-two"), [], "two characters meet a minimum of 2");
    assert.deepEqual(actual("br-two-three"), ['the last line holds 2 characters: "xy"'], "two characters fail a minimum of 3");
    assert.deepEqual(actual("wrap-orphan"), ['the last line holds 1 character: "c"'], "a wrapped last line is read the same way");
    assert.deepEqual(actual("wrap-two"), []);
    assert.deepEqual(actual("balanced"), [], "text-wrap: balance moves a word down, so the last line is no orphan");
    assert.deepEqual(actual("short"), []);
    assert.deepEqual(actual("short-three"), ['the last line holds 2 characters: "Hi"'], "a single line is its own last line");
    assert.deepEqual(actual("inline"), ['the last line holds 1 character: "c"'], "inline elements are read through");
    assert.deepEqual(actual("emoji"), ['the last line holds 1 character: "\u{1F468}‍\u{1F469}‍\u{1F467}"'], "a ZWJ family is one character, not five");
    assert.deepEqual(actual("accent"), ['the last line holds 1 character: "é"'], "a letter with its accent is one character");
    assert.deepEqual(actual("cjk"), []);
    assert.deepEqual(actual("cjk-three"), ['the last line holds 2 characters: "你好"']);
    assert.deepEqual(actual("nbsp"), ['the last line holds 1 character: "b"'], "spaces are not characters");
    assert.deepEqual([styleCheck(rows.gone, code, viewport).status, styleCheck(rows.gone, code, viewport).checked], ["not-applicable", 0]);
    for (const [id, text] of [["scaled", /^the heading has a transform$/], ["rotated", /^the heading has a transform$/], ["inherited", /^body > main:nth-of-type\(1\) > div:nth-of-type\(\d+\) has a transform$/]]) {
      assert.match(actual(id)[0], text, id);
      assert.equal(styleCheck(rows[id], code, viewport).status, "indeterminate", `${id}: neither passed nor failed`);
      assert.equal(rows[id].status, "failed", `${id}: an indeterminate result does not pass the row`);
    }
    assert.match(styleFindings(rows.scaled, code, viewport)[0].message, /a transform changes the measured boxes/);
    assert.deepEqual(actual("vertical"), ["writing-mode is vertical-rl"]);
    assert.deepEqual(actual("blank"), ["no rendered text"]);
    assert.deepEqual(actual("long"), ["more than 2000 characters"]);
    for (const id of ["vertical", "blank", "long"]) {
      assert.equal(styleCheck(rows[id], code, viewport).status, "indeterminate", id);
      assert.match(styleFindings(rows[id], code, viewport)[0].fix, /^Declare a heading that has rendered text/);
    }
    assert.deepEqual(actual("typo"), ["no element matches"]);
  }
  const undeclared = styleCheck(rows.undeclared, code, "1280x800");
  assert.deepEqual([undeclared.status, undeclared.checked], ["not-declared", 0]);
  assert.match(undeclared.hint, /^Declare .*declare\.headings.*no default/);
});

const touchCss = `
.a:hover { color: #b91c1c; }
@media (hover: hover) { .b:hover { color: #b91c1c; } }
@media (hover: none) { .c:hover { color: #b91c1c; } }
@media screen and (hover: hover) { .d:hover { color: #b91c1c; } }
@media (hover: hover), print { .e:hover { color: #b91c1c; } }
@media not all and (hover: hover) { .f:hover { color: #b91c1c; } }
@media (hover: hover) { @supports (color: red) { .g:hover { color: #b91c1c; } } }
.h { color: #18181b; &:hover { color: #b91c1c; } }
.i { color: #18181b; @media (hover: hover) { &:hover { color: #b91c1c; } } }
.p:hover .q { color: #b91c1c; }
@media (hover: hover) { .r:hover .s { color: #b91c1c; } }
.l, .m:hover { color: #b91c1c; }
.n:hover::after { color: #b91c1c; }
.o { color: #18181b; }
.t { transition: color 100ms; }
.u:not(:hover) { color: #b91c1c; }
.v:hover { }
.tap-clear { -webkit-tap-highlight-color: transparent; }
.tap-zero { -webkit-tap-highlight-color: rgba(0, 0, 0, 0); }
.tap-faint { -webkit-tap-highlight-color: rgba(0, 0, 0, 0.01); }
.tap-red { -webkit-tap-highlight-color: #ff0000; }`;
const touchNames = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "m", "n", "o", "t", "u", "v", "tap-clear", "tap-zero", "tap-faint", "tap-red", "tap-default"];
const touchHtml = stylePage(`${touchCss} .row { margin: 0 0 4px; }`, `${touchNames.map((name) => `<div class="row ${name === "tap-default" ? "" : name}" id="t-${name}">${name}</div>`).join("\n")}
<div class="row"><div class="p" id="t-p">p<span class="q" id="t-q">q</span></div></div>
<div class="row"><div class="r" id="t-r">r<span class="s" id="t-s">s</span></div></div>
<div class="row l" id="t-l">l</div><div class="row" id="t-gone" style="display:none">gone</div>`);

test("touch hover: a :hover rule outside @media (hover: hover) fails, one inside passes, and the tap highlight is read when asked", { skip: tools.skip }, async (t) => {
  const touch = (name, expectTapHighlight) => ({ selector: `#t-${name}`, ...(expectTapHighlight ? { expectTapHighlight } : {}) });
  const ids = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "q", "s", "l", "m", "n", "o", "t", "u", "v"];
  const probes = ids.map((name) => styleProbe(name, "touch", touch(name)));
  probes.push(
    styleProbe("tap-clear", "touch", touch("tap-clear", "none")), styleProbe("tap-zero", "touch", touch("tap-zero", "none")),
    styleProbe("tap-faint", "touch", touch("tap-faint", "none")), styleProbe("tap-red", "touch", touch("tap-red", "none")),
    styleProbe("tap-default", "touch", touch("tap-default", "none")), styleProbe("tap-unasked", "touch", touch("tap-default")),
    styleProbe("both", "touch", touch("a", "none")), styleProbe("gone", "touch", touch("gone")), styleProbe("typo", "touch", touch("nothing")),
    { id: "undeclared", kind: "audit", viewports: [{ width: 1280, height: 800 }], thresholds: { fonts: ["sans-serif"] } },
  );
  const result = await measure(t, "touch-hover", probes, { html: touchHtml });
  const rows = styleRows(result);
  const code = "audit.touch-hover";
  for (const viewport of VIEWPORTS) {
    const actual = (id) => styleFindings(rows[id], code, viewport).map((finding) => finding.actual);
    // Unguarded: no media query, (hover: none), a list with a query that is not (hover: hover), a negation, nesting, an ancestor's
    // hover, a list whose hover part names the element, a pseudo-element of the hovered element.
    assert.deepEqual(actual("a"), [".a:hover is outside @media (hover: hover)"]);
    assert.deepEqual(actual("c"), [".c:hover is outside @media (hover: hover)"], "(hover: none) is the opposite query");
    assert.deepEqual(actual("e"), [".e:hover is outside @media (hover: hover)"], "a list that also applies to print is not limited to hovering devices");
    assert.deepEqual(actual("f"), [".f:hover is outside @media (hover: hover)"], "a negated query is not a guard");
    assert.deepEqual(actual("h"), [":is(.h):hover is outside @media (hover: hover)"], "a nested :hover rule is read with its parent selector");
    assert.deepEqual(actual("q"), [".p:hover .q is outside @media (hover: hover)"], "an ancestor's hover restyles the element");
    assert.deepEqual(actual("m"), [".l, .m:hover is outside @media (hover: hover)"], "the whole selector list is named; only its :hover part is matched");
    assert.deepEqual(actual("n"), [".n:hover::after is outside @media (hover: hover)"], "a hovered pseudo-element is the element's hover style");
    // Guarded or no hover rule at all.
    for (const id of ["b", "d", "g", "i", "s", "l", "o", "t", "u", "v"]) assert.deepEqual(actual(id), [], `${id} at ${viewport}`);
    assert.deepEqual([styleCheck(rows.b, code, viewport).status, styleCheck(rows.b, code, viewport).checked], ["passed", 1]);
    assert.equal(styleCheck(rows.a, code, viewport).status, "failed");
    const finding = styleFindings(rows.a, code, viewport)[0];
    assert.equal(finding.expected, "every :hover rule that restyles the element inside @media (hover: hover)");
    assert.equal(finding.message, `${viewport}: the :hover style is not limited to devices that hover`);
    assert.match(finding.fix, /^Move every :hover rule that restyles this control into @media \(hover: hover\)/);
    assert.deepEqual(actual("tap-clear"), []);
    assert.deepEqual(actual("tap-zero"), []);
    assert.deepEqual(actual("tap-faint"), ["-webkit-tap-highlight-color is rgba(0, 0, 0, 0.01)"], "any alpha above 0 is a highlight");
    assert.deepEqual(actual("tap-red"), ["-webkit-tap-highlight-color is rgb(255, 0, 0)"]);
    assert.deepEqual(actual("tap-default"), ["-webkit-tap-highlight-color is rgba(0, 0, 0, 0.18)"], "the browser's own highlight is not transparent");
    assert.match(styleFindings(rows["tap-default"], code, viewport)[0].fix, /^Set -webkit-tap-highlight-color: transparent/);
    assert.deepEqual(actual("tap-unasked"), [], "the tap highlight is read only when the probe expects none");
    assert.deepEqual(actual("both"), [".a:hover is outside @media (hover: hover)", "-webkit-tap-highlight-color is rgba(0, 0, 0, 0.18)"], "a hover rule and a tap highlight are two findings");
    assert.deepEqual([styleCheck(rows.gone, code, viewport).status, styleCheck(rows.gone, code, viewport).checked], ["not-applicable", 0]);
    assert.deepEqual(actual("typo"), ["no element matches"]);
  }
  const undeclared = styleCheck(rows.undeclared, code, "1280x800");
  assert.deepEqual([undeclared.status, undeclared.checked], ["not-declared", 0]);
  assert.match(undeclared.hint, /^Declare .*declare\.touch/);
});

test("touch hover: a style sheet with media (hover: hover) guards its rules, and a linked sheet the page cannot read is indeterminate", { skip: tools.skip }, async (t) => {
  // A style sheet from another origin: the page may not read its rules.
  const server = require("node:http").createServer((request, response) => { response.setHeader("content-type", "text/css"); response.end(".remote:hover { color: red; }"); });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const remote = `http://127.0.0.1:${server.address().port}/remote.css`;
  const html = `<!doctype html><html lang="en" style="background:#fff;color:#18181b;font:16px/1.5 sans-serif"><head>
<style media="(hover: hover)">.guarded:hover { color: #b91c1c; }</style><style>.open:hover { color: #b91c1c; }</style>
<link rel="stylesheet" href="${remote}"></head><body><p class="guarded" id="x-guarded">guarded</p><p class="open" id="x-open">open</p></body></html>`;
  const result = await measure(t, "touch-sheets", [
    styleProbe("guarded", "touch", { selector: "#x-guarded" }),
    styleProbe("open", "touch", { selector: "#x-open" }),
  ], { html });
  const rows = styleRows(result);
  for (const viewport of VIEWPORTS) {
    assert.deepEqual(styleFindings(rows.open, "audit.touch-hover", viewport).map((finding) => finding.actual).filter((text) => /:hover/.test(text)), [".open:hover is outside @media (hover: hover)"]);
    assert.deepEqual(styleFindings(rows.guarded, "audit.touch-hover", viewport).map((finding) => finding.actual).filter((text) => /:hover/.test(text)), [], "a sheet whose media is (hover: hover) guards every rule in it");
    const unread = styleFindings(rows.guarded, "audit.touch-hover", viewport).filter((finding) => /cannot be read$/.test(finding.actual));
    assert.deepEqual(unread.map((finding) => finding.actual), [`${remote} cannot be read`], "a sheet the page may not read is listed, not passed over");
    assert.match(unread[0].fix, /^Serve the style sheet from the page's own origin/);
    assert.equal(styleCheck(rows.guarded, "audit.touch-hover", viewport).status, "indeterminate");
  }
});

test("page style checks: the page is left as found, and every declared check reports on the same reading", { skip: tools.skip }, async (t) => {
  const bodyOf = (html) => html.match(/<main>([\s\S]*)<\/main>/)[1];
  const html = stylePage(`${touchCss} h2 { font: 16px/1.5 monospace; } .zone, .g { margin: 0 0 8px; }`, [primaryHtml, grayHtml, wrapHtml, lastHtml, touchHtml].map(bodyOf).join("\n"));
  const probe = { id: "style-all", kind: "audit", viewports: [{ width: 1280, height: 800 }], thresholds: { fonts: ["sans-serif", "monospace"] }, declare: {
    primaryZones: [{ zone: ".zone", primary: ".primary" }],
    neutralSurfaces: [{ selector: ".g", maxChroma: 0.02 }],
    wrapText: [{ selector: "p[id^=w-]", expect: "balance" }],
    headings: [{ selector: "h2[id^=l-]", minLastLineChars: 2 }],
    touch: [{ selector: ".row", expectTapHighlight: "none" }],
  } };
  const { outcome, unchanged } = await readOnce(t, html, probe);
  assert.equal(unchanged, true, "no attribute, class, style or element is added, changed or removed by the five readings");
  for (const code of ["audit.primary-count", "audit.neutral-gray", "audit.text-wrap", "audit.last-line", "audit.touch-hover"]) {
    assert.equal(outcome.checks[code].declared, true, code);
    assert.ok(outcome.checks[code].checked > 0, `${code} measured something`);
    assert.ok(outcome.checks[code].failedCount > 0, `${code} found the violations the page holds`);
  }
});

// Page metadata (audit.page-metadata, audit.share-card): one page per case; the audit reads the head
// and leaves the document as it was.
const HEAD_OK = '<title>Pricing</title><link rel="icon" href="/favicon.svg">';
const SHARE_OK = [
  '<meta name="description" content="Plans and prices.">',
  '<link rel="canonical" href="https://example.com/pricing">',
  '<meta property="og:title" content="Pricing">', '<meta property="og:description" content="Plans and prices.">',
  '<meta property="og:type" content="website">', '<meta property="og:image" content="https://example.com/card.png">',
  '<meta property="og:url" content="https://example.com/pricing">', '<meta name="twitter:card" content="summary_large_image">',
  '<link rel="apple-touch-icon" href="/touch.png">',
].join("");
const headPage = (head) => `<!doctype html><html lang="en" style="background:#fff;color:#18181b;font:16px/1.5 sans-serif"><head>${head}</head><body><main><p>Hello</p></main></body></html>`;
const headProbe = (metadata) => ({ id: "meta", kind: "audit", viewports: [{ width: 1280, height: 800 }], thresholds: { fonts: ["sans-serif"] }, ...(metadata ? { declare: { metadata } } : {}) });
const headRead = async (t, head, metadata) => {
  const { outcome, unchanged } = await readOnce(t, headPage(head), headProbe(metadata));
  assert.ok(unchanged, "reading the head leaves the document as it was");
  return outcome.checks;
};
const messages = (check) => check.failed.map((finding) => finding.message);

test("page metadata: a clean head passes; each head fault fails by its tag", { skip: tools.skip }, async (t) => {
  const clean = await headRead(t, HEAD_OK);
  assert.deepEqual([clean["audit.page-metadata"].failedCount, clean["audit.page-metadata"].checked > 0], [0, true]);
  const cases = [
    ["", ["the page has no title", "the head has no favicon link"]],
    ['<title> </title><link rel="icon" href="/a.svg">', ["the page title is empty"]],
    ['<title>A</title><title>B</title><link rel="icon" href="/a.svg">', ["the page has 2 titles"]],
    [HEAD_OK + '<meta name="description" content="a"><meta name="description" content="b">', ["the head has 2 meta description tags"]],
    [HEAD_OK + '<link rel="canonical" href="https://a.test/"><link rel="canonical" href="https://b.test/">', ["the head has 2 canonical link tags"]],
    [HEAD_OK + '<meta name="robots" content="noindex"><meta name="robots" content="all">', ["the head has 2 meta robots tags"]],
    [HEAD_OK + '<meta name="description" content="a <b>x</b> tag">', ["the meta description holds markup"]],
    [HEAD_OK + '<link rel="canonical" href=" ">', ["the canonical link has no URL"]],
    [HEAD_OK + '<script type="application/ld+json">{"a": 1,}</script>', ["a JSON-LD script is not valid JSON"]],
    ['<title>A</title><link rel="apple-touch-icon" href="/t.png">', ["the head has no favicon link"]],
  ];
  for (const [head, expected] of cases) assert.deepEqual(messages((await headRead(t, head))["audit.page-metadata"]), expected, head);
  const good = await headRead(t, HEAD_OK + '<script type="application/ld+json">{"@type": "WebPage"}</script><link rel="shortcut icon" href="/x.ico">');
  assert.equal(good["audit.page-metadata"].failedCount, 0, "valid JSON-LD and a shortcut icon pass");
});

test("share card: not declared without declare.metadata; a declared page needs every card field, absolute URLs and og:url equal to the canonical", { skip: tools.skip }, async (t) => {
  const undeclared = await headRead(t, HEAD_OK);
  assert.deepEqual([undeclared["audit.share-card"].declared, undeclared["audit.share-card"].checked, undeclared["audit.share-card"].failedCount], [false, 0, 0]);
  const shared = { shareable: true };
  const ok = await headRead(t, HEAD_OK + SHARE_OK, shared);
  assert.deepEqual([ok["audit.share-card"].failedCount, ok["audit.share-card"].checked > 0], [0, true]);
  const bare = await headRead(t, HEAD_OK, shared);
  assert.equal(bare["audit.share-card"].failedCount, 9, "an empty card misses nine fields");
  const without = (tag) => HEAD_OK + SHARE_OK.replace(tag, "");
  assert.deepEqual(messages((await headRead(t, without('<meta property="og:type" content="website">'), shared))["audit.share-card"]), ["a shared page has no og:type"]);
  assert.deepEqual(messages((await headRead(t, without('<meta name="twitter:card" content="summary_large_image">'), shared))["audit.share-card"]), ["a shared page has no twitter:card"]);
  assert.deepEqual(messages((await headRead(t, without('<link rel="apple-touch-icon" href="/touch.png">'), shared))["audit.share-card"]), ["a shared page has no apple-touch-icon link"]);
  const relative = await headRead(t, HEAD_OK + SHARE_OK.replace("https://example.com/card.png", "/card.png"), shared);
  assert.deepEqual(messages(relative["audit.share-card"]), ["the og:image is not an absolute URL"]);
  assert.equal(relative["audit.share-card"].failed[0].actual, '"/card.png"');
  const apart = await headRead(t, HEAD_OK + SHARE_OK.replace('og:url" content="https://example.com/pricing"', 'og:url" content="https://example.com/other"'), shared);
  assert.deepEqual(messages(apart["audit.share-card"]), ["og:url differs from the canonical link"]);
  const badPort = await headRead(t, HEAD_OK + SHARE_OK.replace("https://example.com/card.png", "https://example.com:bad/card.png"), shared);
  assert.deepEqual(messages(badPort["audit.share-card"]), ["the og:image is not an absolute URL"], "a URL that does not parse is not absolute");
  const badPair = await headRead(t, HEAD_OK + SHARE_OK.replace(/https:\/\/example\.com\/pricing/g, "https://example.com:bad/pricing"), shared);
  assert.equal(badPair["audit.share-card"].failedCount, 2, "a canonical and an og:url that match but do not parse both fail");
  const svg = await readOnce(t, headPage('<link rel="icon" href="/a.svg">').replace("<p>Hello</p>", '<svg width="10" height="10"><title>Search</title></svg>'), headProbe());
  assert.deepEqual(messages(svg.outcome.checks["audit.page-metadata"]), ["the page has no title"], "an SVG title cannot stand in for the page title");
  const both = await readOnce(t, headPage(HEAD_OK).replace("<p>Hello</p>", '<svg width="10" height="10"><title>Search</title></svg>'), headProbe());
  assert.equal(both.outcome.checks["audit.page-metadata"].failedCount, 0, "an inline SVG title next to a page title is not a second title");
  const cased = await headRead(t, HEAD_OK + SHARE_OK.replace('og:url" content="https://example.com/pricing"', 'og:url" content="https://EXAMPLE.com/pricing"'), shared);
  assert.equal(cased["audit.share-card"].failedCount, 0, "the same URL with another case of the host is equal");
});

test("declare.metadata: only { shareable: true } is a contract", () => {
  const probe = (metadata) => ({ id: "m", kind: "audit", thresholds: { fonts: ["sans-serif"] }, declare: { metadata } });
  assert.deepEqual(audit.validateAuditProbe(probe({ shareable: true })), []);
  assert.match(audit.validateAuditProbe(probe({ shareable: false })).join("\n"), /\.declare\.metadata\.shareable must be true/);
  assert.match(audit.validateAuditProbe(probe({ shareable: true, extra: 1 })).join("\n"), /unsupported properties: extra/);
  assert.match(audit.validateAuditProbe(probe(true)).join("\n"), /\.declare\.metadata must be/);
});

// Haz's measured rules (H-04 dead zone, H-10 and H-15 boundary contrast, H-14 focus not obscured, H-18 label
// proximity, H-36 cursor, H-06 and H-08 even insets): one page holding each violation beside its fix, read by
// the real page function. Inter is inlined so the font metrics are the same on every machine.
const INTER = `data:font/woff;base64,${fs.readFileSync(FONT).toString("base64")}`;
const hazPage = (css, body, script = "") => `<!doctype html><html lang="en" style="background:#fff;color:#18181b;font:16px/1.5 Inter, sans-serif"><head><style>@font-face { font-family: "Inter"; src: url("${INTER}") format("woff"); font-weight: 100 900; } body { margin: 0; padding: 8px; } ${css}</style></head><body><main>${body}</main>${script ? `<script>${script}</script>` : ""}</body></html>`;
const hazProbe = (declare, thresholds = {}) => ({ id: "haz", kind: "audit", viewports: [{ width: 1280, height: 800 }], thresholds: { fonts: ["Inter"], ...thresholds }, declare });
const items = (check) => [...check.failed, ...check.indeterminate].map((item) => [item.selector, item.actual]);

const hazHtml = hazPage(`
.nav { display: flex; gap: 16px; margin: 0 0 16px; }
.nav a { position: relative; padding: 4px 8px; }
.bridged a + a::before { content: ""; position: absolute; inset-block: 0; inset-inline-end: 100%; inline-size: 16px; }
.col { display: flex; flex-direction: column; gap: 10px; width: 200px; margin: 0 0 16px; }
.col a { position: relative; }
.col.bridged a + a::before { content: ""; position: absolute; inset: auto 0 100% 0; inline-size: auto; block-size: 10px; }
.faint { border: 1px solid #e4e4e7; background: #fff; }
.firm { border: 1px solid #71717a; background: #fff; }
.filled { border: 0; background: #2563eb; color: #fff; }
.side { width: 240px; background: #fafafa; }
.side a { display: block; position: relative; padding: 4px 16px; }
.bar { position: absolute; top: 4px; bottom: 4px; width: 3px; background: #18181b; }
.flush .bar { left: 0; }
.inset .bar { left: 4px; }
.row-wrap { position: relative; width: 300px; margin: 16px 0; }
.row { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; }
.padded { scroll-padding-inline: 40px; }
.row a { flex: none; padding: 4px 8px; white-space: nowrap; }
.arrow { position: absolute; top: 0; bottom: 0; width: 32px; }
.arrow.prev { left: 0; }
.arrow.next { right: 0; }
.near .pair { display: flex; flex-direction: column; gap: 20px; margin: 0 0 4px; }
.apart .pair { display: flex; flex-direction: column; gap: 4px; margin: 0 0 20px; }
.menu-btn { cursor: pointer; }
.chip { display: inline-block; padding: 8px; background: #f4f4f5; }
.even { --py: 8px; display: inline-block; padding: var(--py) calc(var(--py) + (1lh - 1cap) / 2); background: #f4f4f5; }
.even-icon { --py: 8px; display: inline-flex; align-items: start; gap: calc(var(--py) + (1lh - 1cap) / 2); padding: var(--py) calc(var(--py) + (1lh - 1cap) / 2); background: #f4f4f5; }
.even-icon i { display: block; width: 1lh; height: 1lh; margin-inline: calc((1cap - 1lh) / 2); background: #18181b; }
.even-icon b { display: block; width: 1lh; height: 1lh; background: #18181b; }
.turned { transform: scale(1.1); }
`, `
<nav class="nav" id="gappy"><a href="#a">Alpha</a><a href="#b">Beta</a><a href="#c">Gamma</a></nav>
<nav class="nav bridged" id="bridged"><a href="#a">Alpha</a><a href="#b">Beta</a><a href="#c">Gamma</a></nav>
<div class="col" id="col-gappy"><a href="#a">One</a><a href="#b">Two</a></div>
<div class="col bridged" id="col-bridged"><a href="#a">One</a><a href="#b">Two</a></div>
<p><input class="faint" id="faint" aria-label="Faint"> <input class="firm" id="firm" aria-label="Firm"> <input class="filled" id="filled" aria-label="Filled"> <input type="checkbox" id="native" aria-label="Native"></p>
<div class="side flush" id="side-flush"><a href="#x">Active<span class="bar"></span></a></div>
<div class="side inset" id="side-inset"><a href="#x">Active<span class="bar"></span></a></div>
<div class="row-wrap" id="wrap-bare"><div class="row" id="row-bare"><a href="#1">First tab</a><a href="#2">Second tab</a><a href="#3">Third tab</a><a href="#4">Fourth tab</a><a href="#5">Fifth tab</a><a href="#6">Sixth tab</a></div><div class="arrow prev" hidden></div><div class="arrow next"></div></div>
<div class="row-wrap" id="wrap-padded"><div class="row padded" id="row-padded"><a href="#1">First tab</a><a href="#2">Second tab</a><a href="#3">Third tab</a><a href="#4">Fourth tab</a><a href="#5">Fifth tab</a><a href="#6">Sixth tab</a></div><div class="arrow prev" hidden></div><div class="arrow next"></div></div>
<div class="row-wrap" id="wrap-fixed"><div class="row padded" id="row-fixed"><a href="#1">First tab</a><a href="#2">Second tab</a><a href="#3">Third tab</a><a href="#4">Fourth tab</a><a href="#5">Fifth tab</a><a href="#6">Sixth tab</a></div><div class="arrow prev" hidden></div><div class="arrow next"></div></div>
<div class="row-wrap" id="wrap-still"><div class="row" id="row-still"><span>Not a control</span><span>Nor this</span><span>Nor this one</span><span>Nor this one either</span></div></div>
<form class="near" id="near"><div class="pair"><label for="p1">Name</label><input id="p1"></div><div class="pair"><label for="p2">Email</label><input id="p2"></div></form>
<form class="apart" id="apart"><div class="pair"><label for="g1">Name</label><input id="g1"></div><div class="pair"><label for="g2">Email</label><input id="g2"></div></form>
<p><button class="menu-btn" id="menu-btn" aria-haspopup="menu">Menu</button> <a href="#z" id="link">Link</a> <button type="submit" id="submit">Send</button></p>
<p><span class="chip" id="chip">Chip</span> <span class="even" id="even">Even</span> <span class="even-icon" id="even-icon"><i></i>Icon and label</span> <span class="even-icon" id="crooked-icon"><b></b>Crooked</span> <span class="even turned" id="turned">Turned</span> <span class="even" id="empty"> </span></p>
`, `
for (const wrap of document.querySelectorAll(".row-wrap")) {
  const row = wrap.querySelector(".row");
  if (!wrap.querySelector(".prev")) continue;
  const update = () => { wrap.querySelector(".prev").hidden = row.scrollLeft <= 0; wrap.querySelector(".next").hidden = row.scrollLeft >= row.scrollWidth - row.clientWidth - 1; };
  row.addEventListener("scroll", update);
  update();
}
document.getElementById("row-fixed").addEventListener("focusin", (event) => event.target.scrollIntoView({ block: "nearest", inline: "nearest" }));
`);

test("Haz's measured rules: each violation fails by its measurement, each fix passes, and the page is put back", { skip: tools.skip }, async (t) => {
  const probe = hazProbe({
    hoverLists: [{ list: "#gappy", items: "a" }, { list: "#bridged", items: "a" }, { list: "#col-gappy", items: "a" }, { list: "#col-bridged", items: "a" }],
    boundaries: [{ selector: "#faint" }, { selector: "#firm" }, { selector: "#filled" }, { selector: "#native" }, { selector: ".bar", within: ".side" }],
    scrollers: [{ container: "#row-bare", items: "a", covers: ["#wrap-bare .arrow"] }, { container: "#row-padded", items: "a", covers: ["#wrap-padded .arrow"] }, { container: "#row-fixed", items: "a", covers: ["#wrap-fixed .arrow"] }, { container: "#row-still", items: "span", fadePx: 24 }],
    fieldGroups: [{ selector: "#near .pair", label: "label", control: "input" }, { selector: "#apart .pair", label: "label", control: "input" }],
    cursors: [{ selector: "#menu-btn", expect: "default" }, { selector: "#link", expect: "pointer" }, { selector: "#submit", expect: "pointer" }],
    evenBoxes: [{ selector: "#chip" }, { selector: "#even" }, { selector: "#even-icon" }, { selector: "#crooked-icon" }, { selector: "#turned" }, { selector: "#empty" }],
  });
  const { outcome, unchanged } = await readOnce(t, hazHtml, probe);
  assert.equal(unchanged, true, "scroll positions, focus and the arrows the page's own script toggles are as they were");
  const { checks } = outcome;

  const dead = checks["audit.dead-zone"];
  assert.equal(dead.checked, 4);
  assert.deepEqual(items(dead).map(([selector]) => selector), ["#gappy", "#col-gappy"], "a ::before that hands the gap to the next item closes the dead zone, in a row and in a column");
  assert.match(items(dead)[0][1], /^dead zone (3[0-2]) \/ \d+px, the first at \d+(\.\d+)?px$/, "two 16px gaps");
  assert.match(items(dead)[1][1], /^dead zone (9|10|11) \/ \d+px/, "one 10px gap");

  const edge = checks["audit.boundary-contrast"];
  assert.equal(edge.checked, 6);
  assert.deepEqual(items(edge), [
    ["#faint", "border 1.26:1 (#e4e4e7 on #ffffff)"],
    ["#side-flush > a:nth-of-type(1) > span:nth-of-type(1)", "0px from the start edge"],
    ["#native", "not measurable: the browser draws it (appearance: auto)"],
  ], "a faint border fails by its ratio, a firm border and a filled control pass, a native checkbox is not judged, an indicator flush with the edge fails and an inset one passes");

  const focus = checks["audit.focus-obscured"];
  assert.equal(focus.checked, 18, "six items in each of the three rows that scroll; a row that does not scroll is not read");
  const obscured = items(focus).map(([selector]) => selector);
  assert.ok(obscured.length >= 1 && obscured.every((selector) => /^#row-(bare|padded) > a:nth-of-type\(\d\)$/.test(selector)), `only the rows without the focusin scroll fail: ${obscured}`);
  assert.ok(obscured.some((selector) => selector.startsWith("#row-padded")), "scroll-padding alone leaves an item already in view under the arrow");
  assert.ok(items(focus).every(([, actual]) => /^#wrap-(bare|padded) \.arrow covers \d+(\.\d+)?x\d+(\.\d+)?px of it$/.test(actual)));

  assert.deepEqual(items(checks["audit.label-proximity"]), [["#near > div:nth-of-type(2) > label:nth-of-type(1)", "20px to its own control, 4px to #p1"]]);
  assert.equal(checks["audit.label-proximity"].checked, 4);

  assert.deepEqual(items(checks["audit.cursor"]), [["body > main:nth-of-type(1) > p:nth-of-type(2) > button:nth-of-type(1)", "cursor: pointer"], ["#submit", "cursor: default"]].map(([selector, actual]) => [selector.replace("body > main:nth-of-type(1) > p:nth-of-type(2) > button:nth-of-type(1)", "#menu-btn"), actual]));

  const even = checks["audit.even-inset"];
  assert.equal(even.checked, 6);
  const evenItems = items(even);
  assert.deepEqual(evenItems.map(([selector]) => selector), ["#chip", "#crooked-icon", "#turned", "#empty"], "the derived padding passes with and without an icon; an icon without the inline margin does not");
  assert.match(evenItems[0][1], /^8px beside the text, 1[2-5](\.\d+)?px above its capitals$/);
  assert.match(evenItems[1][1], /^1[2-5](\.\d+)?px before the icon, 8px above it$/);
  assert.equal(evenItems[2][1], "not measurable: a transform is set on the box or an ancestor");
  assert.equal(evenItems[3][1], "not measurable: the box has no rendered text");
});

const bars = (id, rows, { more = "", wrap = "" } = {}) => `<svg id="${id}" width="300" height="120" ${more}>${wrap ? `<g ${wrap}>` : ""}${rows.map(([value, height, extra = ""], at) => `<rect x="${at * 40}" y="${120 - height}" width="30" height="${height}" data-value="${value}" fill="#2563eb" ${extra}/>`).join("")}${wrap ? "</g>" : ""}</svg>`;
const dots = (id, rows) => `<svg id="${id}" width="400" height="120">${rows.map(([value, r], at) => `<circle cx="${50 + at * 100}" cy="60" r="${r}" data-value="${value}" fill="#2563eb"/>`).join("")}</svg>`;
const swatches = (id, colors) => `<svg id="${id}" width="400" height="20">${colors.map((color, at) => `<circle cx="${10 + at * 20}" cy="10" r="5" data-series="s${at}" fill="${color}"/>`).join("")}</svg>`;
const lengthChart = (selector, more = {}) => ({ selector, marks: "[data-value]", encoding: "length", axis: "y", value: "data-value", ...more });
const areaChart = (selector, more = {}) => ({ selector, marks: "[data-value]", encoding: "area", value: "data-value", ...more });
const hueChart = (selector) => ({ selector, marks: "circle", encoding: "position", category: "data-series" });

test("chart scale: bars that do not start at 0 and circles sized by radius fail with the cause, honest charts pass", { skip: tools.skip }, async (t) => {
  const html = hazPage(".hbar { height: 12px; background: #2563eb; } .cut { width: 120px; overflow: hidden; } .cut .hbar { white-space: nowrap; } .tile { display: inline-block; background: #2563eb; } .scroller { width: 100px; overflow-x: auto; } .turned { transform: rotate(10deg); }", `
${bars("honest", [[100, 100], [50, 50], [25, 25], [0, 0]])}
${bars("rounded", [[100, 100], [51, 50], [33.3, 34]])}
${bars("signed", [[100, 50], [-60, 30]])}
${bars("broken", [[100, 100], [60, 33.33], [40, 0]])}
${bars("near", [[100, 100], [98, 90], [92, 60]])}
${bars("one-off", [[100, 100], [50, 50], [20, 60]])}
<svg width="0" height="0"><clipPath id="plot"><rect x="0" y="40" width="300" height="80"/></clipPath><clipPath id="round"><circle cx="60" cy="60" r="60"/></clipPath></svg>
${bars("clipped", [[100, 100], [60, 60], [30, 30]], { wrap: 'clip-path="url(#plot)"' })}
${bars("clip-fits", [[80, 80], [40, 40]], { wrap: 'clip-path="url(#plot)"' })}
${bars("clip-round", [[100, 100], [50, 50]], { wrap: 'clip-path="url(#round)"' })}
${bars("overrun", [[200, 200], [50, 50]])}
${bars("scaled", [[100, 100], [50, 50]], { more: 'viewBox="0 0 600 240"' })}
${bars("tilted", [[100, 100], [50, 50]], { wrap: 'transform="rotate(5)"' })}
${bars("unvalued", [["n/a", 100], [50, 50]])}
${bars("single", [[100, 100], [0, 0]])}
<div id="html"><div class="hbar" data-value="200" style="width:200px"></div><div class="hbar" data-value="50" style="width:50px"></div></div>
<div id="torn" class="cut"><div class="hbar" data-value="200" style="width:200px"></div><div class="hbar" data-value="50" style="width:50px"></div></div>
<div id="scrolled" class="scroller"><div class="hbar" data-value="200" style="width:200px"></div><div class="hbar" data-value="50" style="width:50px"></div></div>
<div id="turned-html" class="turned"><div class="hbar" data-value="200" style="width:200px"></div><div class="hbar" data-value="50" style="width:50px"></div></div>
${dots("by-area", [[100, 40], [25, 20], [4, 8]])}
${dots("by-radius", [[100, 40], [25, 10], [50, 20]])}
<div id="tiles"><span class="tile" data-value="100" style="width:100px;height:40px"></span><span class="tile" data-value="50" style="width:40px;height:50px"></span></div>
<svg id="shapes" width="300" height="100"><path d="M0 0H80V40H0Z" data-value="100" fill="#2563eb"/><path d="M100 0H120V80H100Z" data-value="50" fill="#2563eb"/></svg>
<div id="torn-tiles" style="height:50px;overflow:hidden;white-space:nowrap"><span class="tile" data-value="100" style="width:100px;height:100px;vertical-align:top"></span><span class="tile" data-value="25" style="width:50px;height:50px;vertical-align:top"></span></div>
<svg id="torn-dots" width="300" height="60"><circle cx="50" cy="50" r="40" data-value="100" fill="#2563eb"/><circle cx="150" cy="30" r="20" data-value="25" fill="#2563eb"/></svg>
<svg id="same-box" width="300" height="100"><path d="M0 0H100V100H0Z" data-value="50" fill="#2563eb"/><path d="M150 0L250 100H150Z" data-value="50" fill="#2563eb"/></svg>
<svg id="symbols" width="300" height="100"><path d="M0 0L80 80H0Z" data-value="100" fill="#2563eb"/><path d="M0 0L40 40H0Z" transform="translate(150 0)" data-value="25" fill="#2563eb"/></svg>
<svg id="polygons" width="300" height="100"><polygon points="40,0 80,80 0,80" data-value="100" fill="#2563eb"/><polygon points="150,0 170,40 130,40" data-value="50" fill="#2563eb"/></svg>
<div id="painted"><canvas width="100" height="50"></canvas></div>`);
  const { outcome, unchanged } = await readOnce(t, html, hazProbe({ charts: [
    ...["honest", "rounded", "signed", "broken", "near", "one-off", "clipped", "clip-fits", "clip-round", "overrun", "scaled", "tilted", "unvalued", "single"].map((id) => lengthChart(`#${id}`)),
    ...["html", "torn", "scrolled", "turned-html"].map((id) => lengthChart(`#${id}`, { axis: "x" })),
  ] }));
  assert.equal(unchanged, true);
  const scale = outcome.checks["audit.chart-scale"];
  const found = (check) => Object.fromEntries(check.failed.map((item) => [/^#[\w-]+/.exec(item.selector)[0], item.message]));
  const failures = found(scale);
  assert.deepEqual(Object.keys(failures), ["#broken", "#near", "#one-off", "#clipped", "#overrun", "#torn"], "one finding per dishonest chart; zero, negative, rounded, scaled, scrolled and unclipped bars pass");
  assert.match(failures["#broken"], /the axis starts at about 40, not 0$/, "a bar the axis cut to nothing still counts");
  assert.match(failures["#near"], /the axis starts at about 80, not 0$/);
  assert.match(failures["#one-off"], /the mark for 20 is 60px, where the scale of the mark for 100 \(100px\) gives 20px$/);
  assert.match(failures["#clipped"], /1 of 3 bars are cut off$/, "a clip-path that tears the longest bar is measured by what shows");
  assert.match(failures["#overrun"], /1 of 2 bars are cut off$/, "an svg, inline by default, cuts what its viewport does not hold");
  assert.match(failures["#torn"], /1 of 2 bars are cut off$/);
  assert.deepEqual(scale.indeterminate.map((item) => [/^#[\w-]+/.exec(item.selector)[0], item.actual]), [
    ["#clip-round", "not measurable: it is cut by a clip-path that is not one plain rectangle"],
    ["#tilted", "not measurable: it is rotated or skewed"],
    ["#unvalued", 'not measurable: its data-value is "n/a", not a number'],
    ["#single", "not measurable: fewer than two marks have a value other than 0, so there is nothing to compare"],
    ["#turned-html", "not measurable: it is rotated or skewed"],
  ], "what cannot be read is never a pass");

  const areas = (await readOnce(t, html, hazProbe({ charts: ["by-area", "by-radius", "tiles", "shapes", "torn-tiles", "torn-dots", "same-box", "symbols", "polygons", "painted"].map((id) => areaChart(`#${id}`)) }))).outcome.checks["audit.chart-scale"];
  assert.deepEqual(Object.keys(found(areas)), ["#by-radius", "#torn-tiles", "#polygons"], "square-root radii, equal-density tiles and one path shape at two sizes pass");
  assert.match(found(areas)["#torn-tiles"], /; 1 of 2 marks are cut off$/, "a cut tile counts by the area that shows");
  assert.match(found(areas)["#by-radius"], /the side or radius follows the value itself, so the area grows with its square$/);
  assert.deepEqual(areas.indeterminate.map((item) => [/^#[\w-]+/.exec(item.selector)[0], item.actual]), [
    ["#shapes", "not measurable: its marks are different shapes, whose areas a box does not compare"],
    ["#torn-dots", "not measurable: it is cut off, and only a rectangle's remaining area can be read"],
    ["#same-box", "not measurable: its marks are different shapes, whose areas a box does not compare"],
    ["#painted", "not measurable: the chart is drawn on a canvas, whose marks are pixels"],
  ]);
});

test("chart hues: categories told apart by more hues than the maximum fail; shades of one hue, greys and a raised maximum pass", { skip: tools.skip }, async (t) => {
  const seven = ["#dc2626", "#d97706", "#65a30d", "#059669", "#0891b2", "#2563eb", "#c026d3"];
  const html = hazPage("", `${swatches("many", seven)}${swatches("few", seven.slice(0, 6))}${swatches("tail", [...seven.slice(0, 6), "#a1a1aa", "#71717a"])}${swatches("shades", ["#1e3a8a", "#1d4ed8", "#2563eb", "#3b82f6", "#60a5fa", "#93c5fd", "#bfdbfe", "#1e40af"])}${swatches("gradient", ["url(#none)", "#2563eb"])}`);
  const charts = ["many", "few", "tail", "shades", "gradient"].map((id) => hueChart(`#${id}`));
  const { outcome } = await readOnce(t, html, hazProbe({ charts }));
  const hues = outcome.checks["audit.chart-hues"];
  assert.equal(outcome.checks["audit.chart-scale"].declared, false, "a position chart declares no scale to check");
  assert.equal(hues.checked, 5);
  assert.deepEqual(hues.failed.map((item) => [item.selector, item.actual]), [["#many", "7 hues for 7 categories"]]);
  assert.deepEqual(hues.indeterminate.map((item) => item.actual), ["not measurable: the mark has no solid colour"]);
  const raised = (await readOnce(t, html, hazProbe({ charts: charts.slice(0, 1) }, { maxCategoryHues: 7 }))).outcome.checks["audit.chart-hues"];
  assert.equal(raised.failedCount, 0);
});

test("chart hues: a hollow or see-through dot counts by its coloured stroke or border", { skip: tools.skip }, async (t) => {
  const seven = ["#dc2626", "#d97706", "#65a30d", "#059669", "#0891b2", "#2563eb", "#c026d3"];
  const ring = (id, paint) => `<svg id="${id}" width="400" height="20">${seven.map((color, at) => `<circle cx="${10 + at * 20}" cy="10" r="5" data-series="s${at}" ${paint(color)}/>`).join("")}</svg>`;
  const html = hazPage("", `${ring("hollow", (color) => `fill="#fff" stroke="${color}" stroke-width="2"`)}
${ring("clear", (color) => `fill="#000" fill-opacity="0" stroke="${color}"`)}
${ring("edged", (color) => `fill="#2563eb" stroke="${color}"`)}
${ring("unstroked", (color) => `fill="#a1a1aa" stroke="${color}" stroke-width="0"`)}
<div id="html-dots">${seven.map((color, at) => `<i class="dot" data-series="s${at}" style="display:inline-block;width:10px;height:10px;background:#fff;border:2px solid ${color}"></i>`).join("")}</div>`);
  const charts = [...["hollow", "clear", "edged", "unstroked"].map((id) => hueChart(`#${id}`)), { ...hueChart("#html-dots"), marks: ".dot" }];
  const hues = (await readOnce(t, html, hazProbe({ charts }))).outcome.checks["audit.chart-hues"];
  assert.deepEqual(hues.failed.map((item) => [item.selector, item.actual]), [["#hollow", "7 hues for 7 categories"], ["#clear", "7 hues for 7 categories"], ["#html-dots", "7 hues for 7 categories"]]);
  assert.equal(hues.indeterminateCount, 0);
});

test("chart scale: a hidden, moving or cut round chart is not judged", { skip: tools.skip }, async (t) => {
  const moving = (id, timing) => `<svg id="${id}" width="100" height="100"><rect y="0" width="30" height="100" data-value="100"/><rect x="40" y="50" width="30" height="50" data-value="50"><animate attributeName="height" from="0" to="50" ${timing}/></rect></svg>`;
  const html = hazPage(".ball { display: inline-block; border-radius: 50%; background: #2563eb; vertical-align: top; }", `
<div style="height:0;overflow:hidden">${bars("collapsed", [[100, 100], [50, 50]])}</div>
${moving("grows", 'dur="1000s"')}${moving("loops", 'dur="1s" repeatCount="indefinite"')}${moving("waits", 'dur="1000s" begin="indefinite"')}
<div id="cut-balls" style="height:50px;overflow:hidden"><span class="ball" data-value="100" style="width:100px;height:100px"></span><span class="ball" data-value="25" style="width:50px;height:50px"></span></div>
<div id="balls"><span class="ball" data-value="100" style="width:100px;height:100px"></span><span class="ball" data-value="25" style="width:50px;height:50px"></span></div>`);
  const scale = (await readOnce(t, html, hazProbe({ charts: [...["collapsed", "grows", "loops", "waits"].map((id) => lengthChart(`#${id}`)), areaChart("#cut-balls"), areaChart("#balls")] }))).outcome.checks["audit.chart-scale"];
  assert.deepEqual(scale.failed, []);
  assert.deepEqual(scale.indeterminate.map((item) => [/^#[\w-]+/.exec(item.selector)[0], item.actual]), [
    ["#collapsed", "not measurable: all its marks are cut off; open or scroll to the chart before the audit"],
    ["#grows", "not measurable: its marks are still animating"],
    ["#loops", "not measurable: its marks are still animating"],
    ["#cut-balls", "not measurable: it is cut off, and only a rectangle's remaining area can be read"],
  ]);
});

test("chart hues: a hollow dot whose fill has a tint of its own still counts its stroke colours", { skip: tools.skip }, async (t) => {
  const seven = ["#dc2626", "#d97706", "#65a30d", "#059669", "#0891b2", "#2563eb", "#c026d3"];
  const ring = `<svg id="tinted" width="400" height="20">${seven.map((color, at) => `<circle cx="${10 + at * 20}" cy="10" r="5" data-series="s${at}" fill="#0f172a" stroke="${color}" stroke-width="2"/>`).join("")}</svg>`;
  const dot = `<div id="tinted-html">${seven.map((color, at) => `<i class="dot" data-series="s${at}" style="display:inline-block;width:10px;height:10px;background:#0f172a;border:2px solid ${color}"></i>`).join("")}</div>`;
  const hues = (await readOnce(t, hazPage("", ring + dot), hazProbe({ charts: [hueChart("#tinted"), { ...hueChart("#tinted-html"), marks: ".dot" }] }))).outcome.checks["audit.chart-hues"];
  assert.deepEqual(hues.failed.map((item) => [item.selector, item.actual]), [["#tinted", "7 hues for 7 categories"], ["#tinted-html", "7 hues for 7 categories"]]);
});

test("chart scale: a SMIL repeatDur bounds how long a mark keeps moving", { skip: tools.skip }, async (t) => {
  const moving = (id, timing) => `<svg id="${id}" width="100" height="100"><rect y="0" width="30" height="100" data-value="100"/><rect x="40" y="50" width="30" height="50" data-value="50"><animate attributeName="height" from="0" to="50" ${timing}/></rect></svg>`;
  const html = hazPage("", moving("repeats", 'dur="0.001s" repeatDur="1000s"') + moving("clocked", 'dur="0.001s" repeatDur="00:20:00"') + moving("over", 'dur="0.001s" repeatCount="indefinite" repeatDur="2s"'), 'for (const svg of document.querySelectorAll("svg")) svg.setCurrentTime(5)');
  const scale = (await readOnce(t, html, hazProbe({ charts: ["repeats", "clocked", "over"].map((id) => lengthChart(`#${id}`)) }))).outcome.checks["audit.chart-scale"];
  assert.deepEqual(scale.failed, []);
  assert.deepEqual(scale.indeterminate.map((item) => [/^#[\w-]+/.exec(item.selector)[0], item.actual]), [["#repeats", "not measurable: its marks are still animating"], ["#clocked", "not measurable: its marks are still animating"]]);
  assert.equal(scale.checked, 4, "two refused charts and the two bars of the one whose repeatDur has passed");
});

test("chart scale: a minimum bar length is named as one, not as an axis that starts below 0", { skip: tools.skip }, async (t) => {
  const html = hazPage("", bars("floor", [[100, 100], [0.1, 4]]) + bars("floors", [[100, 100], [0.2, 4], [0.1, 4]]) + bars("below", [[100, 100], [40, 50], [10, 25]]));
  const scale = (await readOnce(t, html, hazProbe({ charts: ["floor", "floors", "below"].map((id) => lengthChart(`#${id}`)) }))).outcome.checks["audit.chart-scale"];
  const messages = scale.failed.map((item) => item.message);
  assert.equal(messages.length, 3);
  for (const message of messages.slice(0, 2)) assert.match(message, /is drawn at a minimum length of 4px, where the scale of the mark for 100 \(100px\) gives 0\.[12]px$/);
  assert.match(messages[2], /the axis starts at about -20, not 0$/);
});

test("chart scale: bars that were all drawn without a length are reported, not crashed on", { skip: tools.skip }, async (t) => {
  const html = hazPage("", bars("flat", [[100, 0], [40, 0]]));
  const scale = (await readOnce(t, html, hazProbe({ charts: [lengthChart("#flat")] }))).outcome.checks["audit.chart-scale"];
  assert.equal(scale.failed.length, 1);
  assert.doesNotMatch(scale.failed[0].message, /minimum length/);
});

test("chart scale: 3000 path symbols are compared by area in under 2 seconds", { skip: tools.skip }, async (t) => {
  const circle = (i) => { const r = 1 + (i % 5); return `<path transform="translate(${6 + (i % 150) * 11} ${6 + 11 * Math.floor(i / 150)})" d="M${r},0A${r},${r},0,1,1,${-r},0A${r},${r},0,1,1,${r},0" data-value="${r * r}" fill="#2563eb"/>`; };
  const html = hazPage("", `<svg id="many" width="1700" height="240">${Array.from({ length: 3000 }, (_, i) => circle(i)).join("")}</svg>`);
  const started = Date.now();
  const scale = (await readOnce(t, html, hazProbe({ charts: [areaChart("#many")] }))).outcome.checks["audit.chart-scale"];
  const took = Date.now() - started;
  t.diagnostic(`${took}ms`);
  assert.deepEqual([scale.checked, scale.failedCount, scale.indeterminateCount], [3000, 0, 0]);
  assert.ok(took < (process.env.CI ? 5000 : 2000), `${took}ms`);
});

test("chart declarations that measure nothing are refused before a browser starts", () => {
  const errors = (entry) => audit.validateAuditProbe(hazProbe({ charts: [entry] })).join("\n");
  assert.equal(errors(lengthChart("#a")), "");
  assert.equal(errors(areaChart("#a", { category: "data-series" })), "");
  assert.equal(errors(hueChart("#a")), "");
  assert.match(errors(lengthChart("#a", { axis: "up" })), /charts\[0\]\.axis must be one of x, y/);
  assert.match(errors(areaChart("#a", { axis: "x" })), /axis belongs to encoding length only/);
  assert.match(errors({ selector: "#a", marks: "rect", encoding: "length", axis: "x" }), /is missing value/);
  assert.match(errors({ selector: "#a", marks: "rect", encoding: "position" }), /is missing category/);
  assert.match(errors(lengthChart("#a", { value: "data value" })), /must be an attribute name/);
  assert.match(errors(lengthChart("#a", { encoding: "angle" })), /encoding must be one of length, area, position/);
  assert.match(errors(lengthChart("#a", { ignore: true })), /unsupported properties: ignore/);
  assert.match(audit.validateAuditProbe(hazProbe({ charts: [] })).join("\n"), /declare\.charts must be a list of 1 to 20/);
});

test("type curve: tracking and leading off the declared curves fail at the element's size, on-curve text passes, normal leading is indeterminate", { skip: tools.skip }, async (t) => {
  const scaleModel = require("../skill/tools/scale-model/scale-model.cjs");
  const curve = { a: -0.0223, b: 0.185, c: -0.1745 };
  const lead = { body: { size: 16, ratio: 1.5 }, display: { size: 64, ratio: 1.1 } };
  const on = (size) => `font-size:${size}px;letter-spacing:${scaleModel.tracking(size, curve)}em;line-height:${scaleModel.leading(size, lead)}`;
  const html = hazPage("", `<p id="body" style="${on(16)}">Body copy on the curve</p><h2 id="mid" style="${on(40)}">A mid heading</h2><h1 id="loose" style="font-size:56px;letter-spacing:0;line-height:1.5">Loose display</h1><p id="normal" style="font-size:16px;letter-spacing:${scaleModel.tracking(16, curve)}em;line-height:normal">Normal leading</p>`);
  const probe = hazProbe({ typeCurve: [{ selector: "#body, #mid, #loose, #normal", tracking: curve, leading: lead }] });
  const { outcome, unchanged } = await readOnce(t, html, probe);
  assert.equal(unchanged, true);
  const check = outcome.checks["audit.type-curve"];
  assert.equal(check.checked, 4);
  assert.deepEqual(check.failed.map((item) => [item.selector, item.actual]), [
    ["#loose", "letter-spacing 0em at 56px"],
    ["#loose", "line-height 1.5 at 56px"],
  ], "the page's arithmetic agrees with scale-model on the curve and fails text set off it");
  assert.deepEqual(check.indeterminate.map((item) => [item.selector, item.actual]), [["#normal", "not measurable: line-height is normal, which the font decides"]]);
});

test("contrast cap and text alignment: text above thresholds.contrastMax fails, and alignment can be read from the text", { skip: tools.skip }, async (t) => {
  const html = hazPage(`
.dark { background: #000; padding: 8px; }
.pure { color: #fff; }
.soft { color: #e8e8e8; }
.crumbs { display: flex; gap: 4px; margin: 0; padding: 0; list-style: none; }
.crumbs a { display: block; padding: 4px 8px; }
.pulled a { margin-inline-start: -8px; }
h1 { margin: 0; font-size: 24px; }
`, `
<div class="dark"><p class="pure">Pure white on black</p><p class="soft">Off-white on black</p></div>
<header id="pulled-head"><ul class="crumbs pulled"><li><a href="#h">Home</a></li><li><a href="#d">Docs</a></li></ul><h1>Pulled</h1></header>
<header id="padded-head"><ul class="crumbs"><li><a href="#h">Home</a></li><li><a href="#d">Docs</a></li></ul><h1>Padded</h1></header>
`);
  const probe = hazProbe({ alignGroups: [{ selector: "#pulled-head", items: ".crumbs li:first-child a, h1", edge: "start", measure: "text" }, { selector: "#padded-head", items: ".crumbs li:first-child a, h1", edge: "start", measure: "text" }, { selector: "#pulled-head", items: ".crumbs li:first-child a, h1", edge: "start" }] }, { contrastMax: 18 });
  const { outcome } = await readOnce(t, html, probe);
  const capped = outcome.checks["audit.text-contrast"].failed.filter((item) => /cap/.test(item.message));
  assert.deepEqual(capped.map((item) => [item.selector, item.expected, item.actual]), [["body > main:nth-of-type(1) > div:nth-of-type(1) > p:nth-of-type(1)", "at most 18:1", "21:1 (#ffffff on #000000)"]], "off-white stays under the cap");
  const aligned = outcome.checks["audit.layout-alignment"].failed.map((item) => [item.expected.replace(/ of .*/, ""), item.actual]);
  assert.deepEqual(aligned, [["its text's start edge within 1px", "8px off"], ["its start edge within 1px", "8px off"]], "the hover box pulled out by its padding keeps its text on the heading's edge; padding without the pull moves the text; the box edge differs where the text agrees");
});

test("view transition names: two visible elements sharing a name fail, a unique name passes and a page without one is not applicable", { skip: tools.skip }, async (t) => {
  const probe = { id: "transition-names", kind: "audit", thresholds: { fonts: ["sans-serif"] } };
  // The names come from a stylesheet, not from inline attributes, and a hidden element with the
  // same name does not take part in the transition.
  const result = await measure(t, "view-transition-duplicate", [probe]);
  const found = findingsOf(result, "audit.view-transition-names");
  assert.deepEqual(found.map((finding) => [finding.selector, finding.actual]), [
    ["#first, #second", "2 visible elements use view-transition-name card"],
  ]);
  assert.match(found[0].fix, /view-transition-name/);
  assert.equal(statusAt(result, "audit.view-transition-names"), "failed");

  const unique = await measure(t, "view-transition-unique", [probe]);
  assert.deepEqual(findingsOf(unique, "audit.view-transition-names"), []);
  assert.equal(statusAt(unique, "audit.view-transition-names"), "passed");
  const rootCollision = await measure(t, "transition-name-root", [probe], { html: page("html { view-transition-name: page; } #root-collision { view-transition-name: page; }", '<div id="root-collision">Root collision</div>') });
  assert.deepEqual(findingsOf(rootCollision, "audit.view-transition-names").map((finding) => finding.selector), ["html, #root-collision"]);
  assert.equal(statusAt(rootCollision, "audit.view-transition-names"), "failed");

  const none = await measure(t, "view-transition-none", [{ id: "transition-names-none", kind: "audit", thresholds: { fonts: ["sans-serif"] } }]);
  assert.deepEqual(findingsOf(none, "audit.view-transition-names"), []);
  assert.equal(statusAt(none, "audit.view-transition-names"), "not-applicable");
  const coverage = none.probes[0].coverage[0].checks.find((check) => check.code === "audit.view-transition-names");
  assert.equal(coverage.checked, 0);
});

test("error references check the active failure without exposing input or mistaking hidden help for an error", { skip: tools.skip }, async (t) => {
  const code = "audit.error-reference";
  const inspect = (name, body) => measure(t, name, [{ id: "errors", kind: "audit", thresholds: { fonts: ["sans-serif"] } }], {
    html: page("input:not([hidden]){display:block;width:180px;height:36px;margin-bottom:12px;font:inherit}", body),
  });
  const broken = await inspect("broken-errors", `
    <input id="price" aria-invalid="true" value="private-draft" aria-errormessage="gone">
    <input id="qty" aria-invalid="true" aria-errormessage="dup">
    <span id="dup">One</span><span id="dup">Two</span>
    <input id="when" aria-invalid="true" aria-errormessage="collapsed">
    <div id="collapsed" hidden>Not visible yet</div>
    <input id="name" aria-invalid="true" aria-describedby="help typo">
    <span id="help" hidden>May be hidden</span>
    <input id="self" aria-invalid="true" aria-errormessage="self">`);
  const found = findingsOf(broken, code);
  assert.equal(statusAt(broken, code), "failed");
  assert.deepEqual(found.map(({ selector, actual }) => [selector, actual]), [
    ["#price", "aria-errormessage gone: missing target"],
    ["#qty", "aria-errormessage dup: duplicate target ID"],
    ["#when", "aria-errormessage collapsed: hidden error target"],
    ["#name", "aria-describedby typo: missing target"],
    ["#self", "aria-errormessage self: self-reference"],
  ]);
  assert.doesNotMatch(JSON.stringify(found), /private-draft/);
  assert.match(found[0].fix, /unique element/);
  const fixed = await inspect("resolved-errors", `
    <input id="price" aria-invalid="true" aria-errormessage=":r2:" aria-describedby="hint unit">
    <span id=":r2:">Use a positive price</span><span id="hint" hidden>Decimal</span><span id="unit">USD</span>`);
  assert.equal(statusAt(fixed, code), "passed");
  assert.equal(fixed.probes[0].coverage[0].checks.find(check => check.code === code).checked, 3);
  const idle = await inspect("idle-errors", `
    <input aria-invalid="false" aria-errormessage="not-mounted">
    <input aria-invalid="true" aria-errormessage="not-rendered" hidden>
    <input aria-invalid="true">`);
  assert.equal(statusAt(idle, code), "not-applicable");
});

test("active dialog isolates its contents from inert background text, controls and ancestor clips", { skip: tools.skip }, async (t) => {
  const style = `
    html { overflow: hidden }
    #outside { position: absolute; top: 1100px }
    #host { overflow: hidden; width: 1px; height: 1px }
    dialog { background: white; padding: 24px }
    button { outline: none; font: inherit; padding: 10px }
    #inside { width: 48px; white-space: nowrap; overflow: hidden }
    #query:focus-visible { outline: 2px solid #1d4ed8; outline-offset: 2px }`;
  const body = `
    <button id="background">Behind</button><p id="outside">Off screen</p>
    <div id="host" inert>
      <dialog id="search">
        <input id="query" autofocus><button id="missing">Search</button>
        <div inert><button id="disabled">Temporarily disabled</button></div>
        <div id="inside">Really clipped words</div>
      </dialog>
    </div>`;
  const result = await measure(t, "active-dialog", [reviewProbe], { html: page(style, body + '<script>document.getElementById("search").showModal()</script>') });
  const selectors = code => findingsOf(result, code).map(finding => finding.selector);
  assert.deepEqual(selectors("audit.content-clipping"), ["#inside"]);
  assert.deepEqual(selectors("audit.state-contrast"), ["#missing"]);
  const check = result.probes[0].coverage[0].checks.find(item => item.code === "audit.state-contrast");
  assert.deepEqual(check.notMeasured.map(item => item.selector), ["#query"]);
  assert.match(check.notMeasured[0].actual, /already focused/);
  const ordinary = await measure(t, "ordinary-dialog", [reviewProbe], {
    html: page(style, '<dialog open aria-modal="true">Notice</dialog><button id="background">Behind</button><p id="outside">Off screen</p>'),
  });
  assert.ok(findingsOf(ordinary, "audit.state-contrast").some(item => item.selector === "#background"));
  assert.ok(findingsOf(ordinary, "audit.content-clipping").some(item => item.selector === "#outside"));
});

test("the active dialog receives the state pass even when it precedes the blocked dialog", { skip: tools.skip }, async (t) => {
  const html = page(`
    button { font: inherit; padding: 12px; outline: none }
    #ok:focus-visible { outline: 2px solid #1d4ed8 }
    body:has(#blocked:focus-visible) #ok { outline: none }
    body:has(#blocked:hover) #ok { color: #fff; background: #fff }`, `
    <dialog id="front"><input autofocus><button id="ok">Keep</button></dialog>
    <dialog id="back"><button id="blocked">Behind</button></dialog>
    <script>
      document.getElementById("back").showModal();
      document.getElementById("front").showModal();
    </script>`);
  const result = await measure(t, "stacked-modals", [reviewProbe], { html });
  assert.deepEqual(findingsOf(result, "audit.state-contrast"), []);
  assert.equal(statusAt(result, "audit.state-contrast"), "passed");
});

test("already focused inputs still fail for absent and faint indicators without running blur handlers", { skip: tools.skip }, async (t) => {
  const inspect = async (name, indicator) => {
    const result = await measure(t, name, [reviewProbe], {
      html: page(`#field { outline:none } #field:focus-visible { ${indicator} }`, '<input autofocus id="field" onblur="this.remove()">'),
    });
    return { check: result.probes[0].coverage[0].checks.find(item => item.code === "audit.state-contrast"), actual: findingsOf(result, "audit.state-contrast")[0]?.actual };
  };
  const bare = await inspect("focused-bare", "box-shadow: 0 3px 6px #222");
  assert.match(bare.actual, /no outline/);
  const faint = await inspect("focused-faint", "outline: 2px solid #e4e4e7");
  assert.match(faint.actual, /outline 1\.26:1/);
  const { check: ring } = await inspect("focused-shadow", "box-shadow: 0 0 0 3px #1e3a8a");
  assert.equal(ring.status, "passed");
  assert.equal(ring.notMeasured[0].selector, "#field");
  assert.match(ring.notMeasured[0].actual, /already focused/);
});

test("clipped paint does not obscure adjacent text while the visible part still counts", { skip: tools.skip }, async (t) => {
  const style = `
    section { position: relative; height: 60px }
    .window { width: 72px; height: 42px; overflow: hidden }
    .paint { width: 300px; height: 36px; background: #ffe600 }
    span { position: absolute; left: 115px; top: 4px }
    #covered { left: 8px }`;
  const result = await measure(t, "clipped-paint", [reviewProbe], { html: page(style, `
    <section><div class="window"><div class="paint"></div></div><span id="clear">Clear text</span></section>
    <section><div class="window"><div class="paint"></div></div><span id="covered">Overlapping text</span></section>`) });
  assert.deepEqual(findingsOf(result, "audit.text-contrast").map(item => item.selector), ["#covered"]);
});

const skeletonRows = hazPage(`
.s { margin: 0 0 8px; padding: 0; font: inherit; }
.tall { height: 48px; }
.tall.is-loading { height: 8px; }
.same { height: 48px; }
.same.is-loading { background: #e4e4e7; color: transparent; }
.near { height: 48px; }
.near.is-loading { height: 45px; }
.big { height: 200px; }
.big.is-loading { height: 191px; }
.bigger { height: 200px; }
.bigger.is-loading { height: 180px; }
.jump { height: 48px; }
.jump.is-loading { margin-top: 20px; }
.attr { height: 48px; }
.attr[data-state="loading"] { height: 24px; }
.turned { height: 48px; }
.turned.is-loading { transform: scale(0.5); }
.rest-loading { height: 8px; }
.rest-loading.is-ready { height: 48px; }
`, `
<div class="s tall" id="tall">Rows</div><div class="s same" id="same">Rows</div><div class="s near" id="near">Rows</div>
<div class="s big" id="big">Rows</div><div class="s bigger" id="bigger">Rows</div><div class="s jump" id="jump">Rows</div>
<div class="s attr" id="attr">Rows</div><div class="s turned" id="turned">Rows</div><div class="s rest-loading" id="rest-loading">Rows</div>
`);

test("skeleton match: a loading box that differs in height or moves fails by both boxes, a matching one passes and the page is put back", { skip: tools.skip }, async (t) => {
  const loading = (selector) => ({ selector, loading: { classes: ["is-loading"] } });
  const probe = hazProbe({
    skeletons: [loading("#tall"), loading("#same"), loading("#near"), loading("#big"), loading("#bigger"), loading("#jump"), { selector: "#attr", loading: { attributes: { "data-state": "loading" } } }, loading("#turned"), loading("#nope"), { selector: "#rest-loading", loaded: { classes: ["is-ready"] }, loading: { attributes: { "data-loading": "" } } }],
  });
  const { outcome, unchanged } = await readOnce(t, skeletonRows, probe);
  assert.equal(unchanged, true, "every class and attribute the check set is put back");
  const check = outcome.checks["audit.skeleton-match"];
  assert.equal(check.checked, 9, "nine elements are rendered; the selector that matches nothing is a failure, not a count");
  const found = check.failed.map((item) => [item.selector, item.actual]);
  assert.deepEqual(found.map(([selector]) => selector), ["#tall", "#bigger", "#jump", "#attr", "#nope", "#rest-loading"]);
  assert.match(found[0][1], /^loading \d+(\.\d+)?x8 at [\d.]+,[\d.]+, loaded \d+(\.\d+)?x48 at [\d.]+,[\d.]+: height 8px against 48px, 40px apart$/);
  assert.equal(check.failed[0].expected, "the loading box within 4px of the loaded height (48px) and 1px of its top-left corner");
  assert.match(found[1][1], /height 180px against 200px, 20px apart/, "5% of 200px is 10px: 9px passes, 20px fails");
  assert.match(found[2][1], /: top-left [\d.]+,[\d.]+ against [\d.]+,[\d.]+$/, "a box that moves down fails");
  assert.match(found[3][1], /height 24px against 48px/, "an attribute state works like a class state");
  assert.equal(found[4][1], "no element matches");
  assert.ok(check.failed.every((item) => /^(Make the skeleton occupy the loaded content's box|Correct the selector)/.test(item.fix)));
  assert.match(found[5][1], /^loading [\d.]+x8 at .*, loaded [\d.]+x48 at /, "a page that rests in its loading state declares the loaded state");
  assert.deepEqual(check.indeterminate.map((item) => item.selector), ["#turned"]);
  assert.match(check.indeterminate[0].actual, /^transform matrix\(.*\) in loading$/);
  assert.equal(check.failedCount, 6);
});

test("skeleton match: with a loaded state declared, the two declared states are compared; a clean skeleton passes", { skip: tools.skip }, async (t) => {
  const probe = hazProbe({ skeletons: [{ selector: "#same", loading: { classes: ["is-loading"] } }, { selector: "#near", loading: { classes: ["is-loading"] } }, { selector: "#big", loading: { classes: ["is-loading"] } }] });
  const { outcome } = await readOnce(t, skeletonRows, probe);
  const check = outcome.checks["audit.skeleton-match"];
  assert.deepEqual([check.checked, check.failedCount, check.indeterminateCount], [3, 0, 0], "3px of 48px and 9px of 200px are inside max(4px, 5%)");
  const absent = await readOnce(t, skeletonRows, hazProbe({}));
  assert.equal(absent.outcome.checks["audit.skeleton-match"].declared, false);
});

const keyboardProbe = (id, keyboard) => ({ id, kind: "audit", viewports: [{ width: 1280, height: 800 }], thresholds: { fonts: ["sans-serif"] }, declare: { keyboard } });
const keyboardPage = (style, body) => page(`a, button { font: inherit; } a:focus-visible, button:focus-visible, input:focus-visible { outline: 2px solid #1d4ed8; outline-offset: 2px; } ${style}`, body);

test("keyboard walk: every control is reached in reading order with a visible indicator, and a keyboard trap, a hidden ring, a reordered row and an unreachable control each fail", { skip: tools.skip }, async (t) => {
  const code = "audit.keyboard-walk";
  const good = await measure(t, "keyboard-good", [keyboardProbe("good", true)], { html: keyboardPage(".row { display: flex; gap: 16px } a[tabindex='-1'] { color: #555 }", `
    <nav class="row"><a href="#a">One</a><a href="#b">Two</a><a href="#c">Three</a></nav>
    <p><button type="button">Act</button> <button type="button" disabled>Off</button> <a href="#skip" tabindex="-1">Not a stop</a></p>
    <details><summary>More</summary><a href="#in">Inside</a></details>
    <form><input aria-label="Name"><input type="radio" name="r" aria-label="R1"><input type="radio" name="r" aria-label="R2" checked><select aria-label="S"><option>x</option></select><textarea aria-label="T"></textarea></form>
    <div id="editable" contenteditable="true">Edit</div><span tabindex="0" id="custom">Custom</span>`) });
  assert.deepEqual(findingsOf(good, code), [], JSON.stringify(findingsOf(good, code)));
  const entry = good.probes[0].coverage[0].checks.find((check) => check.code === code);
  assert.equal(entry.status, "passed");
  assert.equal(entry.checked, 11, "three links, a button, a summary, a field, the checked radio of its group, a select, a textarea, an editable block and a custom stop; a disabled button, tabindex -1, and the link inside a closed details are not stops");

  const hidden = await measure(t, "keyboard-hidden", [keyboardProbe("hidden", { within: "main" })], { html: keyboardPage("#bare:focus-visible, .x:focus-visible { outline: none }", `
    <a href="#outside" class="x">Outside the scope</a>
    <main><button type="button" id="bare">No ring</button><button type="button" id="ring">Ring</button></main>`) });
  assert.deepEqual(findingsOf(hidden, code).map((item) => [item.selector, item.actual]), [["#bare", "its style does not change when it receives focus"]], "only the declared region is judged");

  const order = await measure(t, "keyboard-order", [keyboardProbe("order", true)], { html: keyboardPage(".flip { display: flex; flex-direction: row-reverse; justify-content: flex-end; gap: 16px }", `
    <a href="#top">Top</a><div class="flip"><a href="#f1" id="f1">First in markup</a><a href="#f2" id="f2">Second in markup</a></div>`) });
  const out = findingsOf(order, code);
  assert.deepEqual(out.map((item) => [item.selector, item.related]), [["#f2", "#f1"]], "the row-reverse row shows the second link first: focus moves from the right link to the left one");
  assert.match(out[0].actual, /^#f2 \([\d.]+,[\d.]+\) receives focus after #f1 \([\d.]+,[\d.]+\) but sits before it in its row$/);
  assert.match(out[0].fix, /^Make the DOM order match the reading order/);

  const stuck = await measure(t, "keyboard-stuck", [keyboardProbe("stuck", true)], { html: keyboardPage("", `<a href="#first">First</a><input id="stuck" aria-label="Stuck" onkeydown="if (event.key === 'Tab') event.preventDefault()"><a href="#after">After</a>`) });
  const trap = findingsOf(stuck, code);
  assert.deepEqual(trap.map((item) => [item.selector, item.actual]), [["#stuck", "Tab pressed on #stuck leaves focus on it"]]);
  const check = stuck.probes[0].coverage[0].checks.find((item) => item.code === code);
  assert.deepEqual(check.notMeasured.map((item) => item.selector), ["body > a:nth-of-type(2)"], "what lies behind the trap is listed, not failed");

  const cycle = await measure(t, "keyboard-cycle", [keyboardProbe("cycle", true)], { html: keyboardPage("", `<a href="#first">First</a><button id="a" type="button">A</button><button id="b" type="button" onkeydown="if (event.key === 'Tab') { event.preventDefault(); document.getElementById('a').focus(); }">B</button><a href="#after">After</a>`) });
  assert.deepEqual(findingsOf(cycle, code).map((item) => [item.selector, item.actual]), [["#a", "Tab cycles among 2 elements (#a, #b) and never leaves them"]]);

  const skipped = await measure(t, "keyboard-skipped", [keyboardProbe("skipped", true)], { html: keyboardPage("", `<button id="redirect" type="button" onfocus="document.getElementById('next').focus()">Redirects</button><button id="next" type="button">Next</button>`) });
  assert.deepEqual(findingsOf(skipped, code).map((item) => [item.selector, item.actual]), [["#redirect", "never received focus in 1 Tab press"]]);

  const missing = await measure(t, "keyboard-missing", [keyboardProbe("missing", { within: "#nope" })], { html: keyboardPage("", "<button>x</button>") });
  assert.deepEqual(findingsOf(missing, code).map((item) => [item.selector, item.actual]), [["#nope", "no element matches"]]);
  for (const result of [hidden, order, stuck, cycle, skipped, missing]) assert.equal(statusAt(result, code), "failed");
});

test("keyboard walk: a long page stops at 80 presses and lists what it did not reach; focus, scroll and the document are put back", { skip: tools.skip }, async (t) => {
  const code = "audit.keyboard-walk";
  const links = Array.from({ length: 90 }, (_, at) => `<a href="#l${at}" id="l${at}">Link ${at}</a>`).join("<br>");
  const long = await measure(t, "keyboard-long", [keyboardProbe("long", true)], { html: keyboardPage("", links) });
  assert.deepEqual(findingsOf(long, code), []);
  const check = long.probes[0].coverage[0].checks.find((item) => item.code === code);
  assert.equal(check.status, "passed");
  assert.equal(check.notMeasured.length, 10);
  assert.match(check.notMeasured[0].actual, /^not reached in 80 Tab presses/);
});

test("keyboard walk: Tab moving through the controls of an iframe is one stop on it, and a radio group's stop is chosen across the group before the scope applies", { skip: tools.skip }, async (t) => {
  const code = "audit.keyboard-walk";
  const framed = await measure(t, "keyboard-iframe", [keyboardProbe("iframe", true)], { html: keyboardPage("", `
    <a href="#first" id="first">First</a>
    <iframe title="Frame" srcdoc="<button>One</button><button>Two</button><button>Three</button>"></iframe>
    <button type="button" id="after">After</button>`) });
  assert.deepEqual(findingsOf(framed, code), [], JSON.stringify(findingsOf(framed, code)));
  const frameCheck = framed.probes[0].coverage[0].checks.find((item) => item.code === code);
  assert.deepEqual([frameCheck.status, frameCheck.checked, frameCheck.notMeasured], ["passed", 2, undefined], "the controls after the iframe are reached and judged");

  const radios = await measure(t, "keyboard-radio-scope", [keyboardProbe("radio-scope", { within: "#part" })], { html: keyboardPage("", `
    <form><input type="radio" name="r" aria-label="Outside" checked>
    <div id="part"><input type="radio" name="r" aria-label="In one"><input type="radio" name="r" aria-label="In two"><button type="button" id="act">Act</button></div></form>`) });
  assert.deepEqual(findingsOf(radios, code), [], JSON.stringify(findingsOf(radios, code)));
  const radioCheck = radios.probes[0].coverage[0].checks.find((item) => item.code === code);
  assert.deepEqual([radioCheck.status, radioCheck.checked], ["passed", 1], "Tab stops on the checked radio outside the region and skips its unchecked members inside it");
});

const a11yProbe = (id, declare) => ({ id, kind: "audit", viewports: [{ width: 1280, height: 800 }], thresholds: { fonts: ["sans-serif"] }, declare });
const treeCheck = (result, code) => result.probes[0].coverage[0].checks.find((check) => check.code === code);

test("accessible name: a control a screen reader reaches needs a name; text, aria-label, a label and a title pass, and an empty one fails in its declared scope", { skip: tools.skip }, async (t) => {
  const code = "audit.accessible-name";
  const body = `<nav><button id="icon" type="button"><svg width="16" height="16"></svg></button><a id="bare" href="#x"></a></nav>
    <main><button id="text" type="button">Save</button><button id="aria" type="button" aria-label="Close"></button><a href="#y" aria-labelledby="cap">&#9733;</a><span id="cap" hidden>Favourite</span>
    <label>Email <input id="field"></label><input id="orphan"><input type="checkbox" id="box"><div role="switch" aria-checked="false" id="sw" tabindex="0"></div><button id="hid" aria-hidden="true"></button></main>`;
  const whole = await measure(t, "name-page", [a11yProbe("name", { a11yTree: true })], { html: page("", body) });
  assert.deepEqual(findingsOf(whole, code).map((item) => item.selector), ["#icon", "#bare", "#orphan", "#box", "#sw"]);
  assert.equal(findingsOf(whole, code)[0].actual, "the button has an empty accessible name");
  assert.match(findingsOf(whole, code)[0].fix, /^Give the control an accessible name/);
  assert.equal(treeCheck(whole, code).checked, 9, "the aria-hidden button is not in the tree");
  assert.equal(statusAt(whole, code), "failed");
  const within = await measure(t, "name-within", [a11yProbe("name", { a11yTree: { within: "main" } })], { html: page("", body) });
  assert.deepEqual(findingsOf(within, code).map((item) => item.selector), ["#orphan", "#box", "#sw"], "the navigation is outside the declared region");
  const fixed = await measure(t, "name-fixed", [a11yProbe("name", { a11yTree: true })], { html: page("", `<button type="button" aria-label="Close"></button><a href="#a">Home</a><input aria-label="Name"><div role="tab" tabindex="0" aria-selected="true">One</div>`) });
  assert.deepEqual(findingsOf(fixed, code), []);
  assert.equal(statusAt(fixed, code), "passed");
  const missing = await measure(t, "name-missing", [a11yProbe("name", { a11yTree: { within: "#nope" } })], { html: page("", "<button>x</button>") });
  assert.deepEqual(findingsOf(missing, code).map((item) => [item.selector, item.actual]), [["#nope", "no element matches"]]);
  assert.deepEqual(findingsOf(missing, "audit.role-match").map((item) => item.selector), ["#nope"]);
  const absent = await measure(t, "name-absent", [a11yProbe("name", { stateRooms: [{ selector: "button", states: [{ name: "a" }, { name: "b", classes: ["on"] }] }] })], { html: page("", '<button type="button"></button>') });
  assert.equal(statusAt(absent, code), "not-declared");
  assert.deepEqual([statusAt(absent, "audit.role-match"), statusAt(absent, "audit.state-announced")], ["not-declared", "not-declared"]);
});

test("role match: an element that acts like a control needs the role of one; a native control, a labelled scroller, a wrapped card and a managed widget pass", { skip: tools.skip }, async (t) => {
  const code = "audit.role-match";
  const body = `<div id="click" style="cursor:pointer" onclick="void 0">Open</div>
    <span id="tab0" tabindex="0">Focusable text</span><div id="ptr" style="cursor:pointer">Pointer only</div>
    <div id="notfocus" role="button">Looks like a button</div><div id="exp" aria-expanded="false">Section</div><nav id="nav" aria-label="Main" aria-expanded="true"><a href="#a">A</a></nav>
    <div id="chk" role="checkbox" aria-checked="false" tabindex="0" aria-label="C"></div><div id="sel" aria-selected="true">Row</div>
    <div role="menu" aria-label="Unfocusable" aria-activedescendant="lost"><div id="lost" role="menuitem">Lost</div></div>
    <div id="listener">Listener</div><script>document.getElementById("listener").addEventListener("click", () => {});</script>`;
  const bad = await measure(t, "role-bad", [a11yProbe("role", { a11yTree: true })], { html: page("", body) });
  const found = findingsOf(bad, code).map((item) => [item.selector, item.actual]);
  assert.deepEqual(found.map(([selector]) => selector), ["#click", "#tab0", "#ptr", "#notfocus", "#exp", "#nav", "#sel", "#listener", "#lost"], "aria-activedescendant on a container that cannot take focus exempts nothing");
  assert.equal(found[0][1], "a <div> with a click handler and cursor: pointer has the role generic");
  assert.equal(found[1][1], 'a <span> with tabindex="0" has the role generic');
  assert.equal(found[2][1], "a <div> with cursor: pointer has the role generic");
  assert.equal(found[3][1], "role=button on a <div> that is not focusable");
  assert.equal(found[4][1], "aria-expanded on a <div> with the role generic");
  assert.equal(found[5][1], "aria-expanded on a <nav> with the role navigation");
  assert.equal(found[6][1], "aria-selected on a <div> with the role generic");
  assert.equal(found[7][1], "a <div> with a click handler has the role generic", "a listener added by script is found through the protocol");
  assert.equal(found[8][1], "role=menuitem on a <div> that is not focusable");
  assert.match(findingsOf(bad, code)[0].fix, /^Make the element a native control/);
  assert.match(findingsOf(bad, code)[3].fix, /^Make the element reachable with the keyboard/);
  assert.match(findingsOf(bad, code)[4].fix, /^Put the ARIA state on an element whose role supports it/);
  assert.equal(statusAt(bad, code), "failed");

  const good = await measure(t, "role-good", [a11yProbe("role", { a11yTree: true })], { html: page(".scroll { height: 40px; overflow: auto } .card { cursor: pointer }", `
    <button type="button" aria-expanded="false" aria-controls="p">Details</button><div id="p" hidden>x</div>
    <a href="#a" style="cursor:pointer"><span style="cursor:pointer">Link text</span></a>
    <div class="scroll" tabindex="0" aria-label="Log"><p>1</p><p>2</p><p>3</p><p>4</p><p>5</p></div>
    <div class="card" onclick="void 0"><a href="#c">Open the card</a></div>
    <div role="tablist"><div role="tab" tabindex="0" aria-selected="true">One</div><div role="tab" tabindex="-1" aria-selected="false">Two</div></div>
    <div role="button" aria-disabled="true">Off</div><button type="button" disabled style="cursor:pointer">Off</button>
    <input type="checkbox" aria-label="Opt" aria-checked="false"><div role="switch" tabindex="0" aria-checked="true" aria-label="S"></div>
    <details><summary>More</summary>text</details>
    <div role="menu" tabindex="0" aria-label="Edit" aria-activedescendant="copy"><div id="copy" role="menuitem">Copy</div><div role="menuitem">Paste</div><div role="group" aria-label="View"><div role="menuitemcheckbox" aria-checked="false">Wrap</div></div></div>
    <ul role="menu" tabindex="-1" aria-label="Actions" aria-activedescendant=""><li role="menuitem">Cut</li></ul>
    <div role="tablist" tabindex="0" aria-label="Panes" aria-activedescendant="pane"><div id="pane" role="tab" aria-selected="true">Pane</div></div>`) });
  assert.deepEqual(findingsOf(good, code), [], JSON.stringify(findingsOf(good, code)));
  assert.equal(statusAt(good, code), "passed");
  assert.ok(treeCheck(good, code).checked >= 8);
});

test("state announced: the tree shows each declared state change and a message lands in a live region; a missing state, a wrong state and a plain message fail", { skip: tools.skip }, async (t) => {
  const code = "audit.state-announced";
  const states = (attribute, value) => [{ name: "rest" }, { name: "changed", attributes: { [attribute]: value } }];
  const body = `<button id="menu" type="button" aria-expanded="false">Menu</button>
    <button id="toggle" type="button" aria-pressed="false">Mute</button>
    <div id="box" role="checkbox" tabindex="0" aria-checked="false" aria-label="Agree">Agree</div>
    <div role="tablist"><div id="tab" role="tab" tabindex="0" aria-selected="false">One</div></div>
    <section id="load" role="region" aria-label="Feed">Feed</section>
    <button id="save" type="button">Save</button>
    <div id="live" role="status"></div><div aria-live="polite" id="wrap"><p id="inside">Updated</p></div>
    <div id="shell">Shell<div id="toast" role="status">Saved</div></div><div id="plain">Plain</div><div id="late" hidden>Late</div>
    <ul id="host"><li>x</li></ul>
    <div id="muted" role="status" aria-live="off">Muted</div><div role="status"><div aria-live="off"><p id="hushed">Hushed</p></div></div>
    <div aria-live="off"><div aria-live="polite"><p id="spoken">Spoken</p></div></div><div id="urgent" role="alert" aria-live="polite">Urgent</div>`;
  const ok = [
    { selector: "#menu", states: states("aria-expanded", "true"), expect: { expanded: true } },
    { selector: "#toggle", states: states("aria-pressed", "mixed"), expect: { pressed: "mixed" } },
    { selector: "#box", states: states("aria-checked", "true"), expect: { checked: true } },
    { selector: "#tab", states: states("aria-selected", "true"), expect: { selected: true } },
    { selector: "#load", states: states("aria-busy", "true"), expect: { busy: true } },
    { selector: "#save", states: states("disabled", ""), expect: { disabled: true } },
    { message: "#live", live: true },
    { message: "#inside", live: true },
    { selector: "#shell", states: [{ name: "rest" }, { name: "shown", classes: ["open"] }], message: "#toast", live: true },
    { message: "#spoken", live: true },
    { message: "#urgent", live: true },
  ];
  const html = page("#toast { display: none } #shell.open #toast { display: block }", body);
  const good = await measure(t, "announce-good", [a11yProbe("announce", { announce: ok })], { html });
  assert.deepEqual(findingsOf(good, code), [], JSON.stringify(findingsOf(good, code)));
  assert.equal(statusAt(good, code), "passed");
  assert.equal(treeCheck(good, code).checked, 11);
  assert.equal(treeCheck(good, code).failed, 0);

  const bad = [
    { selector: "#menu", states: states("aria-expanded", "false"), expect: { expanded: true } },
    { selector: "#menu", states: states("aria-pressed", "true"), expect: { expanded: true } },
    { selector: "#plain", states: states("aria-expanded", "true"), expect: { expanded: true } },
    { selector: "#load", states: states("aria-busy", "true"), expect: { expanded: true } },
    { selector: "#toggle", states: [{ name: "rest" }, { name: "same", classes: ["y"] }], expect: { pressed: false } },
    { message: "#plain", live: true },
    { message: "#muted", live: true },
    { message: "#hushed", live: true },
    { message: "#late", live: true },
    { message: "#nope", live: true },
    { selector: "#nope", states: states("aria-expanded", "true"), expect: { expanded: true } },
  ];
  const result = await measure(t, "announce-bad", [a11yProbe("announce", { announce: bad })], { html });
  const found = findingsOf(result, code).map((item) => [item.selector, item.actual]);
  assert.deepEqual(found, [
    ["#menu", "expanded=false in changed (expanded=false in rest)"],
    ["#menu", "expanded=false in changed (expanded=false in rest)"],
    ["#plain", "the generic node exposes no expanded state"],
    ["#load", "the region node exposes no expanded state"],
    ["#toggle", "pressed=false in both"],
    ["#plain", "the generic node and its ancestors are not live"],
    ["#muted", "the status node and its ancestors are not live"],
    ["#hushed", "the paragraph node and its ancestors are not live"],
    ["#nope", "no element matches"],
    ["#nope", "no element matches"],
    ["#late", "the message has no accessibility node"],
  ]);
  assert.equal(statusAt(result, code), "failed");
  const items = findingsOf(result, code);
  assert.match(items.find((item) => item.selector === "#plain" && /live/.test(item.actual)).fix, /^Put the message in a live region that exists before the message appears/);
  assert.match(items.find((item) => /exposes no expanded/.test(item.actual)).fix, /^Give the element a role that exposes the state/);
  assert.match(items.find((item) => /already false/.test(item.message)).fix, /^Declare the state change the page really makes/);
  const hidden = treeCheck(result, code);
  assert.equal(hidden.indeterminate, 1, "a hidden message with no states to show it cannot be judged");
});

test("a11y tree analysis: roles, states and live regions are read from AX nodes, and a bare in-page call reports it cannot read the tree", { skip: tools.skip }, async (t) => {
  const { readAxNode, analyzeTree } = require("../skill/scripts/interaction/a11y-tree.cjs");
  const node = (role, properties = [], extra = {}) => ({ nodeId: "1", ignored: false, role: { value: role }, name: { value: "" }, properties: properties.map(([name, value]) => ({ name, value: { value } })), ...extra });
  const read = readAxNode(node("button", [["expanded", false], ["pressed", "mixed"], ["disabled", true], ["busy", 1], ["focusable", true]]));
  assert.deepEqual(read.states, { expanded: "false", checked: undefined, pressed: "mixed", selected: undefined, busy: "true", disabled: "true" });
  assert.equal(read.focusable, true);
  assert.equal(readAxNode(node("generic")).states.busy, "false", "busy and disabled are false when absent");
  const parent = node("generic", [["live", "polite"]], { nodeId: "2" });
  assert.equal(readAxNode(node("paragraph", [], { parentId: "2" }), new Map([["2", parent]])).live, true, "a live ancestor makes the message live");
  assert.equal(readAxNode(node("paragraph", [["live", "off"]])).live, false);
  assert.equal(readAxNode(node("alert")).live, true);
  assert.equal(readAxNode(node("status", [["live", "off"]])).live, false, "an explicit live value wins over the role");
  assert.equal(readAxNode(node("status"), new Map(), new Map([["1", "off"]])).live, false, "aria-live=off on a status, which the tree does not report, wins over the role");
  assert.equal(readAxNode(node("alert"), new Map(), new Map([["1", "polite"]])).live, true);
  const status = node("status", [["live", "polite"]], { nodeId: "3" });
  const offWrap = node("generic", [], { nodeId: "2", parentId: "3" });
  assert.equal(readAxNode(node("paragraph", [], { parentId: "2" }), new Map([["2", offWrap], ["3", status]]), new Map([["2", "off"]])).live, false, "an off region stops a live ancestor");
  assert.equal(readAxNode(node("paragraph", [], { parentId: "2" }), new Map([["2", { ...offWrap, properties: [{ name: "live", value: { value: "off" } }] }], ["3", status]])).live, false);
  assert.equal(readAxNode(node("paragraph", [], { parentId: "2" }), new Map([["2", offWrap], ["3", status]]), new Map([["2", " "]])).live, true, "an empty aria-live sets nothing");
  assert.equal(readAxNode(node("paragraph", [], { parentId: "2" }), new Map([["2", { ...offWrap, role: { value: "timer" } }], ["3", status]])).live, false, "a timer is off unless it says otherwise");
  assert.equal(readAxNode(node("paragraph", [], { parentId: "2" }), new Map([["2", node("generic", [], { nodeId: "2", parentId: "3" })], ["3", node("generic", [], { nodeId: "3" })]]), new Map([["2", "assertive"], ["3", "off"]])).live, true, "a nearer region that is on wins over an off one above it");
  const ax = [{ ...node("button"), backendDOMNodeId: 5 }, { ...node("link"), name: { value: "Home" }, backendDOMNodeId: 6 }, { ...node("button"), backendDOMNodeId: 7, ignored: true }, { ...node("button"), backendDOMNodeId: 99 }];
  const checks = analyzeTree({ axNodes: ax, indexOf: new Map([[5, 0], [6, 1], [7, 2]]), facts: [] });
  assert.deepEqual([checks["audit.accessible-name"].checked, checks["audit.accessible-name"].failedCount], [2, 1], "an ignored node and a node out of scope are not judged");
  const item = (index, managed) => ({ index, tag: "div", role: "menuitem", tabindex: null, pointer: false, click: false, aria: [], scrollable: false, native: false, insideControl: false, holdsControl: false, disabled: false, managed });
  const menu = analyzeTree({ axNodes: [{ ...node("menuitem"), name: { value: "Copy" }, backendDOMNodeId: 5 }, { ...node("menuitem"), name: { value: "Paste" }, backendDOMNodeId: 6 }], indexOf: new Map([[5, 0], [6, 1]]), facts: [item(0, true), item(1, false)] });
  assert.deepEqual(menu["audit.role-match"].failed.map((found) => [found.index, found.actual]), [[1, "role=menuitem on a <div> that is not focusable"]], "an item whose container holds focus with aria-activedescendant need not take focus");
  const puppeteer = require(tools.puppeteerModule);
  const browser = await puppeteer.launch({ executablePath: tools.chrome, headless: true });
  t.after(() => browser.close());
  const view = await browser.newPage();
  await view.setViewport({ width: 1280, height: 800 });
  const { auditPage } = audit;
  const options = audit.auditOptions(a11yProbe("bare", { announce: [{ message: "#live", live: true }] }));
  await view.setContent(page("", '<div id="live" role="status">Hi</div>'));
  const reduced = await view.evaluate(auditPage, options, audit.auditPass("reduced-motion"));
  const outcome = await view.evaluate(auditPage, options, audit.auditPass("audit", { reducedMotion: { hidden: reduced.hidden, moving: reduced.moving, animations: reduced.animations } }));
  const check = outcome.checks["audit.state-announced"];
  assert.deepEqual([check.checked, check.indeterminateCount, check.failedCount], [1, 1, 0]);
  assert.match(check.indeterminate[0].fix, /^Run the audit through verify interaction/);

  const html = page("", '<button id="menu" type="button" aria-expanded="false" class="a">Menu</button><div id="live" role="status">Hi</div>');
  const probe = a11yProbe("canned", { announce: [{ selector: "#menu", states: [{ name: "rest" }, { name: "open", attributes: { "aria-expanded": "true", "data-x": "1" }, classes: ["b"] }], expect: { expanded: true } }, { message: "#live", live: true }] });
  const seen = [];
  await view.exposeFunction("__dpAxRead", async (marker, relatives) => {
    const { ignored, states, live } = await view.evaluate((id) => {
      const el = document.querySelector(`[data-dp-ax="${id}"]`);
      return { ignored: !el, states: { expanded: el?.getAttribute("aria-expanded") }, live: el?.getAttribute("role") === "status" };
    }, marker);
    seen.push([marker, relatives]);
    return { role: "button", name: "", ignored, focusable: true, states: { ...states, checked: undefined, pressed: undefined, selected: undefined, busy: "false", disabled: "false" }, live };
  });
  await view.setContent(html);
  const before = await view.evaluate(() => document.documentElement.outerHTML);
  const options2 = audit.auditOptions(probe);
  const reduced2 = await view.evaluate(auditPage, options2, audit.auditPass("reduced-motion"));
  const second = await view.evaluate(auditPage, options2, audit.auditPass("audit", { reducedMotion: { hidden: reduced2.hidden, moving: reduced2.moving, animations: reduced2.animations } }));
  assert.equal(await view.evaluate(() => document.documentElement.outerHTML), before, "every attribute and class the check set, and the marker, are put back");
  const announced = second.checks["audit.state-announced"];
  assert.deepEqual([announced.checked, announced.failedCount, announced.indeterminateCount], [2, 0, 0]);
  assert.deepEqual(seen, [["0", false], ["1", false], ["2", true]], "each state is read through the marker; a message also asks for its ancestors");
});

test("keyboard walk analysis: reading order is rows top to bottom, start to end, with a tolerance; an end-to-start row is right to left", () => {
  const { analyzeWalk, readsBefore } = require("../skill/scripts/interaction/keyboard-walk.cjs");
  const box = (left, top, width = 80, height = 24) => ({ left, top, right: left + width, bottom: top + height, width, height });
  const target = (index, left, top, rtl = false) => ({ index, selector: `#t${index}`, rtl, hidden: false, box: box(left, top) });
  assert.equal(readsBefore(target(0, 100, 10), target(1, 20, 12)), true, "same row band, further along the start side");
  assert.equal(readsBefore(target(0, 100, 10), target(1, 99, 12)), false, "4px of slack along the row");
  assert.equal(readsBefore(target(0, 100, 10), target(1, 300, 14)), false, "a few px of vertical offset is the same row");
  assert.equal(readsBefore(target(0, 100, 100), target(1, 300, 40)), true, "an earlier row band");
  assert.equal(readsBefore(target(0, 300, 10, true), target(1, 100, 10, true)), false, "a right-to-left row moves toward the start side, which is on the right");
  assert.equal(readsBefore(target(0, 100, 10, true), target(1, 300, 10, true)), true);
  const targets = [target(0, 0, 0), target(1, 100, 0), target(2, 200, 0)];
  const stop = (index) => ({ kind: "element", index, selector: `#t${index}`, key: `#t${index}`, tag: "a", indicator: "outline" });
  const ok = analyzeWalk({ targets, stops: [stop(0), stop(1), stop(2)], ended: "document" });
  assert.deepEqual([ok.checked, ok.failedCount, ok.notMeasured.length], [3, 0, 0]);
  const missed = analyzeWalk({ targets, stops: [stop(0), stop(2)], ended: "wrap" });
  assert.deepEqual(missed.failed.map((item) => item.selector), ["#t1"]);
  const limited = analyzeWalk({ targets, stops: [stop(0)], ended: "limit" });
  assert.deepEqual([limited.failedCount, limited.notMeasured.length], [0, 2]);
  const bare = analyzeWalk({ targets: [{ ...target(0, 0, 0), hidden: true }], stops: [{ ...stop(0), indicator: null }], ended: "document" });
  assert.deepEqual([bare.failedCount, bare.notMeasured.length], [0, 1], "an element too small to draw a ring is not failed");
});
