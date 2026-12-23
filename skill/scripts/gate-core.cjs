"use strict";

const { assertObject, assertString, fail, isObject } = require("./contract-utils.cjs");
const { checkContract } = require("./interaction-contract-core.cjs");

const STATE_COVERAGE_SCHEMA = "design-pipeline.interaction-state-matrix.v2";
const CONDITION_STATES = ["overflow", "long-content", "responsive-collapse", "reduced-motion"];
const APPLICABLE_STATES = ["loading", "empty", "partial", "error", "offline", "permission-denied", "disabled", "overflow", "long-content", "responsive-collapse", "focus", "pressed", "reduced-motion"];

function nonEmpty(value) { return typeof value === "string" && value.trim().length > 0; }
function normalizeState(state) { return String(state).replaceAll("_", "-"); }

function stateDeclarations(entry) {
  const raw = entry.states ?? entry.coverage;
  const declarations = Object.create(null);
  const setDeclaration = (state, value) => {
    const key = normalizeState(state);
    if (["__proto__", "constructor", "prototype"].includes(key)) fail("state coverage", `reserved state key ${key} is not allowed`);
    declarations[key] = value;
  };
  if (Array.isArray(raw)) {
    raw.forEach((state) => setDeclaration(state, { applicable: true, covered: false }));
    return declarations;
  }
  if (!isObject(raw)) fail("state coverage", "entry.states must be an array or object");
  for (const [state, value] of Object.entries(raw)) {
    setDeclaration(state, isObject(value)
      ? { ...value, applicable: value.applicable !== false, covered: value.covered === true }
      : { applicable: value === true, covered: false });
  }
  if (isObject(entry.applicability)) for (const [state, value] of Object.entries(entry.applicability)) {
    const key = normalizeState(state);
    if (["__proto__", "constructor", "prototype"].includes(key)) fail("state coverage", `reserved state key ${key} is not allowed`);
    declarations[key] = { ...(declarations[key] || {}), applicable: value === true || (isObject(value) && value.applicable === true), reason: isObject(value) ? value.reason : undefined };
  }
  return declarations;
}

function hasEvidence(value) {
  if (Array.isArray(value)) return value.some(nonEmpty);
  return nonEmpty(value);
}

