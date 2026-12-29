"use strict";

// Runtime evidence is supplied by a trusted adapter, never by reference JSON.
// A binding describes a numeric relation at the sampled boundary. The original
// event matcher remains responsible for the rest of a claim.
const { isDeepStrictEqual: equal } = require("node:util");
const { createHash } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const operations = {
  max: xs => Math.max(...xs), min: xs => Math.min(...xs),
  sum: xs => xs.reduce((a, b) => a + b, 0),
};
const words = s => s.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase()
  .split(/[^\p{L}]+/u).filter(Boolean).map(x => x.replace(/s$/, ""));
const mentions = (label, concept) => (" " + words(label).join(" ") + " ").includes(" " + concept + " ");
const hash = content => createHash("sha256").update(content).digest("hex");

function measures(rows, rule) {
  if (rule.measures !== undefined) {
    if (!Array.isArray(rule.measures) || rule.measures.length > 8 || !rule.measures.length ||
        rule.measures.some(m => !Object.hasOwn(operations, m?.operation) ||
          typeof m.concept !== "string" || !/^[\p{L}]{2,40}$/u.test(m.concept)))
      throw Error("invalid business measure");
    return rule.measures.map(m => ({ concept: words(m.concept).join(" "), operation: m.operation }));
  }
  // A small, inspectable vocabulary. Reuse a definition in the same source
  // only where the agent also supplied that concept in the rule's terms.
  const byName = new Map();
  for (const { rule: def } of rows) {
    if (def.source !== rule.source || def.basis !== rule.basis || def.section !== rule.section) continue;
    for (const [, op, label] of def.claim.matchAll(/\b(highest|maximum|lowest|minimum|total)\s+([a-z]{2,40})\b/gi)) {
      const concept = words(label)[0];
      if (!rule.terms.flat().some(term => mentions(term, concept))) continue;
      const operation = /^(highest|maximum)$/i.test(op) ? "max" : /^total$/i.test(op) ? "sum" : "min";
      if (byName.has(concept) && byName.get(concept) !== operation) byName.set(concept, "ambiguous");
      else byName.set(concept, operation);
    }
  }
  return Array.from(byName, ([concept, operation]) => ({ concept, operation }));
}

function numeric(value, at = "", out = {}, depth = 0) {
  if (Number.isFinite(value)) { out[at] = value; return out; }
  if (!value || typeof value !== "object") return out;
  if (depth > 5 || Object.keys(value).length > 64) throw Error("oversize contrast");
  for (const [key, item] of Object.entries(value)) {
    if (/[.]|^__proto__$|password|token|secret|credential|privatekey/i.test(key)) throw Error("unsupported path");
    numeric(item, at ? at + "." + key : key, out, depth + 1);
  }
  return out;
}

function normalize(samples, minimum = 2) {
  if (!Array.isArray(samples) || samples.length < 2 || samples.length > 128) throw Error("invalid sample count");
  return samples.map(({sources, model, projection}) => {
    if (!Array.isArray(sources) || sources.length < minimum || sources.length > 16 ||
        sources.some(s => [s.id, s.entity, s.unit].some(x => typeof x !== "string" || !x.trim() || x === "unknown")) ||
        new Set(sources.map(s => s.id)).size !== sources.length ||
        sources.some(s => s.entity !== sources[0].entity || s.unit !== sources[0].unit))
      throw Error("incomparable or missing identities");
    const inputs = sources.map(s => ({id:s.id, entity:s.entity, unit:s.unit, data:numeric(s.data)}))
      .sort((a,b) => a.id.localeCompare(b.id));
    return { inputs, model:numeric(model), projection:numeric(projection) };
  });
}

