"use strict";

// Helpers for the reports a product built with the pipeline sends to its maker: the error message
// contract (validateErrorInfo), the payload a report may carry (buildReport) and the passive signals
// that file a report without the user doing anything (signalToReport). Definitions and thresholds:
// references/feedback-loop.md. No dependencies, and nothing here touches the network or the disk:
// recording a report is record-feedback.cjs's job, and publishing stays behind explicit authority.

const ERROR_FIELDS = ["code", "cause", "impact", "action"];
const SEVERITIES = ["low", "medium", "high", "critical"];
const ORIGINS = ["user", "signal"];
// What one report may carry once percent-encoded: the length of an `issues/new` link is what limits
// it, and one Chinese character encodes to nine characters.
const MAX_ENCODED_LENGTH = 6000;
const MAX_IDENTIFIER_LENGTH = 120;
const MAX_RECENT_ERRORS = 10;
const MAX_SNAPSHOT_DEPTH = 8;
// A key matching any of these is dropped at every depth, even when the allowlist names it.
const SENSITIVE_KEY = /balance|position|account|token|secret|password|cookie|authorization|api[-_ ]?key|holding|equity|asset/i;
// Defaults of the passive signals (design.md, "Passive signals"). A product may override any of them.
const DEFAULT_THRESHOLDS = Object.freeze({
  inpMs: 200,
  cls: 0.1,
  requestStatus: 500,
  clickBurst: Object.freeze({ clicks: 3, windowMs: 1000, radiusPx: 30 }),
});

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const isText = (value) => typeof value === "string" && value.trim().length > 0;
const isFiniteNumber = (value) => typeof value === "number" && Number.isFinite(value);

