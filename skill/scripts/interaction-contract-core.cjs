"use strict";

// The design half of an interaction-state-matrix v2 entry: data fields -> states -> transitions ->
// outputs, modelled on Rive data binding and kept runtime-free. Guards are declarative data; every
// check here is computed, never judged. Visual acceptance stays with per-state captures.

const fs = require("node:fs");
const path = require("node:path");

const FIELD_TYPES = ["number", "string", "boolean", "enum", "color", "trigger", "list"];
const OPS = ["eq", "ne", "lt", "le", "gt", "ge", "in"];
const CONVERTERS = ["delta", "sign", "abs", "length", "decimals"];
const INTERRUPTS = ["reverse", "retarget", "finish", "restart"];
const ARIA = { busy: "aria-busy", loading: "aria-busy", pressed: "aria-pressed", error: "aria-invalid", disabled: "aria-disabled", expanded: "aria-expanded", selected: "aria-selected" };

function isObject(value) { return Boolean(value) && typeof value === "object" && !Array.isArray(value); }
function nonEmpty(value) { return typeof value === "string" && value.trim().length > 0; }

function loadEffects(dir = path.join(__dirname, "..", "references")) {
  const { load, resolve } = require("./effect-runtime.cjs");
  const data = load(dir);
  return { ids: new Set(Object.keys(data.matrix.effects)), resolve: (id, runtime) => resolve(id, runtime, data) };
}

// Values every field type must survive, whatever the author listed: the bounds, zero, a value with
// eight decimals, the empty and the longest string, null for a nullable field, every enum value.
function domain(field) {
  const values = [];
  if (field.type === "number") {
    const { min, max } = field;
    for (const value of [min, max]) if (Number.isFinite(value)) values.push(value);
    const low = Number.isFinite(min) ? min : -1e9;
    const high = Number.isFinite(max) ? max : 1e9;
    if (low <= 0 && high >= 0) values.push(0);
    const eight = Number((Math.floor((low + high) / 2) + 0.12345678).toFixed(8));
    if (eight >= low && eight <= high) values.push(eight);
    values.push((low + high) / 2);
  } else if (field.type === "string") {
    values.push("", "x".repeat(Number.isInteger(field.maxLength) ? field.maxLength : 1));
  } else if (field.type === "boolean") values.push(true, false);
  else if (field.type === "enum") values.push(...(field.values || []));
  else if (field.type === "list") values.push(0, Number.isInteger(field.maxItems) ? field.maxItems : 1);
  else if (field.type === "color") values.push("#000000", "#ffffff");
  for (const value of field.worst || []) values.push(value);
  if (field.nullable) values.push(null);
  return [...new Map(values.map((value) => [JSON.stringify(value), value])).values()];
}

function convert(converter, value, previous) {
  if (converter === undefined) return value;
  if (value === null || value === undefined) return null;
  if (converter === "length") return typeof value === "string" ? [...value].length : value;
  if (converter === "decimals") { const text = String(value); return text.includes(".") ? text.split(".")[1].length : 0; }
  if (converter === "abs") return Math.abs(value);
  if (converter === "sign") return Math.sign(value);
  if (converter === "delta") return previous === null || previous === undefined ? 0 : value - previous;
  return value;
}

function compare(op, left, right) {
  if (op === "in") return Array.isArray(right) && right.includes(left);
  if (left === null || left === undefined) return op === "eq" ? right === null : op === "ne" ? right !== null : false;
  if (op === "eq") return left === right;
  if (op === "ne") return left !== right;
  if (typeof left !== "number" || typeof right !== "number") return false;
  return { lt: left < right, le: left <= right, gt: left > right, ge: left >= right }[op];
}

function evaluate(guard, sample) {
  if (guard.all) return guard.all.every((item) => evaluate(item, sample));
  if (guard.any) return guard.any.some((item) => evaluate(item, sample));
  if (guard.not) return !evaluate(guard.not, sample);
  return compare(guard.op, convert(guard.conv, sample.now[guard.field], sample.before[guard.field]), guard.value);
}