function checkInteractionStateCoverage(matrix, options = {}) {
  assertObject(matrix, "matrix", "state coverage");
  if (!Array.isArray(matrix.entries) || matrix.entries.length === 0) fail("state coverage", "entries must not be empty");
  // v1 is replaced, not aliased: a matrix that names a schema names v2.
  if (matrix.schema !== undefined && matrix.schema !== STATE_COVERAGE_SCHEMA) fail("state coverage", `schema ${matrix.schema} is not supported; use ${STATE_COVERAGE_SCHEMA}`);
  const { recordedBehaviours } = options;
  if (recordedBehaviours !== undefined && (!Array.isArray(recordedBehaviours) || !recordedBehaviours.every(nonEmpty))) fail("state coverage", "recordedBehaviours must be an array of non-empty ids");
  if (recordedBehaviours !== undefined && new Set(recordedBehaviours).size !== recordedBehaviours.length) fail("state coverage", "recordedBehaviours ids must be unique");
  const blockers = [];
  const checked = [];
  const coveredRecordedIds = new Set();
  const knownRecordedIds = recordedBehaviours === undefined ? null : new Set(recordedBehaviours);
  matrix.entries.forEach((entry, index) => {
    assertObject(entry, `entries[${index}]`, "state coverage");
    const label = entry.id || entry.interaction || entry.component || `entries[${index}]`;
    const start = blockers.length;
    const declarations = stateDeclarations(entry);
    const defaultState = declarations.default;
    if (!defaultState || defaultState.applicable === false || defaultState.covered !== true || !hasEvidence(defaultState.evidence)) {
      blockers.push({ code: "DEFAULT_STATE_MISSING", entry: label, message: `${label} must cover default state with evidence` });
    }
    const applicableNonDefault = APPLICABLE_STATES.filter((state) => declarations[state]?.applicable === true);
    if (!applicableNonDefault.length) {
      blockers.push({ code: "NON_DEFAULT_STATE_MISSING", entry: label, message: `${label} needs at least one applicable non-default state` });
    }
    for (const state of APPLICABLE_STATES) {
      const declaration = declarations[state];
      if (!declaration) blockers.push({ code: "STATE_APPLICABILITY_MISSING", entry: label, state, message: `${label} must explicitly declare whether ${state} applies` });
      else if (declaration.applicable === false) {
        if (!nonEmpty(declaration.reason)) blockers.push({ code: "INAPPLICABLE_REASON_MISSING", entry: label, state, message: `${label} must explain why ${state} does not apply` });
      } else if (declaration.covered !== true || !hasEvidence(declaration.evidence)) {
        blockers.push({ code: "STATE_EVIDENCE_MISSING", entry: label, state, message: `${label} is missing ${state} evidence` });
      }
    }
    const inputs = Array.isArray(entry.inputs) ? entry.inputs : [];
    if (!inputs.some(nonEmpty)) blockers.push({ code: "INPUT_COVERAGE_MISSING", entry: label, message: `${label} needs at least one input path` });
    const viewports = Array.isArray(entry.viewports) ? entry.viewports : [];
    for (const viewport of ["mobile", "desktop"]) if (!viewports.includes(viewport)) blockers.push({ code: "VIEWPORT_COVERAGE_MISSING", entry: label, viewport, message: `${label} is missing ${viewport} viewport coverage` });
    const interactive = entry.interactive !== false && !["decorative", "static"].includes(entry.kind);
    if (interactive && inputs.includes("keyboard")) {
      for (const state of ["focus", "pressed"]) if (declarations[state]?.applicable !== true || declarations[state]?.covered === false) blockers.push({ code: "KEYBOARD_STATE_MISSING", entry: label, state, message: `${label} keyboard interaction requires ${state} coverage` });
    }
    const reducedMotion = entry.reducedMotion ?? entry.reduced_motion;
    if (interactive && (!nonEmpty(reducedMotion) || /^(?:none|missing|unknown)$/i.test(reducedMotion))) blockers.push({ code: "REDUCED_MOTION_MISSING", entry: label, message: `${label} must declare reduced-motion behavior` });
    // v2: the entry's design contract (data -> states -> transitions -> outputs). Every applicable
    // coverage state is a state of the contract, by id or by `covers`, so there is one state list.
    let contractResult = null;
    if (entry.contract !== undefined) {
      contractResult = checkContract(entry.contract, label, options);
      blockers.push(...contractResult.blockers);
      const named = new Set((entry.contract?.layers || []).flatMap((layer) => (layer.states || []).flatMap((state) => [state.id, ...(state.covers ? [].concat(state.covers) : [])])));
      // Overflow, long content, collapse and reduced motion are conditions the contract meets through
      // its worst cases and token substitutes, not states it enters.
      for (const state of applicableNonDefault.filter((item) => !CONDITION_STATES.includes(item))) if (!named.has(state)) blockers.push({ code: "CONTRACT_STATE_MISSING", entry: label, state, message: `${label}: coverage declares ${state}, but no contract state covers it` });
    } else if (matrix.schema === STATE_COVERAGE_SCHEMA && interactive) {
      blockers.push({ code: "CONTRACT_MISSING", entry: label, message: `${label}: a v2 matrix entry carries its interaction contract` });
    }
    if (knownRecordedIds && Object.hasOwn(entry, "recordedBehaviour")) {
      const rowId = entry.recordedBehaviour;
      if (!nonEmpty(rowId)) fail("state coverage", `entries[${index}].recordedBehaviour must be a non-empty id`);
      if (!knownRecordedIds.has(rowId)) blockers.push({ code: "RECORDED_BEHAVIOUR_UNKNOWN", entry: rowId, message: `${rowId} is not declared in the recorded behaviour table` });
      else if (blockers.length === start) coveredRecordedIds.add(rowId);
    }
    checked.push({ entry: label, applicableStates: applicableNonDefault, ...(contractResult ? { reached: contractResult.reached, effects: contractResult.effects, sampled: contractResult.sampled } : {}) });
  });
  if (recordedBehaviours !== undefined) {
    for (const id of recordedBehaviours) if (!coveredRecordedIds.has(id)) blockers.push({ code: "RECORDED_BEHAVIOUR_UNCOVERED", entry: id, message: `${id} has no passing interaction-state coverage entry` });
  }
  return blockers.length ? { status: "blocked", blockers, checked } : { status: "passed", checked };
}


module.exports = {
  APPLICABLE_STATES,
  STATE_COVERAGE_SCHEMA,
  checkInteractionStateCoverage,
};
