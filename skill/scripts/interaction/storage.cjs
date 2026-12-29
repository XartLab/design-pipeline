"use strict";

// Installed before fixture scripts in a disposable browser only. Keep values in
// memory for equality checks. The report contains key names and field paths.
function installTrace(omit) {
  const events = [];
  const stores = { localStorage, sessionStorage };
  for (const ref of omit) {
    if (ref.store === "localStorage") localStorage.removeItem(ref.key);
  }
  const originals = Storage.prototype;
  const get = originals.getItem;
  function snapshot() {
    return Object.entries(stores).flatMap(([store, area]) =>
      Object.keys(area).map(key => ({ store, key, value: get.call(area, key) })));
  }
  const boot = snapshot();
  let dropped = 0;
  for (const operation of ["getItem", "setItem", "removeItem", "clear"]) {
    const original = originals[operation];
    originals[operation] = function (...args) {
      const result = original.apply(this, args);
      const store = this === localStorage ? "localStorage" : "sessionStorage";
      const key = operation === "clear" ? null : String(args[0]);
      if (events.length >= 512) dropped++;
      else {
        const caller = new Error().stack?.split("\n").slice(2, 5).map(line =>
          line.trim().replace(/file:\/\/\/[^\n]*?(?=:\d+:\d+\)?$)/, "<fixture>"));
        events.push({ operation, store, key, caller });
      }
      return result;
    };
  }
  window.__dpStateSample = () => {
    const sample = { boot, current: snapshot(), events: events.splice(0), dropped };
    dropped = 0;
    return sample;
  };
}

function fields(a, b) {
  const parse = text => {
    if (text === null) return undefined;
    try { return JSON.parse(text); } catch { return text; }
  };
  const paths = [];
  function visit(left, right, prefix, depth) {
    if (left === right || paths.length >= 32) return;
    // Workspace archives can store panel parameters as JSON within JSON.
    const unpack = v => typeof v === "string" && /^\s*[\[{]/.test(v) ? parse(v) : v;
    left = unpack(left);
    right = unpack(right);
    const objects = [left, right].filter(v => v !== undefined);
    if (depth < 24 && objects.every(v => v !== null && typeof v === "object")) {
      const names = new Set([...Object.keys(left || {}), ...Object.keys(right || {})]);
      for (const name of names) {
        const part = name.replaceAll("~", "~0").replaceAll("/", "~1");
        visit(left?.[name], right?.[name], prefix + "/" + part, depth + 1);
        if (paths.length >= 32) break;
      }
    } else paths.push(prefix);
  }
  visit(parse(a), parse(b), "", 0);
  return paths.length ? paths : [""];
}

function value(rows, ref) {
  return rows.find(row => row.store === ref.store && row.key === ref.key)?.value ?? null;
}

function changes(before, after) {
  const keys = new Map([...before, ...after].map(({ store, key }) => [JSON.stringify([store, key]), { store, key }]));
  const result = [];
  for (const ref of keys.values()) {
    const a = value(before, ref), b = value(after, ref);
    if (a !== b) result.push({ ...ref, change: a === null ? "create" : b === null ? "delete" : "update", fields: fields(a, b) });
  }
  return result;
}

// A durable key alone cannot show that the UI used it. Project only controls
// changed by the history. Ignore unrelated clocks, charts and rotating text.
function projection(initial, final, cold) {
  const controls = snapshot => new Map(snapshot.facts.map(([selector, ...facts]) =>
    [selector, JSON.stringify(facts)]));
  const start = controls(initial), end = controls(final), reopened = controls(cold);
  const result = [];
  for (const selector of new Set([...start.keys(), ...end.keys()])) {
    if (start.get(selector) === end.get(selector)) continue;
    const observed = reopened.get(selector);
    const status = observed === end.get(selector) ? "retained" : observed === start.get(selector) ? "reverted" : "different";
    const selected = snapshot => snapshot.facts.find(row => row[0] === selector)?.[7];
    const selection = selected(final) == null ? {} : { expectedOption: selected(final), observedOption: selected(cold) };
    result.push({ selector, status, ...selection });
  }
  return result;
}

function compare(first, second) {
  const keys = changes(first.initial.current, first.last.current).map(ref => {
    const expected = value(first.last.current, ref);
    const matches = row => row.store === ref.store && row.key === ref.key && row.operation === "getItem";
    return { ...ref, atBoot: value(second.initial.boot, ref) === expected,
      readOnBoot: second.initial.events.some(matches), afterMount: value(second.initial.current, ref) === expected };
  });
  const controls = projection(first.start, first.end, second.start);
  return { keys, controls, startupDropped: second.initial.dropped };
}

// Classify the strength of evidence, never correctness. A transient control
// can legitimately revert, even when the backing key survives.
function classify(evidence) {
  if (evidence.openerWrote || evidence.withoutWrites?.openerWrote || evidence.blocked || !evidence.reproduced || evidence.startupDropped || evidence.withoutWrites?.blocked) return "inconclusive";
  const durable = evidence.keys.filter(k => k.store === "localStorage");
  if (!durable.length) return "no-local-delta";
  if (durable.some(k => !k.atBoot || !k.afterMount)) return "storage-drift";
  if (!evidence.controls.length) return "no-control-delta";
  if (evidence.controls.some(c => c.status !== "retained")) return "control-drift";
  const control = evidence.withoutWrites;
  if (!control || control.startupDropped || !control.controls.length) return "unconfirmed";
  return control.controls.every(c => c.status === "reverted") ? "storage-dependent" : "unconfirmed";
}

// Identify scalar preferences by an edit, a restart and the inverse edit in
// the same disposable profile. Raw storage stays in memory. The consumer must
// still test an intervention before claiming that the key controls the display.
function retainedFields(before, edited, reopened, reverted) {
  const keys = changes(before, edited);
  const reverse = changes(reopened, reverted);
  const found = [];
  let incomplete = false;
  for (const ref of keys) {
    const undo = reverse.find(r => r.store === ref.store && r.key === ref.key);
    if (!undo || ref.store !== "localStorage" || /token|password|secret|credential/i.test(ref.key)) continue;
    if (ref.fields.length >= 32 || undo.fields.length >= 32) { incomplete = true; continue; }
    for (const field of ref.fields) {
      if (!field || !undo.fields.includes(field) || /token|password|secret|credential|__proto__|constructor|prototype/i.test(field)) continue;
      const parts = field.slice(1).split("/").map(k => k.replaceAll("~1", "/").replaceAll("~0", "~"));
      const read = rows => {
        let doc;
        try { doc = JSON.parse(value(rows, ref)); } catch { return undefined; }
        for (const part of parts) {
          if (!doc || typeof doc !== "object" || !Object.hasOwn(doc, part)) return undefined;
          doc = doc[part];
        }
        return doc;
      };
      const [a,b,c,d] = [before,edited,reopened,reverted].map(read);
      if ((typeof b === "boolean" || Number.isFinite(b) || (typeof b === "string" && b.length <= 96)) &&
          b !== a && b === c && b !== d && (a === d || (a === undefined && d === "")))
        found.push({store:ref.store, key:ref.key, field});
    }
  }
  return {found, incomplete};
}

module.exports = { installTrace, changes, compare, classify, retainedFields };
