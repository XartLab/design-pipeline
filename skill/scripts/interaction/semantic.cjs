"use strict";

// The researching agent freezes claims before inspecting the target. Text matches
// nominate files only. Only one freshly observed trace may witness a sequence.
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { fail, readJson } = require("../contract-utils.cjs");

const text = value => typeof value === "string" && value.trim().length > 0 && value.length <= 2000;
const list = (value, max) => Array.isArray(value) && value.length > 0 && value.length <= max;
const digest = value => createHash("sha256").update(value).digest("hex");
const normalize = value => value.toLowerCase().replace(/[_-]/g, "");
const variable = x => typeof x === "string" && x.startsWith("$");
function validate(doc) {
  const invalid = reason => fail("semantic map", reason);
  if (!text(doc?.entry) || new URL(doc.entry).protocol !== "https:" || !list(doc.rules, 64))
    invalid("expected official HTTPS entry and 1–64 rules");
  if (doc.conflicts !== undefined && (!list(doc.conflicts, 64) || !doc.conflicts.every(x =>
    text(x.term) && text(x.context) && text(x.reason)))) invalid("invalid conflicting vocabulary");
  if (doc.unit !== undefined && !text(doc.unit)) invalid("invalid unit");
  if (doc.acceptance !== undefined) {
    const a = doc.acceptance;
    if (!list(a?.markets, 8) || new Set(a.markets).size !== a.markets.length ||
        !a.markets.every(m => text(m) && !variable(m)) ||
        (a.scenarios !== undefined && (!list(a.scenarios, 12) || !a.scenarios.every(m => text(m) && !variable(m)))))
      invalid("acceptance needs distinct market literals and optional additional scenarios");
  }
  const ids = new Set();
  for (const rule of doc.rules) {
    if (!text(rule?.id) || ids.has(rule.id) || !text(rule.claim) || !text(rule.scope) ||
        !["documented", "hypothesis", "control"].includes(rule.basis) ||
        !text(rule.source) || new URL(rule.source).protocol !== "https:" || !text(rule.section))
      invalid("missing provenance, invalid basis or duplicate rule");
    ids.add(rule.id);
    if (rule.from !== undefined && (!text(rule.from?.file) || !text(rule.from.check) ||
        !/^[a-f0-9]{64}$/.test(rule.from.source))) invalid("invalid case binding");
    if (!list(rule.terms, 8) || !rule.terms.every(group => list(group, 8) &&
      group.every(term => text(term) && normalize(term).length >= 2))) invalid("invalid search concepts");
    if (rule.draft !== undefined && rule.draft !== true) invalid("draft is true or absent");
    if (!list(rule.events, 24)) invalid("expected ordered observations");
    const vars = new Set();
    for (const event of rule.events) {
      if (event?.kind === "actual" && (!rule.from || !Number.isSafeInteger(event.line) || event.line < 1 ||
          !text(event.field) || variable(event.field) || !Object.hasOwn(event, "value")))
        invalid("raw event needs case, field, line and value");
      if (!text(event?.kind) || variable(event.kind) || Object.keys(event).length > 24 ||
          !Object.values(event).every(x => text(x) || typeof x === "boolean" || Number.isFinite(x)))
        invalid("expected a concrete event kind and scalar constraints");
      for (const value of Object.values(event)) if (variable(value)) vars.add(value);
    }
    if (rule.acceptance !== undefined && (!doc.acceptance || !doc.acceptance.markets.includes(rule.acceptance?.market) ||
        !text(rule.acceptance?.scenario) || variable(rule.acceptance.scenario) ||
        !rule.events.some(event => event.market === rule.acceptance.market) ||
        rule.events.some(event => Object.hasOwn(event, "market") && event.market !== rule.acceptance.market)))
      invalid("acceptance cell needs an explicit matching market observation");
    if (rule.featureExtent !== undefined && !["full", "partial"].includes(rule.featureExtent))
      invalid("feature extent must be full or partial");
    if (rule.featureIdentity !== undefined && (!rule.from || !variable(rule.featureIdentity) ||
        rule.events.filter(event => Object.entries(event).some(([key, value]) => key !== "kind" && value === rule.featureIdentity)).length < 2))
      invalid("feature identity must be repeated across two bound observations");
    if (rule.distinct !== undefined && (!list(rule.distinct, 24) || !rule.distinct.every(group =>
      list(group, 24) && new Set(group).size >= 2 && group.every(key => vars.has(key)))))
      invalid("invalid distinct variables");
    if (rule.oneOf !== undefined && (!list(rule.oneOf, 16) || !rule.oneOf.every(choice =>
      choice && list(Object.keys(choice), 12) && Object.entries(choice).every(([a,b]) =>
        vars.has(a) && vars.has(b) && a !== b)))) invalid("invalid identity alternatives");
    if (rule.opposite !== undefined && (!text(rule.opposite) ||
        typeof rule.events.at(-1)[rule.opposite] !== "boolean")) invalid("expected a final boolean contrast");
  }
  return doc;
}

