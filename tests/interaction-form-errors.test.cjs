"use strict";

// The form-error pass of `verify interaction`: the field contract, findings, native completion, and
// the real pass on forms whose errors do and do not push the submit button, at two widths.
const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const audit = require("../skill/scripts/interaction-audit.cjs");
const forms = require("../skill/scripts/interaction/form-errors.cjs");
const { SCHEMA, evaluateProbeFile, validateProbeFile } = require("../skill/scripts/interaction-core.cjs");
const { captureInteraction } = require("../skill/scripts/interaction-capture-core.cjs");
const { resolvePuppeteer } = require("../skill/scripts/film-capture-core.cjs");
const { resolveBrowser } = require("../skill/scripts/browser-locate.cjs");

const repoRoot = path.resolve(__dirname, "..");
const fixtures = path.join(__dirname, "fixtures", "ui-form-errors");

function browserTools() {
  try {
    resolvePuppeteer(repoRoot, process.env.DESIGN_PIPELINE_PUPPETEER_MODULE);
    const puppeteerModule = process.env.DESIGN_PIPELINE_PUPPETEER_MODULE ? path.resolve(process.env.DESIGN_PIPELINE_PUPPETEER_MODULE) : require.resolve("puppeteer-core", { paths: [repoRoot] });
    return { chrome: resolveBrowser(), puppeteerModule, skip: false };
  } catch (error) {
    if (error.code !== "TOOL_MISSING") throw error;
    return { skip: `no browser for the form-error pass (${error.message})` };
  }
}
const tools = browserTools();

const probe = (extra = {}) => ({ id: "form-audit", kind: "audit", viewports: [{ width: 1280, height: 800 }, { width: 390, height: 844 }], thresholds: { fonts: ["sans-serif"] }, formErrors: { settleMs: 120 }, ...extra });
const doc = (one) => ({ schema: SCHEMA, id: "form-errors", url: "index.html", probes: [one] });

async function measure(t, name, one = probe()) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "interaction-form-errors-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.copyFileSync(path.join(fixtures, `${name}.html`), path.join(dir, "index.html"));
  fs.writeFileSync(path.join(dir, "interaction.json"), JSON.stringify(doc(one)));
  const recorded = await captureInteraction(path.join(dir, "interaction.json"), { doc: validateProbeFile(doc(one)), chrome: tools.chrome, puppeteerModule: tools.puppeteerModule });
  const row = evaluateProbeFile(doc(one), recorded, { project: dir }).probes[0];
  return { row, findings: row.findings.filter((finding) => finding.code === "audit.form-error-shift") };
}

test("the formErrors field is validated before any browser starts", () => {
  assert.deepEqual(audit.validateAuditProbe(probe()), []);
  assert.deepEqual(audit.validateAuditProbe(probe({ formErrors: {} })), []);
  for (const [value, pattern] of [
    [true, /formErrors must be an object/],
    [{ submit: true }, /formErrors has unsupported properties: submit; allowed: settleMs/],
    [{ settleMs: 0 }, /formErrors\.settleMs must be a positive number of at most 5000/],
    [{ settleMs: 5001 }, /formErrors\.settleMs must be a positive number/],
    [{ settleMs: "300" }, /formErrors\.settleMs must be a positive number/],
  ]) assert.throws(() => validateProbeFile(doc(probe({ formErrors: value }))), pattern);
  assert.equal(forms.formErrorOptions({ kind: "audit" }), null);
  assert.deepEqual(forms.formErrorOptions(probe({ formErrors: {} })), { settleMs: 300 });
  assert.ok(!audit.AUDIT_CODES.includes("audit.form-error-shift"), "the audit's fixed check list is unchanged");
});

