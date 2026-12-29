"use strict";

// Only project policy supplies executable helpers. Specs, maps and extracted
// records are data. Never evaluate a spec, selector, action or callback.
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { walkSources } = require("./semantic.cjs");
const { plan } = require("./observe.cjs");
const { ports } = require("./ports.cjs");
const { nativeJourney, isNativeSuite } = require("./native.cjs");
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

function prefixes(ts, file, raw, labels, policy, stops) {
  const tree = ts.createSourceFile(file, raw, ts.ScriptTarget.Latest, true);
  if (tree.parseDiagnostics.length) {
    stops.add("unparseable navigation source");
    return [];
  }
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
    const steps = [], protectedNames = new Set([...keys, ...imports.keys()]);
    const fixture = test.expression.getText(tree);
    if (keys.includes(fixture) || new Set(keys).size !== keys.length) {
      stops.add("shadowed navigation binding");
      continue;
    }
    if (test.questionDotToken || fn.parameters[0].initializer || fn.parameters[0].dotDotDotToken) {
      stops.add("unsupported navigation fixture");
      continue;
    }
    let boot = false;
    // A later declaration shadows earlier calls too. Check the whole lexical
    // scope before taking a prefix. Do not descend into unrelated callbacks.
    function shadows(name, names) {
      return ts.isIdentifier(name) ? names.has(name.text) :
        name.elements.some(el => ts.isBindingElement(el) && shadows(el.name, names));
    }
    function hoisted(n) {
      if (ts.isFunctionLike(n)) return false;
      if (ts.isVariableDeclarationList(n) && !(n.flags & ts.NodeFlags.BlockScoped)) return true;
      return ts.forEachChild(n, hoisted);
    }
    const boolean = node => node?.kind === ts.SyntaxKind.TrueKeyword ? true :
      node?.kind === ts.SyntaxKind.FalseKeyword ? false : undefined;
    function walk(node, constants, depth) {
      if (depth > 8) return "navigation nesting limit";
      const body = ts.isBlock(node) ? node.statements : [node];
      const names = new Set([...protectedNames, ...constants.keys()]);
      for (const s of body) {
        if ((ts.isVariableStatement(s) && s.declarationList.declarations.some(d => shadows(d.name,names))) ||
            ((ts.isClassDeclaration(s) || ts.isFunctionDeclaration(s)) && s.name && names.has(s.name.text)))
          return "shadowed navigation binding";
      }
      for (const s of body) {
        if (ts.isVariableStatement(s)) {
          for (const d of s.declarationList.declarations) {
            if (!ts.isIdentifier(d.name) || !d.initializer) return "unknown navigation statement";
            if (ts.isArrowFunction(d.initializer)) continue;
            const value = boolean(d.initializer);
            if (!(s.declarationList.flags & ts.NodeFlags.Const) || value === undefined)
              return "unknown navigation statement";
            constants.set(d.name.text, value);
          }
          continue;
        }
        if (ts.isIfStatement(s)) {
          const expr = s.expression;
          const value = ts.isIdentifier(expr) ? constants.get(expr.text) : boolean(expr);
          if (value === undefined) return "dynamic navigation branch";
          const branch = value ? s.thenStatement : s.elseStatement;
          if (branch) {
            const stop = walk(branch,new Map(constants),depth+1);
            if (stop) return stop;
          }
          continue;
        }
        if (!ts.isExpressionStatement(s)) return "unknown navigation statement";
        const e = s.expression;
        if (!boot && ts.isCallExpression(e) && e.expression.getText(tree) === fixture + ".setTimeout" &&
            !e.questionDotToken && e.arguments.length === 1 && ts.isNumericLiteral(e.arguments[0])) continue;
        if (!ts.isAwaitExpression(e) || !ts.isCallExpression(e.expression) || e.expression.questionDotToken)
          return "unknown navigation statement";
        const call = e.expression, id = call.expression.getText(tree);
        if (id === fixture + ".step") {
          const [label, body] = call.arguments;
          if (call.arguments.length !== 2 || !ts.isStringLiteral(label) || !ts.isArrowFunction(body) ||
              body.parameters.length || !ts.isBlock(body.body) || !body.modifiers?.some(x=>x.kind===ts.SyntaxKind.AsyncKeyword))
            return "unsupported navigation step";
          if (hoisted(body.body)) return "unscoped navigation binding";
          const stop = walk(body.body,new Map(constants),depth+1);
          if (stop) return stop;
          continue;
        }
        const fnRef = imports.get(id);
        if (!fnRef || keys.includes(id) || call.arguments[0]?.getText(tree) !== "page") return "unknown navigation helper";
        const {mod, name} = fnRef, args = call.arguments.slice(1);
        if (!boot) {
          if (mod !== policy.fixture || name !== policy.boot || args.length) return "missing navigation boot";
          boot = true;
          continue;
        }
        if (steps.length >= 8) return "navigation step limit";
        const allowed = policy.modules[mod];
        if (!own(allowed, name) || allowed[name] !== args.length ||
            args.some(x => !ts.isStringLiteral(x) || !labels.has(x.text))) return "unsupported navigation arguments";
        const line = tree.getLineAndCharacterOfPosition(s.getStart(tree)).line + 1;
        steps.push({mod, name, args:args.map(x => x.text), line});
        if (args.length) {
          results.push({file, source:hash(raw), check:title.text, label:args[0].text, steps});
          return true;
        }
      }
    }
    const stop = hoisted(fn.body) ? "unscoped navigation binding" : walk(fn.body, new Map(), 0);
    if (stop !== true) stops.add(stop || "incomplete navigation prefix");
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
  const paths = new Map(), stops = new Set();
  for (const unit of units) {
    for (const spec of specs) {
      if (![...unit.labels].some(x => spec.raw.includes(x))) continue;
      for (const route of prefixes(ts, spec.name, spec.raw, unit.labels, policy, stops)) {
        const key = [unit.file, unit.port.start, route.steps.map(({mod,name,args}) => [mod,name,args])];
        paths.set(JSON.stringify(key), {file:unit.file, source:unit.source, port:unit.port, route});
      }
    }
  }
  const counts = {units:units.length, specs:specs.length, paths:paths.size, truncated:stats.truncated};
  if (helpers.length !== Object.keys(policy.modules).length) return {status:"unsupported", counts, reason:"missing helper source"};
  if (stats.truncated || paths.size !== 1) return {status:"unsupported", counts,
    reason: stats.truncated ? "incomplete scan" : paths.size ? "ambiguous replay" : [...stops].sort().join(", ") || "no supported replay"};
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

async function exercise(session, selection, reconnect = [], probes) {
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
  // Only a trusted local profile can supply a probe. Reference text never
  // becomes an action, including after a failed or ambiguous UI contrast.
  if (probes && result.status === "reversible") {
    await probes.before(session, result);
    // A probe may have exercised another option. Never compare a stale
    // pre-probe value or treat agreement with the default as retention.
    const control=panel(page, route.label).getByRole("combobox", {name:result.control,exact:true});
    const target=result.observed.at(-1);
    const read=async()=> (await control.innerText({timeout})).trim();
    result.afterProbe=await read();
    if (result.afterProbe!==target) {
      await control.click({timeout});
      const list=page.getByRole("listbox");
      await list.getByRole("option",{name:target,exact:true}).click({timeout});
      await list.waitFor({state:"hidden",timeout});
    }
    result.beforeRestart=await read();
    if (result.beforeRestart!==target || result.beforeRestart===result.observed[0])
      throw Error("cannot verify non-default control before restart");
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
      result.recovery = result.afterRestart === (result.beforeRestart ?? result.observed.at(-1)) ? "retained" : "changed";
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
      followup.status = followup.value === (result.beforeRestart ?? result.observed.at(-1)) ? "same-value" : "different-value";
    } catch {
      followup.reason = followup.helperCompleted ? "original control unavailable" : "fixture helper failed";
    }
  }
  if (probes && result.status === "reversible") await probes.after(cold, result);
  return result;
}

