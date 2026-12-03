"use strict";

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { spawn } = require("node:child_process");
const test = require("node:test");
const { resolveChrome } = require("../skill/scripts/film-capture-core.cjs");

const ROOT = path.resolve(__dirname, "..");
const CLI = path.join(ROOT, "skill", "scripts", "designer-pipeline.cjs");
const ADAPTER = path.join(ROOT, "skill", "adapters", "playwright.cjs");
const FIXTURE = path.join(__dirname, "fixtures", "stateful-audit-page.html");
const PLAYWRIGHT = path.join(ROOT, "node_modules", "playwright");
const AXE = path.join(ROOT, "node_modules", "axe-core");
// QA resolves the host executable before isolating HOME; never rely on a browser cache there.
const CHROME = resolveChrome();
const hash = bytes => crypto.createHash("sha256").update(bytes).digest("hex");
const readJson = file => JSON.parse(fs.readFileSync(file, "utf8"));
const writeJson = (file, value) => fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);

// The public command launches a synchronous adapter internally. Keeping that command in a
// separate, asynchronous process lets this test's local HTTP server keep serving the browser.
function run(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [CLI, ...args, "--root", ROOT, "--json"], {
      cwd: ROOT,
      windowsHide: true,
      timeout: 90000,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "", stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", chunk => { stdout += chunk; });
    child.stderr.on("data", chunk => { stderr += chunk; });
    child.once("error", reject);
    child.once("close", (status, signal) => {
      try {
        assert.equal(signal, null, `public CLI was terminated: ${signal}\n${stderr}`);
        const output = JSON.parse(stdout);
        resolve({ status, output, stdout, stderr });
      } catch (error) {
        reject(new Error(`public CLI did not return JSON: ${stdout}\n${stderr}`, { cause: error }));
      }
    });
  });
}

