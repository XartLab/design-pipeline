"use strict";

// Trusted checked-out project only. Discover a local runner, never a command from
// a reference/map. A single exact passing case owns each fresh trace file.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { spawnSync } = require("node:child_process");

const digest = bytes => createHash("sha256").update(bytes).digest("hex");
const inside = (root, file) => {
  const rel = path.relative(root, file);
  return rel !== "" && rel !== ".." && !rel.startsWith(".." + path.sep) && !path.isAbsolute(rel);
};
const testFile = name => typeof name === "string" && !name.startsWith("-") &&
  /(?:\.test|\.spec)\.[cm]?[jt]sx?$/.test(name) && !name.split(/[\\/]/).some(p => p.startsWith(".") || p === "node_modules" || p === "e2e");
function fileSource(root, name) {
  if (!testFile(name) || path.isAbsolute(name)) throw Error("not a native unit test path: " + name);
  const file = fs.realpathSync(path.join(root, name));
  if (!inside(root, file) || !fs.statSync(file).isFile()) throw Error("test must be inside project");
  return { file, source: digest(fs.readFileSync(file)) };
}

function runnerFor(root) {
  const manifest = path.join(root, "package.json");
  if (!fs.existsSync(manifest)) return { status: "unsupported", reason: "No root package.json; use a reviewed adapter for this runner" };
  const p = JSON.parse(fs.readFileSync(manifest, "utf8"));
  const deps = { ...p.dependencies, ...p.devDependencies };
  const vp = Object.hasOwn(deps, "vite-plus");
  const vitest = Object.hasOwn(deps, "vitest");
  const scripts = Object.values(p.scripts || {}).join("\n");
  const kind = vp && (!vitest || /\bvp test\b/.test(scripts)) ? "vite-plus" :
    vitest && (!vp || /\bvitest\b/.test(scripts)) ? "vitest" : null;
  if (!kind) return { status: "unsupported", reason: "No unambiguous declared Vitest or Vite+ runner" };
  const executable = path.join(root, "node_modules", ".bin", kind === "vite-plus" ? "vp" : "vitest");
  if (process.platform === "win32") return { status: "unsupported", kind, reason: "Native auto requires a direct executable; use a reviewed adapter on Windows" };
  if (!fs.existsSync(executable)) return { status: "missing", kind, reason: "Install the repository's locked dependencies first" };
  if (!inside(root, fs.realpathSync(executable))) return { status: "unsupported", kind, reason: "Runner executable resolves outside the project" };
  return { status: "ready", kind, executable };
}

function isolatedEnv(dir, extra = {}) {
  return { PATH: process.env.PATH, HOME: dir, TMPDIR: dir, TEMP: dir, TMP: dir,
    CI: "1", NODE_ENV: "test", VITEST_MAX_WORKERS: "2", ...extra };
}

function listCases(root, runner, name) {
  if (runner.status !== "ready") throw Error(runner.reason);
  const { file, source } = fileSource(root, name);
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "dp-native-list-"));
  try {
    const run = spawnSync(runner.executable, [...(runner.kind === "vite-plus" ? ["test"] : []),
      "list", name, "--json"], { cwd: root, env: isolatedEnv(work), shell: false,
      encoding: "utf8", timeout: 120000, maxBuffer: 8 * 1024 * 1024 });
    if (run.error || run.status !== 0) throw Error("native case listing blocked: " + name);
    const rows = JSON.parse(run.stdout);
    if (!Array.isArray(rows)) throw Error("invalid native case list");
    if (fileSource(root, name).source !== source) throw Error("test source changed during discovery: " + name);
    return rows.filter(row => typeof row.name === "string" && typeof row.file === "string" &&
      fs.realpathSync(path.resolve(root, row.file)) === file).slice(0, 200).map(row => ({
      file: name, source, check: row.name.replace(/ > /g, " "),
      project: row.projectName || null, line: row.location?.line || null,
      // Parameterized listing can report a template, not the expanded runtime name.
      template: /%[sdifjo#%]|\$[\w.]+/.test(row.name),
    }));
  } finally { fs.rmSync(work, { recursive: true, force: true }); }
}

function discoverNative(project, index, selectedFile) {
  const root = fs.realpathSync(project);
  const runner = runnerFor(root);
  return {
    ...runner,
    ...(selectedFile ? { cases: listCases(root, runner, selectedFile) } : {}),
    rules: index.rows.map(({ rule, tests }) => ({
      id: rule.id,
      draft: !!rule.draft,
      candidates: tests.filter(hit => testFile(hit.file)).map(hit => ({ file: hit.file, source: hit.sha256 })),
      ...(rule.from ? { from: rule.from } : {}),
    })),
  };
}