// The normalisation every fingerprint part goes through (record-feedback.cjs uses this one).
function normalizePart(value) {
  return String(value || "")
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

// One key per recurring error: component and code only, never the version.
function reportKey(component, code) {
  return `${normalizePart(component)}\n${normalizePart(code)}`;
}

// ErrorInfo: { code, cause, impact, action, severity?, component? }. The four required fields are
// non-empty strings; nothing is filled in, so an unknown cause is written as such by the product.
function validateErrorInfo(info) {
  const errors = [];
  if (!isObject(info)) return { ok: false, errors: [{ field: "errorInfo", message: "errorInfo must be an object with code, cause, impact and action" }] };
  for (const field of ERROR_FIELDS) {
    if (!isText(info[field])) errors.push({ field, message: `${field} is required and must be a non-empty string` });
  }
  for (const field of ["code", "component"]) {
    if (isText(info[field]) && info[field].length > MAX_IDENTIFIER_LENGTH) errors.push({ field, message: `${field} must be at most ${MAX_IDENTIFIER_LENGTH} characters` });
  }
  if (info.severity !== undefined && !SEVERITIES.includes(info.severity)) errors.push({ field: "severity", message: `severity must be one of ${SEVERITIES.join(", ")}` });
  if (info.component !== undefined && !isText(info.component)) errors.push({ field: "component", message: "component must be a non-empty string when given" });
  return { ok: errors.length === 0, errors };
}

const encodedLength = (value) => encodeURIComponent(JSON.stringify(value)).length;

// A path with its array indexes removed, so the allowlist names `items.price` for items[0].price.
const allowKey = (path) => path.replace(/\[\d+\]/g, "");
const within = (path, entry) => path === entry || path.startsWith(`${entry}.`);

// Copies the part of `snapshot` the allowlist names and lists every path left out. A path is kept
// when an allowlist entry equals it or contains it; a sensitive key is dropped wherever it is.
function filterSnapshot(snapshot, allowlist) {
  const dropped = [];
  const allowed = allowlist.filter(isText);
  const walk = (value, path, depth) => {
    const here = allowKey(path);
    const inside = allowed.some((entry) => within(here, entry));
    const leadsToAllowed = allowed.some((entry) => entry.startsWith(`${here}.`));
    if (!inside && !leadsToAllowed) { dropped.push(path); return undefined; }
    if (Array.isArray(value) || isObject(value)) {
      if (depth >= MAX_SNAPSHOT_DEPTH) { dropped.push(path); return undefined; }
      const entries = Array.isArray(value) ? value.map((item, index) => [index, item]) : Object.entries(value);
      const copy = Array.isArray(value) ? [] : {};
      for (const [key, item] of entries) {
        const child = Array.isArray(value) ? `${path}[${key}]` : path ? `${path}.${key}` : String(key);
        if (!Array.isArray(value) && SENSITIVE_KEY.test(key)) { dropped.push(child); continue; }
        const kept = walk(item, child, depth + 1);
        if (kept !== undefined) { if (Array.isArray(copy)) copy.push(kept); else copy[key] = kept; }
      }
      // A container that only led to allowed paths and kept none of them is not worth sending.
      return !inside && !(Array.isArray(copy) ? copy.length : Object.keys(copy).length) ? undefined : copy;
    }
    if (value === undefined || typeof value === "function" || typeof value === "symbol") { dropped.push(path); return undefined; }
    return inside ? value : (dropped.push(path), undefined);
  };
  const kept = {};
  for (const [key, item] of Object.entries(isObject(snapshot) ? snapshot : {})) {
    if (SENSITIVE_KEY.test(key)) { dropped.push(key); continue; }
    const copy = walk(item, key, 1);
    if (copy !== undefined) kept[key] = copy;
  }
  return { kept, dropped };
}

const cut = (text, keep) => (text.length <= keep ? text : `${[...text].slice(0, Math.max(0, keep - 1)).join("")}…`);

// Brings a report under MAX_ENCODED_LENGTH. Whole fields go first, from the end: snapshot keys, then
// recent errors. If the fixed fields alone are still too long, the longest free-text field is
// shortened with an ellipsis until it fits. A visible marker records that something was left out.
function fit(report, omitted) {
  const marked = () => ({ ...report, truncated: `[truncated: ${omitted.length} item${omitted.length === 1 ? "" : "s"} left out to keep the report under ${MAX_ENCODED_LENGTH} encoded characters]` });
  if (encodedLength(report) <= MAX_ENCODED_LENGTH) return report;
  const snapshot = report.context.snapshot;
  for (const key of Object.keys(snapshot ?? {}).reverse()) {
    delete snapshot[key];
    omitted.push(`context.snapshot.${key}`);
    if (encodedLength(marked()) <= MAX_ENCODED_LENGTH) return marked();
  }
  if (snapshot && !Object.keys(snapshot).length) delete report.context.snapshot;
  while (report.context.recentErrors?.length) {
    report.context.recentErrors.pop();
    omitted.push(`context.recentErrors[${report.context.recentErrors.length}]`);
    if (encodedLength(marked()) <= MAX_ENCODED_LENGTH) return marked();
  }
  delete report.context.recentErrors;
  const texts = () => [["note", report], ["cause", report.errorInfo], ["impact", report.errorInfo], ["action", report.errorInfo], ["route", report.context]]
    .filter(([key, holder]) => holder && typeof holder[key] === "string");
  for (;;) {
    const [key, holder] = texts().filter(([name, owner]) => owner[name].length > 1).sort((x, y) => encodedLength(y[1][y[0]]) - encodedLength(x[1][x[0]]))[0] ?? [];
    if (!holder) return marked();
    if (!omitted.includes(key)) omitted.push(key);
    // The longest text keeps the most characters that still fit; when even one character is too
    // many, it is cut to one and the next longest is cut in turn.
    const original = holder[key];
    let low = 1;
    let high = original.length - 1;
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      holder[key] = cut(original, middle);
      if (encodedLength(marked()) <= MAX_ENCODED_LENGTH) low = middle;
      else high = middle - 1;
    }
    holder[key] = cut(original, low);
    if (encodedLength(marked()) <= MAX_ENCODED_LENGTH) return marked();
  }
}

