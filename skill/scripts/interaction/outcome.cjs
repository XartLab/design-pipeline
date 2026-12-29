"use strict";

// The trusted adapter supplies actual, operation-scoped rows in a common unit.
// Missing observations are different from queries that returned no rows.
// Consistency of this chain cannot establish the producer's business semantics.
const { match } = require("./semantic.cjs");
const key = value => typeof value === "string" && value.length <= 256 && value === value.trim() &&
  value && !/^(?:unknown|null|undefined|[-—])$/i.test(value);
const record = value => value && typeof value === "object" && !Array.isArray(value);
const intent = ["owner", "entity", "operation", "qty"];
const receipt = ["id", "receipt", "qty", "role"];
const persisted = [...receipt, "owner", "entity"];
const optional = ["owner", "entity", "operation", "id", "clientId", "unit"];

// Avoid Number coercion and arbitrary rounding when adding partial receipts.
function units(value) {
  if (typeof value !== "string" || !/^\d{1,48}(?:\.\d{1,36})?$/.test(value)) return null;
  const [whole, fraction = ""] = value.split(".");
  const scaled = BigInt(whole + fraction.padEnd(36, "0"));
  return scaled > 0n ? scaled : null;
}

function inspect(sample) {
  const reasons = new Set(), failures = new Set(), missing = new Set(), seen = new Set();
  function note(group, detail, failed = false) {
    reasons.add(group + ": " + detail);
    (failed ? failures : missing).add(group);
  }
  function list(group, name, limit = 1024) {
    const items = sample[name];
    if (!Array.isArray(items) || items.length > limit) {
      note(group, name + " not measured or over budget");
      return null;
    }
    seen.add(group);
    return items;
  }
  for (const field of ["resent", "empty", "foreign"]) {
    const group = field === "resent" ? "native" : "controls";
    if (list(group, field)?.length) note(group, field + " contains rows", true);
  }
  const store = list("native", "store", 2);
  if (store?.length !== 2 || ![store[0], store[1]].every(s => key(s?.fileId) &&
      Number.isSafeInteger(s.pid) && s.pid > 0 && Array.isArray(s.integrity) && s.integrity.length)) {
    note("native", "missing restart evidence");
  } else if (store[0].fileId !== store[1].fileId || store[0].pid === store[1].pid ||
      store.some(s => s.integrity.length !== 1 || s.integrity[0] !== "ok")) {
    note("native", "restart, identity or integrity mismatch", true);
  }

  function event(group, kind, row, fields) {
    const actual = {kind}, pattern = {kind};
    for (const field of new Set([...fields, ...optional.filter(k => Object.hasOwn(row || {}, k))])) {
      const value = field === "qty" ? units(row?.qty)?.toString() : row?.[field];
      if (!key(value)) {
        note(group, kind + " lacks valid " + field);
        continue;
      }
      actual[field] = value;
      pattern[field] = field === "qty" && (kind === "intent" || kind === "sent") ? "$requested" : "$" + field;
    }
    return {actual, pattern};
  }
  function joint(group, kind, steps) {
    const result = match({events:steps.map(x => x.pattern)}, steps.map(x => x.actual));
    if (!result.complete || result.truncated) note(group, kind + " does not match operation", true);
  }
  const sent = list("native", "sent");
  if (sent?.length !== 1) note("native", "expected one dispatch", Boolean(sent?.length));
  if (record(sample.intent)) seen.add("native");
  const request = [event("native", "intent", sample.intent, intent),
    event("native", "sent", sent?.[0], [...intent, "id"])];
  joint("native", "sent", request);

  function index(group, kind, fields) {
    const rows = list(group, kind);
    if (!rows) return null;
    const byId = new Map();
    for (const row of rows) {
      const item = event(group, kind, row, fields);
      if (!item.actual.receipt) continue;
      if (byId.has(item.actual.receipt)) note(group, kind + " duplicate receipt", true);
      byId.set(item.actual.receipt, item);
    }
    return {rows:byId, count:rows.length};
  }
  const upstream = index("native", "receipts", receipt);
  if (!upstream?.rows.size) note("native", "no identified receipt");
  let total = 0n;
  for (const item of upstream?.rows.values() || []) {
    joint("native", "receipts", [...request, item]);
    total += BigInt(item.actual.qty || "0");
    if (sample.expectedRole !== undefined && !key(sample.expectedRole)) note("native", "invalid role constraint");
    else if (sample.expectedRole && item.actual.role && sample.expectedRole !== item.actual.role)
      note("native", "unexpected receipt role", true);
  }
  const ordered = units(sample.intent?.qty);
  if (upstream?.rows.size && ordered && total !== ordered)
    note("native", total > ordered ? "quantity exceeded" : "partial quantity", total > ordered);

  for (const field of ["ledger", "cold", "restored", "duplicate", "ui"]) {
    const group = field === "ui" ? "ui" : field === "duplicate" ? "controls" : "native";
    const snapshot = index(group, field, group === "ui" ? receipt : persisted);
    if (!snapshot) continue;
    if (!upstream?.rows.size) {
      note(group, "no reference receipts");
      continue;
    }
    if (snapshot.count !== upstream.count) note(group, field + " receipt count changed", true);
    for (const [id, item] of snapshot.rows) {
      const ref = upstream.rows.get(id);
      if (!ref) note(group, field + " unexpected receipt", true);
      else joint(group, field, [...request, ref, item]);
    }
  }
  function state(group) {
    return failures.has(group) ? "counterexample" : !seen.has(group) ? "unmeasured" :
      missing.has(group) ? "partial" : "observed";
  }
  const status = failures.size ? "counterexample" : !seen.size ? "unmeasured" : missing.size ? "partial" : "observed";
  return {status, native:state("native"), ui:state("ui"), controls:state("controls"),
    receipts:upstream?.rows.size || 0, reasons:[...reasons]};
}

