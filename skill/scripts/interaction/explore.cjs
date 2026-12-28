"use strict";

const fs = require("node:fs");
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
    facts.push([key, label, disabled, checked, values, el instanceof HTMLSelectElement ? el.selectedIndex : null]);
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
  for (const [selector, , , checked, values] of after.facts) {
    const old = prev.get(selector);
    if (!old) continue;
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
  const groups = parents.map(({ history, actions }) => {
    const last = history.at(-1)?.input.selector;
    const ordered = actions.slice().sort((a, b) => Number(b.input.selector === last) - Number(a.input.selector === last));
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
  const transitions = new Map();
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
      if (history.length) {
        const key = JSON.stringify([before, history.at(-1)]);
        const prior = transitions.get(key);
        if (prior && prior.state !== after) differences.push({ first: prior.id, second: id });
        if (!prior) transitions.set(key, row);
        const doc = { schema: SCHEMA, id: "path-" + id, url: options.url, viewport: options.viewport, probes: [{ id: "journey", target: "body", steps }] };
        validateProbeFile(doc);
        row.probe = doc;
      }
      paths.push(row);
      if (history.length === depth) { if (actions.length) depthStops++; continue; }
      parents.push({ history, actions });
    }
    if (level === depth) break;
    const remaining = budget - paths.length - blocked.length;
    const batch = schedule(parents, Math.ceil(remaining / (depth - level)));
    omitted += batch.omitted;
    queue = batch.queue;
  }
  return { paths, differences, blocked, unsupported: [...unsupported], depth, budget, omitted, depthStops, truncated: omitted > 0 || depthStops > 0 };
}

async function explore(file, options, { interactionPuppeteer, resolveBrowser, recordJourney }) {
  limits(options.depth, options.budget);
  if (file.includes("://") || /^[\\/]{2}/.test(file) || !/\.html?$/i.test(file) || !fs.statSync(file).isFile()) throw Error("Pass a trusted self-contained local HTML fixture");
  const url = pathToFileURL(path.resolve(file)).href;
  const viewport = { width: 1280, height: 900 };
  const puppeteer = interactionPuppeteer(path.dirname(path.resolve(file)), options.puppeteerModule);
  const browser = await puppeteer.launch({ executablePath: resolveBrowser(options.chrome), headless: true });
  const states = new Map();
  function state(snapshot) {
    const key = JSON.stringify([snapshot.text, snapshot.facts]);
    if (!states.has(key)) states.set(key, states.size);
    return states.get(key);
  }
  try {
    return await walk(async history => {
      const context = await browser.createBrowserContext();
      try {
        const page = await context.newPage();
        await page.setViewport(viewport);
        await page.setOfflineMode(true);
        await page.setRequestInterception(true);
        let error;
        page.on("pageerror", e => { error = e; });
        page.on("dialog", async dialog => { error = Error("native dialog"); await dialog.dismiss(); });
        page.on("request", request => {
          if (request.url() === url || /^(data|blob):/.test(request.url())) return request.continue();
          error = Error("fixture requested another resource");
          return request.abort();
        });
        const check = () => {
          if (error) throw error;
          if (page.url() !== url) throw Error("fixture navigated");
        };
        await page.goto(url, { timeout: 10000 });
        await new Promise(resolve => setTimeout(resolve, 200));
        check();
        let snapshot = await page.evaluate(inspect, ATTRIBUTES), before = state(snapshot);
        const steps = [], weak = [];
        for (const action of history) {
          if (!snapshot.actions.some(item => JSON.stringify(item) === JSON.stringify(action))) throw Error("action changed on replay");
          before = state(snapshot);
          const step = { id: "s" + steps.length, input: action.input, timeoutMs: 180, assertions: [{ selector: "body", kind: "visible", equals: true }] };
          const sample = await recordJourney(page, { id: "explore", target: "body", steps: [step] }, [], 0, check);
          const next = await page.evaluate(inspect, ATTRIBUTES);
          const changes = assertions(snapshot, next);
          if (changes.length) step.assertions = changes;
          else {
            // Fixed-position portals can leave body at zero height.
            step.assertions[0].equals = sample.steps[0].observations[0].actual;
            weak.push(step.id);
          }
          steps.push(step);
          snapshot = next;
        }
        check();
        return { before, after: state(snapshot), actions: snapshot.actions, steps, weak, skipped: snapshot.unsupported };
      } finally { await context.close(); }
    }, { ...options, url: path.basename(file), viewport });
  } finally { await browser.close(); }
}

module.exports = { explore, walk, schedule };