async function specimen(t, fixed = false) {
  const work = path.join(ROOT, ".design-pipeline");
  fs.mkdirSync(work, { recursive: true });
  const dir = fs.mkdtempSync(path.join(work, "state-audit-test-"));
  const relative = path.relative(work, dir);
  assert.ok(relative && !relative.startsWith("..") && !path.isAbsolute(relative));
  const html = fs.readFileSync(FIXTURE);
  const server = http.createServer((request, response) => {
    if (new URL(request.url, "http://127.0.0.1").pathname !== "/specimen.html") {
      response.writeHead(404).end("Not found");
      return;
    }
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    response.end(html);
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  let scene;
  t.after(async () => {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    if (scene?.retainOnFailure && !scene.finished) {
      t.diagnostic(`State audit failure evidence retained at ${dir}`);
      return;
    }
    // Only this test's verified, newly created workspace directory is removed.
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const url = `http://127.0.0.1:${server.address().port}/specimen.html${fixed ? "?fixed=1" : ""}`;
  const probe = {
    schema: "design-pipeline.interaction-probe.v1",
    id: "state-audit-specimen",
    url,
    viewport: { width: 1000, height: 800 },
    probes: [{
      id: "request-recovery",
      target: "#journey",
      steps: [
        { id: "initial", timeoutMs: 500, assertions: [
          { selector: "#state-message", kind: "text", equals: "Ready" },
          { selector: "#error-panel", kind: "visible", equals: false },
          { selector: "#retry-count", kind: "text", equals: "0" },
        ] },
        { id: "error", input: { kind: "click", selector: "#submit" }, timeoutMs: 500, assertions: [
          { selector: "#state-message", kind: "text", equals: "Request failed" },
          { selector: "#error-panel", kind: "visible", equals: true },
          { selector: "#journey", kind: "attribute", name: "data-state", equals: "error" },
        ] },
        { id: "recovery", input: { kind: "click", selector: "#retry" }, timeoutMs: 500, assertions: [
          { selector: "#state-message", kind: "text", equals: "Request recovered" },
          { selector: "#error-panel", kind: "visible", equals: false },
          { selector: "#retry-count", kind: "text", equals: "1" },
          { selector: "#submit", kind: "focused", equals: true },
        ] },
      ],
    }],
  };
  const probeFile = path.join(dir, "probe.json");
  writeJson(probeFile, probe);
  scene = { dir, url, probe, probeFile, outputRoot: path.join(dir, "evidence") };
  return scene;
}

async function capture(scene, options = {}) {
  const args = ["evidence", "capture", "--project-root", ROOT,
    "--adapter-path", options.adapter || ADAPTER, "--output-root", scene.outputRoot,
    "--url", scene.url, "--probe", scene.probeFile,
    "--playwright-module", PLAYWRIGHT, "--chrome", CHROME, "--timeout-ms", "55000"];
  if (options.axe !== false) args.push("--axe-core-module", options.axe || AXE);
  const result = await run(args);
  if (result.status !== 0) return result;
  const receipt = result.output.receipt.receipt || result.output.receipt;
  assert.equal(receipt.schema, "design-pipeline.evidence-receipt.v1");
  const receiptFile = path.join(scene.outputRoot, "receipt.json");
  writeJson(receiptFile, receipt);
  const auditFile = path.join(scene.outputRoot, receipt.artifacts.accessibility);
  return { ...result, receipt, receiptFile, auditFile, report: readJson(auditFile) };
}

function check(scene, captured) {
  return run(["evidence", "check", "--receipt", captured.receiptFile,
    "--probe", scene.probeFile, "--evidence-root", scene.outputRoot, "--require-files"]);
}

function assertCaptured(captured) {
  assert.equal(captured.status, 0, captured.stdout || captured.stderr);
  assert.equal(captured.output.ok, true);
  assert.equal(captured.receipt.status, "partial", "unknown performance does not become a complete receipt");
  assert.equal(captured.report.schema, "design-pipeline.state-audit.v1");
  assert.equal(captured.report.scope, "declared-states-automated-accessibility");
  assert.equal(captured.report.engine.id, "axe-core");
}

function assertScenes(scene, report) {
  assert.deepEqual(report.coverage.expected, ["initial", "error", "recovery"]);
  assert.deepEqual(report.states.map(state => state.id), report.coverage.expected);
  for (const state of report.states.filter(state => state.status === "assessed")) {
    assert.equal(state.url, scene.url);
    assert.ok(state.assertions.every(assertion => assertion.found && assertion.matched));
    for (const kind of ["screenshot", "dom"]) {
      const artifact = state.artifacts[kind];
      assert.ok(artifact.path.startsWith("states/"), `${kind} must retain the individual state's scene`);
      const bytes = fs.readFileSync(path.join(scene.outputRoot, artifact.path));
      assert.equal(hash(bytes), artifact.sha256);
    }
    for (const collection of ["violations", "incomplete", "passes", "inapplicable"]) {
      assert.ok(Array.isArray(state.axe[collection]), `raw axe ${collection} must be preserved`);
    }
  }
}

test("real browser finds error-only label and contrast defects, then observes recovery", async t => {
  const scene = await specimen(t);
  const captured = await capture(scene);
  assertCaptured(captured);
  assertScenes(scene, captured.report);
  assert.deepEqual(captured.report.coverage.assessed, ["initial", "error", "recovery"]);
  assert.deepEqual(captured.report.coverage.unmeasured, []);
  const [initial, error, recovery] = captured.report.states;
  assert.equal(initial.axe.violations.length, 0, "the starting page alone would pass");
  assert.equal(initial.axe.incomplete.length, 0);
  assert.ok(error.axe.violations.some(violation => violation.id === "label"));
  assert.ok(error.axe.violations.some(violation => violation.id === "color-contrast"));
  assert.equal(recovery.axe.violations.length, 0, "the actual Retry action removes both error-only defects");
  assert.equal(recovery.axe.incomplete.length, 0);
  const checked = await check(scene, captured);
  assert.equal(checked.status, 2, checked.stdout);
  assert.equal(checked.output.audit.status, "failed");
});

test("the repaired variant passes the complete declared journey while collection remains partial", async t => {
  const scene = await specimen(t, true);
  const captured = await capture(scene);
  assertCaptured(captured);
  assertScenes(scene, captured.report);
  assert.equal(captured.report.target.url, scene.url);
  assert.deepEqual(captured.report.coverage.assessed, ["initial", "error", "recovery"]);
  for (const state of captured.report.states) {
    assert.equal(state.axe.violations.length, 0, state.id);
    assert.equal(state.axe.incomplete.length, 0, state.id);
  }
  const checked = await check(scene, captured);
  assert.equal(checked.status, 0, checked.stdout);
  assert.equal(checked.output.audit.status, "passed");
  assert.equal(checked.output.receipt.status, "partial");
});

test("an unmet state assertion retains the scene and stops before the Retry action", async t => {
  const scene = await specimen(t, true);
  scene.probe.probes[0].steps[1].assertions[0].equals = "This state cannot be reached";
  writeJson(scene.probeFile, scene.probe);
  const captured = await capture(scene);
  assertCaptured(captured);
  assert.deepEqual(captured.report.states.map(state => state.status), ["assessed", "assertion-failed", "unmeasured"]);
  assert.deepEqual(captured.report.coverage.assessed, ["initial"]);
  assert.deepEqual(captured.report.coverage.unmeasured, ["error", "recovery"]);
  const error = captured.report.states[1], recovery = captured.report.states[2];
  assert.equal(error.assertions[0].actual, "Request failed");
  assert.equal(error.assertions[0].matched, false);
  assert.equal(error.axe, null);
  assert.ok(fs.existsSync(path.join(scene.outputRoot, error.artifacts.screenshot.path)));
  const html = fs.readFileSync(path.join(scene.outputRoot, error.artifacts.dom.path), "utf8");
  assert.match(html, /<output id="retry-count">0<\/output>/, "later recovery input must not execute");
  assert.equal(recovery.url, null);
  assert.equal(recovery.artifacts, null);
  assert.equal(recovery.axe, null);
  const checked = await check(scene, captured);
  assert.equal(checked.status, 2, checked.stdout);
  assert.notEqual(checked.output.audit.status, "passed");
});

test("a state that changes during the axe scan retains its drifted scene and stops the journey", async t => {
  const scene = await specimen(t, true);
  scene.url += "&drift=1";
  scene.probe.url = scene.url;
  writeJson(scene.probeFile, scene.probe);
  const captured = await capture(scene);
  assertCaptured(captured);
  const [initial, error, recovery] = captured.report.states;
  assert.equal(initial.status, "error", "pre-scan assertions cannot certify a state that changed during measurement");
  assert.ok(initial.assertions.every(assertion => assertion.found && assertion.matched), "the declared state was reached before axe injection");
  assert.match(initial.reason, /after axe/i);
  assert.ok(initial.axe, "the completed scan is retained alongside the state drift failure");
  assert.deepEqual([error.status, recovery.status], ["unmeasured", "unmeasured"]);
  assert.deepEqual(captured.report.coverage.assessed, []);
  assert.deepEqual(captured.report.coverage.unmeasured, ["initial", "error", "recovery"]);
  for (const kind of ["screenshot", "dom"]) {
    const artifact = initial.artifacts[kind];
    assert.equal(hash(fs.readFileSync(path.join(scene.outputRoot, artifact.path))), artifact.sha256);
  }
  const html = fs.readFileSync(path.join(scene.outputRoot, initial.artifacts.dom.path), "utf8");
  assert.match(html, /id="state-message"[^>]*>Changed during scan<\/p>/);
  assert.match(html, /<output id="retry-count">0<\/output>/);
  const checked = await check(scene, captured);
  assert.equal(checked.status, 2, checked.stdout);
  assert.equal(checked.output.audit.status, "unknown");
});

test("requested audits reject missing axe and unsupported adapters before publishing evidence", async t => {
  const scene = await specimen(t, true);
  for (const axe of [false, path.join(scene.dir, "missing-axe")]) {
    const result = await capture(scene, { axe });
    assert.equal(result.status, 1, result.stdout);
    assert.equal(result.output.ok, false);
    assert.match(result.stdout, /axe/i);
    assert.equal(fs.existsSync(scene.outputRoot), false);
  }
  const adapter = path.join(scene.dir, "custom-adapter.cjs");
  const marker = path.join(scene.dir, "adapter-executed.txt");
  fs.writeFileSync(adapter, `require("node:fs").writeFileSync(${JSON.stringify(marker)}, "executed");\nprocess.stdout.write("{}");\n`);
  const result = await capture(scene, { adapter });
  assert.equal(result.status, 1, result.stdout);
  assert.equal(result.output.ok, false);
  assert.match(result.stdout, /adapter/i);
  assert.equal(fs.existsSync(marker), false, "a custom adapter cannot silently ignore a requested audit");
  assert.equal(fs.existsSync(scene.outputRoot), false);
});

test("public checks retain inconclusive quality and reject tampering or missing audit evidence", async t => {
  const scene = await specimen(t, true);
  scene.retainOnFailure = true;
  const captured = await capture(scene);
  assertCaptured(captured);
  const baseline = await check(scene, captured);
  writeJson(path.join(scene.dir, "baseline-check.json"), baseline.output);
  assert.equal(baseline.status, 0, baseline.stdout);

  for (const kind of ["screenshot", "dom"]) {
    const file = path.join(scene.outputRoot, captured.report.states[1].artifacts[kind].path);
    const original = fs.readFileSync(file);
    fs.appendFileSync(file, "tampered");
    let rejected = await check(scene, captured);
    assert.equal(rejected.status, 1, `changed nested ${kind}: ${rejected.stdout}`);
    assert.equal(rejected.output.ok, false);
    fs.writeFileSync(file, original);
    fs.unlinkSync(file);
    rejected = await check(scene, captured);
    assert.equal(rejected.status, 1, `missing nested ${kind}: ${rejected.stdout}`);
    fs.writeFileSync(file, original);
  }

  const originalProbe = fs.readFileSync(scene.probeFile);
  fs.appendFileSync(scene.probeFile, "\n");
  const changedProbe = await check(scene, captured);
  assert.equal(changedProbe.status, 1, changedProbe.stdout);
  fs.writeFileSync(scene.probeFile, originalProbe);

  const originalAudit = fs.readFileSync(captured.auditFile);
  const originalReceipt = fs.readFileSync(captured.receiptFile);
  async function checkChangedReport(mutate) {
    const report = JSON.parse(originalAudit);
    mutate(report);
    writeJson(captured.auditFile, report);
    // Rebind the outer receipt so the result proves audit semantics, not its outer hash.
    const receipt = JSON.parse(originalReceipt);
    receipt.hashes.accessibility = hash(fs.readFileSync(captured.auditFile));
    writeJson(captured.receiptFile, receipt);
    return check(scene, captured);
  }

  const inconclusive = await checkChangedReport(report => {
    const axe = report.states[1].axe;
    const index = axe.passes.findIndex(rule => rule.nodes.length > 0);
    assert.ok(index >= 0, "a real evaluated rule supplies affected nodes for the review fixture");
    // Reclassify a captured rule to exercise the checker without another browser run.
    axe.incomplete.push(axe.passes.splice(index, 1)[0]);
  });
  assert.equal(inconclusive.status, 2, inconclusive.stdout);
  assert.equal(inconclusive.output.audit.status, "incomplete");

  for (const mutate of [
    report => { report.states.splice(1, 1); },
    report => { [report.states[0], report.states[1]] = [report.states[1], report.states[0]]; },
    report => { report.states[1].url += "&different-target=1"; },
    report => {
      for (const category of ["violations", "incomplete", "passes", "inapplicable"]) {
        report.states[1].axe[category] = [];
      }
    },
    report => { report.states[1].artifacts.screenshot.path = "../outside.png"; },
  ]) {
    const rejected = await checkChangedReport(mutate);
    assert.equal(rejected.status, 1, rejected.stdout);
    assert.equal(rejected.output.ok, false);
  }
  fs.writeFileSync(captured.auditFile, originalAudit);
  fs.writeFileSync(captured.receiptFile, originalReceipt);
  scene.finished = true;
});
