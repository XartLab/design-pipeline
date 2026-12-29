"use strict";

// Only project policy supplies executable helpers. Specs, maps and extracted
// records are data. Never evaluate a spec, selector, action or callback.
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { walkSources } = require("./semantic.cjs");
const { plan } = require("./observe.cjs");
const { ports } = require("./ports.cjs");
const hash = s => createHash("sha256").update(s).digest("hex");
const norm = x => String(x).toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const own = (obj, key) => Object.hasOwn(obj, key);

function scopes(ts, raw, port) {
  const tree = ts.createSourceFile("unit.ts", raw, ts.ScriptTarget.Latest, true);
  const labels = [];
  function visit(n) {
    if (n.pos > port.start || n.end < port.end) return;
    if (ts.isCallExpression(n) && n.expression.getText(tree) === "describe" &&
        n.arguments[0] && ts.isStringLiteral(n.arguments[0])) {
      const title = n.arguments[0].text;
      labels.push(title, title.split(/[：:（(·/]/)[0].trim());
    }
    ts.forEachChild(n, visit);
  }
  visit(tree);
  return new Set(labels.filter(x => /^[\p{L}\p{N} _-]{2,60}$/u.test(x)));
}

function prefixes(ts, file, raw, labels, policy) {
  const tree = ts.createSourceFile(file, raw, ts.ScriptTarget.Latest, true);
  if (tree.parseDiagnostics.length) return [];
  const imports = new Map(), results = [];
  for (const stmt of tree.statements) {
    if (!ts.isImportDeclaration(stmt) || stmt.importClause?.isTypeOnly) continue;
    const names = stmt.importClause?.namedBindings, from = stmt.moduleSpecifier.text;
    if (!names || !ts.isNamedImports(names) || !from.startsWith(".")) continue;
    const mod = path.posix.join(path.posix.dirname(file), from.replace(/\.ts$/, "") + ".ts");
    if (!own(policy.modules, mod)) continue;
    for (const item of names.elements) if (!item.isTypeOnly)
      imports.set(item.name.text, {mod, name:(item.propertyName || item.name).text});
  }
  for (const stmt of tree.statements) {
    if (!ts.isExpressionStatement(stmt) || !ts.isCallExpression(stmt.expression)) continue;
    const test = stmt.expression, ref = imports.get(test.expression.getText(tree));
    if (ref?.mod !== policy.fixture || ref.name !== "test" || test.arguments.length !== 2) continue;
    const [title, fn] = test.arguments;
    if (!ts.isStringLiteral(title) || !ts.isArrowFunction(fn) || !ts.isBlock(fn.body) ||
        fn.parameters.length !== 1 || !ts.isObjectBindingPattern(fn.parameters[0].name)) continue;
    const keys = fn.parameters[0].name.elements.map(x => x.propertyName || x.initializer || x.dotDotDotToken ? "" : x.name.text);
    if (!keys.includes("page") || !keys.includes(policy.key) || keys.some(k => k !== "page" && k !== policy.key)) continue;
    const steps = [], locals = new Set(keys);
    let boot = false;
    for (const s of fn.body.statements) {
      if (ts.isVariableStatement(s) && s.declarationList.declarations.every(d =>
        ts.isIdentifier(d.name) && d.initializer && ts.isArrowFunction(d.initializer))) {
        for (const d of s.declarationList.declarations) locals.add(d.name.text);
        continue;
      }
      if (!ts.isExpressionStatement(s)) break;
      const e = s.expression;
      if (!boot && ts.isCallExpression(e) && e.expression.getText(tree) === "test.setTimeout" &&
          e.arguments.length === 1 && ts.isNumericLiteral(e.arguments[0])) continue;
      if (!ts.isAwaitExpression(e) || !ts.isCallExpression(e.expression) || steps.length >= 8) break;
      const call = e.expression, id = call.expression.getText(tree), fnRef = imports.get(id);
      if (!fnRef || locals.has(id) || call.questionDotToken || call.arguments[0]?.getText(tree) !== "page") break;
      const {mod, name} = fnRef, args = call.arguments.slice(1);
      if (!boot) {
        if (mod !== policy.fixture || name !== policy.boot || args.length) break;
        boot = true;
        continue;
      }
      const allowed = policy.modules[mod];
      if (!own(allowed, name) || allowed[name] !== args.length ||
          args.some(x => !ts.isStringLiteral(x) || !labels.has(x.text))) break;
      const line = tree.getLineAndCharacterOfPosition(s.getStart(tree)).line + 1;
      steps.push({mod, name, args:args.map(x => x.text), line});
      if (args.length) {
        results.push({file, source:hash(raw), check:title.text, label:args[0].text, steps});
        break;
      }
    }
  }
  return results;
}

function discoverReplay(ts, root, index, policy) {
  const terms = [...new Set(index.rows.flatMap(r => r.rule.terms.flat()))];
  const words = new Set(terms.map(norm));
  const units = [], specs = [], helpers = [];
  const stats = walkSources(root, ({name, raw, test}) => {
    if (own(policy.modules, name)) helpers.push({file:name, source:hash(raw)});
    if (!test || index.conflicts?.some(conflict => conflict.file === name)) return;
    if (policy.spec(name)) specs.push({name, raw});
    if (!policy.unit(name)) return;
    const matched = ports(ts, raw, terms).filter(p => typeof p.value === "string" && words.has(norm(p.value)));
    if (!matched.length) return;
    const sites = plan(ts, raw);
    for (const port of matched) {
      if (!sites.some(s => s.check === port.check && s.start <= port.start && s.end >= port.end)) continue;
      units.push({file:name, source:hash(raw), port, labels:scopes(ts, raw, port)});
    }
  });
  const paths = new Map();
  for (const unit of units) {
    for (const spec of specs) {
      if (![...unit.labels].some(x => spec.raw.includes(x))) continue;
      for (const route of prefixes(ts, spec.name, spec.raw, unit.labels, policy)) {
        const key = [unit.file, unit.port.start, route.steps.map(({mod,name,args}) => [mod,name,args])];
        paths.set(JSON.stringify(key), {file:unit.file, source:unit.source, port:unit.port, route});
      }
    }
  }
  const counts = {units:units.length, specs:specs.length, paths:paths.size, truncated:stats.truncated};
  if (helpers.length !== Object.keys(policy.modules).length) return {status:"unsupported", counts, reason:"missing helper source"};
  if (stats.truncated || paths.size !== 1) return {status:"unsupported", counts,
    reason: stats.truncated ? "incomplete scan" : paths.size ? "ambiguous replay" : "no supported replay"};
  const candidate = paths.values().next().value;
  candidate.route.helpers = helpers;
  return {status:"candidate", counts, ...candidate};
}

function verifySources(root, selection) {
  if (selection.status !== "candidate") throw Error("no unique replay");
  for (const {file, source} of [selection, selection.route, ...selection.route.helpers]) {
    const resolved = path.resolve(root, file);
    if (!resolved.startsWith(path.resolve(root) + path.sep) || fs.realpathSync(resolved) !== resolved ||
        hash(fs.readFileSync(resolved)) !== source) throw Error("changed replay source");
  }
}

// Use complete tokens or a translated label with the original enum in brackets.
// Substring matches ("active" inside "inactive") are not a binding.
function optionPair(texts, port) {
  const pair = [port.value, port.replacement].map(token => texts.filter(text => {
    const words = [text, ...Array.from(text.matchAll(/[（(\[]([^）)\]]+)[）)\]]/gu), m => m[1])];
    return norm(token).length > 1 && words.some(x => norm(x) === norm(token));
  }));
  if (pair.some(matches => matches.length !== 1) || pair[0][0] === pair[1][0]) return null;
  return pair.flat();
}