function walkSources(root, visit) {
  const stats = { scanned: 0, skipped: 0, bytes: 0, truncated: false };
  function walk(dir) {
    for (const item of fs.readdirSync(dir, { withFileTypes: true }).sort((a,b) => a.name.localeCompare(b.name))) {
      if (stats.scanned >= 20000 || stats.bytes >= 200000000) { stats.truncated = true; return; }
      if (item.name.startsWith(".") || item.isSymbolicLink()) continue;
      const full = path.join(dir, item.name);
      if (item.isDirectory()) {
        if (!["node_modules","vendor","build","dist","target","coverage","__pycache__"].includes(item.name)) walk(full);
        continue;
      }
      if (!item.isFile() || !/\.(?:[mc]?[jt]sx?|py|rs|go|java|kt|swift|vue|svelte|rb|cs|sql)$/i.test(item.name)) continue;
      const size = fs.statSync(full).size;
      if (size > 1000000) { stats.skipped++; continue; }
      stats.scanned++;
      stats.bytes += size;
      const name = path.relative(root, full).split(path.sep).join("/");
      const test = /(?:^|[./_-])(?:tests?|specs?|__tests__|e2e|fixtures?|harness|mocks?)(?:[./_-]|$)/i.test(name);
      const raw = fs.readFileSync(full, "utf8");
      visit({ name, test, raw });
    }
  }
  walk(root);
  return stats;
}

function discover(root, file) {
  const doc = validate(readJson(file, "semantic map"));
  let feature;
  if (doc.freeze !== undefined) {
    const original = fs.readFileSync(file.replace(/\.json$/, "") + ".freeze.json");
    const frozen = JSON.parse(original);
    if (digest(original) !== doc.freeze || frozen.entry !== doc.entry || !Array.isArray(frozen.rules) ||
        JSON.stringify(frozen.rules) !== JSON.stringify(doc.rules.filter(x => x.basis === "documented").map(x => x.claim)) ||
        doc.rules.some(x => x.basis === "documented" && x.source !== frozen.source))
      fail("semantic map", "frozen source or claims changed");
    if (frozen.unit !== undefined) {
      const byId = new Map(doc.rules.map(rule => [rule.id, rule]));
      if (frozen.unit !== doc.unit || !Array.isArray(frozen.evidence) || !Array.isArray(frozen.relations) ||
          frozen.evidence.some(item => byId.get(item.rule)?.basis !== "documented" ||
            digest(byId.get(item.rule).claim) !== item.sha256 || !text(item.node)) ||
          frozen.relations.some(item => byId.get(item.rule)?.basis !== "hypothesis" ||
            !text(item.from) || !text(item.to) || !/^[a-f0-9]{64}$/.test(item.sha256)))
        fail("semantic map", "frozen feature rule identity changed");
      feature = { unit: frozen.unit, evidence: frozen.evidence, relations: frozen.relations };
    }
  }
  const conflicts = [];
  const rows = doc.rules.map(rule => ({ rule, code: [], tests: [] }));
  const stats = walkSources(root, ({ name, test, raw }) => {
    const body = normalize(raw);
    const blocked = (doc.conflicts || []).filter(x => body.includes(normalize(x.term)) && body.includes(normalize(x.context)));
    if (blocked.length && conflicts.length < 50) conflicts.push({ file: name, blocked });
    for (const row of rows) {
      const hits = row.rule.terms.map(group => group.find(term => body.includes(normalize(term)) &&
        !blocked.some(x => normalize(x.term) === normalize(term))));
      const matched = hits.filter(Boolean);
      if (!matched.length) continue;
      const pool = test ? row.tests : row.code;
      pool.push({ file: name, matched, priority: matched.reduce((n,x) => n + (body.includes(x.toLowerCase() + "(") ? 1 : 0), 0), missing: row.rule.terms.filter((_, i) => !hits[i]).map(group => group[0]) });
      pool.sort((a,b) => b.matched.length - a.matched.length || b.priority - a.priority || a.file.localeCompare(b.file));
      if (pool.length > 5) pool.pop();
    }
  });
  for (const row of rows) {
    for (const hit of [...row.code, ...row.tests]) {
      const raw = fs.readFileSync(path.join(root, hit.file), "utf8");
      hit.sha256 = digest(raw);
      const lines = raw.split("\n").map(normalize);
      hit.lines = hit.matched.map(term => lines.findIndex(line => line.includes(normalize(term))) + 1 || null);
    }
  }
  return { entry: doc.entry, unit: doc.unit, conflicts, freeze: doc.freeze, reference: digest(JSON.stringify(doc)), stats, rows, ...(doc.acceptance ? { acceptance: doc.acceptance } : {}), ...(feature ? { feature } : {}) };
}

