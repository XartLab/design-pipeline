"use strict";

// An accessibility artifact inside evidence-receipt.v1, not another workflow or receipt.
// The interaction contract owns inputs and literal comparisons; this adapter only observes
// them in Playwright and joins each reached state to an axe result and scene evidence.
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { assertEnum, assertKeys, assertObject, assertString, fail, resolveInside } = require("./contract-utils.cjs");
const { validateProbeFile, evaluateProbeFile } = require("./interaction-core.cjs");

const SCOPE = "state audit";
const SCHEMA = "design-pipeline.state-audit.v1";
const AUDIT_SCOPE = "declared-states-automated-accessibility";
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const SHA256 = /^[a-f0-9]{64}$/i;
const hash = (bytes) => crypto.createHash("sha256").update(bytes).digest("hex");

function validateAuditProbe(doc) {
  const normalized = validateProbeFile(doc);
  let url;
  try { url = new URL(normalized.url); } catch { fail(SCOPE, "probe.url must be credential-free HTTP(S)"); }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) fail(SCOPE, "probe.url must be credential-free HTTP(S)");
  if (normalized.probes.length !== 1 || !Array.isArray(normalized.probes[0].steps)) fail(SCOPE, "the MVP requires exactly one steps journey; motion probes are not audit states");
  return { ...normalized, url: url.href };
}

function validateProbeHash(value) {
  if (typeof value !== "string" || !SHA256.test(value)) fail(SCOPE, "probeSha256 must be SHA-256 of the original declaration bytes");
  return value.toLowerCase();
}

function coverageFor(states) {
  return {
    expected: states.map((state) => state.id),
    assessed: states.filter((state) => state.status === "assessed").map((state) => state.id),
    unmeasured: states.filter((state) => state.status !== "assessed").map((state) => state.id),
  };
}

// Use the existing pure evaluator rather than a second interpretation of equals/found.
function evaluateStep(doc, step, elapsedMs, observations) {
  const journey = doc.probes[0];
  const declaration = { ...doc, probes: [{ ...journey, steps: [step] }] };
  const capture = {
    url: doc.url,
    pageOrigin: new URL(doc.url).origin,
    probes: [{ id: journey.id, steps: [{ id: step.id, elapsedMs, observations }], requests: [] }],
  };
  return evaluateProbeFile(declaration, capture).probes[0].steps[0];
}

// Runs in the browser. Match interaction-capture-core's stable-wrapper observations exactly:
// absence, ambiguity and an unrelated element are not the literal false/null requested by a test.
function observeState({ wrapperSelector, assertions }) {
  const wrappers = document.querySelectorAll(wrapperSelector);
  if (wrappers.length !== 1) return { wrapperFound: false, observations: [] };
  const wrapper = wrappers[0];
  const observations = assertions.map((assertion) => {
    const matches = document.querySelectorAll(assertion.selector);
    const element = matches.length === 1 && wrapper.contains(matches[0]) ? matches[0] : null;
    const identity = { selector: assertion.selector, kind: assertion.kind, ...(assertion.kind === "attribute" ? { name: assertion.name } : {}) };
    if (!element) return { ...identity, found: false, actual: null };
    let actual;
    if (assertion.kind === "text") actual = (element.textContent || "").trim();
    else if (assertion.kind === "attribute") actual = element.getAttribute(assertion.name);
    else if (assertion.kind === "focused") actual = document.activeElement === element;
    else {
      actual = [...element.getClientRects()].some((box) => box.width > 0 && box.height > 0);
      for (let current = element; actual && current; current = current.parentElement) {
        const style = getComputedStyle(current);
        if (style.display === "none" || ["hidden", "collapse"].includes(style.visibility) || Number(style.opacity) === 0) actual = false;
      }
    }
    return { ...identity, found: true, actual };
  });
  return { wrapperFound: true, observations };
}

function assertTarget(page, doc) {
  if (page.url() !== doc.url) fail(SCOPE, `actual page ${page.url()} differs from declared target ${doc.url}`, { code: "STATE_AUDIT_TARGET_MISMATCH" });
  const viewport = page.viewportSize();
  if (!viewport || viewport.width !== doc.viewport.width || viewport.height !== doc.viewport.height) fail(SCOPE, "actual viewport differs from the declaration", { code: "STATE_AUDIT_TARGET_MISMATCH" });
}