// buildReport(input, policy) -> { ok, report, dropped, truncated, omitted, errors }.
// input: { note?, errorInfo?, context: { appVersion, component, route, viewport, recentErrors, snapshot }, origin }
// policy: { snapshotAllowlist: [path, ...] }. A field nobody listed is not sent.
function buildReport(input, policy = {}) {
  const errors = [];
  if (!isObject(input)) return { ok: false, errors: [{ field: "input", message: "the report must be an object" }], dropped: [], truncated: false, omitted: [] };
  const context = isObject(input.context) ? input.context : {};
  const origin = input.origin === undefined ? "user" : input.origin;
  if (!ORIGINS.includes(origin)) errors.push({ field: "origin", message: `origin must be one of ${ORIGINS.join(", ")}` });
  if (input.note !== undefined && typeof input.note !== "string") errors.push({ field: "note", message: "note must be a string when given" });
  if (input.errorInfo !== undefined) errors.push(...validateErrorInfo(input.errorInfo).errors);
  for (const field of ["appVersion", "component", "route"]) {
    if (context[field] !== undefined && typeof context[field] !== "string") errors.push({ field: `context.${field}`, message: `context.${field} must be a string when given` });
  }
  for (const field of ["appVersion", "component"]) {
    if (typeof context[field] === "string" && context[field].length > MAX_IDENTIFIER_LENGTH) errors.push({ field: `context.${field}`, message: `context.${field} must be at most ${MAX_IDENTIFIER_LENGTH} characters` });
  }
  if (context.recentErrors !== undefined && !(Array.isArray(context.recentErrors) && context.recentErrors.every((item) => typeof item === "string"))) errors.push({ field: "context.recentErrors", message: "context.recentErrors must be a list of strings" });
  if (context.viewport !== undefined && !(isObject(context.viewport) && isFiniteNumber(context.viewport.width) && isFiniteNumber(context.viewport.height))) errors.push({ field: "context.viewport", message: "context.viewport must be { width, height } in numbers" });
  if (errors.length) return { ok: false, errors, dropped: [], truncated: false, omitted: [] };

  const allowlist = Array.isArray(policy?.snapshotAllowlist) ? policy.snapshotAllowlist : [];
  const { kept, dropped } = filterSnapshot(context.snapshot, allowlist);
  const report = {
    ...(input.note !== undefined && input.note !== "" ? { note: input.note } : {}),
    ...(input.errorInfo !== undefined ? { errorInfo: ERROR_FIELDS.concat(["severity", "component"]).reduce((copy, field) => (input.errorInfo[field] === undefined ? copy : { ...copy, [field]: input.errorInfo[field] }), {}) } : {}),
    context: {
      ...(context.appVersion !== undefined ? { appVersion: context.appVersion } : {}),
      ...(context.component !== undefined ? { component: context.component } : {}),
      ...(context.route !== undefined ? { route: context.route } : {}),
      ...(context.viewport !== undefined ? { viewport: { width: context.viewport.width, height: context.viewport.height } } : {}),
      ...(context.recentErrors !== undefined ? { recentErrors: context.recentErrors.slice(-MAX_RECENT_ERRORS) } : {}),
      ...(Object.keys(kept).length ? { snapshot: kept } : {}),
    },
    origin,
  };
  const omitted = [];
  const final = fit(report, omitted);
  return { ok: true, report: final, dropped, truncated: omitted.length > 0, omitted };
}

// ---------- passive signals ----------

function createSession() {
  return { seen: new Set() };
}
const defaultSession = createSession();

function clickBurst(clicks, { clicks: needed, windowMs, radiusPx }) {
  if (!Array.isArray(clicks)) return false;
  const points = clicks.filter((click) => isObject(click) && [click.t, click.x, click.y].every(isFiniteNumber)).sort((a, b) => a.t - b.t);
  // A burst is `needed` clicks from one starting click: all within windowMs of it (inclusive) and
  // within radiusPx of it (inclusive).
  return points.some((start, index) => points.slice(index).filter((click) => click.t - start.t <= windowMs && Math.hypot(click.x - start.x, click.y - start.y) <= radiusPx).length >= needed);
}

