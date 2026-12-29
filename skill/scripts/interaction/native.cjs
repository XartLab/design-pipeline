"use strict";

// A reviewed adapter supplies the allowed test layout. Text nominates a case,
// never a command, path, argument or environment value. The local project and
// its installed dependencies must also be trusted: this is not a sandbox.
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { spawnSync } = require("node:child_process");
const { walkSources } = require("./semantic.cjs");
const digest = value => createHash("sha256").update(value).digest("hex");
const normalize = text => text.toLowerCase().replace(/[_-]/g, "");
const text = value => typeof value === "string" && value.trim() && value.length <= 2000;
const record = value => !!value && typeof value === "object" && !Array.isArray(value);
const exact = (value, keys) => record(value) && Object.keys(value).length === keys.length &&
  keys.every(key => Object.hasOwn(value,key));
const list = (xs,max) => Array.isArray(xs) && xs.length > 0 && xs.length <= max;

// Only live, validated observations bypass the *panel-specific* port linker.
// A serialized report, a modified suite or an adapter flag cannot opt out.
const validated = new WeakMap();
function isNativeSuite(suite) {
  return validated.has(suite) && validated.get(suite) === digest(JSON.stringify(suite));
}

function safeData(value, depth = 0) {
  if (depth > 12) return false;
  if (typeof value === "string") return value.length <= 2000;
  if (Array.isArray(value)) return value.length <= 5000 && value.every(v => safeData(v, depth + 1));
  if (!record(value)) return value === null || typeof value === "boolean" || Number.isFinite(value);
  return Object.keys(value).length <= 128 && Object.entries(value).every(([key,v]) =>
    key.length <= 128 && !/(?:^__proto__$|^prototype$|^constructor$|secret|password|credential|token|authorization|cookie|api[_-]?key)/i.test(key)
    && safeData(v, depth + 1));
}

function validate(report) {
  if (!exact(report, ["checks","recovery","controls","ui"]) || !safeData(report) ||
      report.ui?.observed !== true || report.recovery?.restored !== true ||
      !list(report.controls, 256) || !report.controls.every(c =>
        exact(c, ["name","rejected"]) && text(c.name) && c.rejected === true) ||
      !list(report.checks, 256) || !report.checks.every(c =>
        exact(c, ["check","events"]) && text(c.check) && list(c.events, 5000) &&
        c.events.every(e => record(e) && text(e.kind))) ||
      new Set(report.checks.map(c => c.check)).size !== report.checks.length)
    throw Error("invalid native observation");
}

function nativeJourney({ root, work, env, index, eligible, pin }) {
  const candidates = [];
  const rules = index.rows.filter(row => row.rule.basis === "documented");
  // The ranked semantic index is capped at five hits per rule. Scan the allowed
  // layout for competitors too, so ranking cannot hide ambiguity.
  const stats = walkSources(root, ({ name, test, raw }) => {
    if (!test || !eligible(name)) return;
    const body = normalize(raw);
    if (rules.some(({rule}) => rule.terms.every(group => group.some(word => body.includes(normalize(word))))))
      candidates.push({file:name, source:digest(raw)});
  });
  if (!candidates.length && !pin) return null;
  const blocked = reason => ({ status:"unsupported", reason,
    counts:{ paths:candidates.length, truncated:stats.truncated, skipped:stats.skipped } });
  if (stats.truncated || stats.skipped) return blocked("incomplete native test scan");
  if (candidates.length !== 1) return blocked(candidates.length ? "ambiguous native tests" : "no matching native test");
  const {file, source} = candidates[0];
  if (!rules.some(row => row.tests.some(hit => hit.file === file && !hit.missing.length && hit.sha256 === source)))
    return blocked("unconfirmed native test source");
  const trusted = (pin || "").split(",").map(s => s.trim());
  if (!trusted.every(s => /^[a-f0-9]{64}$/.test(s)) || !trusted.includes(source))
    return blocked("native test requires a reviewed SHA-256");

  const entry = path.join(root,file);
  function verify() {
    if (fs.realpathSync(entry) !== entry || digest(fs.readFileSync(entry)) !== source)
      throw Error("changed native test source");
  }
  function run(control) {
    const home = fs.mkdtempSync(path.join(work, "native-"));
    verify();
    const result = spawnSync(process.execPath, [entry], {
      cwd:root, shell:false, windowsHide:true, stdio:["ignore","pipe","pipe"],
      encoding:"utf8", timeout:300000, killSignal:"SIGKILL", maxBuffer:2*1024*1024,
      env:{ HOME:home, TMPDIR:home, TEMP:home, TMP:home, PATH:env.PATH,
        SystemRoot:env.SystemRoot, KV_CHROMIUM:env.KV_CHROMIUM,
        ...(control && { DP_NEGATIVE_CONTROL:"1" }) },
    });
    verify();
    if (result.error || result.signal || result.status !== (control ? 1 : 0))
      throw Error(control ? "native control did not reject" : "native test failed");
    const line = result.stdout.replace(/\r?\n$/, "");
    if (/[\r\n]/.test(line)) throw Error("multiple native test outputs");
    try { return JSON.parse(line); }
    catch { throw Error("invalid native test output"); }
  }
  const report = run(false);
  validate(report);
  const checks = report.checks.map(c => c.check);
  const result = run(true);
  const negatives = Array.isArray(result) ? result : [result];
  if (!list(negatives, checks.length) || !negatives.every(n =>
      exact(n, ["check","reason","rejected"]) && checks.includes(n.check) &&
      text(n.reason) && n.rejected === true) ||
      new Set(negatives.map(n => n.check)).size !== negatives.length)
    throw Error("unconfirmed native control");
  const [negative] = negatives;
  const suite = {file, passed:checks.length, checks, traces:report.checks,
    generator:{mode:"native", source, negative, negatives}, replay:report};
  validated.set(suite, digest(JSON.stringify(suite)));
  return [suite];
}

module.exports = { nativeJourney, isNativeSuite };