async function verifyReachedState(page, doc, step, elapsedMs, phase) {
  assertTarget(page, doc);
  const observed = await page.evaluate(observeState, { wrapperSelector: doc.probes[0].target, assertions: step.assertions });
  if (!observed.wrapperFound) fail(SCOPE, `state ${step.id} changed ${phase}: its stable wrapper is missing or ambiguous`);
  const comparison = evaluateStep(doc, step, elapsedMs, observed.observations);
  if (comparison.status !== "passed") fail(SCOPE, `state ${step.id} changed ${phase}: ${comparison.findings.map((finding) => finding.message).join("; ")}`);
  assertTarget(page, doc);
}

async function sceneArtifacts(page, outputRoot, index) {
  const stem = `states/state-${String(index + 1).padStart(3, "0")}`;
  const artifacts = { screenshot: null, dom: null };
  const errors = [];
  try {
    const relative = `${stem}.png`, file = path.join(outputRoot, relative);
    await page.screenshot({ path: file, fullPage: true });
    artifacts.screenshot = { path: relative, sha256: hash(fs.readFileSync(file)) };
  } catch (error) { errors.push(`screenshot: ${error.message}`); }
  try {
    const relative = `${stem}.html`, file = path.join(outputRoot, relative);
    fs.writeFileSync(file, await page.content());
    artifacts.dom = { path: relative, sha256: hash(fs.readFileSync(file)) };
  } catch (error) { errors.push(`DOM: ${error.message}`); }
  return { artifacts, errors };
}

async function captureStateAudit(page, { probe, probeSha256, axe, outputRoot }) {
  const doc = validateAuditProbe(probe);
  const declarationHash = validateProbeHash(probeSha256);
  assertObject(axe, "axe", SCOPE);
  assertString(axe.source, "axe.source", SCOPE);
  assertString(axe.version, "axe.version", SCOPE);
  const root = fs.realpathSync(path.resolve(outputRoot));
  if (!fs.statSync(root).isDirectory()) fail(SCOPE, "outputRoot must be a directory");
  // The caller publishes a new staged capture. Refuse to overwrite a prior state set.
  fs.mkdirSync(path.join(root, "states"));
  const journey = doc.probes[0];
  const states = journey.steps.map((step) => ({ id: step.id, status: "unmeasured", url: null, elapsedMs: 0, assertions: [], axe: null, artifacts: null, reason: "Not reached" }));
  let stoppedAt = null;
  for (const [index, step] of journey.steps.entries()) {
    const state = states[index];
    if (stoppedAt !== null) {
      state.reason = `Not measured after state ${stoppedAt} could not be audited`;
      continue;
    }
    const startedAt = Date.now();
    try {
      assertTarget(page, doc);
      if (step.input?.kind === "click") {
        const contained = await page.evaluate(({ wrapperSelector, selector }) => {
          const wrappers = document.querySelectorAll(wrapperSelector), matches = document.querySelectorAll(selector);
          return wrappers.length === 1 && matches.length === 1 && wrappers[0].contains(matches[0]);
        }, { wrapperSelector: journey.target, selector: step.input.selector });
        if (!contained) fail(SCOPE, `state ${step.id}: click must identify one element inside ${journey.target}`);
        await page.click(step.input.selector, { timeout: step.timeoutMs });
      } else if (step.input?.kind === "key") await page.keyboard.press(step.input.key);
      assertTarget(page, doc);
      // The existing journey timeout is an observation window, not another wait/step DSL.
      await new Promise((resolve) => setTimeout(resolve, step.timeoutMs));
      assertTarget(page, doc);
      const observed = await page.evaluate(observeState, { wrapperSelector: journey.target, assertions: step.assertions });
      if (!observed.wrapperFound) fail(SCOPE, `state ${step.id}: stable wrapper ${journey.target} is missing or ambiguous`);
      state.elapsedMs = Math.max(step.timeoutMs, Date.now() - startedAt);
      const comparison = evaluateStep(doc, step, state.elapsedMs, observed.observations);
      state.assertions = comparison.assertions;
      if (comparison.status !== "passed") {
        state.status = "assertion-failed";
        state.reason = comparison.findings.map((finding) => finding.message).join("; ");
      } else {
        await page.addScriptTag({ content: axe.source });
        state.axe = await page.evaluate(async (tags) => {
          const result = await window.axe.run(document, { runOnly: { type: "tag", values: tags } });
          return { version: result.testEngine?.version || window.axe.version, violations: result.violations, incomplete: result.incomplete, passes: result.passes, inapplicable: result.inapplicable };
        }, TAGS);
        assertTarget(page, doc);
        if (state.axe.version !== axe.version) fail(SCOPE, "browser axe version differs from the explicit module");
        await verifyReachedState(page, doc, step, state.elapsedMs, "after axe");
        state.status = "assessed";
        state.reason = null;
      }
    } catch (error) {
      state.status = "error";
      state.reason = error.message;
      state.elapsedMs = Math.max(state.elapsedMs, Date.now() - startedAt);
    }
    const scene = await sceneArtifacts(page, root, index);
    state.artifacts = scene.artifacts;
    if (scene.errors.length) {
      if (state.status !== "assertion-failed") state.status = "error";
      state.reason = [state.reason, ...scene.errors].filter(Boolean).join("; ");
    }
    try {
      // Scene collection and axe may outlive a transient UI state. Do not attach a clean
      // result to the earlier observations if the declared state or target has drifted.
      if (state.status === "assessed") await verifyReachedState(page, doc, step, state.elapsedMs, "after scene capture");
      assertTarget(page, doc);
    } catch (error) {
      if (state.status !== "assertion-failed") state.status = "error";
      state.reason = [state.reason, error.message].filter(Boolean).join("; ");
    }
    state.url = page.url();
    if (state.status !== "assessed") stoppedAt = step.id;
  }
  return {
    schema: SCHEMA,
    scope: AUDIT_SCOPE,
    engine: { id: "axe-core", version: axe.version },
    target: { url: doc.url, viewport: doc.viewport },
    probe: { id: doc.id, sha256: declarationHash },
    coverage: coverageFor(states),
    states,
  };
}