test("a field is a finding from 4px, or when its button cannot be followed", () => {
  const field = (moves) => ({ selector: "input#a", submit: "button#b", moves });
  const sum = (...fields) => forms.summarizeFormErrors("p", "390x844", { fields, settleMs: 300 });
  assert.equal(sum(field([0, 3.9])).coverage.status, "passed");
  const moved = sum(field([4, 24]), field([0, 0]));
  assert.equal(moved.findings.length, 1);
  assert.match(moved.findings[0].actual, /button#b moved 24px when the field was left holding one letter/);
  assert.match(sum(field([0, null])).findings[0].actual, /did not keep focus/);
  assert.match(sum().findings[0].message, /no form to measure/);
  assert.throws(() => forms.summarizeFormErrors("p", "390x844", undefined), /has no form-error measurement/);
  assert.throws(() => sum(field([0])), /incomplete form-error record/);
});

test("native completion needs a passing record that names what it cannot see", () => {
  const good = { status: "passed", fields: 2, moved: 0, settleMs: 300, blind: [...forms.BLIND] };
  assert.equal(forms.formErrorCoverageFailure({ formErrors: good }), null);
  for (const bad of [undefined, { ...good, status: "failed" }, { ...good, fields: 0 }, { ...good, moved: 1 }, { ...good, blind: [] }]) assert.ok(forms.formErrorCoverageFailure({ formErrors: bad }));
});

test("errors that push the button fail for each field and width, and nothing is submitted", { skip: tools.skip, timeout: 120000 }, async (t) => {
  const names = ["pushed", "pushed-disabled"];
  const runs = await Promise.all(names.map((name) => measure(t, name)));
  for (const [n, { row, findings }] of runs.entries()) {
    const name = names[n];
    assert.equal(row.status, "failed");
    assert.equal(findings.length, 4, `${name}: ${JSON.stringify(findings.map((one) => one.actual))}`);
    assert.ok(findings.some((one) => one.selector.endsWith("input#name") && /button#send moved 24px when the field was left as it was/.test(one.actual)), JSON.stringify(findings));
    assert.ok(findings.some((one) => one.selector.endsWith("input#email") && /left holding one letter/.test(one.actual)));
    // The fixture removes its form on submit, which would have left the button unreadable.
    assert.ok(findings.every((one) => !/did not keep focus/.test(one.actual)));
  }
});

test("a reserved line passes, a page without a form does not, and no declaration leaves no record", { skip: tools.skip, timeout: 120000 }, async (t) => {
  const [held, none, plain] = await Promise.all([measure(t, "reserved"), measure(t, "no-form"), measure(t, "pushed", probe({ formErrors: undefined }))]);
  assert.deepEqual(held.findings, []);
  for (const entry of held.row.coverage) {
    assert.equal(entry.formErrors.status, "passed");
    assert.equal(entry.formErrors.fields, 2);
    assert.equal(forms.formErrorCoverageFailure(entry), null);
  }
  assert.equal(none.findings.length, 2);
  assert.ok(plain.row.coverage.every((entry) => !("formErrors" in entry)));
});

// Pages from the review of this pass: each once hid a move, invented one, hung or crashed.
const one = (name) => (t) => measure(t, name, probe({ viewports: [{ width: 1280, height: 800 }] }));
test("an autofocused field after another form still shows the move it causes", { skip: tools.skip, timeout: 120000 }, async (t) => {
  const { findings } = await one("autofocus-after-search")(t);
  assert.equal(findings.length, 1);
  assert.match(findings[0].actual, /button#go moved \d+px when the field was left as it was/);
});

test("entrance motion, alerts, self-submitting forms and a control named elements do not disturb the reading", { skip: tools.skip, timeout: 120000 }, async (t) => {
  const names = ["reveal", "alert", "submits-itself", "control-named-elements", "pulsing-button", "alert-refocus"];
  const results = await Promise.all(names.map((name) => one(name)(t)));
  for (const [n, { row, findings }] of results.entries()) {
    assert.deepEqual(findings, [], names[n]);
    assert.equal(row.coverage[0].formErrors.fields, 1, names[n]);
  }
});

test("a leave-page warning does not stop the next width, and a form under a modal dialog is not measured", { skip: tools.skip, timeout: 120000 }, async (t) => {
  const [warned, covered] = await Promise.all([measure(t, "leave-warning"), one("under-dialog")(t)]);
  assert.deepEqual(warned.row.coverage.map((entry) => entry.formErrors.status), ["passed", "passed"]);
  assert.match(covered.findings[0].message, /no form to measure/);
});

test("a page that navigates, changes its fields or takes the focus is reported, not crashed on or passed", { skip: tools.skip, timeout: 120000 }, async (t) => {
  const names = ["navigates-itself", "fewer-later", "late-focus"];
  const results = await Promise.all(names.map((name) => one(name)(t)));
  for (const [n, { findings }] of results.entries()) assert.ok(findings.length, names[n]);
  assert.match(results[0].findings[0].message, /could not be measured/);
});

test("a form whose ids change on every load is measured to its last field", { skip: tools.skip, timeout: 120000 }, async (t) => {
  const { row, findings } = await one("random-ids")(t);
  assert.deepEqual(findings, []);
  assert.equal(row.coverage[0].formErrors.fields, 2);
});