// The report a signal files, or null. signal: { type, component, ... } with type one of
// render-error, request-failed, inp, cls, click-burst. options: { thresholds, session, policy,
// appVersion, route, viewport, recentErrors }. A value must be above its threshold, never equal.
function signalToReport(signal, options = {}) {
  const none = (reason) => ({ report: null, reason });
  if (!isObject(signal) || !isText(signal.component)) return none("invalid-signal");
  const thresholds = { ...DEFAULT_THRESHOLDS, ...(options.thresholds || {}) };
  const burst = { ...DEFAULT_THRESHOLDS.clickBurst, ...(options.thresholds?.clickBurst || {}) };
  let found = null;
  const withCause = (code, severity, cause, impact, action) => ({ code, severity, cause, impact, action });
  if (signal.type === "render-error") {
    found = withCause(isText(signal.code) ? signal.code : "render-error", "high",
      isText(signal.message) ? `A part of the page failed to draw: ${signal.message}` : "A part of the page failed to draw; cause unknown, symptom recorded",
      "The affected part of the page may be blank or unusable.", "Reload the page; if it happens again, send this report.");
  } else if (signal.type === "request-failed") {
    const status = isFiniteNumber(signal.status) ? signal.status : null;
    if (signal.networkError === true || (status !== null && status >= thresholds.requestStatus)) {
      found = withCause(isText(signal.code) ? signal.code : status !== null && signal.networkError !== true ? `request-${status}` : "request-network-error", "medium",
        status !== null && signal.networkError !== true ? `A request to the server failed with status ${status}` : "A request to the server did not reach it; cause unknown, symptom recorded",
        "Data on this page may be missing or out of date.", "Try again in a moment; if it keeps failing, send this report.");
    }
  } else if (signal.type === "inp") {
    if (isFiniteNumber(signal.value) && signal.value > thresholds.inpMs) {
      found = withCause("slow-interaction", "medium", `An interaction took ${signal.value} ms to respond (Interaction to Next Paint above ${thresholds.inpMs} ms); cause unknown, symptom recorded`,
        "The page felt slow to respond.", "Wait for it to settle; if it stays slow, send this report.");
    }
  } else if (signal.type === "cls") {
    if (isFiniteNumber(signal.value) && signal.value > thresholds.cls) {
      found = withCause("layout-shift", "low", `The layout moved by ${signal.value} (Cumulative Layout Shift above ${thresholds.cls}); cause unknown, symptom recorded`,
        "Content may have jumped under the pointer.", "Reload the page if something looks out of place; send this report if it keeps happening.");
    }
  } else if (signal.type === "click-burst") {
    if (clickBurst(signal.clicks, burst)) {
      found = withCause("click-burst", "low", `${burst.clicks} or more clicks landed within ${burst.radiusPx} px inside ${burst.windowMs} ms; cause unknown, symptom recorded`,
        "Something the person clicked may not have responded.", "Wait a moment before clicking again; send this report if it did not respond.");
    }
  } else {
    return none("unknown-signal");
  }
  if (!found) return none("below-threshold");
  const session = options.session || defaultSession;
  const key = reportKey(signal.component, found.code);
  if (session.seen.has(key)) return none("repeat");
  const built = buildReport({
    errorInfo: { ...found, component: signal.component },
    context: {
      ...(options.appVersion !== undefined ? { appVersion: options.appVersion } : {}),
      component: signal.component,
      ...(options.route !== undefined ? { route: options.route } : {}),
      ...(options.viewport !== undefined ? { viewport: options.viewport } : {}),
      ...(options.recentErrors !== undefined ? { recentErrors: options.recentErrors } : {}),
      ...(options.snapshot !== undefined ? { snapshot: options.snapshot } : {}),
    },
    origin: "signal",
  }, options.policy);
  if (!built.ok) return { report: null, reason: "invalid-report", errors: built.errors };
  session.seen.add(key);
  return { report: built.report, reason: null, dropped: built.dropped, truncated: built.truncated };
}

module.exports = {
  DEFAULT_THRESHOLDS,
  ERROR_FIELDS,
  MAX_ENCODED_LENGTH,
  SENSITIVE_KEY,
  buildReport,
  createSession,
  encodedLength,
  normalizePart,
  reportKey,
  signalToReport,
  validateErrorInfo,
};