function inspect(contrast, measure, unit) {
  const { concept, operation } = measure;
  const reduce = operations[operation];
  if (!reduce) return { ...measure, status:"ambiguous" };
  const series = normalize(contrast.samples);
  const reverse = normalize(contrast.reversed);
  const inputs = series.map(x => x.inputs);
  const identities = frames => frames.map(({id,entity,unit}) => [id,entity,unit]);
  const ids = identities(inputs[0]);
  if ((unit && ids[0][2] !== unit) || inputs.some(x => !equal(identities(x), ids)))
    return { ...measure, status:"identity-conflict" };
  if (!equal(inputs, reverse.map(x => x.inputs)) ||
      !contrast.samples.every((x,i) => equal(x.sources.map(s => s.id).reverse(), contrast.reversed[i].sources.map(s => s.id))))
    return { ...measure, status:"missing-reversal" };
  const matches = [];
  for (const input of Object.keys(inputs[0][0].data).filter(k => mentions(k, concept))) {
    const leaf = input.split(".").at(-1);
    if (contrast.dimensions?.[leaf] !== ids[0][2]) continue;
    const values = inputs.map(xs => xs.map(x => x.data[input]));
    if (!values.flat().every(Number.isFinite)) continue;
    const expected = values.map(reduce);
    if (!expected.every(Number.isFinite)) continue;
    const affected = new Set();
    let placebo = false;
    for (let i = 1; i < inputs.length; i++) {
      const changes = [];
      inputs[i].forEach((x,j) => {
        const prev = inputs[i-1][j].data;
        for (const key of new Set([...Object.keys(prev), ...Object.keys(x.data)]))
          if (prev[key] !== x.data[key]) changes.push({ id:x.id, key });
      });
      if (changes.length !== 1) continue;
      const change = changes[0];
      if (change.key === input && expected[i] !== expected[i-1]) affected.add(change.id);
      if (change.key !== input && expected[i] === expected[i-1]) placebo = true;
    }
    if (affected.size !== ids.length || !placebo) continue;
    const find = layer => Object.keys(series[0][layer]).filter(k => mentions(k, concept) &&
      [series, reverse].every(run => run.every((sample,i) => sample[layer][k] === expected[i])));
    for (const model of find("model")) for (const projection of find("projection"))
      matches.push({input, model, projection, expected});
  }
  if (matches.length !== 1) return { ...measure, status:matches.length ? "ambiguous" : "unresolved", count:matches.length };
  const { input, model, projection, expected } = matches[0];
  const rejected = {};
  for (const [name, layer] of [["lostUpdate","model"], ["staleProjection","projection"]]) {
    const fault = normalize(contrast.faults[name]);
    if (!equal(fault.map(x => x.inputs), inputs)) throw Error("unpaired control inputs");
    const key = layer === "model" ? model : projection;
    const i = fault.findIndex((sample,i) => sample[layer][key] !== expected[i]);
    if (i < 1 || i === series.length - 1 || fault.some((x,j) =>
        contrast.faults[name][j].intervention !== (j === i ? name : undefined) ||
        x.model[model] !== expected[j === i && layer === "model" ? j-1 : j] ||
        x.projection[projection] !== expected[j === i ? j-1 : j]))
      return { ...measure, status:"ineffective-control", name };
    rejected[name] = { index:i, expected:expected[i], actual:fault[i][layer][key] };
  }
  return { ...measure, status:"bound", ids, input, model, projection, expected, rejected };
}

