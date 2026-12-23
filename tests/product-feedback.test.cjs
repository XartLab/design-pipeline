"use strict";

// The helpers a product uses to report a problem to its maker: the error contract, the payload a
// report may carry, and the passive signals. Each check below is a function of the module under test,
// so it runs against the real module and against hand-written mutants of it (a one-token change to
// the source). A check that no mutant can fail proves nothing, so every mutant must be rejected by at
// least one check, and a mutant that passes them all fails the test and is named. The run is seeded
// (PRODUCT_FEEDBACK_REJECTIONS=1 prints which check rejects which mutant).

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const fc = require("fast-check");

const sourcePath = path.resolve(__dirname, "../skill/tools/product-feedback/product-feedback.cjs");
const real = require(sourcePath);
const RUN = { seed: 407, numRuns: 200, verbose: 0 };
const property = (arbitrary, predicate) => fc.assert(fc.property(arbitrary, predicate), RUN);

// ---------- generators ----------

const text = fc.string({ minLength: 1, maxLength: 20 }).filter((value) => value.trim().length > 0);
const chinese = (count) => "中".repeat(count);
const errorInfo = (extra = {}) => ({ code: "E_CHART", cause: "The chart data did not load", impact: "The chart is empty", action: "Reload the page", ...extra });
const context = (extra = {}) => ({ appVersion: "1.2.0", component: "chart", route: "/markets", viewport: { width: 390, height: 844 }, ...extra });
const SENSITIVE = ["balance", "Position", "ACCOUNT", "accountId", "token", "accessToken", "Secret", "password", "Cookie", "authorization", "apiKey", "api_key", "api-key", "holding", "Equity", "asset", "totalAssets"];
const plainKey = fc.constantFrom("price", "symbol", "side", "qty", "name", "theme", "locale", "items", "filters", "range");
const sensitiveKey = fc.constantFrom(...SENSITIVE);
const leaf = fc.oneof(fc.integer(), fc.string({ maxLength: 8 }), fc.boolean(), fc.constant(null));
// Nested objects and arrays with plain and sensitive keys mixed at every depth.
const tree = fc.letrec((self) => ({
  node: fc.oneof({ weight: 3, arbitrary: leaf }, { weight: 1, arbitrary: fc.array(self("node"), { maxLength: 3 }) }, { weight: 2, arbitrary: fc.dictionary(fc.oneof(plainKey, sensitiveKey), self("node"), { maxKeys: 4 }) }),
})).node;
const snapshot = fc.dictionary(fc.oneof(plainKey, sensitiveKey), tree, { maxKeys: 5 });

// Every key path (arrays by index) of a value, leaves included.
function paths(value, prefix = "") {
  if (Array.isArray(value)) return value.flatMap((item, index) => [`${prefix}[${index}]`, ...paths(item, `${prefix}[${index}]`)]);
  if (value && typeof value === "object") return Object.entries(value).flatMap(([key, item]) => [prefix ? `${prefix}.${key}` : key, ...paths(item, prefix ? `${prefix}.${key}` : key)]);
  return [];
}
const keysAnywhere = (value) => (Array.isArray(value) ? value.flatMap(keysAnywhere) : value && typeof value === "object" ? Object.entries(value).flatMap(([key, item]) => [key, ...keysAnywhere(item)]) : []);

// ---------- checks, by function ----------

