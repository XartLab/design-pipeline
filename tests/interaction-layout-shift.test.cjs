"use strict";

// The cold-load layout-shift pass of the `verify interaction` audit probe: the `layoutShift`
// contract without a browser, the score and the summary against hand-built recordings, native
// completion, and the real pass on a shifty and a stable page at two viewports.

const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const audit = require("../skill/scripts/interaction-audit.cjs");
const shift = require("../skill/scripts/interaction/layout-shift.cjs");
const { SCHEMA, auditResultFailure, evaluateProbeFile, validateProbeFile } = require("../skill/scripts/interaction-core.cjs");
const { restingViews, settledViews } = require("./helpers/audit-views.cjs");
const { captureInteraction } = require("../skill/scripts/interaction-capture-core.cjs");
const { resolvePuppeteer } = require("../skill/scripts/film-capture-core.cjs");
const { resolveBrowser } = require("../skill/scripts/browser-locate.cjs");

const repoRoot = path.resolve(__dirname, "..");
const fixtures = path.join(__dirname, "fixtures", "ui-layout-shift");
const FONT = path.join(repoRoot, "skill/tools/art-motion/fonts/Inter-var.woff");
const VIEWPORTS = [{ width: 1280, height: 800 }, { width: 390, height: 844 }];

function browserTools() {
  try {
    resolvePuppeteer(repoRoot, process.env.DESIGN_PIPELINE_PUPPETEER_MODULE);
    const puppeteerModule = process.env.DESIGN_PIPELINE_PUPPETEER_MODULE ? path.resolve(process.env.DESIGN_PIPELINE_PUPPETEER_MODULE) : require.resolve("puppeteer-core", { paths: [repoRoot] });
    return { chrome: resolveBrowser(), puppeteerModule, skip: false };
  } catch (error) {
    if (error.code !== "TOOL_MISSING") throw error;
    return { skip: `no browser for the layout-shift pass (${error.message})` };
  }
}
const tools = browserTools();

const clone = (value) => JSON.parse(JSON.stringify(value));
const probeDoc = (id, ...probes) => ({ schema: SCHEMA, id, url: "index.html", probes });
const auditProbe = (extra = {}) => ({ id: "page-audit", kind: "audit", viewports: clone(VIEWPORTS), thresholds: { fonts: ["Inter"] }, layoutShift: { settleMs: 600, holdMs: 400 }, ...extra });
function tmp(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "interaction-layout-shift-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function stage(t, name, doc) {
  const dir = tmp(t);
  fs.mkdirSync(path.join(dir, "fonts"));
  fs.copyFileSync(FONT, path.join(dir, "fonts/Inter-var.woff"));
  fs.copyFileSync(path.join(fixtures, `${name}.html`), path.join(dir, "index.html"));
  fs.copyFileSync(path.join(fixtures, "shifty.html"), path.join(dir, "shifty.html"));
  fs.copyFileSync(path.join(fixtures, "pic.svg"), path.join(dir, "pic.svg"));
  fs.writeFileSync(path.join(dir, "interaction.json"), `${JSON.stringify(doc, null, 2)}\n`);
  return dir;
}

async function measure(t, name, probe) {
  const doc = probeDoc(`layout-shift-${name}`, probe);
  const dir = stage(t, name, doc);
  const recorded = await captureInteraction(path.join(dir, "interaction.json"), { doc: validateProbeFile(doc), chrome: tools.chrome, puppeteerModule: tools.puppeteerModule });
  return { row: evaluateProbeFile(doc, recorded, { project: dir }).probes[0], recorded };
}