function guardFields(guard, into = new Set()) {
  if (!guard) return into;
  for (const key of ["all", "any"]) for (const item of guard[key] || []) guardFields(item, into);
  if (guard.not) guardFields(guard.not, into);
  if (guard.field) into.add(guard.field);
  return into;
}

function guardShape(guard, fields, where, problems) {
  if (!isObject(guard)) return problems.push(`${where}: a guard is an object`);
  const keys = Object.keys(guard);
  if (guard.all || guard.any) {
    const list = guard.all || guard.any;
    if (!Array.isArray(list) || !list.length || keys.length !== 1) return problems.push(`${where}: all/any takes a non-empty list and nothing else`);
    return list.forEach((item, index) => guardShape(item, fields, `${where}.${keys[0]}[${index}]`, problems));
  }
  if (guard.not) return guardShape(guard.not, fields, `${where}.not`, problems);
  if (!fields.has(guard.field)) problems.push(`${where}: unknown field ${guard.field}`);
  if (!OPS.includes(guard.op)) problems.push(`${where}: op must be one of ${OPS.join(", ")}`);
  if (guard.conv !== undefined && !CONVERTERS.includes(guard.conv)) problems.push(`${where}: converter must be one of ${CONVERTERS.join(", ")}`);
  if (!("value" in guard)) problems.push(`${where}: a comparison needs a value`);
  return undefined;
}

// Every combination of the fields a layer reads, current and previous (for delta), capped so a wide
// layer stays fast; the cap is reported, never silent.
function samples(fields, data, cap = 20000) {
  const byName = new Map(data.map((field) => [field.name, field]));
  let rows = [{ now: {}, before: {} }];
  for (const name of fields) {
    const values = domain(byName.get(name) || { type: "string" });
    const next = [];
    for (const row of rows) for (const now of values) for (const before of [null, ...values]) next.push({ now: { ...row.now, [name]: now }, before: { ...row.before, [name]: before } });
    rows = next;
    if (rows.length > cap) return { rows: rows.slice(0, cap), truncated: true };
  }
  return { rows, truncated: false };
}

// Each transition with the layer its target belongs to; the contract itself is never modified.
function placed(contract) {
  const layerOf = new Map();
  for (const layer of contract.layers || []) for (const state of layer.states || []) if (!layerOf.has(state.id)) layerOf.set(state.id, layer.id);
  return (contract.transitions || []).map((transition) => ({ ...transition, layer: layerOf.get(transition.to) }));
}

function durationMs(motion, tokens) {
  if (!isObject(motion)) return null;
  if (motion.token !== undefined) return Number.isFinite(tokens[motion.token]) ? tokens[motion.token] : null;
  return Number.isFinite(motion.ms) ? motion.ms : null;
}