function validateAxeResult(result, version, label) {
  const keys = ["version", "violations", "incomplete", "passes", "inapplicable"];
  assertKeys(result, keys, keys, label, SCOPE);
  if (result.version !== version) fail(SCOPE, `${label}.version differs from the explicit engine`);
  for (const category of keys.slice(1)) {
    if (!Array.isArray(result[category])) fail(SCOPE, `${label}.${category} must contain raw axe rule results`);
    const ids = new Set();
    for (const [index, rule] of result[category].entries()) {
      const item = `${label}.${category}[${index}]`;
      assertObject(rule, item, SCOPE);
      assertString(rule.id, `${item}.id`, SCOPE);
      if (ids.has(rule.id)) fail(SCOPE, `${item} duplicates rule ${rule.id}`);
      ids.add(rule.id);
      if (!Array.isArray(rule.nodes) || ["violations", "incomplete"].includes(category) && !rule.nodes.length) fail(SCOPE, `${item}.nodes must preserve the affected axe nodes`);
      for (const node of rule.nodes) {
        assertObject(node, `${item}.node`, SCOPE);
        if (!Array.isArray(node.target) || !node.target.length) fail(SCOPE, `${item}.node.target must preserve the axe selector`);
      }
    }
  }
  if (!keys.slice(1).some((category) => result[category].length)) fail(SCOPE, `${label} contains no evaluated axe rules`);
}