test("the layoutShift field is validated with the audit probe before any browser starts", () => {
  assert.deepEqual(audit.validateAuditProbe(auditProbe()), []);
  assert.deepEqual(audit.validateAuditProbe(auditProbe({ layoutShift: {} })), []);
  for (const [label, value, pattern] of [
    ["boolean", true, /layoutShift must be an object/],
    ["unknown key", { throttle: "slow" }, /layoutShift has unsupported properties: throttle; allowed: settleMs, holdMs/],
    ["zero settle", { settleMs: 0 }, /layoutShift\.settleMs must be a positive number of at most 10000/],
    ["settle above the cap", { settleMs: 10001 }, /layoutShift\.settleMs must be a positive number/],
    ["string settle", { settleMs: "3000" }, /layoutShift\.settleMs must be a positive number/],
    ["negative hold", { holdMs: -1 }, /layoutShift\.holdMs must be a number from 0 to 5000/],
    ["hold above the cap", { holdMs: 5001 }, /layoutShift\.holdMs must be a number from 0 to 5000/],
  ]) {
    assert.ok(audit.validateAuditProbe(auditProbe({ layoutShift: value })).some((error) => pattern.test(error)), label);
    assert.throws(() => validateProbeFile(probeDoc("bad", auditProbe({ layoutShift: value }))), pattern, label);
  }
  assert.equal(shift.layoutShiftOptions({ kind: "audit" }), null, "no layoutShift declared, no layout-shift pass");
  assert.deepEqual(shift.layoutShiftOptions(auditProbe({ layoutShift: {} })), { settleMs: 3000, holdMs: 500 });
  assert.ok(!audit.AUDIT_CODES.includes("audit.layout-shift"), "the audit's fixed check list is unchanged");
});

test("the score is Chrome's largest session window, without shifts that followed input", () => {
  const e = (t, value, afterInput = false) => ({ t, value, afterInput, sources: [] });
  assert.equal(shift.sessionCls([]), 0);
  assert.equal(shift.sessionCls([e(100, 0.04), e(900, 0.03), e(1700, 0.02)]), 0.09, "each less than 1s after the last: one window");
  assert.equal(shift.sessionCls([e(100, 0.04), e(1500, 0.07)]), 0.07, "a gap of 1s or more starts a new window and the larger one counts");
  assert.equal(shift.sessionCls([e(0, 0.03), e(900, 0.03), e(1800, 0.03), e(2700, 0.03), e(3600, 0.03), e(4500, 0.03), e(5400, 0.03)]), 0.18, "a window is under 5s long: the seventh shift starts a new one");
  assert.equal(shift.sessionCls([e(100, 0.5, true), e(200, 0.02)]), 0.02, "a shift after input is not counted");
});

const source = (selector, extra = {}) => ({ selector, interactive: false, cause: "pushed", from: { x: 0, y: 100, width: 80, height: 40 }, to: { x: 0, y: 300, width: 80, height: 40 }, ...extra });
const recording = (entries, extra = {}) => ({ installed: true, unsupported: false, entries, crossOriginFrames: 0, settleMs: 600, holdMs: 400, held: 2, ...extra });
const viewportResult = (layoutShift) => {
  const check = (extra = {}) => ({ declared: true, checked: 3, failedCount: 0, indeterminateCount: 0, failed: [], indeterminate: [], ...extra });
  return {
    viewport: VIEWPORTS[0], requests: [], views: restingViews(), layoutShift,
    result: { elements: 10, checks: Object.fromEntries(audit.AUDIT_CODES.map((code) => [code, audit.OPTIONAL_CODES.includes(code) ? check({ declared: false, checked: 0 }) : check()])) },
  };
};

test("the summary reports one finding per element that moved, by selector and never by text", (t) => {
  const project = tmp(t);
  const entries = [
    { t: 900, value: 0.06, afterInput: false, sources: [source("main > button.save", { interactive: true }), source("main > p.intro", { cause: "late-insert" })] },
    { t: 1100, value: 0.07, afterInput: false, sources: [source("main > button.save", { interactive: true })] },
  ];
  const summary = audit.summarizeAudit("page-audit", [viewportResult(recording(entries))], project, [], { layoutShift: true });
  assert.equal(summary.status, "failed", "0.13 is above the 0.1 bound");
  const findings = summary.findings.filter((finding) => finding.code === "audit.layout-shift");
  assert.deepEqual(findings.map((finding) => finding.selector), ["main > button.save", "main > p.intro"], "worst first, one per element");
  assert.ok(findings.every((finding) => finding.severity === "error" && finding.viewport === "1280x800" && finding.pass === "layout-shift" && finding.fix.length > 20));
  assert.match(findings[0].actual, /moved 2 times, up to 200px/);
  assert.match(findings[0].actual, /it is a control, so a click could land on something else/);
  assert.match(findings[1].fix, /Reserve the space/);
  const coverage = summary.coverage[0].layoutShift;
  assert.equal(coverage.status, "failed");
  assert.equal(coverage.cls, 0.13);
  assert.equal(coverage.shifts, 2);
  assert.equal(coverage.interactive, 1);
  assert.deepEqual(coverage.blind, [...shift.BLIND]);
});