function correlate(sample) {
  const result = inspect(record(sample) ? sample : {});
  if (result.native !== "observed") return result;
  // Change copies of evidence only. These exercise this comparison, not the app.
  const negative = [];
  const other = value => value === "other" ? "different" : "other";
  for (const [name, change] of [
    ["wrong owner", x => { x.cold[0].owner = other(x.cold[0].owner); }],
    ["wrong receipt", x => { x.ledger[0].receipt = other(x.ledger[0].receipt); }],
    ["wrong role", x => { x.restored[0].role = other(x.restored[0].role); }],
    ["wrong quantity", x => { x.cold[0].qty = units(x.cold[0].qty) === units("1") ? "2" : "1"; }],
    ["duplicate", x => { x.restored[1] = x.restored[0]; }],
    ["redispatch", x => x.resent.push(x.sent[0])],
    ["same process", x => { x.store[1].pid = x.store[0].pid; }],
  ]) {
    const copy = JSON.parse(JSON.stringify(sample));
    change(copy);
    if (inspect(copy).native !== "counterexample") throw Error("ineffective comparison control: " + name);
    negative.push(name);
  }
  return {...result, negative};
}

// Reuse ordered matching within one local operation. Require all applicable
// samples, including failures. Never write a synthetic result to the raw rule.
function localContrast(rule, outcome) {
  const scope="isolated synthetic sample";
  const traces=outcome?.observations;
  if (!Array.isArray(traces) || !rule.opposite || rule.events.length<2 || rule.from)
    return {scope,status:"unmeasured"};
  const start={...rule,events:rule.events.slice(0,-1)};
  const last=rule.events.at(-1);
  const inverse={...rule,events:[...start.events,{...last,[rule.opposite]:!last[rule.opposite]}]};
  const applicable=[],support=[],against=[];
  for (const events of traces) {
    const first=match(start,events), yes=match(rule,events), no=match(inverse,events);
    if (first.truncated || yes.truncated || no.truncated) return {scope,status:"partial"};
    if (!first.complete) continue;
    const id=events[first.positions[0]].id;
    applicable.push(id);
    if (yes.complete) support.push(id);
    if (no.complete) against.push(id);
  }
  const status=against.length ? "counterexample" : !applicable.length ? "unobserved" :
    support.length===applicable.length && outcome.status==="observed" ? "observed" : "partial";
  return {scope,status,applicable,support,against};
}

module.exports = { correlate, localContrast };