function validateScene(artifacts, evidenceRoot, seenFiles, label) {
  assertKeys(artifacts, ["screenshot", "dom"], ["screenshot", "dom"], label, SCOPE);
  let complete = true;
  for (const kind of ["screenshot", "dom"]) {
    const item = artifacts[kind];
    if (item === null) { complete = false; continue; }
    assertKeys(item, ["path", "sha256"], ["path", "sha256"], `${label}.${kind}`, SCOPE);
    assertString(item.path, `${label}.${kind}.path`, SCOPE);
    if (path.isAbsolute(item.path)) fail(SCOPE, `${label}.${kind}.path must be relative`);
    if (typeof item.sha256 !== "string" || !SHA256.test(item.sha256)) fail(SCOPE, `${label}.${kind}.sha256 must be SHA-256`);
    const file = resolveInside(evidenceRoot, item.path, `${label}.${kind}`, { mustExist: true, scope: SCOPE });
    if (fs.lstatSync(file).isSymbolicLink() || !fs.statSync(file).isFile()) fail(SCOPE, `${label}.${kind} must be a regular non-link file`);
    const real = fs.realpathSync(file), identity = process.platform === "win32" ? real.toLowerCase() : real;
    if (seenFiles.has(identity)) fail(SCOPE, `${label}.${kind} reuses another state artifact`);
    seenFiles.add(identity);
    if (hash(fs.readFileSync(file)) !== item.sha256.toLowerCase()) fail(SCOPE, `${label}.${kind} hash differs from the actual file`);
  }
  return complete;
}