function checkContract(contract, label, options = {}) {
  const blockers = [];
  const add = (code, message, extra = {}) => blockers.push({ code, entry: label, message: `${label}: ${message}`, ...extra });
  if (!isObject(contract)) return [{ code: "CONTRACT_SHAPE", entry: label, message: `${label}: contract must be an object` }];
  const effects = options.effects || loadEffects();
  const tokens = isObject(contract.tokens) ? contract.tokens : {};
  const data = Array.isArray(contract.data) ? contract.data : [];
  const layers = Array.isArray(contract.layers) ? contract.layers : [];
  const transitions = Array.isArray(contract.transitions) ? placed(contract) : [];
  const outputs = Array.isArray(contract.outputs) ? contract.outputs : [];
  if (!nonEmpty(contract.runtime)) add("CONTRACT_SHAPE", "names its target runtime by adapter-registry id");
  if (!layers.length) add("CONTRACT_SHAPE", "has at least one layer");

  const fields = new Set();
  for (const field of data) {
    if (!nonEmpty(field.name) || fields.has(field.name)) { add("DATA_FIELD", `field ${field.name} needs a unique name`); continue; }
    fields.add(field.name);
    if (!FIELD_TYPES.includes(field.type)) add("DATA_FIELD", `${field.name}: type must be one of ${FIELD_TYPES.join(", ")}`);
    if (field.type === "number" && !(Number.isFinite(field.min) && Number.isFinite(field.max) && field.min < field.max)) add("DATA_RANGE", `${field.name}: a number declares min < max`);
    if (field.type === "string" && !(Number.isInteger(field.maxLength) && field.maxLength > 0)) add("DATA_RANGE", `${field.name}: a string declares maxLength`);
    if (field.type === "enum" && !(Array.isArray(field.values) && field.values.length > 1)) add("DATA_RANGE", `${field.name}: an enum lists its values`);
    if (field.rateHz !== undefined && !(Number.isFinite(field.rateHz) && field.rateHz > 0)) add("DATA_RANGE", `${field.name}: rateHz is a positive number`);
  }

  const stateLayer = new Map();
  for (const layer of layers) {
    const ids = (layer.states || []).map((state) => state.id);
    if (!nonEmpty(layer.id) || !ids.length) { add("CONTRACT_SHAPE", `layer ${layer.id} needs an id and states`); continue; }
    if (!ids.includes(layer.initial)) add("INITIAL_STATE", `layer ${layer.id}: initial ${layer.initial} is not one of its states`);
    for (const state of layer.states) {
      if (stateLayer.has(state.id)) add("CONTRACT_SHAPE", `state ${state.id} appears twice`);
      stateLayer.set(state.id, layer.id);
      const problems = [];
      if (state.when !== undefined) guardShape(state.when, fields, `${layer.id}.${state.id}`, problems);
      problems.forEach((problem) => add("GUARD_SHAPE", problem));
    }
  }

  // Transitions: known states of one layer, a duration from a token or an explicit 0 with a reason,
  // an interrupt policy, and catalog effects that resolve on the runtime.
  const resolvedEffects = [];
  for (const [index, transition] of transitions.entries()) {
    const where = `transitions[${index}] ${transition.from}->${transition.to}`;
    const layer = transition.layer;
    if (!layer || (transition.from !== "*" && stateLayer.get(transition.from) !== layer)) { add("TRANSITION_STATES", `${where}: from and to are states of one layer`); continue; }
    const ms = durationMs(transition.motion, tokens);
    if (ms === null) add("TRANSITION_DURATION", `${where}: needs a motion token in tokens or ms`);
    else if (ms === 0 && !nonEmpty(transition.motion.reason)) add("TRANSITION_DURATION", `${where}: 0 ms needs a reason`);
    if (!INTERRUPTS.includes(transition.interrupt)) add("TRANSITION_INTERRUPT", `${where}: interrupt is one of ${INTERRUPTS.join(", ")}`);
    for (const id of transition.effects || []) {
      if (!effects.ids.has(id)) { add("EFFECT_UNKNOWN", `${where}: ${id} is not in effect-catalog.json`); continue; }
      let level;
      try { level = effects.resolve(id, contract.runtime); } catch (error) { add("EFFECT_RUNTIME", `${where}: ${error.message}`); continue; }
      resolvedEffects.push({ transition: `${transition.from}->${transition.to}`, effect: id, runtime: contract.runtime, level });
    }
  }

  const reached = {};
  let truncated = false;
  for (const layer of layers.filter((item) => nonEmpty(item.id) && (item.states || []).length)) {
    const dataStates = layer.states.filter((state) => state.when !== undefined);
    const own = transitions.filter((transition) => transition.layer === layer.id);
    if (dataStates.length && dataStates.length !== layer.states.length) add("LAYER_MIXED", `layer ${layer.id}: states are all data-derived or all input-driven`);
    if (dataStates.length === layer.states.length) {
      // Partition: every sample of the fields this layer reads lands in exactly one state.
      const read = new Set();
      for (const state of dataStates) guardFields(state.when, read);
      const { rows, truncated: cut } = samples([...read].filter((name) => fields.has(name)), data);
      truncated ||= cut;
      const hits = new Map(dataStates.map((state) => [state.id, 0]));
      const gaps = [];
      const overlaps = [];
      for (const sample of rows) {
        const matched = dataStates.filter((state) => evaluate(state.when, sample)).map((state) => state.id);
        matched.forEach((id) => hits.set(id, hits.get(id) + 1));
        if (matched.length === 0 && gaps.length < 3) gaps.push(sample.now);
        if (matched.length > 1 && overlaps.length < 3) overlaps.push({ sample: sample.now, states: matched });
      }
      for (const sample of gaps) add("GUARD_GAP", `layer ${layer.id}: ${JSON.stringify(sample)} matches no state`);
      for (const item of overlaps) add("GUARD_OVERLAP", `layer ${layer.id}: ${JSON.stringify(item.sample)} matches ${item.states.join(" and ")}`);
      for (const [id, count] of hits) if (!count) add("STATE_UNREACHABLE", `layer ${layer.id}: no value of its fields reaches ${id}`);
      reached[layer.id] = [...hits].filter(([, count]) => count).map(([id]) => id);
      // Any data state may follow any other, so each ordered pair needs its motion.
      for (const from of dataStates) for (const to of dataStates) {
        if (from.id === to.id) continue;
        if (!own.some((transition) => transition.to === to.id && (transition.from === from.id || transition.from === "*"))) add("TRANSITION_MISSING", `layer ${layer.id}: no transition ${from.id}->${to.id}`);
      }
      // Rate safety: a field that changes faster than a transition lasts either retargets or waits.
      const rate = Math.max(0, ...[...read].map((name) => data.find((field) => field.name === name)?.rateHz || 0));
      if (rate) for (const transition of own) {
        const ms = durationMs(transition.motion, tokens);
        if (ms !== null && ms > 1000 / rate && transition.interrupt !== "retarget") add("RATE_UNSAFE", `layer ${layer.id}: ${transition.from}->${transition.to} lasts ${ms} ms but its data changes every ${Math.round(1000 / rate)} ms; shorten it or retarget`);
      }
      for (const item of resolvedEffects.filter((entry) => own.some((transition) => `${transition.from}->${transition.to}` === entry.transition) && entry.level === "bake")) {
        add("EFFECT_BAKED_ON_DATA", `layer ${layer.id}: ${item.effect} bakes on ${item.runtime}, so it cannot follow live data; drop it or move to a stack that runs it`);
      }
    } else {
      // Input layers: breadth-first over transitions from the initial state.
      const seen = new Set([layer.initial]);
      const queue = [layer.initial];
      while (queue.length) {
        const current = queue.shift();
        for (const transition of own.filter((item) => item.from === current || item.from === "*")) if (!seen.has(transition.to)) { seen.add(transition.to); queue.push(transition.to); }
      }
      for (const state of layer.states) if (!seen.has(state.id)) add("STATE_UNREACHABLE", `layer ${layer.id}: ${state.id} cannot be reached from ${layer.initial}`);
      for (const transition of own) if (!nonEmpty(transition.on)) add("TRANSITION_TRIGGER", `layer ${layer.id}: ${transition.from}->${transition.to} names the input event it is on`);
      reached[layer.id] = [...seen];
    }
  }

  for (const output of outputs) {
    if (!nonEmpty(output.name) || !FIELD_TYPES.includes(output.type)) add("OUTPUT_SHAPE", `output ${output.name} needs a name and a field type`);
    const emits = Array.isArray(output.emit) ? output.emit : [];
    if (!emits.length) add("OUTPUT_NEVER_EMITTED", `output ${output.name} is emitted nowhere`);
    for (const emit of emits) if (!stateLayer.has(emit.enter)) add("OUTPUT_NEVER_EMITTED", `output ${output.name} enters unknown state ${emit.enter}`);
  }

  const invariants = isObject(contract.invariants) ? contract.invariants : {};
  for (const [index, group] of (invariants.geometry || []).entries()) {
    const unknown = (group.states || []).filter((id) => !stateLayer.has(id));
    if (unknown.length || (group.states || []).length < 2) add("INVARIANT_SHAPE", `invariants.geometry[${index}] names two or more known states`);
    if (!(group.keep || []).length) add("INVARIANT_SHAPE", `invariants.geometry[${index}] names what stays (width, height, left, top)`);
  }
  for (const [index, rule] of (invariants.antiFlicker || []).entries()) {
    if (!stateLayer.has(rule.state)) add("INVARIANT_SHAPE", `invariants.antiFlicker[${index}] names a known state`);
    const delay = durationMs({ token: rule.showAfter }, tokens);
    const stay = durationMs({ token: rule.minVisible }, tokens);
    if (delay === null || stay === null) add("INVARIANT_SHAPE", `invariants.antiFlicker[${index}] takes showAfter and minVisible from tokens`);
  }
  for (const [index, rule] of (invariants.reversible || []).entries()) {
    const found = transitions.some((transition) => transition.from === rule.from && transition.to === rule.to && ["reverse", "retarget"].includes(transition.interrupt));
    if (!found) add("INVARIANT_REVERSIBLE", `invariants.reversible[${index}] ${rule.from}->${rule.to} needs a transition that reverses or retargets`);
  }
  for (const [index, rule] of (invariants.press || []).entries()) {
    if (!stateLayer.has(rule.state)) add("INVARIANT_SHAPE", `invariants.press[${index}] names a known state`);
    const layout = (rule.channels || []).filter((channel) => !["translate", "transform", "box-shadow", "opacity", "filter"].includes(channel));
    if (layout.length) add("INVARIANT_PRESS", `invariants.press[${index}] moves layout channels ${layout.join(", ")}; press moves translate and shadow only`);
  }
  return { blockers, reached, effects: resolvedEffects, sampled: { truncated } };
}

