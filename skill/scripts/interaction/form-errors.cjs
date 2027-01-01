"use strict";

/*
 * The form-error pass of a `verify interaction` audit probe. Pressing a submit button first takes
 * focus from the field being edited, which is when many forms check it. An error that appears at
 * that moment and pushes the button away moves it between press and release, and the click is lost.
 *
 * At each viewport the page is loaded afresh. Every visible text field that has a submit button is
 * left twice: once as it was, once holding the single letter "a". Focus goes to the button, as a
 * press would send it, and the button's place in the window is compared before and after. Nothing
 * is submitted: the button is never clicked and Enter is never pressed.
 *
 * Reported as `audit.form-error-shift` findings, a code of its own like `audit.layout-shift`: the
 * audit's fixed check list is unchanged. Findings name elements, never their text.
 *
 * Idea from thecuvii/skills `controls` at bfd1155 (MIT, Copyright (c) 2026 cuvii). The code is ours.
 *
 * `formErrorStep` runs inside the page and stays self-contained; the rest is plain Node.
 */

const { fail, isObject } = require("../contract-utils.cjs");

const SCOPE = "interaction probe";
const KEYS = ["settleMs"];
const DEFAULT_SETTLE_MS = 300;
const MAX_SETTLE_MS = 5000;
// The same bound the layout-shift pass holds a control to.
const MIN_MOVE_PX = 4;
const TRIES = Object.freeze(["left as it was", "left holding one letter"]);
// What this measurement cannot see; a pass never claims these were measured.
const BLIND = Object.freeze(["errors shown only after submit", "errors that arrive after the settle time", "choice, number and date fields", "fields in frames or shadow roots", "fields hidden after load"]);
const FIX = "Reserve one line under the field for its message (min-height: 1lh), and let the error replace the help text in that line. Keep the message short enough for the line at the narrowest width.";

function validateFormErrors(formErrors, error) {
  if (!isObject(formErrors)) return error(".formErrors", "must be an object, for example {} or { \"settleMs\": 300 }");
  const extras = Object.keys(formErrors).filter((key) => !KEYS.includes(key));
  if (extras.length) error(".formErrors", `has unsupported properties: ${extras.join(", ")}; allowed: ${KEYS.join(", ")}`);
  if (!Object.hasOwn(formErrors, "settleMs")) return;
  const value = formErrors.settleMs;
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0 || value > MAX_SETTLE_MS) error(".formErrors.settleMs", `must be a positive number of at most ${MAX_SETTLE_MS}`);
}

// Plain JSON for the capture, or null when the probe declares no form-error pass.
function formErrorOptions(probe) {
  if (!isObject(probe?.formErrors)) return null;
  return { settleMs: typeof probe.formErrors.settleMs === "number" ? probe.formErrors.settleMs : DEFAULT_SETTLE_MS };
}

// ---------- in-page ----------

// One step on field `index`: "list" finds the fields, "enter" focuses one and selects its text,
// "place" reads the button's box, "leave" moves focus to the button.
function formErrorStep(step, index) {
  const shown = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility === "visible";
  const part = (el) => {
    const id = el.id ? `#${CSS.escape(el.id)}` : "";
    const name = !el.id && el.getAttribute("name") ? `[name="${CSS.escape(el.getAttribute("name"))}"]` : "";
    const classes = typeof el.className === "string" ? el.className.trim().split(/\s+/).filter(Boolean).slice(0, 3).map((one) => `.${CSS.escape(one)}`).join("") : "";
    return `${el.localName}${id}${name}${classes}`;
  };
  const path = (el) => {
    const parts = [];
    for (let node = el, depth = 0; node && depth < 3; node = node.parentElement, depth += 1) {
      parts.unshift(part(node));
      if (node.id) break;
    }
    return parts.join(" > ");
  };
  const TYPED = new Set(["text", "email", "tel", "url", "password", "search"]);
  const pairs = () => [...document.forms].flatMap((form) => {
    const submit = [...form.elements, ...form.querySelectorAll('input[type="image"]')].find((el) => (el.type === "submit" || el.type === "image") && shown(el));
    if (!submit) return [];
    return [...form.elements]
      .filter((el) => (el.localName === "textarea" || (el.localName === "input" && TYPED.has(el.type))) && !el.disabled && !el.readOnly && shown(el))
      .map((field) => ({ field, submit }));
  });
  if (step === "list") {
    const found = pairs();
    window.__designPipelineFormErrors = found;
    return found.map(({ field, submit }) => ({ selector: path(field), submit: path(submit) }));
  }
  // A framework may have replaced the elements since they were listed; take the one in the same place.
  let pair = window.__designPipelineFormErrors[index];
  if (!pair.field.isConnected || !pair.submit.isConnected) pair = pairs()[index] || null;
  if (!pair) return null;
  const { field, submit } = pair;
  if (step === "enter") {
    submit.scrollIntoView({ block: "nearest", behavior: "instant" });
    field.focus({ preventScroll: true });
    field.select();
    return document.activeElement === field;
  }
  if (step === "leave") {
    submit.focus({ preventScroll: true });
    // A disabled button takes no focus; the field is still left.
    if (document.activeElement === field) field.blur();
    return true;
  }
  if (!shown(submit)) return null;
  const box = submit.getBoundingClientRect();
  return { x: box.x, y: box.y };
}