test("below the bound only a moved control is a finding; shifts after input are listed, never findings", (t) => {
  const project = tmp(t);
  const quiet = [{ t: 500, value: 0.02, afterInput: false, sources: [source("main > p.note")] }, { t: 3000, value: 0.4, afterInput: true, sources: [source("main > p.note")] }];
  const passed = audit.summarizeAudit("page-audit", [viewportResult(recording(quiet))], project, [], { layoutShift: true });
  assert.equal(passed.status, "passed");
  assert.deepEqual(passed.findings, []);
  assert.equal(passed.coverage[0].layoutShift.afterInput, 1);
  assert.equal(passed.coverage[0].layoutShift.shifts, 1);
  const control = [{ t: 500, value: 0.0008, afterInput: false, sources: [source("main > button.save", { interactive: true })] }];
  const failed = audit.summarizeAudit("page-audit", [viewportResult(recording(control))], project, [], { layoutShift: true });
  assert.equal(failed.status, "failed", "a control that jumped 200px fails even with a tiny score");
  assert.equal(failed.findings.length, 1);
  const jitter = [{ t: 500, value: 0.0008, afterInput: false, sources: [source("main > button.save", { interactive: true, from: { x: 0, y: 100, width: 68.5, height: 40 }, to: { x: 0, y: 101, width: 68.7, height: 40 } })] }];
  assert.equal(audit.summarizeAudit("page-audit", [viewportResult(recording(jitter))], project, [], { layoutShift: true }).status, "passed", "a pixel of jitter on a control is listed, not failed");
});

test("a score above the bound fails even when the browser named no element", (t) => {
  const project = tmp(t);
  const unnamed = [{ t: 500, value: 0.2, afterInput: false, sources: [] }];
  const summary = audit.summarizeAudit("page-audit", [viewportResult(recording(unnamed))], project, [], { layoutShift: true });
  assert.equal(summary.status, "failed");
  assert.deepEqual(summary.findings.map((finding) => [finding.code, finding.selector]), [["audit.layout-shift", "document"]]);
  assert.match(summary.findings[0].actual, /score 0\.2 with no moved element/);
  assert.equal(summary.coverage[0].layoutShift.status, "failed");
  assert.match(shift.layoutShiftCoverageFailure({ layoutShift: { ...summary.coverage[0].layoutShift, status: "passed" } }), /incomplete layout-shift record/, "completion and verification agree");
});

test("a measurement that never ran is a contract error, not a pass", (t) => {
  const project = tmp(t);
  assert.throws(() => audit.summarizeAudit("page-audit", [viewportResult(undefined)], project, [], { layoutShift: true }), /declares layoutShift but has no layout-shift measurement/);
  assert.throws(() => audit.summarizeAudit("page-audit", [viewportResult(recording([], { installed: false }))], project, [], { layoutShift: true }), /observer never ran/);
  const unsupported = audit.summarizeAudit("page-audit", [viewportResult(recording([], { unsupported: true }))], project, [], { layoutShift: true });
  assert.equal(unsupported.status, "failed");
  assert.match(unsupported.findings[0].message, /layout shifts cannot be measured/);
});