// Runtime mappings are generated from the contract: Rive and DOM are complete, dotLottie and Rust
// are mapping tables a project implements.
const RIVE_TYPES = { number: "number", string: "string", boolean: "boolean", enum: "enum", color: "color", trigger: "trigger", list: "list" };
const LOTTIE_TYPES = { number: "Numeric", string: "String", boolean: "Boolean", enum: "String", color: "String", trigger: "Event", list: "Numeric" };
const LOTTIE_OPS = { eq: "Equal", ne: "NotEqual", lt: "LessThan", le: "LessThanOrEqual", gt: "GreaterThan", ge: "GreaterThanOrEqual" };

function flatten(guard) {
  if (guard.all) return guard.all.flatMap(flatten);
  if (guard.any || guard.not) return [{ unsupported: true }];
  return [guard];
}

function mapContract(contract, runtime, component = "Component") {
  const tokens = contract.tokens || {};
  const data = contract.data || [];
  const transitions = placed(contract);
  const states = (layer) => layer.states || [];
  if (runtime === "rive-runtime") {
    return {
      runtime,
      viewModel: {
        name: component,
        properties: [
          ...data.map((field) => ({ name: field.name, type: RIVE_TYPES[field.type], direction: "source-to-target", ...(field.values ? { values: field.values } : {}) })),
          ...(contract.outputs || []).map((output) => ({ name: output.name, type: RIVE_TYPES[output.type], direction: "target-to-source" })),
        ],
        converters: [...new Set(contract.layers.flatMap((layer) => states(layer).flatMap((state) => (state.when ? flatten(state.when) : []).map((item) => item.conv).filter(Boolean))))],
      },
      stateMachine: contract.layers.map((layer) => ({
        layer: layer.id,
        entry: layer.initial,
        states: states(layer).map((state) => state.id),
        transitions: transitions.filter((transition) => transition.layer === layer.id).map((transition) => ({
          from: transition.from === "*" ? "Any State" : transition.from,
          to: transition.to,
          durationMs: durationMs(transition.motion, tokens),
          interruptible: transition.interrupt !== "finish",
          conditions: transition.on ? [{ listener: transition.on }] : (states(layer).find((state) => state.id === transition.to).when ? [{ viewModel: states(layer).find((state) => state.id === transition.to).when }] : []),
        })),
      })),
      outputs: (contract.outputs || []).map((output) => ({ property: output.name, setOnEnter: output.emit.map((emit) => emit.enter) })),
    };
  }
  if (runtime === "dom-css-waapi") {
    const css = [];
    for (const transition of transitions) {
      const ms = durationMs(transition.motion, tokens);
      const value = transition.motion?.token ? `var(--${transition.motion.token})` : `${ms}ms`;
      css.push(`[data-${transition.layer}="${transition.to}"]${transition.from === "*" ? "" : ` /* from ${transition.from} */`} { transition-duration: ${value}; }`);
    }
    return {
      runtime,
      attributes: contract.layers.map((layer) => ({ attribute: `data-${layer.id}`, values: states(layer).map((state) => state.id), initial: layer.initial, aria: states(layer).filter((state) => ARIA[state.id]).map((state) => ({ state: state.id, attribute: ARIA[state.id] })) })),
      css,
      events: (contract.outputs || []).map((output) => ({ name: `${component.toLowerCase()}:${output.name}`, dispatchOnEnter: output.emit.map((emit) => emit.enter) })),
      reducedMotion: "transition-duration: 0ms under prefers-reduced-motion: reduce, states unchanged",
    };
  }
  if (runtime === "lottie-thorvg") {
    return {
      runtime,
      table: true,
      inputs: [...data, ...(contract.outputs || [])].map((field) => ({ name: field.name, type: LOTTIE_TYPES[field.type] })),
      machines: contract.layers.map((layer) => ({
        initial: layer.initial,
        states: states(layer).map((state) => ({ name: state.id, type: "PlaybackState" })),
        transitions: transitions.filter((transition) => transition.layer === layer.id).map((transition) => {
          const guard = states(layer).find((state) => state.id === transition.to).when;
          const parts = guard ? flatten(guard) : [];
          const appSide = parts.some((part) => part.unsupported || part.conv || part.op === "in");
          return { from: transition.from, toState: transition.to, guards: transition.on ? [{ type: "Event", inputName: transition.on }] : appSide ? [] : parts.map((part) => ({ type: LOTTIE_TYPES[data.find((field) => field.name === part.field)?.type] || "Numeric", inputName: part.field, conditionType: LOTTIE_OPS[part.op], compareTo: part.value })), ...(appSide ? { appSide: "the app derives this state and fires an event; dotLottie guards compare an input with a value only" } : {}) };
        }),
      })),
    };
  }
  if (["wgpu", "vello"].includes(runtime)) {
    return {
      runtime,
      table: true,
      enums: contract.layers.map((layer) => ({ name: `${component}${layer.id[0].toUpperCase()}${layer.id.slice(1)}`, variants: states(layer).map((state) => state.id), initial: layer.initial })),
      transitions: transitions.map((transition) => ({ layer: transition.layer, from: transition.from, to: transition.to, durationMs: durationMs(transition.motion, tokens), interrupt: transition.interrupt, effects: transition.effects || [] })),
    };
  }
  throw new Error(`no mapping for runtime ${runtime}; mapped: rive-runtime, dom-css-waapi, lottie-thorvg, wgpu, vello`);
}