const timeout = 5000;
const panel = (page, label) => page.getByRole("region", {name:new RegExp("^" + label + "(?:\\s|$)")});
async function locate(page, selection) {
  const region = panel(page, selection.route.label);
  await region.waitFor({state:"visible", timeout});
  const boxes = region.getByRole("combobox");
  await boxes.first().waitFor({state:"visible", timeout});
  const matches = [], count = await boxes.count();
  if (count > 12) throw Error("control budget");
  for (let i = 0; i < count; i++) {
    const box = boxes.nth(i);
    const label = await box.getAttribute("aria-label", {timeout});
    if (!label || !await box.isEnabled() || await box.getAttribute("aria-expanded") !== "false") continue;
    await box.click({timeout});
    const list = page.getByRole("listbox");
    await list.waitFor({state:"visible", timeout});
    const pair = optionPair(await list.getByRole("option").allInnerTexts(), selection.port);
    await page.keyboard.press("Escape");
    await list.waitFor({state:"hidden", timeout});
    if (pair) matches.push({label, pair});
  }
  if (matches.length !== 1) throw Error("expected one enum control");
  return matches[0];
}

async function exercise(session, selection, reconnect = []) {
  const {page, helpers, restart} = session, {route} = selection;
  const result = {status:"inconclusive", completed:[], observed:[], recovery:"unmeasured"};
  let stage = "navigation";
  page.setDefaultTimeout(20000);
  try {
    for (const step of route.steps) {
      await helpers[step.name](page, ...step.args);
      result.completed.push(step.line);
    }
    stage = "locate";
    const {label, pair} = await locate(page, selection);
    result.control = label;
    result.choices = pair;
    const control = current => panel(current, route.label).getByRole("combobox", {name:label, exact:true});
    const read = async current => (await control(current).innerText({timeout})).trim();
    const before = await read(page);
    result.observed.push(before);
    stage = "contrast";
    // End on a value different from the default. A reset cannot prove retention.
    const [a,b] = before === pair[0] ? [...pair].reverse() : pair;
    for (const value of [a,b,a]) {
      await control(page).click({timeout});
      const list = page.getByRole("listbox");
      await list.getByRole("option", {name:value, exact:true}).click({timeout});
      await list.waitFor({state:"hidden", timeout});
      const actual = await read(page);
      result.observed.push(actual);
      if (actual !== value) throw Error("unchanged or mismatched selection");
    }
    result.status = "reversible";
  } catch {
    result.stoppedAt = stage;
  }
  // Cold read only. No helper replay, login, seed, insertion or menu click.
  const cold = await restart();
  const region = panel(cold.page, route.label);
  try {
    await region.waitFor({state:"visible", timeout});
    result.panelReopened = true;
    if (result.status === "reversible") {
      const control = region.getByRole("combobox", {name:result.control, exact:true});
      result.afterRestart = (await control.innerText({timeout})).trim();
      result.recovery = result.afterRestart === result.observed.at(-1) ? "retained" : "changed";
    }
  } catch {
    result.recovery = result.panelReopened ? "control-unavailable" : "panel-unavailable";
    if (result.panelReopened) {
      const headings = await region.getByRole("status").getByRole("heading").allInnerTexts();
      if (headings.length === 1 && /^[\p{L} ]{2,60}$/u.test(headings[0])) result.coldNotice = headings[0];
    }
  }
  // Reconnect only the original approved fixture. Never fold this result
  // into cold recovery or recreate the panel or its selected value.
  const allowed = route.steps.filter(step => !step.args.length && reconnect.includes(step.name));
  if (result.recovery === "control-unavailable" && allowed.length === 1) {
    const [step] = allowed;
    const followup = result.reconnected = {line:step.line, status:"inconclusive"};
    cold.page.setDefaultTimeout(20000);
    try {
      await cold.helpers[step.name](cold.page);
      followup.helperCompleted = true;
      if (!await region.isVisible()) {
        const tab = cold.page.getByRole("tab", {name:new RegExp("^" + route.label + "(?:\\s|$)")});
        await tab.click({timeout});
      }
      const box = region.getByRole("combobox", {name:result.control, exact:true});
      followup.value = (await box.innerText({timeout})).trim();
      followup.status = followup.value === result.observed.at(-1) ? "same-value" : "different-value";
    } catch {
      followup.reason = followup.helperCompleted ? "original control unavailable" : "fixture helper failed";
    }
  }
  return result;
}