function validateEvents(raw) {
  const lines = raw.trim().split("\n");
  if (lines.length !== 1 || !lines[0]) throw Error("expected exactly one fresh event projection from the selected test");
  const events = JSON.parse(lines[0]);
  if (!Array.isArray(events) || !events.length || events.length > 5000 || events.some(event =>
    !event || typeof event !== "object" || Array.isArray(event) || typeof event.kind !== "string" ||
    !event.kind.trim() || Object.keys(event).length > 24 || Object.entries(event).some(([key, val]) =>
      /password|secret|credential|private.?key|token|__proto__/i.test(key) ||
      !(typeof val === "boolean" || Number.isFinite(val) || (typeof val === "string" && val.trim() && val.length <= 2000)))))
    throw Error("invalid native scalar event projection");
  return events;
}
const literal = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function passingCase(report, file, check) {
  if (report?.success !== true || report.numFailedTests !== 0 || !Array.isArray(report.testResults)) throw Error("native runner did not report success");
  const passed = report.testResults.flatMap(result =>
    (result.assertionResults || []).filter(test => test.status === "passed").map(test => ({ file: result.name, test })));
  if (passed.length !== 1 || report.numPassedTests !== 1 || passed[0].test.fullName !== check ||
      fs.realpathSync(path.resolve(passed[0].file)) !== file)
    throw Error("runner did not report exactly one matching passing file/fullName");
  return passed[0].test.fullName;
}

function runNative(project, index) {
  const root = fs.realpathSync(project);
  const runner = runnerFor(root);
  if (runner.status !== "ready") throw Error(runner.reason);
  const pairs = new Map();
  for (const { rule } of index.rows) {
    if (rule.draft && rule.from) throw Error("draft cannot bind native evidence: " + rule.id);
    if (rule.draft || !rule.from) continue;
    const { file, check, source } = rule.from;
    const verified = fileSource(root, file);
    if (verified.source !== source) throw Error("stale test source: " + file);
    const key = JSON.stringify([file, check]);
    pairs.set(key, { file, check, source, absolute: verified.file });
  }
  if (!pairs.size || pairs.size > 12) throw Error("native auto needs 1–12 reviewed exact from.file/check/source cases");
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "dp-native-"));
  const suites = new Map();
  try {
    for (const c of pairs.values()) {
      const dir = fs.mkdtempSync(path.join(work, "case-"));
      const report = path.join(dir, "report.json"), trace = path.join(dir, "events.jsonl");
      const env = isolatedEnv(dir, { DP_NATIVE_TRACE_FILE: trace });
      const args = [...(runner.kind === "vite-plus" ? ["test"] : []), "run", c.file,
        "--testNamePattern", "^" + literal(c.check).replace(/ /g, "(?: > | )") + "$", "--reporter=json", "--outputFile=" + report];
      const run = spawnSync(runner.executable, args, { cwd: root, env, shell: false, encoding: "utf8",
        timeout: 180000, maxBuffer: 8 * 1024 * 1024 });
      if (run.error || run.status !== 0) throw Error("native case failed or blocked: " + c.file + " / " + c.check +
        " (" + (run.error?.code || run.status || run.signal || "unknown") + ")");
      if (fileSource(root, c.file).source !== c.source) throw Error("test source changed during execution: " + c.file);
      if (!fs.existsSync(report)) throw Error("native runner did not write its fresh JSON report");
      const check = passingCase(JSON.parse(fs.readFileSync(report, "utf8")), c.absolute, c.check);
      if (!fs.existsSync(trace)) throw Error("passing case needs observed events in DP_NATIVE_TRACE_FILE: " + check);
      if (fs.statSync(trace).size > 4 * 1024 * 1024) throw Error("native event projection too large");
      const events = validateEvents(fs.readFileSync(trace, "utf8"));
      const suite = suites.get(c.file) || { file: c.file, passed: 0, checks: [], traces: [],
        generator: { source: c.source, runner: runner.kind } };
      suite.passed++;
      suite.checks.push(check);
      suite.traces.push({ check, events, reportSha256: digest(fs.readFileSync(report)), traceSha256: digest(fs.readFileSync(trace)) });
      suites.set(c.file, suite);
    }
    return Array.from(suites.values());
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}

module.exports = { discoverNative, runNative, runnerFor, passingCase, validateEvents };