const OP_TEXT = { eq: "=", ne: "≠", lt: "<", le: "≤", gt: ">", ge: "≥", in: "in" };
function guardText(guard) {
  if (guard.all) return guard.all.map(guardText).join(" and ");
  if (guard.any) return `(${guard.any.map(guardText).join(" or ")})`;
  if (guard.not) return `not (${guardText(guard.not)})`;
  return `${guard.conv ? `${guard.conv}(${guard.field})` : guard.field} ${OP_TEXT[guard.op]} ${JSON.stringify(guard.value)}`;
}

// The State Machine And Interruption table of motion.md, generated from the contract.
function motionTable(contract) {
  const tokens = contract.tokens || {};
  const rows = ["| State | Event | Guard | Next state | Running tracks cancelled / preserved | Focus behavior |", "| --- | --- | --- | --- | --- | --- |"];
  for (const transition of placed(contract)) {
    const layer = (contract.layers || []).find((item) => item.id === transition.layer);
    const target = layer?.states.find((state) => state.id === transition.to);
    const guard = target?.when ? guardText(target.when).replaceAll("|", "\\|") : "";
    const ms = durationMs(transition.motion, tokens);
    rows.push(`| ${transition.from} | ${transition.on || "data"} | ${guard} | ${transition.to} | ${transition.interrupt} (${ms} ms${transition.motion?.token ? `, ${transition.motion.token}` : ""}) | ${transition.focus || "unchanged"} |`);
  }
  return `${rows.join("\n")}\n`;
}

module.exports = { CONVERTERS, FIELD_TYPES, INTERRUPTS, checkContract, domain, evaluate, loadEffects, mapContract, motionTable, samples };