const checks = {
  "validateErrorInfo accepts a full ErrorInfo and names each missing, empty or blank field"(api) {
    assert.deepEqual(api.validateErrorInfo(errorInfo()), { ok: true, errors: [] });
    for (const field of ["code", "cause", "impact", "action"]) {
      for (const bad of [undefined, "", "   ", 7, null]) {
        const result = api.validateErrorInfo(errorInfo({ [field]: bad }));
        assert.equal(result.ok, false, `${field} = ${String(bad)}`);
        assert.deepEqual(result.errors.map((error) => error.field), [field], `${field} = ${String(bad)}`);
      }
    }
    assert.deepEqual(api.validateErrorInfo({ code: "E" }).errors.map((error) => error.field), ["cause", "impact", "action"], "every missing field is named");
    assert.equal(api.validateErrorInfo(null).ok, false);
    assert.equal(api.validateErrorInfo(errorInfo({ severity: "urgent" })).errors[0].field, "severity");
    assert.equal(api.validateErrorInfo(errorInfo({ severity: "high", component: "chart" })).ok, true);
    assert.equal(api.validateErrorInfo(errorInfo({ code: "x".repeat(121) })).errors[0].field, "code");
  },

  "buildReport rejects an ErrorInfo with a missing field, naming it, and fills nothing in"(api) {
    for (const field of ["code", "cause", "impact", "action"]) {
      const result = api.buildReport({ errorInfo: errorInfo({ [field]: "" }), context: context() });
      assert.equal(result.ok, false, field);
      assert.equal(result.report, undefined, "no report is produced");
      assert.deepEqual(result.errors.map((error) => error.field), [field]);
    }
    assert.equal(api.buildReport({ context: context(), note: "It froze" }).ok, true, "a note alone is a report");
    assert.equal(api.buildReport({ context: context(), origin: "bot" }).errors[0].field, "origin");
  },

  "buildReport keeps only allowlisted snapshot fields and lists every other path as dropped"(api) {
    const result = api.buildReport({ context: context({ snapshot: { symbol: "AAPL", theme: "dark", cart: { items: [{ price: 1, name: "a" }], note: "x" } } }) }, { snapshotAllowlist: ["symbol", "cart.items.price"] });
    assert.deepEqual(result.report.context.snapshot, { symbol: "AAPL", cart: { items: [{ price: 1 }] } });
    assert.deepEqual([...result.dropped].sort(), ["cart.items[0].name", "cart.note", "theme"]);
    const none = api.buildReport({ context: context({ snapshot: { symbol: "AAPL" } }) });
    assert.equal(Object.hasOwn(none.report.context, "snapshot"), false, "no allowlist, nothing sent");
    assert.deepEqual(none.dropped, ["symbol"]);
  },

  "buildReport drops a sensitive key at any depth even when the allowlist names it"(api) {
    for (const key of SENSITIVE) {
      const result = api.buildReport({ context: context({ snapshot: { symbol: "AAPL", [key]: 1, nested: { deep: { list: [{ [key]: 2, ok: 3 }] } } } }) }, { snapshotAllowlist: ["symbol", key, "nested"] });
      assert.equal(result.report.context.snapshot.symbol, "AAPL", key);
      assert.ok(!keysAnywhere(result.report.context.snapshot).includes(key), `${key} is dropped at every depth`);
      assert.ok(result.dropped.includes(key), `${key} at the top is listed`);
      assert.ok(result.dropped.includes("nested.deep.list[0]." + key), `${key} at depth is listed with its path`);
      assert.deepEqual(result.report.context.snapshot.nested, { deep: { list: [{ ok: 3 }] } }, key);
    }
  },

  "buildReport: no sensitive key and no unlisted path survives, and every input path is kept or listed (property)"(api) {
    property(snapshot, (input) => {
      const top = Object.keys(input);
      const result = api.buildReport({ context: context({ snapshot: input }) }, { snapshotAllowlist: top });
      const kept = result.report.context.snapshot ?? {};
      for (const key of keysAnywhere(kept)) assert.ok(!api.SENSITIVE_KEY.test(key), `kept ${key}`);
      for (const path of paths(kept)) assert.ok(top.includes(path.split(/[.[]/)[0]), `kept ${path} is under an allowed top-level key`);
      // Conservation: a path of the input is kept, or it or one of its parents is listed as dropped.
      const keptPaths = new Set(paths(kept));
      for (const path of paths(input)) {
        const covered = result.dropped.some((dropped) => path === dropped || path.startsWith(`${dropped}.`) || path.startsWith(`${dropped}[`));
        assert.ok(keptPaths.has(path) || covered, `${path} is neither kept nor listed`);
      }
      // With an empty allowlist nothing is kept at all.
      const closed = api.buildReport({ context: context({ snapshot: input }) }, { snapshotAllowlist: [] });
      assert.equal(Object.hasOwn(closed.report.context, "snapshot"), false);
    });
  },

  "buildReport cuts by percent-encoded length: a Chinese body is cut earlier than an ASCII one, with a visible marker"(api) {
    const small = api.buildReport({ note: "short", errorInfo: errorInfo(), context: context() });
    assert.equal(small.truncated, false);
    assert.equal(Object.hasOwn(small.report, "truncated"), false);
    const kept = (note) => api.buildReport({ note, errorInfo: errorInfo(), context: context() });
    const ascii = kept("a".repeat(3000));
    assert.equal(ascii.truncated, false, "3000 ASCII characters encode to 3000 and fit");
    assert.equal(ascii.report.note.length, 3000);
    const zh = kept(chinese(3000));
    assert.equal(zh.truncated, true, "3000 Chinese characters encode to 27000");
    assert.ok(zh.report.note.length < 700, `cut to ${zh.report.note.length} characters`);
    assert.match(zh.report.truncated, /^\[truncated: \d+ items? left out to keep the report under 6000 encoded characters\]$/);
    assert.ok(zh.omitted.includes("note"));
    const longAscii = kept("a".repeat(20000));
    assert.ok(longAscii.report.note.length > zh.report.note.length * 5, "the same limit keeps many more ASCII characters than Chinese ones");
    for (const result of [ascii, zh, longAscii]) assert.ok(api.encodedLength(result.report) <= 6000, String(api.encodedLength(result.report)));
    // Whole fields go before text is shortened: snapshot keys, then recent errors, from the end.
    const wide = api.buildReport({ note: "n", context: context({ recentErrors: ["e".repeat(900), "f".repeat(900)], snapshot: { a: "x".repeat(2500), b: "y".repeat(2500), c: "z".repeat(2500) } }) }, { snapshotAllowlist: ["a", "b", "c"] });
    assert.equal(wide.truncated, true);
    assert.deepEqual(wide.omitted.slice(0, 2), ["context.snapshot.c", "context.snapshot.b"], "the last field goes first");
    assert.equal(wide.report.note, "n", "the note is untouched while whole fields can still go");
  },

  "buildReport: the encoded report never exceeds 6000 characters, whatever the text (property)"(api) {
    const free = fc.string({ unit: "binary", maxLength: 3000 });
    property(fc.record({ note: free, cause: free, route: fc.string({ maxLength: 800 }), recent: fc.array(free, { maxLength: 12 }), snapshot }), ({ note, cause, route, recent, snapshot: input }) => {
      const result = api.buildReport({ note, errorInfo: errorInfo({ cause: cause.trim() ? cause : "cause unknown" }), context: context({ route, recentErrors: recent, snapshot: input }) }, { snapshotAllowlist: Object.keys(input) });
      assert.equal(result.ok, true);
      assert.ok(api.encodedLength(result.report) <= 6000, String(api.encodedLength(result.report)));
      assert.equal(result.truncated, Object.hasOwn(result.report, "truncated"));
    });
  },

  "reportKey ignores case and spacing and tells components and codes apart (property)"(api) {
    property(fc.tuple(text, text, text, text), ([component, code, otherComponent, otherCode]) => {
      assert.equal(api.reportKey(` ${component.toUpperCase()} `, code), api.reportKey(component.toLowerCase(), ` ${code}`));
      fc.pre(api.normalizePart(component) !== api.normalizePart(otherComponent) && api.normalizePart(code) !== api.normalizePart(otherCode));
      assert.notEqual(api.reportKey(component, code), api.reportKey(otherComponent, code));
      assert.notEqual(api.reportKey(component, code), api.reportKey(component, otherCode));
    });
  },

  "signalToReport: INP and CLS file a report only above their thresholds"(api) {
    const file = (signal, options) => api.signalToReport({ component: "chart", ...signal }, { session: api.createSession(), ...options });
    assert.equal(file({ type: "inp", value: 200 }).report, null, "exactly 200 ms is not above");
    assert.equal(file({ type: "inp", value: 200 }).reason, "below-threshold");
    assert.notEqual(file({ type: "inp", value: 200.01 }).report, null);
    assert.equal(file({ type: "cls", value: 0.1 }).report, null, "exactly 0.1 is not above");
    assert.notEqual(file({ type: "cls", value: 0.1000001 }).report, null);
    assert.equal(file({ type: "inp", value: 300 }, { thresholds: { inpMs: 500 } }).report, null, "a product may raise the threshold");
    assert.notEqual(file({ type: "inp", value: 501 }, { thresholds: { inpMs: 500 } }).report, null);
    assert.notEqual(file({ type: "cls", value: 0.06 }, { thresholds: { cls: 0.05 } }).report, null, "or lower it");
    assert.equal(file({ type: "inp", value: Number.NaN }).report, null);
    assert.equal(file({ type: "inp", value: "900" }).report, null, "a value that is not a number is not a measurement");
    property(fc.double({ min: 0, max: 5000, noNaN: true }), (value) => {
      assert.equal(file({ type: "inp", value }).report !== null, value > 200);
      assert.equal(file({ type: "cls", value: value / 1000 }).report !== null, value / 1000 > 0.1);
    });
  },

  "signalToReport: a render error always files; a request files on a network error or status 500 and above"(api) {
    const file = (signal, options) => api.signalToReport({ component: "chart", ...signal }, { session: api.createSession(), ...options });
    assert.notEqual(file({ type: "render-error" }).report, null);
    assert.equal(file({ type: "request-failed", status: 499 }).report, null);
    assert.notEqual(file({ type: "request-failed", status: 500 }).report, null);
    assert.notEqual(file({ type: "request-failed", networkError: true }).report, null);
    assert.equal(file({ type: "request-failed", status: 404 }, { thresholds: { requestStatus: 400 } }).report?.errorInfo.code, "request-404", "the threshold is the product's to move");
    assert.equal(file({ type: "request-failed", status: 503 }).report.errorInfo.code, "request-503");
    assert.equal(file({ type: "nonsense" }).reason, "unknown-signal");
    assert.equal(file({ type: "inp", value: 900, component: "" }).reason, "invalid-signal", "a signal without its component is not filed");
  },

  "signalToReport: three clicks within 1000 ms inside 30 px are a burst, and each boundary is inclusive"(api) {
    const file = (clicks, options) => api.signalToReport({ type: "click-burst", component: "toolbar", clicks }, { session: api.createSession(), ...options }).report !== null;
    const at = (t, x = 100, y = 100) => ({ t, x, y });
    assert.equal(file([at(0), at(100), at(200)]), true);
    assert.equal(file([at(0), at(100)]), false, "two clicks are not a burst");
    assert.equal(file([at(0), at(500), at(1000)]), true, "the third click exactly 1000 ms after the first");
    assert.equal(file([at(0), at(500), at(1001)]), false, "1001 ms is outside the window");
    assert.equal(file([at(0), at(1, 118, 124), at(2, 130, 100)]), true, "30 px from the first click, exactly");
    assert.equal(file([at(0), at(1, 100, 130.01), at(2)]), false, "30.01 px is outside the radius");
    assert.equal(file([at(2), at(0), at(1)]), true, "the clicks are ordered by time first");
    assert.equal(file([at(0), at(2000), at(2100), at(2200)]), true, "a burst later in the list counts although the first click is alone");
    assert.equal(file([at(0), at(100), at(200)], { thresholds: { clickBurst: { clicks: 4 } } }), false, "a product may ask for more clicks");
    assert.equal(file([at(0), at(1500)], { thresholds: { clickBurst: { clicks: 2, windowMs: 2000 } } }), true, "or a longer window");
    assert.equal(file([at(0), at(1, 140, 100), at(2, 100, 140)], { thresholds: { clickBurst: { radiusPx: 50 } } }), true, "or a wider radius");
    assert.equal(file("not a list"), false);
    assert.equal(file([at(0), { t: 1, x: Number.NaN, y: 0 }, at(2)]), false, "a click without a position is not counted");
  },

  "signalToReport: a click burst is exactly what a brute-force search of the clicks finds (property)"(api) {
    const click = fc.record({ t: fc.integer({ min: 0, max: 3000 }), x: fc.integer({ min: 0, max: 90 }), y: fc.integer({ min: 0, max: 90 }) });
    property(fc.array(click, { maxLength: 7 }), (clicks) => {
      const sorted = [...clicks].sort((a, b) => a.t - b.t);
      // A subset of three whose earliest click has the other two within 1000 ms and 30 px of it.
      let expected = false;
      for (let i = 0; i < sorted.length; i += 1) for (let j = i + 1; j < sorted.length; j += 1) for (let k = j + 1; k < sorted.length; k += 1) {
        const near = (other) => other.t - sorted[i].t <= 1000 && Math.hypot(other.x - sorted[i].x, other.y - sorted[i].y) <= 30;
        if (near(sorted[j]) && near(sorted[k])) expected = true;
      }
      const got = api.signalToReport({ type: "click-burst", component: "toolbar", clicks }, { session: api.createSession() }).report !== null;
      assert.equal(got, expected);
    });
  },

  "signalToReport: one report per component and code per session; a signal below its threshold uses none"(api) {
    const session = api.createSession();
    const file = (signal) => api.signalToReport({ component: "chart", ...signal }, { session });
    assert.equal(file({ type: "inp", value: 100 }).report, null);
    const first = file({ type: "inp", value: 250 });
    assert.notEqual(first.report, null, "the earlier value below the threshold did not use the one report");
    const second = file({ type: "inp", value: 900 });
    assert.deepEqual([second.report, second.reason], [null, "repeat"]);
    assert.equal(file({ type: "inp", value: 900, component: " CHART " }).reason, "repeat", "the same component under another spelling is the same fingerprint");
    assert.notEqual(file({ type: "cls", value: 0.5 }).report, null, "another code is another fingerprint");
    assert.notEqual(file({ type: "inp", value: 900, component: "table" }).report, null, "another component is another fingerprint");
    assert.notEqual(api.signalToReport({ type: "inp", value: 900, component: "chart" }, { session: api.createSession() }).report, null, "a new session starts again");
    // The repeat is decided by the fingerprint, not by the wording of the report.
    assert.equal(file({ type: "render-error", code: "inp-slow" }).report !== null, true);
  },

  "signalToReport files a report the contract accepts, from the signal's origin and component"(api) {
    for (const signal of [{ type: "render-error", message: "boom" }, { type: "request-failed", status: 502 }, { type: "request-failed", networkError: true }, { type: "inp", value: 250 }, { type: "cls", value: 0.3 }, { type: "click-burst", clicks: [{ t: 0, x: 0, y: 0 }, { t: 1, x: 1, y: 1 }, { t: 2, x: 2, y: 2 }] }]) {
      const { report } = api.signalToReport({ component: "chart", ...signal }, { session: api.createSession(), appVersion: "2.0.0", route: "/x" });
      assert.deepEqual(api.validateErrorInfo(report.errorInfo), { ok: true, errors: [] }, signal.type);
      assert.equal(report.origin, "signal");
      assert.equal(report.context.component, "chart");
      assert.equal(report.context.appVersion, "2.0.0");
      assert.equal(report.errorInfo.component, "chart");
    }
  },
};

// ---------- mutants: one token of the source changed ----------

const MUTANTS = [
  ["a sensitive pattern lost", "account|token|secret", "account|secret"],
  ["sensitive keys kept below the top", "if (!Array.isArray(value) && SENSITIVE_KEY.test(key)) {", "if (false) {"],
  ["sensitive keys kept at the top", "if (SENSITIVE_KEY.test(key)) { dropped.push(key); continue; }", "if (false) { dropped.push(key); continue; }"],
  ["the allowlist ignored", "const inside = allowed.some((entry) => within(here, entry));", "const inside = true;"],
  ["unlisted paths not reported", "if (!inside && !leadsToAllowed) { dropped.push(path); return undefined; }", "if (!inside && !leadsToAllowed) { return undefined; }"],
  ["a limit ten times too high", "const MAX_ENCODED_LENGTH = 6000;", "const MAX_ENCODED_LENGTH = 60000;"],
  ["length measured before encoding", "encodeURIComponent(JSON.stringify(value)).length", "JSON.stringify(value).length"],
  ["no marker on a cut report", "const marked = () => ({ ...report, truncated:", "const marked = () => ({ ...report, notTruncated:"],
  ["the action not required", 'const ERROR_FIELDS = ["code", "cause", "impact", "action"];', 'const ERROR_FIELDS = ["code", "cause", "impact"];'],
  ["a blank string accepted", "typeof value === \"string\" && value.trim().length > 0", "typeof value === \"string\" && value.length > 0"],
  ["INP at 200 files", "signal.value > thresholds.inpMs", "signal.value >= thresholds.inpMs"],
  ["CLS at 0.1 files", "signal.value > thresholds.cls", "signal.value >= thresholds.cls"],
  ["a request below 500 files", "status >= thresholds.requestStatus", "status >= thresholds.requestStatus - 1"],
  ["the click window open at 1000", "click.t - start.t <= windowMs", "click.t - start.t < windowMs"],
  ["the click radius open at 30", "<= radiusPx", "< radiusPx"],
  ["a fourth click needed", ".length >= needed", ".length > needed"],
  ["no repeat limit", 'if (session.seen.has(key)) return none("repeat");', ""],
  ["the key not normalised", "return `${normalizePart(component)}\\n${normalizePart(code)}`;", "return `${component}\\n${code}`;"],
  ["clicks not ordered by time", ".sort((a, b) => a.t - b.t);\n  // A burst", ";\n  // A burst"],
];

const names = Object.keys(checks);
const rejections = [];

function load(mutant) {
  if (!mutant) return real;
  const [, from, to] = mutant;
  const source = fs.readFileSync(sourcePath, "utf8");
  assert.ok(source.includes(from), `the mutation target moved: ${from}`);
  assert.equal(source.split(from).length - 1 >= 1, true);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "product-feedback-mutant-"));
  const file = path.join(dir, "mutant.cjs");
  fs.writeFileSync(file, source.replace(from, () => to));
  try {
    return require(file);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

for (const name of names) {
  test(name, () => checks[name](real));
}

test("every mutant of the helpers is rejected by at least one check", () => {
  const survivors = [];
  for (const mutant of MUTANTS) {
    const api = load(mutant);
    const rejectedBy = names.filter((name) => {
      try {
        checks[name](api);
        return false;
      } catch {
        return true;
      }
    });
    rejections.push([mutant[0], rejectedBy]);
    if (!rejectedBy.length) survivors.push(mutant[0]);
  }
  if (process.env.PRODUCT_FEEDBACK_REJECTIONS) for (const [label, by] of rejections) console.log(`${label}: ${by.join(" | ")}`);
  assert.deepEqual(survivors, [], `mutants that no check rejects: ${survivors.join("; ")}`);
});

test("the helpers need nothing outside Node and touch neither the network nor the disk", () => {
  const source = fs.readFileSync(sourcePath, "utf8");
  assert.deepEqual([...source.matchAll(/require\(["']([^"']+)["']\)/g)].map((match) => match[1]), [], "no dependency");
  assert.doesNotMatch(source, /\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|node:(http|https|net|fs|child_process))\b/);
});