function evaluateStateAudit(report, { probe, probeSha256, evidenceRoot }) {
  const doc = validateAuditProbe(probe), declarationHash = validateProbeHash(probeSha256);
  assertString(evidenceRoot, "evidenceRoot", SCOPE);
  const root = fs.realpathSync(path.resolve(evidenceRoot));
  const keys = ["schema", "scope", "engine", "target", "probe", "coverage", "states"];
  assertKeys(report, keys, keys, "accessibility artifact", SCOPE);
  if (report.schema !== SCHEMA || report.scope !== AUDIT_SCOPE) fail(SCOPE, "unsupported accessibility artifact schema or scope");
  assertKeys(report.engine, ["id", "version"], ["id", "version"], "engine", SCOPE);
  if (report.engine.id !== "axe-core") fail(SCOPE, "engine.id must be axe-core");
  assertString(report.engine.version, "engine.version", SCOPE);
  assertKeys(report.target, ["url", "viewport"], ["url", "viewport"], "target", SCOPE);
  assertKeys(report.target.viewport, ["width", "height"], ["width", "height"], "target.viewport", SCOPE);
  if (report.target.url !== doc.url || report.target.viewport.width !== doc.viewport.width || report.target.viewport.height !== doc.viewport.height) fail(SCOPE, "accessibility target differs from the declaration");
  assertKeys(report.probe, ["id", "sha256"], ["id", "sha256"], "probe", SCOPE);
  if (report.probe.id !== doc.id || report.probe.sha256 !== declarationHash) fail(SCOPE, "probe identity or original-byte hash differs from the declaration");
  const steps = doc.probes[0].steps;
  if (!Array.isArray(report.states) || report.states.length !== steps.length) fail(SCOPE, "states must cover every declared step, including unmeasured steps");
  const findings = [], seenFiles = new Set();
  let failed = false, unknown = report.engine.version === "unknown", incomplete = false, stopped = false;
  for (const [index, step] of steps.entries()) {
    const state = report.states[index], label = `states[${index}]`;
    const stateKeys = ["id", "status", "url", "elapsedMs", "assertions", "axe", "artifacts", "reason"];
    assertKeys(state, stateKeys, stateKeys, label, SCOPE);
    if (state.id !== step.id) fail(SCOPE, `${label}.id is missing, duplicated or reordered`);
    assertEnum(state.status, ["assessed", "assertion-failed", "error", "unmeasured"], `${label}.status`, SCOPE);
    if (!Number.isFinite(state.elapsedMs) || state.elapsedMs < 0 || !Array.isArray(state.assertions)) fail(SCOPE, `${label} has invalid observations`);
    if (stopped && state.status !== "unmeasured") fail(SCOPE, `${label} claims measurement after a stopped journey`);
    if (state.status === "unmeasured") {
      if (state.url !== null || state.elapsedMs !== 0 || state.assertions.length || state.axe !== null || state.artifacts !== null) fail(SCOPE, `${label} cannot claim measurements while unmeasured`);
      assertString(state.reason, `${label}.reason`, SCOPE);
      incomplete = true;
      stopped = true;
      findings.push({ code: "state-unmeasured", severity: "warning", stateId: step.id, message: state.reason });
      continue;
    }
    assertString(state.url, `${label}.url`, SCOPE);
    if (state.url !== doc.url) fail(SCOPE, `${label}.url differs from the actual declared target`);
    if (state.status === "assessed") {
      if (state.reason !== null) fail(SCOPE, `${label}.reason must be null for an assessed state`);
    } else assertString(state.reason, `${label}.reason`, SCOPE);
    let comparison = null;
    if (state.assertions.length) {
      if (state.assertions.length !== step.assertions.length) fail(SCOPE, `${label} has incomplete state assertions`);
      const observations = state.assertions.map((assertion, row) => {
        const expected = step.assertions[row];
        const assertionKeys = ["selector", "kind", ...(expected.kind === "attribute" ? ["name"] : []), "expected", "actual", "found", "matched"];
        assertKeys(assertion, assertionKeys, assertionKeys, `${label}.assertions[${row}]`, SCOPE);
        if (assertion.expected !== expected.equals) fail(SCOPE, `${label}.assertions[${row}] changes the expected literal`);
        const { expected: literal, matched, ...observation } = assertion;
        return observation;
      });
      comparison = evaluateStep(doc, step, state.elapsedMs, observations);
      comparison.assertions.forEach((assertion, row) => {
        if (state.assertions[row].matched !== assertion.matched) fail(SCOPE, `${label}.assertions[${row}].matched differs from recomputed evidence`);
      });
      if (comparison.status !== "passed") {
        failed = true;
        findings.push(...comparison.findings.map((finding) => ({ ...finding, stateId: step.id })));
      }
    }
    if (state.status === "assessed" && (!comparison || comparison.status !== "passed")) fail(SCOPE, `${label} cannot be assessed before reaching its declared state`);
    if (state.status === "assertion-failed" && (!comparison || comparison.status === "passed" || state.axe !== null)) fail(SCOPE, `${label} does not preserve its failed assertion`);
    if (state.axe !== null) {
      validateAxeResult(state.axe, report.engine.version, `${label}.axe`);
      for (const [category, severity, code] of [["violations", "error", "accessibility-violation"], ["incomplete", "warning", "accessibility-incomplete"]]) {
        for (const rule of state.axe[category]) findings.push({ code, severity, stateId: step.id, ruleId: rule.id, message: rule.help || rule.description || rule.id, nodes: rule.nodes });
      }
      if (state.axe.violations.length) failed = true;
      if (state.axe.incomplete.length) incomplete = true;
    } else if (state.status === "assessed") fail(SCOPE, `${label} is missing its axe execution`);
    if (!validateScene(state.artifacts, root, seenFiles, `${label}.artifacts`)) {
      unknown = true;
      findings.push({ code: "state-scene-incomplete", severity: "warning", stateId: step.id, message: "Screenshot or DOM scene evidence could not be collected" });
    }
    if (state.status === "error") {
      unknown = true;
      findings.push({ code: "state-capture-error", severity: "warning", stateId: step.id, message: state.reason });
    }
    if (state.status !== "assessed") stopped = true;
  }
  const coverage = coverageFor(report.states);
  assertKeys(report.coverage, ["expected", "assessed", "unmeasured"], ["expected", "assessed", "unmeasured"], "coverage", SCOPE);
  for (const key of Object.keys(coverage)) if (JSON.stringify(report.coverage[key]) !== JSON.stringify(coverage[key])) fail(SCOPE, `coverage.${key} differs from the recorded state order`);
  if (!coverage.assessed.length) unknown = true;
  if (report.engine.version === "unknown") findings.push({ code: "axe-version-unknown", severity: "warning", message: "The audit engine version is not attributable" });
  return { status: failed ? "failed" : unknown ? "unknown" : incomplete ? "incomplete" : "passed", scope: AUDIT_SCOPE, findings, coverage };
}

module.exports = { validateAuditProbe, captureStateAudit, evaluateStateAudit };