test("native completion needs a passing record that names what it cannot see", () => {
  const good = { status: "passed", cls: 0, threshold: 0.1, shifts: 0, settleMs: 600, holdMs: 400, blind: [...shift.BLIND] };
  assert.equal(shift.layoutShiftCoverageFailure({ layoutShift: good }), null);
  assert.match(shift.layoutShiftCoverageFailure({}), /has no passing layout-shift coverage/);
  assert.match(shift.layoutShiftCoverageFailure({ layoutShift: { ...good, status: "failed" } }), /has no passing layout-shift coverage/);
  assert.match(shift.layoutShiftCoverageFailure({ layoutShift: { ...good, cls: 0.4 } }), /incomplete layout-shift record/);
  assert.match(shift.layoutShiftCoverageFailure({ layoutShift: { ...good, blind: [] } }), /does not name what layout-shift measurement cannot see/);
  const probe = { id: "page-audit", layoutShift: {}, viewports: [{ width: 1280, height: 800 }] };
  const row = { id: "page-audit", kind: "audit", status: "passed", findings: [], coverage: [{ viewport: { width: 1280, height: 800 }, views: settledViews(), checks: audit.AUDIT_CODES.map((code) => ({ code, status: "passed", checked: 1, failed: 0, indeterminate: 0 })) }] };
  assert.match(auditResultFailure(probe, row), /has no passing layout-shift coverage/);
  row.coverage[0].layoutShift = good;
  assert.equal(auditResultFailure(probe, row), null);
});

test("an unsized image that arrives late pushes the button: found at both viewports, with the cause", { skip: tools.skip, timeout: 120000 }, async (t) => {
  const { row } = await measure(t, "shifty", auditProbe());
  assert.equal(row.status, "failed");
  for (const entry of row.coverage) {
    assert.equal(entry.layoutShift.status, "failed", `${entry.viewport.width}x${entry.viewport.height}`);
    assert.ok(entry.layoutShift.shifts >= 1);
    assert.ok(entry.layoutShift.held >= 1, "the image request was held");
    assert.ok(entry.layoutShift.interactive >= 1);
  }
  const findings = row.findings.filter((finding) => finding.code === "audit.layout-shift");
  assert.ok(findings.length >= 2, "at least one per viewport");
  assert.ok(findings.some((finding) => /button/.test(finding.selector) && /it is a control/.test(finding.actual)), "the pushed button is named");
  const button = findings.filter((finding) => /button/.test(finding.selector));
  assert.ok(button.length >= 2 && button.every((finding) => /likely cause: pushed/.test(finding.actual)), `the button was pushed, even when its own text also changed width with the web font: ${button.map((finding) => finding.actual).join(" | ")}`);
  assert.ok(findings.every((finding) => !/Office|Team|Save/.test(`${finding.selector} ${finding.actual}`)), "selectors never carry page text");
});

test("a page that declares the image size holds still, and a probe without layoutShift is measured as before", { skip: tools.skip, timeout: 120000 }, async (t) => {
  const stable = await measure(t, "stable", auditProbe());
  for (const entry of stable.row.coverage) {
    assert.equal(entry.layoutShift.status, "passed", JSON.stringify(entry.layoutShift));
    assert.equal(entry.layoutShift.cls, 0);
    assert.equal(entry.layoutShift.shifts, 0);
    assert.deepEqual(entry.layoutShift.blind, [...shift.BLIND]);
  }
  assert.equal(stable.row.findings.filter((finding) => finding.code === "audit.layout-shift").length, 0);
  const plain = await measure(t, "shifty", auditProbe({ layoutShift: undefined }));
  assert.ok(plain.row.coverage.every((entry) => !("layoutShift" in entry)), "no declaration, no layout-shift record");
  assert.ok(plain.recorded.probes[0].viewports.every((entry) => !("layoutShift" in entry)));
});

test("shifts inside a same-origin frame are read and named by frame", { skip: tools.skip, timeout: 120000 }, async (t) => {
  const { row } = await measure(t, "frame-host", auditProbe());
  const findings = row.findings.filter((finding) => finding.code === "audit.layout-shift");
  assert.ok(findings.some((finding) => /^iframe 1: .*button/.test(finding.selector) && /it is a control/.test(finding.actual)), JSON.stringify(findings.map((finding) => finding.selector)));
  assert.ok(row.coverage.every((entry) => entry.layoutShift.status === "failed" && entry.layoutShift.interactive >= 1));
});