// ---------- summary ----------

const px = (value) => Math.round(value * 10) / 10;

// One viewport's recording against the contract: one finding per field whose button moved.
function summarizeFormErrors(probeId, where, recorded) {
  if (!isObject(recorded) || !Array.isArray(recorded.fields)) fail(SCOPE, `audit ${probeId} at ${where} declares formErrors but has no form-error measurement`);
  if (!(recorded.settleMs > 0)) fail(SCOPE, `audit ${probeId} at ${where} has an incomplete form-error record`);
  const base = { code: "audit.form-error-shift", severity: "error", probeId, viewport: where, pass: "form-errors" };
  const label = `${probeId} at ${where}`;
  const findings = [];
  if (!recorded.fields.length) {
    findings.push({
      ...base, selector: "document",
      expected: "at least one visible text field in a form with a visible submit button", actual: "none on the page after load",
      message: `${label}: there is no form to measure`,
      fix: "Put the fields and their submit button in one <form>, or point the probe at a page that shows the form after load.",
    });
  }
  for (const field of recorded.fields) {
    if (!Array.isArray(field.moves) || field.moves.length !== TRIES.length) fail(SCOPE, `audit ${probeId} at ${where} has an incomplete form-error record`);
    const unread = field.moves.findIndex((move) => move === null);
    const worst = field.moves.reduce((best, move, n) => (move !== null && move > best.move ? { move, n } : best), { move: 0, n: 0 });
    if (unread < 0 && worst.move < MIN_MOVE_PX) continue;
    findings.push({
      ...base, selector: field.selector,
      expected: "the submit button stays where it is when the visitor leaves the field",
      actual: unread < 0 ? `${field.submit} moved ${px(worst.move)}px when the field was ${TRIES[worst.n]}` : `the field or ${field.submit} could not be followed when the field was ${TRIES[unread]}`,
      message: `${label}: ${unread < 0 ? "leaving a field moves the submit button, so a press on it can miss" : "the submit button was not there after the field was left"}`,
      fix: FIX,
    });
  }
  return {
    coverage: { status: findings.length ? "failed" : "passed", fields: recorded.fields.length, moved: recorded.fields.length ? findings.length : 0, threshold: MIN_MOVE_PX, settleMs: recorded.settleMs, blind: [...BLIND] },
    findings,
  };
}

// Native completion: a probe that declares formErrors needs a passing record at every viewport.
function formErrorCoverageFailure(entry) {
  const record = entry?.formErrors;
  if (!isObject(record) || record.status !== "passed") return "has no passing form-error coverage";
  if (!(Number.isInteger(record.fields) && record.fields > 0) || record.moved !== 0 || !(record.settleMs > 0)) return "has an incomplete form-error record";
  if (!Array.isArray(record.blind) || !BLIND.every((name) => record.blind.includes(name))) return "does not name what form-error measurement cannot see";
  return null;
}

module.exports = { DEFAULT_SETTLE_MS, MAX_SETTLE_MS, MIN_MOVE_PX, TRIES, BLIND, validateFormErrors, formErrorOptions, formErrorStep, summarizeFormErrors, formErrorCoverageFailure };
