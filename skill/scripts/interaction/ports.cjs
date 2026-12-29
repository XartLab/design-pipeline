"use strict";

// Research terms select fields or literal values. Only a sibling input
// in the reviewed, disposable suite can supply a value to the runner.
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { isDeepStrictEqual: equal } = require("node:util");
const { plan, instrument } = require("./observe.cjs");
const digest = s => createHash("sha256").update(s).digest("hex");
const excluded = /secret|password|token|credential|(?:private|api)[_-]?key|authorization|cookie|script|command|endpoint|url|path|eval|spawn|execFile|\b(exec|process|fetch|require|Function|import|assert|expect|page|fs)\b/i;
const normalize = s => /^-?\d+(?:\.\d+)?$/.test(s) ? s : s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

function scan(ts, source, terms) {
  const tree = ts.createSourceFile("suite.ts", source, ts.ScriptTarget.Latest, true);
  if (tree.parseDiagnostics.length) throw Error("cannot parse suite");
  const words = new Set(terms.map(normalize).filter(Boolean));
  const pairs = [], statements = new Map();
  const unwrap = node => ts.isParenthesizedExpression(node) || ts.isAsExpression(node) ||
    ts.isNonNullExpression(node) || ts.isAwaitExpression(node) ? unwrap(node.expression) : node;
  const members = name => name.split(".").flatMap(p => [p, ...p.replace(/([a-z])([A-Z])/g, "$1 $2").split(/[ _-]/)]);
  // An expression evaluating the expected value could throw its own assertion.
  // Do not attribute that rejection to the matcher being measured.
  function plain(node) {
    if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node)) return plain(node.expression);
    if (ts.isArrayLiteralExpression(node)) return node.elements.every(plain);
    if (ts.isObjectLiteralExpression(node)) return node.properties.every(p =>
      ts.isPropertyAssignment(p) && !ts.isComputedPropertyName(p.name) && plain(p.initializer));
    return ts.isIdentifier(node) || ts.isNumericLiteral(node) || ts.isStringLiteral(node) ||
      [ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword, ts.SyntaxKind.NullKeyword].includes(node.kind) ||
      (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.MinusToken && ts.isNumericLiteral(node.operand));
  }
  function inspect(body, check) {
    const params = new Map(), groups = new Map(), oracle = new Set();
    // A positional argument has a field name only for a locally declared helper.
    for (let block = body; block; block = block.parent) {
      if (!ts.isBlock(block) && !ts.isSourceFile(block)) continue;
      for (const stmt of block.statements) {
        for (const decl of ts.isVariableStatement(stmt) ? stmt.declarationList.declarations : [stmt]) {
          if (!decl.name || !ts.isIdentifier(decl.name) || params.has(decl.name.text)) continue;
          const fn = ts.isVariableDeclaration(decl) ? decl.initializer : decl;
          params.set(decl.name.text, fn && ts.isFunctionLike(fn) ?
            fn.parameters.map(p => ts.isIdentifier(p.name) && !p.dotDotDotToken ? p.name.text : null) : []);
        }
      }
    }
    function dependencies(node) {
      if (ts.isIdentifier(node)) oracle.add(node.text);
      ts.forEachChild(node, dependencies);
    }
    function expected(node) {
      if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) &&
          /^(expect|assert)\b/.test(node.expression.getText(tree))) node.arguments.forEach(dependencies);
      ts.forEachChild(node, expected);
    }
    expected(body);
    // Exclude expected operands and their local dependencies, even when the
    // matcher itself is unsupported. Only straight-line setup is eligible.
    for (const stmt of [...body.statements].reverse()) {
      if (ts.isVariableStatement(stmt)) {
        for (const decl of [...stmt.declarationList.declarations].reverse())
          if (decl.initializer && ts.isIdentifier(decl.name) && oracle.has(decl.name.text)) dependencies(decl.initializer);
      }
    }
    function input(node, call, arg, field) {
      node = unwrap(node);
      if (ts.isCallExpression(node)) {
        const name = node.expression.getText(tree);
        if (!/^[\w$]+(?:\.[\w$]+|\[\d+\])*$/.test(name) || excluded.test(name)) return;
        node.arguments.forEach((value, i) => input(value, name, i, ""));
        return;
      }
      if (ts.isArrayLiteralExpression(node)) {
        for (const item of node.elements) input(item, call, arg, field);
        return;
      }
      if (ts.isObjectLiteralExpression(node)) {
        for (const item of node.properties) {
          if (!ts.isPropertyAssignment(item) || !(ts.isIdentifier(item.name) || ts.isStringLiteral(item.name))) continue;
          const key = item.name.text;
          if (/^[\p{L}_][\p{L}\p{N}_]*$/u.test(key) && !excluded.test(key))
            input(item.initializer, call, arg, field ? field + "." + key : key);
        }
        return;
      }
      if (!call) return;
      field ||= params.get(call)?.[arg];
      if (!field || excluded.test(field)) return;
      let value;
      if (ts.isNumericLiteral(node)) value = Number(node.text);
      else if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.MinusToken &&
          ts.isNumericLiteral(node.operand)) value = -Number(node.operand.text);
      else if (node.kind === ts.SyntaxKind.TrueKeyword || node.kind === ts.SyntaxKind.FalseKeyword)
        value = node.kind === ts.SyntaxKind.TrueKeyword;
      else if (ts.isStringLiteral(node) && /^[\p{L}\p{N}_. -]{1,64}$/u.test(node.text) && !excluded.test(node.text))
        value = node.text;
      else return;
      if (typeof value === "number" && !Number.isFinite(value)) return;
      const start = node.getStart(tree), loc = tree.getLineAndCharacterOfPosition(start);
      const key = JSON.stringify([call, arg, field, typeof value]);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({ check, call, field, line:loc.line + 1, column:loc.character + 1, start, end:node.end, value });
    }
    for (const stmt of body.statements) {
      if (ts.isVariableStatement(stmt)) {
        for (const decl of stmt.declarationList.declarations)
          if (decl.initializer && ts.isIdentifier(decl.name) && !oracle.has(decl.name.text)) input(decl.initializer);
      } else if (ts.isExpressionStatement(stmt)) {
        const expr = unwrap(stmt.expression);
        if (!ts.isCallExpression(expr)) continue;
        const expect = ts.isPropertyAccessExpression(expr.expression) && expr.expression.expression;
        if (expect && ts.isCallExpression(expect) && expect.expression.getText(tree) === "expect" && expect.arguments.length === 1) {
          const actual = expect.arguments[0];
          if (expr.arguments.every(plain))
            statements.set(actual.getStart(tree), { open:stmt.getStart(tree), close:stmt.end });
          input(actual);
        } else input(expr);
      }
    }
    for (const group of groups.values()) {
      const first = group[0], other = group.find(p => p.value !== first.value);
      if (!other) continue;
      for (const p of group) {
        const exact = words.has(normalize(String(p.value)));
        if (!exact && !members(p.field).some(x => words.has(normalize(x)))) continue;
        const sibling = p.value === first.value ? other : first;
        pairs.push({ ...p, matchedBy:exact ? "value" : "field",
          replacement:sibling.value, siblingLine:sibling.line, siblingColumn:sibling.column });
      }
    }
  }
  function visit(node) {
    if (ts.isCallExpression(node) && ["it","test"].includes(node.expression.getText(tree))) {
      const [title, fn] = node.arguments;
      if (title && ts.isStringLiteral(title) && fn && (ts.isArrowFunction(fn) || ts.isFunctionExpression(fn)) &&
          ts.isBlock(fn.body)) inspect(fn.body, title.text);
      return;
    }
    ts.forEachChild(node, visit);
  }
  visit(tree);
  pairs.sort((a,b) => Number(b.matchedBy === "value") - Number(a.matchedBy === "value") || a.start - b.start);
  return { pairs, statements };
}

