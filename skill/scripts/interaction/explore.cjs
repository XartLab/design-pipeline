"use strict";

const fs = require("node:fs");
const os = require("node:os");
const { installTrace, changes: storageChanges, compare, classify } = require("./storage.cjs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { SCHEMA, validateProbeFile } = require("../interaction-core.cjs");

// This function runs in the page. Keep selectors independent of transient checked state.
const ATTRIBUTES = ["aria-checked", "aria-selected", "aria-pressed", "aria-expanded", "aria-disabled", "disabled", "data-state", "data-choice"];
function inspect(attrs) {
  const actions = [], facts = [], unsupported = [];
  const selector = (el) => {
    const parts = [];
    while (el !== document.body) {
      if (el.id && document.querySelectorAll("#" + CSS.escape(el.id)).length === 1) {
        parts.unshift("#" + CSS.escape(el.id));
        return parts.join(">");
      }
      parts.unshift(":nth-child(" + (1 + [...el.parentElement.children].indexOf(el)) + ")");
      el = el.parentElement;
    }
    return ["body", ...parts].join(">");
  };
  for (const el of document.body.querySelectorAll("button,input,select,textarea,[role=button],[role=tab],[role=checkbox],[role=switch],[role=radio],[role=menuitemcheckbox]")) {
    if (!el.getClientRects().length || getComputedStyle(el).visibility !== "visible") continue;
    const key = selector(el);
    const label = el.getAttribute("aria-label") || el.title || el.innerText || el.labels?.[0]?.innerText || key;
    const disabled = el.matches(":disabled,[aria-disabled=true]");
    const checked = el.matches(":checked");

    const values = attrs.map(name => el.getAttribute(name));
    facts.push([key, label, disabled, checked, values, el instanceof HTMLSelectElement ? el.selectedIndex : null, el.getAttribute("class"), el instanceof HTMLSelectElement ? el.selectedOptions[0]?.text : null]);
    if (disabled) continue;
    if (el instanceof HTMLSelectElement) {
      for (const option of el.options) {
        if (!option.selected && !option.matches(":disabled") && option.value && [...option.value].length <= 200) {
          actions.push({ label: label + " / " + option.text, input: { kind: "select", selector: key, value: option.value } });
        }
      }
    } else if (el.matches("textarea,input:not([type=checkbox],[type=radio],[type=button])")) {
      unsupported.push(label);
    } else actions.push({ label, input: { kind: "click", selector: key } });
  }
  const labels = [];
  for (const el of document.body.querySelectorAll("button,span,label,p,output,h1,h2,h3,small,strong,[role=status],[role=alert]")) {
    if (!el.getClientRects().length || !el.innerText || el.closest("script,style")) continue;
    const text = el.textContent.trim();
    if (text && text.length < 200 && el.innerText.trim() === text) labels.push([selector(el), text]);
  }
  return { actions, unsupported, facts, labels, text: document.body.innerText };
}

function assertions(before, after) {
  const out = [];
  const prev = new Map(before.facts.map(row => [row[0], row]));
  for (const [selector, , , checked, values, index, , option] of after.facts) {
    const old = prev.get(selector);
    if (!old) continue;
    if (index !== null && index !== old[5] && option) {
      out.push({ selector: selector + " option:checked", kind: "text", equals: option.trim() });
    }
    if (old[3] !== checked) out.push({ selector: selector + (checked ? ":checked" : ":not(:checked)"), kind: "visible", equals: true });
    ATTRIBUTES.forEach((name, i) => {
      if (old[4][i] !== values[i]) out.push({ selector, kind: "attribute", name, equals: values[i] });
    });
  }
  const labels = new Map(before.labels);
  for (const [selector, equals] of after.labels) {
    if (labels.get(selector) !== equals) out.push({ selector, kind: "text", equals });
  }
  return out.slice(0, 16);
}

function limits(depth = 3, budget = 100) {
  for (const [name, value, max] of [["depth", depth, 6], ["budget", budget, 300]]) {
    if (!Number.isInteger(value) || value < 1 || value > max) throw Error(name + " must be an integer in 1.." + max);
  }
  return { depth, budget };
}

// Reserve capacity for deeper paths. Rotate across histories before taking a
// second sibling, and try reversing the last choice before unrelated actions.
function schedule(parents, capacity) {
  const queue = [];
  const groups = parents.map(({ history, actions, revealed = [] }) => {
    const last = history.at(-1)?.input.selector;
    const priority = action => revealed.includes(action.input.selector) ? 2 : Number(action.input.selector === last);
    const ordered = actions.slice().sort((a, b) => priority(b) - priority(a));
    return { history, ordered };
  });
  const total = groups.reduce((n, group) => n + group.ordered.length, 0);
  for (let i = 0; queue.length < Math.min(total, capacity); i++) {
    for (const { history, ordered } of groups) {
      if (queue.length === capacity) break;
      if (ordered[i]) queue.push([...history, ordered[i]]);
    }
  }
  return { queue, omitted: total - queue.length };
}

// Breadth first. Do not deduplicate histories by their last observation.
async function walk(run, options) {
  const { depth, budget } = limits(options.depth, options.budget);
  let queue = [[]];
  const paths = [], differences = [], blocked = [], unsupported = new Set();
  const transitions = new Map(), firstWrites = new Map(), writeDifferences = [];
  let omitted = 0, depthStops = 0;
  for (let level = 0; queue.length; level++) {
    const parents = [];
    for (const history of queue) {
      const id = paths.length + blocked.length;
      let result;
      try { result = await run(history); }
      catch (error) { blocked.push({ id, history, reason: error.message }); continue; }
      const { before, after, actions, steps, weak, skipped } = result;
      for (const label of skipped) unsupported.add(label);
      const row = { id, history, state: after, weak };
      if (result.trace) row.trace = result.trace;
      // A first write can create a whole workspace. Contrast two outputs of
      // the same storage key to locate the variable fields in that archive.
      if (history.length && result.last) {
        for (const change of result.trace.at(-1).changes) {
          if (change.change !== "create") continue;
          const ref = JSON.stringify([change.store, change.key]);
          const item = result.last.current.find(entry => entry.key === change.key && entry.store === change.store);
          const prior = firstWrites.get(ref);
          if (!prior) firstWrites.set(ref, { id, item });
          else change.contrast = { id: prior.id, fields: storageChanges([prior.item], [item])[0]?.fields ?? [] };
        }
      }
      if (history.length) {
        const key = JSON.stringify([before, history.at(-1)]);
        const prior = transitions.get(key);
        if (prior && prior.state !== after) differences.push({ first: prior.id, second: id });
        if (prior && result.last && prior.saved) {
          const delta = storageChanges(prior.saved, result.last.current);
          if (delta.length) writeDifferences.push({ first: prior.id, second: id, delta });
        }
        if (!prior) transitions.set(key, { id, state: after, saved: result.last?.current });
        const doc = { schema: SCHEMA, id: "path-" + id, url: options.url, viewport: options.viewport, probes: [{ id: "journey", target: "body", steps }] };
        validateProbeFile(doc);
        row.probe = doc;
      }
      paths.push(row);
      if (history.length === depth) { if (actions.length) depthStops++; continue; }
      parents.push({ history, actions, revealed: result.revealed });
    }
    if (level === depth) break;
    const remaining = budget - paths.length - blocked.length;
    const batch = schedule(parents, Math.ceil(remaining / (depth - level)));
    omitted += batch.omitted;
    queue = batch.queue;
  }
  return { paths, differences, writeDifferences, blocked, unsupported: [...unsupported], depth, budget, omitted, depthStops, truncated: omitted > 0 || depthStops > 0 };
}

async function explore(file, options, { interactionPuppeteer, resolveBrowser, recordJourney }) {
  limits(options.depth, options.budget);
  const { restartBudget = 0, settleMs = 180 } = options;
  if (!Number.isInteger(restartBudget) || restartBudget < 0 || restartBudget > 30) throw Error("restart budget must be 0..30");
  if (!Number.isInteger(settleMs) || settleMs < 1 || settleMs > 2000) throw Error("settle must be 1..2000 ms");
  if (file.includes("://") || /^[\\/]{2}/.test(file) || !/\.html?$/i.test(file) || !fs.statSync(file).isFile()) throw Error("Pass a trusted self-contained local HTML fixture");
  // A browser has no portable Web Storage contract for a file URL.
  // Keep the fixture offline and give all phases of the restart experiment
  // the same origin and immutable document. No DNS or listener is required.
  const fixture = restartBudget ? fs.readFileSync(file) : null;
  const url = fixture ? "https://fixture.invalid/index.html" : pathToFileURL(path.resolve(file)).href;
  const viewport = { width: 1280, height: 900 };
  const puppeteer = interactionPuppeteer(path.dirname(path.resolve(file)), options.puppeteerModule);
  // Only disposable restart profiles model an orderly browser shutdown.
  // Request an earlier disk commit, but never assume the browser honored it.
  const flushSwitch = "--enable-aggressive-domstorage-flushing";
  const launch = userDataDir => puppeteer.launch({
    executablePath: resolveBrowser(options.chrome), headless: true, userDataDir,
    ...(userDataDir && { args: [flushSwitch] }),
  });
  const browser = await launch();
  const states = new Map();
  function state(snapshot) {
    const key = JSON.stringify([snapshot.text, snapshot.facts]);
    if (!states.has(key)) states.set(key, states.size);
    return states.get(key);
  }
  async function sample(context, history, omit = [], persistent = false) {
    const page = await context.newPage();
    await page.setViewport(viewport);
    await page.evaluateOnNewDocument(installTrace, omit);
    const storage = () => page.evaluate(() => window.__dpStateSample());
    await page.setOfflineMode(true);
    if (fixture) await page.setBypassServiceWorker(true);
    await page.setRequestInterception(true);
    let error;
    page.on("pageerror", e => { error = e; });
    page.on("dialog", async dialog => { error = Error("native dialog"); await dialog.dismiss(); });
    let served = false;
    page.on("request", request => {
      if (fixture && request.url() === url && !served && request.isNavigationRequest() &&
          request.frame() === page.mainFrame() && request.method() === "GET") {
        served = true;
        return request.respond({ status: 200, contentType: "text/html; charset=utf-8",
          headers: { "cache-control": "no-store" }, body: fixture });
      }
      // Some Chromium builds ask for an icon without an HTML link element.
      if (fixture && request.url() === "https://fixture.invalid/favicon.ico" &&
          request.resourceType() === "other" && request.method() === "GET") {
        return request.respond({ status: 204 });
      }
      if ((!fixture && request.url() === url) || /^(data|blob):/.test(request.url())) return request.continue();
      error = Error("fixture requested another resource");
      return request.abort();
    });
    const check = () => {
      if (error) throw error;
      if (fixture && !served) throw Error("offline fixture was not intercepted");
      if (page.url() !== url) throw Error("fixture navigated");
    };
    await page.goto(url, { timeout: 10000 });
    await new Promise(resolve => setTimeout(resolve, Math.max(200, settleMs)));
    check();
    let snapshot = await page.evaluate(inspect, ATTRIBUTES), before = state(snapshot);
    const start = snapshot, initial = await storage();
    let last = initial;
    const trace = [{ step: "boot", events: initial.events, dropped: initial.dropped, changes: storageChanges(initial.boot, initial.current) }];
    const steps = [], weak = [];
    let revealed = [], prior;
    for (const action of history) {
      if (!snapshot.actions.some(item => JSON.stringify(item) === JSON.stringify(action))) throw Error("action changed on replay");
      prior = snapshot;
      before = state(snapshot);
      const step = { id: "s" + steps.length, input: action.input, timeoutMs: settleMs, assertions: [{ selector: "body", kind: "visible", equals: true }] };
      const sample = await recordJourney(page, { id: "explore", target: "body", steps: [step] }, [], 0, check);
      const next = await page.evaluate(inspect, ATTRIBUTES);
      const saved = await storage();
      trace.push({ step: step.id, events: saved.events, dropped: saved.dropped, changes: storageChanges(last.current, saved.current) });
      last = saved;
      const changes = assertions(snapshot, next);
      if (changes.length) step.assertions = changes;
      else {
        // Fixed-position portals can leave body at zero height.
        step.assertions[0].equals = sample.steps[0].observations[0].actual;
        weak.push(step.id);
      }
      const previous = new Set(snapshot.actions.map(item => item.input.selector));
      revealed = next.actions.map(item => item.input.selector).filter(selector => !previous.has(selector));
      steps.push(step);
      snapshot = next;
    }
    check();
    if (persistent && storageChanges(initial.current, last.current).some(c => c.store === "localStorage")) {
      // Keep the original settling window even if Chromium flushes earlier.
      // Only the next browser's cold read can establish persistence.
      await new Promise(resolve => setTimeout(resolve, 6000));
      check();
      const settled = await storage();
      if (settled.dropped || settled.events.some(e => e.operation !== "getItem") ||
          storageChanges(last.current, settled.current).length)
        throw Error("storage changed after the recorded action");
      await page.close();
    }
    return { before, after: state(snapshot), actions: snapshot.actions, steps, weak, skipped: snapshot.unsupported,
      trace, initial, last, start, end: snapshot, revealed, prior };
  }
  async function boot(profile, history, omit) {
    const instance = await launch(profile);
    try { return await sample(instance.defaultBrowserContext(), history, omit, true); }
    finally { await instance.close(); }
  }
  let report;
  try {
    report = await walk(async history => {
      const context = await browser.createBrowserContext();
      try { return await sample(context, history); }
      finally { await context.close(); }
    }, { ...options, url: path.basename(file), viewport });
  } finally { await browser.close(); }

  if (restartBudget) {
    report.restartFlushRequested = flushSwitch;
    report.restartFixtureUrl = url;
    const candidates = report.paths.filter(row => row.history.length);
    // Prefer independently changed stores, then exercise transient UI actions.
    const seen = new Set(), priority = new Map();
    for (const row of candidates) {
      const writes = row.trace.at(-1).changes;
      const names = writes.map(change => JSON.stringify([change.store, change.key]));
      priority.set(row, names.some(name => !seen.has(name)) ? 2 : Number(names.length > 0));
      names.forEach(name => seen.add(name));
    }
    candidates.sort((a, b) => priority.get(b) - priority.get(a));
    report.restarts = [];
    report.restartOmitted = Math.max(0, candidates.length - restartBudget);
    for (const row of candidates.slice(0, restartBudget)) {
      const profile = fs.mkdtempSync(path.join(os.tmpdir(), "dp-restart-"));
      try {
        const first = await boot(profile, row.history);
        // Reveal a nested control again only if its original prefix was
        // write-free. Check the cold read before replaying any opener.
        const target = row.history.at(-1).input.selector;
        const hasTarget = screen => screen.facts.some(([selector]) => selector === target);
        const writes = step => step.dropped || step.changes.length || step.events.some(e => e.operation !== "getItem");
        const reopen = !hasTarget(first.start) && !first.trace.slice(1, -1).some(writes) ? row.history.slice(0, -1) : [];
        const second = await boot(profile, reopen);
        const inspectCold = cold => {
          const result = compare(first, cold);
          if (reopen.length) {
            result.opened = reopen.length;
            result.mountControls = result.controls;
            result.controls = compare({ ...first, start: first.prior }, { ...cold, start: cold.end }).controls;
            if (cold.trace.slice(1).some(writes)) result.openerWrote = true;
          }
          return result;
        };
        const signature = trace => JSON.stringify(trace.map(step => step.changes.map(({ store, key, change, fields }) =>
          [store, key, change, fields])));
        const reproduced = row.state === first.after && signature(row.trace) === signature(first.trace) &&
          !row.trace.some(step => step.dropped) && !first.trace.some(step => step.dropped);
        const evidence = { id: row.id, reproduced, ...inspectCold(second) };
        // Remove the discovered writes together, only after observing the real
        // cold boot. This cannot attribute a multi-key effect to one key alone.
        const omit = evidence.keys.filter(k => k.store === "localStorage" && k.change !== "delete" && k.atBoot && k.afterMount);
        if (omit.length && reproduced) {
          try {
            const control = await boot(profile, reopen, omit);
            evidence.withoutWrites = inspectCold(control);
          } catch (error) { evidence.withoutWrites = { blocked: error.message }; }
        }
        report.restarts.push({ ...evidence, signal: classify(evidence) });
      } catch (error) { report.restarts.push({ id: row.id, blocked: error.message, signal: "inconclusive" }); }
      finally { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3 }); }
    }
  }
  return report;
}

module.exports = { explore, walk, schedule };