// Find an ordered subsequence. Backtrack over competing identities, but never
// splice observations from different cases, entities or separate test runs.
function match(rule, events) {
  let best = [], budget = 50000;
  function visit(start, bindings, positions) {
    if (positions.length > best.length) best = positions;
    if (positions.length === rule.events.length) return true;
    const pattern = rule.events[positions.length];
    for (let i = start; i < events.length; i++) {
      if (--budget < 0) return false;
      const next = new Map(bindings);
      const ok = Object.entries(pattern).every(([key, expected]) => {
        if (!Object.hasOwn(events[i], key)) return false;
        const value = events[i][key];
        if (!variable(expected)) return value === expected;
        if (!(text(value) || Number.isFinite(value)) || value === "unknown") return false;
        if (next.has(expected)) return value === next.get(expected);
        if (rule.distinct?.some(group => group.includes(expected) && group.some(k => next.get(k) === value))) return false;
        next.set(expected, value);
        return true;
      });
      // Keep related identities together. A selected pair must come from one alternative.
      if (ok && rule.oneOf && !rule.oneOf.some(choice => Object.entries(choice).every(([a,b]) =>
        !next.has(a) || !next.has(b) || next.get(a) === next.get(b)))) continue;
      if (ok && visit(i + 1, next, positions.concat(i))) return true;
    }
    return false;
  }
  const complete = visit(0, new Map(), []);
  return { complete, positions: best, truncated: budget < 0 };
}

function compare(index, isolation, { boundOnly = false } = {}) {
  const traces = [];
  for (const suite of isolation) {
    for (const trace of suite.traces || []) {
      if (!text(suite.file) || !text(trace.check) || !list(trace.events, 5000) ||
          !Array.isArray(suite.checks) || suite.passed !== suite.checks.length ||
          suite.checks.filter(title => title === trace.check).length !== 1)
        fail("semantic map", "trace requires one executed passing test");
      traces.push({ ...trace, file: suite.file, source: suite.generator?.source });
    }
  }
  const rows = index.rows.map(row => {
    const { rule } = row;
    const candidates = row.tests.map(hit => ({ ...hit,
      executed: isolation.find(item => item.file === hit.file)?.passed || 0 }));
    const scoped = rule.from ? traces.filter(t => t.file === rule.from.file &&
      t.check === rule.from.check && t.source === rule.from.source) : boundOnly ? [] : traces;
    if (rule.from && isolation.length && scoped.length !== 1)
      fail("semantic map", "stale or ambiguous binding: " + rule.id);
    const results = scoped.map(({ file, check, events }) => ({ file, check, ...match(rule, events) }));
    const best = results.sort((a,b) => b.positions.length - a.positions.length)[0];
    const count = best?.positions.length || 0;
    const opposite = rule.opposite && { ...rule, events: [...rule.events.slice(0, -1),
      { ...rule.events.at(-1), [rule.opposite]: !rule.events.at(-1)[rule.opposite] }] };
    const counter = opposite && scoped.find(trace => match(opposite, trace.events).complete);
    // A drafted rule nominates files; nobody has decided yet what would prove it.
    const status = rule.draft ? "unreviewed" : counter ? "counterexample" : !scoped.length ? "unmeasured" : best.complete ? "observed" : count ? "partial" : "unobserved";
    return { ...row, tests: candidates, status, witness: count ? best : null,
      counter: counter ? { file: counter.file, check: counter.check } : null,
      next: rule.events[count] || null, truncated: results.some(result => result.truncated) };
  });
  return { ...index, rows, traces: traces.length, reviewRequired: true,
    ...(index.feature ? { featureCoverage: featureCoverage(index.feature, rows) } : {}),
    ...(index.acceptance ? { acceptanceCoverage: acceptanceCoverage(index, rows, traces) } : {}) };
}