// A port and a visible choice can be evidenced independently. Preserve the
// ordered event matcher as the sole judge of a reference rule.
function linkProbes(root, mapping, isolation) {
  for (const suite of isolation.filter(x => x.replay)) {
    const {intervention, route, result} = suite.replay;
    const {port, source, changes, negative} = intervention;
    verifySources(root, {status:"candidate", file:suite.file, source, route});
    const change = changes.filter(x => x.line === negative.line && x.before === port.value && x.after === port.replacement);
    const trace = suite.traces.find(x => x.check === port.check);
    if (suite.generator.source !== source || intervention.file !== suite.file || !intervention.restored ||
        intervention.status !== "sensitive" || !negative.rejected || negative.check !== port.check ||
        change.length !== 1 || !trace?.events.some(e => e.line === negative.line &&
          e.field === change[0].field && e.value === port.value))
      throw Error("unconfirmed input evidence");
    if (result.status === "reversible") {
      const [initial, a, b, last] = result.observed;
      if (result.observed.length !== 4 || initial === a || a === b || a !== last ||
          !optionPair([a,b], port) || !result.control || result.completed.length !== route.steps.length ||
          result.completed.some((line,i) => route.steps[i].line !== line) ||
          (result.recovery === "retained" && (!result.panelReopened || result.afterRestart !== a)))
        throw Error("unconfirmed UI evidence");
    }
    for (const row of mapping.rows) {
      if (row.rule.from || !row.rule.terms.flat().some(word => norm(word) === norm(port.value))) continue;
      (row.probes ||= []).push({file:suite.file, check:port.check, model:change[0].field,
        ui:result.status, cold:result.recovery, scope:"independent observations"});
    }
  }
}

module.exports = { discoverReplay, verifySources, optionPair, exercise, linkProbes };