// A separate UI case may use different entities and units. Infer its cell from
// that case's own upstream inputs. Never join those values to a native trace.
function compareVisible(frames, {concept, operation}) {
  if (!frames) return {status:"unmeasured"};
  const reduce = operations[operation];
  const before = frames.findIndex(f => f.epoch === 1);
  if (!reduce || before < 1 || frames.length > 128 || frames.some((f,i) =>
      !f.id || f.id !== frames[0].id || f.epoch !== Number(i >= before) ||
      !Array.isArray(f.cells) || !f.cells.length || f.cells.length > 64 ||
      f.cells.length !== frames[0].cells.length || !f.cells.every(Number.isFinite)))
    return {status:"incomplete"};
  const runs = normalize(frames, 1).map(r => r.inputs);
  const {entity, unit} = runs[0][0];
  const owners = group => group.map(x => x.id);
  if (runs.some(group => group.some(s => s.unit !== unit || s.entity !== entity)) ||
      runs[before].length < 2 || !equal(owners(runs[before-1]), owners(runs[before])))
    return {status:"identity-conflict"};
  const matches = [];
  for (const input of Object.keys(runs[0][0].data).filter(k => mentions(k, concept))) {
    if (!runs.flat().every(x => Number.isFinite(x.data[input]))) continue;
    const expected = runs.map(group => reduce(group.map(x => x.data[input])));
    if (expected[before] === expected[before-1] || new Set(expected).size < 2) continue;
    // Each participant must independently change the result. Ignore source
    // membership changes, restarts and simultaneous writes for this purpose.
    const affected = new Set();
    for (let i = 1; i < runs.length; i++) {
      if (i === before || !equal(owners(runs[i]), owners(runs[before])) ||
          !equal(owners(runs[i-1]), owners(runs[i])) || expected[i-1] === expected[i]) continue;
      const changes = [];
      for (let j = 0; j < runs[i].length; j++) {
        const src = runs[i][j], prev = runs[i-1][j];
        for (const k of new Set([...Object.keys(src.data), ...Object.keys(prev.data)]))
          if (src.data[k] !== prev.data[k]) changes.push({ key:k, id:src.id });
      }
      if (changes.length === 1 && changes[0].key === input) affected.add(changes[0].id);
    }
    if (affected.size !== runs[before].length) continue;
    for (let cell = 0; cell < frames[0].cells.length; cell++) {
      if (frames.every((frame,i) => frame.cells[cell] === expected[i]))
        matches.push({cell,input,expected,entity,unit,before,widget:frames[0].id,affected:[...affected]});
    }
  }
  if (matches.length !== 1) return {status:matches.length ? "ambiguous" : "unresolved"};
  return {status:"observed",...matches[0]};
}

function bind(root, mapping, isolation) {
  require("./replay.cjs").linkProbes(root, mapping, isolation);
  const experiments = isolation.filter(row => row.contrast);
  for (const row of experiments) {
    if (!row.generator?.negative?.rejected || !row.traces?.length ||
        row.generator.source !== hash(fs.readFileSync(path.join(root, row.file))) ||
        !/^[a-f0-9]{64}$/.test(row.contrast.profile)) throw Error("stale or unvalidated contrast suite");
  }
  for (const row of mapping.rows) {
    const queries = measures(mapping.rows, row.rule);
    const sites = mapping.authority.rows.find(a => a.id === row.rule.id).candidates;
    const results = experiments.filter(x => !row.rule.from &&
        row.tests.some(t => !t.missing.length && t.file === x.file && t.sha256 === x.generator.source))
      .map(x => {
        const origins = sites.filter(s => (s.role === "source" || s.role === "read") &&
          x.contrast.origins?.includes(s.file + ":" + s.line));
        for (const site of origins)
          if (site.sha256 !== hash(fs.readFileSync(path.join(root, site.file)))) throw Error("stale authority source");
        return { file:x.file, source:x.generator.source, profile:x.contrast.profile,
          digest:hash(JSON.stringify(x.contrast)), origins,
          measures:queries.map(m => ({ ...inspect(x.contrast, m, mapping.unit),
            ui:compareVisible(x.visible, m) })) };
      });
    const status = !queries.length ? "unsupported" : !results.length ? "unmeasured" : results.length > 1 ?
      "ambiguous" : results[0].origins.length !== 1 ? "origin-unresolved" :
      results[0].measures.every(x => x.status === "bound") ? "bound" : "unresolved";
    const uiStatus = status !== "bound" ? "unbound" :
      results[0].measures.every(m => m.ui.status === "observed") ? "observed" :
      results[0].measures.every(m => m.ui.status === "unmeasured") ? "unmeasured" : "unresolved";
    row.binding = {status, uiStatus, scope:"sampled numeric relations only", queries, results};
  }
  return mapping;
}

module.exports = { bind, inspect, measures, compareVisible };