// Expand the reviewed target scope, independently of the frozen reference claims.
// Candidate names and missing cells are work to review, never runtime evidence.
function acceptanceCoverage(index, rows, traces) {
  const scenarios = [...new Set(["primary", "negative", "boundary",
    ...(index.feature?.relations.length ? ["linkage"] : []),
    ...(index.acceptance.scenarios || []),
    ...rows.flatMap(row => row.rule.acceptance ? [row.rule.acceptance.scenario] : [])])];
  const pairs = new Map();
  for (const { rule } of rows) if (rule.from && rule.acceptance && !rule.draft) {
    const key = JSON.stringify([rule.from.file, rule.from.check]);
    if (!pairs.has(key)) pairs.set(key, new Set());
    pairs.get(key).add(JSON.stringify([rule.acceptance.market, rule.acceptance.scenario]));
  }
  const cells = index.acceptance.markets.flatMap(market => scenarios.map(scenario => {
    const relevant = rows.filter(row => row.rule.acceptance?.market === market && row.rule.acceptance.scenario === scenario);
    const candidates = [...new Set((relevant.length ? relevant : rows).flatMap(row =>
      row.tests.map(t => t.file)))].slice(0, 8);
    const checks = relevant.map(row => {
      const rule = row.rule, from = rule.from;
      const trace = from && traces.find(t => t.file === from.file && t.check === from.check && t.source === from.source);
      const shared = from && pairs.get(JSON.stringify([from.file, from.check]))?.size > 1;
      const observed = !shared && !rule.draft && from && /^[a-f0-9]{64}$/.test(trace?.reportSha256) && /^[a-f0-9]{64}$/.test(trace?.traceSha256) &&
        !row.truncated && row.status === "observed";
      return { rule: rule.id, status: shared ? "shared-acceptance-case" : observed ? "observed" : row.status,
        ...(observed ? { observed: true, from, witness: row.witness,
          reportSha256: trace.reportSha256, traceSha256: trace.traceSha256 } : {}) };
    });
    const status = !relevant.length ? "missing" : checks.every(check => check.observed) ? "observed" :
      checks.some(check => check.status === "counterexample") ? "counterexample" : "unverified";
    return { market, scenario, status, checks, ...(status === "observed" ? {} : { candidates }) };
  }));
  return { status: cells.every(cell => cell.status === "observed") ? "observed" : "incomplete",
    reviewRequired: true, cells };
}

// This is a projection of the existing matcher, never a second acceptance gate.
// Candidate files and tests do not count as runtime evidence.
function featureCoverage(feature, rows) {
  const byId = new Map(rows.map(row => [row.rule.id, row]));
  const nodes = feature.evidence.map(item => {
    const row = byId.get(item.rule);
    const bound = !!row?.rule.from && !row.rule.draft && !row.truncated;
    // An observed witness is only as broad as the reviewed scenario. A leaf may
    // contain several report types, surfaces or workflows; do not promote a
    // tested subset to whole-leaf implementation.
    const extent = row?.rule.featureExtent || "partial";
    const status = bound && row.status === "observed" ? (extent === "full" ? "implemented" : "partial") :
      bound && row.status === "counterexample" ? "gap-demonstrated" :
      bound && row.status === "partial" ? "partial" : "unverified";
    return { ...item, status, observation: row?.status || "unmeasured",
      ...(bound ? { extent, scope: row.rule.scope } : {}),
      ...(row?.witness && !row.rule.draft ? { witness: row.witness } : {}) };
  });
  const relations = feature.relations.map(item => {
    const row = byId.get(item.rule);
    // A relationship needs two distinct observed events in a bound passing case
    // using the same reviewed identity. A navigation link is not a connection.
    const count = row?.witness?.positions?.length || 0;
    const identity = row?.rule.featureIdentity;
    const repeated = variable(identity) && row.rule.events.slice(0, count).filter(event =>
      Object.entries(event).some(([key, value]) => key !== "kind" && value === identity)).length >= 2;
    const bound = !!row?.rule.from && !row.rule.draft && !row.truncated && repeated;
    const level = bound && row.status === "observed" ? "verified" :
      bound && row.status === "partial" ? "wired" : "documented";
    return { ...item, level, observation: row?.status || "unmeasured",
      ...(level !== "documented" ? { witness: row.witness, identity } : {}) };
  });
  return { unit: feature.unit, nodes, relations };
}

module.exports = { discover, compare, match, validate, walkSources };