function ports(ts, source, terms) { return scan(ts, source, terms).pairs; }

// Only tag an assertion thrown at a recorded site, so a later failure in the
// same case cannot stand in for a changed actual. The original error propagates.
function prepare(ts, source, check, statements, log) {
  const sites = plan(ts, source).filter(s => s.check === check && statements.has(s.start));
  if (!sites.length) return null;
  let marked = "", offset = 0;
  const adjusted = sites.map((s, i) => {
    const { open, close } = statements.get(s.start);
    marked += source.slice(offset, open) + "try {";
    const shift = marked.length - open;
    marked += source.slice(open, close) + '}catch(e){if(e?.name==="AssertionError")__dpAppend(' +
      JSON.stringify(log) + ',' + JSON.stringify(JSON.stringify({ failed:i }) + "\n") + ');throw e;}';
    offset = close;
    return { ...s, start:s.start + shift, end:s.end + shift, check:String(i) };
  });
  return { code:instrument(marked + source.slice(offset), adjusted, log), sites };
}

function intervene({ ts, work, file, terms, run, start }) {
  const root = fs.realpathSync(work), name = path.resolve(root, file);
  if (!name.startsWith(root + path.sep) || fs.realpathSync(name) !== name || fs.statSync(name).nlink !== 1)
    throw Error("suite outside disposable workspace");
  const source = fs.readFileSync(name, "utf8");
  const report = { file, source:digest(source), candidates:0, status:"unsupported" };
  let found;
  try { found = scan(ts, source, terms); }
  catch { return { ...report, reason:"cannot parse suite" }; }
  report.candidates = found.pairs.length;
  const port = start === undefined ? found.pairs[0] : found.pairs.find(p => p.start === start);
  if (!port) return { ...report, reason:start === undefined ?
    "no same-case sibling input for these terms" : "no matching input at the selected position" };
  report.port = port;
  const changed = source.slice(0, port.start) + JSON.stringify(port.replacement) + source.slice(port.end);
  const dir = fs.mkdtempSync(path.join(root, ".dp-port-"));
  const log = path.join(dir, "actual.jsonl");
  function measure(code, negative = false) {
    fs.writeFileSync(log, "");
    fs.writeFileSync(name, code);
    const rows = negative ? run([file], true) : run([file]);
    const records = fs.readFileSync(log, "utf8").trim().split("\n").filter(Boolean).map(line => JSON.parse(line));
    return { rows, records };
  }
  let baseline;
  try {
    const original = prepare(ts, source, port.check, found.statements, log);
    const mutant = prepare(ts, changed, port.check, scan(ts, changed, terms).statements, log);
    if (!original || !mutant) return { ...report, reason:"no supported assertion in input case" };
    report.status = "inconclusive";
    baseline = measure(original.code);
    const [row] = baseline.rows;
    if (baseline.rows.length !== 1 || row.file !== file || row.passed !== row.checks.length ||
        row.checks.filter(x => x === port.check).length !== 1 || !baseline.records.length) {
      report.reason = "missing or ambiguous baseline";
    } else {
      const { rows, records } = measure(mutant.code, true);
      const marker = records.pop(), actual = records.at(-1);
      const site = original.sites[marker?.failed];
      const before = baseline.records.find(x => x.check === actual?.check);
      if (rows.length !== 1 || rows[0].file !== file || rows[0].check !== port.check || !rows[0].message ||
          !site || !before || actual.check !== String(marker.failed) || actual.line !== site.line || site.end < port.end) {
        report.reason = "no unique assertion rejection at a measured site";
      } else {
        report.changes = [];
        for (const event of actual.events) {
          const previous = before.events.find(x => x.field === event.field);
          if (previous && !excluded.test(event.field) && !equal(previous.value, event.value))
            report.changes.push({ line:site.line, field:event.field, before:previous.value, after:event.value });
        }
        if (!report.changes.length) report.reason = "no changed scalar at the failing assertion";
        else {
          const column = site.start - source.lastIndexOf("\n", site.start - 1);
          report.negative = { check:port.check, line:site.line, column, rejected:true };
          if (!equal(measure(original.code), baseline)) report.reason = "actuals drifted after restoration";
        }
      }
    }
  } catch {
    report.reason = "runner or observation did not confirm the intervention";
  } finally {
    fs.writeFileSync(name, source);
    fs.rmSync(dir, { recursive:true, force:true });
    if (baseline) {
      try { report.restored = equal(run([file]), baseline.rows); }
      catch { report.restored = false; }
      if (!report.restored) report.reason = "restored suite did not reproduce the baseline";
    }
  }
  if (!report.reason && report.negative?.rejected && report.restored) report.status = "sensitive";
  return report;
}

module.exports = { ports, intervene };