// A port and a visible choice can be evidenced independently. Preserve the
// ordered event matcher as the sole judge of a reference rule.
function linkProbes(root, mapping, isolation) {
  for (const suite of isolation.filter(x => x.replay)) {
    if (isNativeSuite(suite)) continue;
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
          (suite.replay.outcome && result.beforeRestart!==last) ||
          (result.recovery === "retained" && (!result.panelReopened || result.afterRestart !== a)))
        throw Error("unconfirmed UI evidence");
    }
    for (const row of mapping.rows) {
      if (row.rule.from || !row.rule.terms.flat().some(word => norm(word) === norm(port.value))) continue;
      (row.probes ||= []).push({file:suite.file, check:port.check, model:change[0].field,
        ...(suite.replay.outcome && {local:localContrast(row.rule,suite.replay.outcome)}),
        ui:result.status, cold:result.recovery, scope:"independent observations"});
    }
  }
}


// Recover label/parameter pairs from one locally declared form helper plus its
// literal call sites. Never run its body (which may also submit, cancel or wait).
function formInputs(ts, root, selection, {spec, params}) {
  const candidates = [];
  const stats = walkSources(root, ({name:file, raw}) => {
    if (!spec(file) || !raw.includes(selection.route.label)) return;
    const tree = ts.createSourceFile(file, raw, ts.ScriptTarget.Latest, true);
    if (tree.parseDiagnostics.length) return;
    const line = n => tree.getLineAndCharacterOfPosition(n.getStart(tree)).line + 1;
    function visit(n) {
      if (ts.isFunctionDeclaration(n) && n.name && n.body && ts.isBlock(n.parent) &&
          n.parameters.length === params.length && n.parameters.every((p,i) =>
            ts.isIdentifier(p.name) && p.name.text === params[i] && !p.initializer && !p.dotDotDotToken)) {
        const labels = [], samples = [];
        for (const stmt of n.body.statements) {
          if (!ts.isExpressionStatement(stmt) || !ts.isAwaitExpression(stmt.expression)) continue;
          const call = stmt.expression.expression;
          if (!ts.isCallExpression(call) || !ts.isPropertyAccessExpression(call.expression) ||
              call.expression.name.text !== "fill" || call.arguments.length !== 1 || !ts.isIdentifier(call.arguments[0])) continue;
          const loc = call.expression.expression;
          if (!ts.isCallExpression(loc) || !ts.isPropertyAccessExpression(loc.expression) ||
              loc.expression.name.text !== "getByLabel" || !ts.isIdentifier(loc.expression.expression) ||
              !loc.arguments.length || !ts.isStringLiteral(loc.arguments[0])) continue;
          const label = loc.arguments[0].text;
          if (/^[\p{L} -]{1,40}$/u.test(label) && params.includes(call.arguments[0].text))
            labels.push({variable:call.arguments[0].text, label, receiver:loc.expression.expression.text, line:line(stmt)});
        }
        function sites(item) {
          if (ts.isCallExpression(item) && ts.isIdentifier(item.expression) &&
              item.expression.text === n.name.text && ts.isAwaitExpression(item.parent) &&
              item.arguments.length === params.length &&
              item.arguments.every(a => ts.isStringLiteral(a) && /^\d{1,10}(?:\.\d{1,10})?$/.test(a.text)))
            samples.push({line:line(item), values:item.arguments.map(a => a.text)});
          ts.forEachChild(item, sites);
        }
        sites(n.parent);
        if (labels.length >= 2 && new Set(labels.map(x=>x.receiver)).size === 1 && samples.length)
          candidates.push({file, source:hash(raw), helper:n.name.text, labels, samples});
      }
      ts.forEachChild(n, visit);
    }
    visit(tree);
  });
  if (stats.truncated || candidates.length !== 1) throw Error("missing or competing form evidence");
  return candidates[0];
}
const { correlate, localContrast } = require("./outcome.cjs");
module.exports = { discoverReplay, verifySources, optionPair, exercise, linkProbes, formInputs, correlate, nativeJourney };
