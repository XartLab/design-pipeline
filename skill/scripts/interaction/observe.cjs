"use strict";

// Reviewed project adapters supply a TypeScript parser and a closed test inventory.
// Reference text never enters the executable transformation.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const hash = text => createHash("sha256").update(text).digest("hex");

function plan(ts, source) {
  const tree = ts.createSourceFile("suite.ts", source, ts.ScriptTarget.Latest, true);
  assert.equal(tree.parseDiagnostics.length, 0, "cannot parse suite");
  const sites = [];
  function visit(node, check) {
    // Never merge nested callbacks, loops or generated property samples into one run.
    if (check && (ts.isFunctionLike(node) || ts.isIterationStatement(node, false))) return;
    if (ts.isCallExpression(node)) {
      const name = node.expression.getText(tree);
      if (name === "it" || name === "test") {
        const [title, body] = node.arguments;
        if (title && ts.isStringLiteral(title) && body && (ts.isArrowFunction(body) || ts.isFunctionExpression(body)))
          ts.forEachChild(body, child => visit(child, title.text));
        return;
      }
      if (check && name === "expect" && node.arguments.length === 1 && ts.isPropertyAccessExpression(node.parent)) {
        const matcher = node.parent.name.text;
        const arg = node.arguments[0];
        const actual = arg.getText(tree);
        if (/^(toEqual|toStrictEqual|toMatchObject|toBe|toHaveLength|toBeCloseTo)$/.test(matcher) &&
            (ts.isPropertyAccessExpression(arg) || ts.isIdentifier(arg) || ts.isCallExpression(arg)) &&
            !/secret|password|token|credential|privateKey/i.test(actual)) {
          const field = actual.match(/^[\w$]+(?:\.\w+|\[\d+\])*/)?.[0]?.replace(/\.map$/, "");
          if (field) sites.push({ check, field, matcher, start: arg.getStart(tree), end: arg.end,
            line: tree.getLineAndCharacterOfPosition(arg.getStart(tree)).line + 1 });
        }
        return;
      }
    }
    ts.forEachChild(node, child => visit(child, check));
  }
  visit(tree, null);
  return sites;
}

// Capture only plain scalar leaves. Bound the traversal and never call an accessor.
function record(value, site, filename) {
  const events = [];
  function read(x, field, depth) {
    if (depth > 5 || events.length >= 64 || /secret|password|token|credential|privateKey/i.test(field)) return;
    if (typeof x === "boolean" || Number.isFinite(x) || (typeof x === "string" && x.length <= 100)) {
      events.push({ kind: "actual", field, value: x });
    } else if (x && typeof x === "object" && (Array.isArray(x) || Object.getPrototypeOf(x) === Object.prototype)) {
      for (const key of Object.keys(x).slice(0, 32)) {
        const prop = Object.getOwnPropertyDescriptor(x, key);
        if (prop && "value" in prop) read(prop.value, field + "." + key, depth + 1);
      }
    }
  }
  read(value, site.field, 0);
  if (events.length) __dpAppend(filename, JSON.stringify({ check: site.check, line: site.line, events }) + "\n");
  return value;
}

function instrument(source, sites, filename, mutation = null) {
  assert.ok(sites.length > 0 && !source.includes("__dpActual"), "no safe observation sites");
  let code = source;
  for (const site of sites.slice().reverse()) {
    const expression = source.slice(site.start, site.end);
    const wrapped = "__dpActual((" + expression + ")," + JSON.stringify(site) + "," + JSON.stringify(filename) + ")";
    const prefix = site === mutation ? '(' + wrapped + ', "DP_NEGATIVE_CONTROL")' : wrapped;
    code = code.slice(0, site.start) + prefix + code.slice(site.end);
  }
  return 'import {appendFileSync as __dpAppend} from "node:fs"\nconst __dpActual = ' + record.toString() + "\n" + code;
}

function generate({ work, ts, files, run, offset = 0 }) {
  const baseline = run(files);
  const plans = files.map((file, i) => {
    const name = fs.realpathSync(path.join(work, file));
    assert.ok(name.startsWith(fs.realpathSync(work) + path.sep), "suite outside disposable workspace");
    const source = fs.readFileSync(name, "utf8");
    const sites = plan(ts, source);
    const output = "actual-" + (offset + i) + ".jsonl";
    const generated = instrument(source, sites, output);
    fs.writeFileSync(name, generated);
    return { file, name, source, sites, output, generated };
  });
  const observed = run(files);
  assert.deepEqual(observed, baseline, "instrumentation changed passing checks");
  for (const item of plans) {
    const { source, sites, output, name, file, generated } = item;
    const row = observed.find(x => x.file === file);
    const logs = fs.readFileSync(path.join(work, output), "utf8").trim().split("\n").map(s => JSON.parse(s));
    const traces = new Map();
    for (const { check, events, line } of logs) {
      assert.ok(row.checks.filter(x => x === check).length === 1, "ambiguous test identity");
      if (!traces.has(check)) traces.set(check, { check, events: [] });
      traces.get(check).events.push(...events.map(event => ({ ...event, line })));
    }
    const control = sites.find(s => logs.some(log => log.line === s.line && log.check === s.check));
    assert.ok(control, "no runtime observations");
    // A reusable selector proposal. Neither expected constants nor reference text
    // supply values to the measurement.
    row.traces = [...traces.values()].map(trace => ({ ...trace,
      from: { file, source: hash(source), check: trace.check } }));
    row.generator = { source: hash(source), generated: hash(generated), sites: sites.length,
      negative: { check: control.check, line: control.line } };
    fs.writeFileSync(name, instrument(source, sites, output, control));
  }
  const failed = run(files, true);
  for (const row of observed) {
    const errors = failed.filter(x => x.file === row.file);
    assert.equal(errors.length, 1, "negative control must fail exactly one test per suite");
    assert.equal(errors[0].check, row.generator.negative.check);
    assert.match(errors[0].message, /DP_NEGATIVE_CONTROL/);
    row.generator.negative.rejected = true;
  }
  assert.equal(failed.length, observed.length);
  for (const item of plans) fs.writeFileSync(item.name, item.source);
  return observed;
}

module.exports = { plan, instrument, generate };
