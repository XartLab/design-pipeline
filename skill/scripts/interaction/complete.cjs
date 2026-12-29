"use strict";

const fs = require("node:fs");
const { createHash } = require("node:crypto");
const { walkSources, match } = require("./semantic.cjs");
const hash = value => createHash("sha256").update(value).digest("hex");
const sha = s => typeof s === "string" && /^[a-f0-9]{64}$/.test(s);
const present = s => typeof s === "string" && s.trim().length > 0;

// The installed agent edits the target with its normal project tools. Never evaluate
// commands, selectors or proposed implementations from a map or a saved observation.
function snapshot(root, adapter) {
  const code = createHash("sha256"), tests = createHash("sha256");
  const stats = walkSources(root, ({name, raw, test}) => {
    (test ? tests : code).update(JSON.stringify([name,hash(raw)]));
  });
  if (stats.truncated) throw Error("incomplete target snapshot");
  return { code:code.digest("hex"), tests:tests.digest("hex"), adapter:hash(fs.readFileSync(adapter)) };
}

function begin(root, adapter, index, previous) {
  const required = index.rows.filter(x => x.rule.basis === "documented").map(x => x.rule.id);
  if (!required.length) throw Error("completion needs documented rules");
  const current = snapshot(root, adapter);
  if (previous === "start") return { current, required };
  const input = fs.readFileSync(previous);
  const doc = JSON.parse(input);
  const baseline = doc.error?.details;
  const start = baseline?.completion;
  if (doc.ok !== false || doc.error?.code !== "EXPLORATION_BLOCKED" ||
      start?.phase !== "implement" || start.baseline !== undefined || !start.tasks?.length ||
      baseline.mapping?.reference !== index.reference ||
      start.snapshot?.adapter !== current.adapter || !sha(start.snapshot.code) || !sha(start.snapshot.tests) ||
      JSON.stringify(baseline.mapping.rows.map(x => x.rule)) !== JSON.stringify(index.rows.map(x => x.rule)) ||
      JSON.stringify(start.required) !== JSON.stringify(required))
    throw Error("expected the original blocked run with unchanged rules and trusted adapter");
  return { current, required, baseline:hash(input), original:start.snapshot };
}

function recoveryProblems(row, check) {
  const { ui, controls, recovery:r } = row?.replay || {};
  const problems = [];
  if (ui?.observed !== true || !ui.checks?.includes?.(check) || !Array.isArray(ui.checks)) problems.push("visible-case");
  if (!row?.generator?.negative?.rejected || !Array.isArray(controls) || !controls.length ||
      !controls.every(c => present(c?.name) && c.rejected === true)) problems.push("negative-control");
  const pair = (a,b) => Number.isSafeInteger(a) && Number.isSafeInteger(b) && a > 0 && b > 0 && a !== b;
  if (!pair(r?.beforePid,r?.afterPid) || !pair(r?.beforeBrowser,r?.afterBrowser) ||
      new Set([r.beforePid,r.afterPid,r.beforeBrowser,r.afterBrowser]).size !== 4) problems.push("new-processes");
  if (!present(r?.fileBefore) || r.fileBefore !== r.fileAfter || r.restored !== true ||
      !Array.isArray(r.checks) || !r.checks.includes(check) ||
      !sha(r.before) || r.before !== r.after || r.integrity?.length !== 2 ||
      !Array.isArray(r.integrity) || !r.integrity.every(s => s === "ok")) problems.push("cold-read");
  if (!Number.isSafeInteger(r?.dispatchesBefore) || r.dispatchesBefore < 1 ||
      r.dispatchesBefore !== r.dispatchesAfter) problems.push("redispatch");
  return problems;
}

function complete(context, mapping, isolation) {
  const { current, original, baseline, required } = context;
  const tasks = [], verified = [];
  const changes = original && { code:original.code !== current.code, tests:original.tests !== current.tests };
  for (const row of mapping.rows) {
    if (!required.includes(row.rule.id)) continue;
    const { rule, witness } = row;
    const problems = [];
    if (row.status !== "observed" || row.counter || row.truncated || !witness?.complete)
      problems.push(row.truncated ? "incomplete-search" : row.status);
    else {
      const suite = isolation.find(s => s.file === witness.file);
      const events = suite?.traces?.find(t => t.check === witness.check)?.events;
      if (!events || !match(rule, events).complete) problems.push("missing-trace");
      else {
        const kinds = new Set(rule.events.map(e => e.kind));
        // Every required event kind must matter to this actual witness.
        for (const kind of kinds) {
          const cut = match(rule,events.filter(e => e.kind !== kind));
          if (cut.complete || cut.truncated) problems.push("non-discriminating:" + kind);
        }
      }
      problems.push(...recoveryProblems(suite, witness.check));
    }
    if (problems.length) {
      const candidates = hits => hits.slice(0,3).map(h => ({file:h.file,sha256:h.sha256,lines:h.lines}));
      tasks.push({ id:rule.id, claim:rule.claim, scope:rule.scope, source:rule.source,
        problems, firstMissing:row.next, counter:row.counter,
        implement:rule.events.slice(witness?.positions.length || 0),
        identity:{distinct:rule.distinct || [],oneOf:rule.oneOf || []},
        code:candidates(row.code), tests:candidates(row.tests) });
    } else verified.push(rule.id);
  }
  const unchanged = changes && !changes.code;
  return { phase:tasks.length || unchanged ? (baseline ? "repair" : "implement") : "verified",
    baseline, snapshot:current, required, verified, changes, tasks,
    ...(unchanged && { blocked:"no target implementation change" }),
    reviewRequired:true };
}

module.exports = { snapshot, begin, complete };
