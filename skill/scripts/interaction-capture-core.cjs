"use strict";

// Drive real input at a page in headless Chrome and record what one target does, frame by frame.
// This layer only measures: the probe document arrives already validated (options.doc) and the
// findings are derived from these samples by the pure evaluator in interaction-core.cjs, which this
// file deliberately does not require. Browser discovery is the film capture's, re-worded for probes.

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { fileURLToPath, pathToFileURL } = require("node:url");
const { fail } = require("./contract-utils.cjs");
const { resolvePuppeteer } = require("./film-capture-core.cjs");
const { browserIdentity, resolveBrowser } = require("./browser-locate.cjs");
const { CONTROL_SELECTOR, REDUCED_MOTION_SETTLE_MS, STATE_PSEUDO_CLASSES, auditOptions, auditPage, auditPass, combineStateChecks } = require("./interaction-audit.cjs");
const { recordKeyboardWalk } = require("./interaction/keyboard-walk.cjs");
const { recordA11yTree, bindAxReader } = require("./interaction/a11y-tree.cjs");
const { HELD_TYPES, collectLayoutShifts, layoutShiftOptions, observeLayoutShifts } = require("./interaction/layout-shift.cjs");
const { TRIES, formErrorOptions, formErrorStep } = require("./interaction/form-errors.cjs");
const { applyStress, checkStressHeld, classifyClipping, clippedItems, stressOptions } = require("./interaction/stress.cjs");
const { hasSingleView, recordViews, viewOptions } = require("./interaction/views.cjs");
const { PASSES, changedPixelShare, mediaFingerprints, passSettleMs, planScrollPoints, scrollSceneGeometry, scrollSceneRest, scrollSceneState, scrollSceneTo, settledMedia, toImageRect } = require("./interaction/scroll.cjs");
const { decodePng } = require("./png-core.cjs");

const SCOPE = "interaction capture";
const CAPTURE_SCHEMA = "design-pipeline.interaction-capture.v1";
const PRE_INPUT_MS = 200;
const SAFETY_MS = 2000;
const STEP_MS = 1000 / 60;
const CLICK_HOLD_MS = 50;
const AUDIT_CONCURRENCY = 4;
// Declarations whose checks in interaction/audit-page.cjs drive the page: they press, focus, scroll,
// set states or switch the page's motion off and on again, which restarts its entrance animations.
const DRIVING_DECLARATIONS = ["stateRooms", "skeletons", "announce", "overlays", "transitions", "metamorphic", "hoverLists", "scrollers"];
const NON_NETWORK = /^(data|blob|about):/i;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));

// puppeteer-core discovery stays in film-capture-core; only the wording is re-scoped, because a
// page under an interaction probe has no HyperFrames composition to run `npm i hyperframes` in.
// The code stays TOOL_MISSING so callers (and the browser test) can tell a missing tool from a
// broken capture. The browser comes from browser-locate.cjs, whose message already fits.
function interactionPuppeteer(dir, explicit) {
  try {
    return resolvePuppeteer(dir, explicit);
  } catch (error) {
    if (error.code !== "TOOL_MISSING") throw error;
    fail(SCOPE, "puppeteer-core not found. Fix: run `npm i puppeteer-core` in the project that holds the page, or pass --puppeteer-module <path to puppeteer-core>", { code: "TOOL_MISSING" });
  }
}

function resolvePageUrl(probeFile, url) {
  if (/^https?:\/\//i.test(url)) return url;
  const file = path.resolve(path.dirname(probeFile), url);
  if (!fs.existsSync(file)) fail(SCOPE, `page not found: ${file}. Fix: point "url" at a file next to ${path.basename(probeFile)}, or at the http:// url of a running dev server`);
  return pathToFileURL(file).href;
}

function isNetworkUrl(url) {
  return typeof url === "string" && url.length > 0 && !NON_NETWORK.test(url);
}

// `file:` pages have no origin in the browser sense ("null"), so they compare by scheme instead.
function originOf(url) {
  if (url.startsWith("file:")) return "file:";
  try {
    return new URL(url).origin;
  } catch {
    fail(SCOPE, `cannot read an origin from ${url}. Fix: give "url" a full http:// or https:// url, or a path relative to the probe file`);
  }
}

// Runs in the page. One sample per animation frame on the frame clock (the rAF timestamp, not the
// callback's own execution time), so per-frame deltas measure the frames the user actually saw.
// The recording ends on the first frame at or after the settle deadline the driver sets when the
// input finishes, which is what gives the evaluator an endpoint sample past its own deadline
// without a timing race. `abortAfterMs` is only a safety bound for a page that stops animating.
// The target is re-queried every frame: a re-rendered node would otherwise leave a detached
// element behind, whose all-zero rect reads downstream as enormous motion.
function installRecorder(selector, abortAfterMs) {
  const state = { samples: [], phase: "pre", start: null, deadline: null, done: false, truncated: false, lost: false };
  const round = (value) => Math.round(value * 1000) / 1000;
  const frame = (timestamp) => {
    const element = document.querySelector(selector);
    if (!element) {
      state.lost = true;
      return;
    }
    if (state.start === null) state.start = timestamp;
    const elapsed = timestamp - state.start;
    const box = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    state.samples.push({
      t: round(elapsed),
      phase: state.phase,
      box: { x: round(box.x), y: round(box.y), width: round(box.width), height: round(box.height) },
      transform: style.transform,
      opacity: Number(style.opacity),
    });
    if (state.deadline !== null && elapsed >= state.deadline) {
      state.done = true;
      return;
    }
    if (elapsed >= abortAfterMs) {
      state.truncated = true;
      return;
    }
    requestAnimationFrame(frame);
  };
  window.__interactionRecording = state;
  requestAnimationFrame(frame);
}

async function targetCentre(page, selector) {
  return page.evaluate((css) => {
    const box = document.querySelector(css).getBoundingClientRect();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  }, selector);
}

// How long the gesture is meant to take, known before it runs so the 5 s cap can be enforced
// against the input rather than discovered halfway through it.
function plannedInputMs(input) {
  if (input.kind === "pointer-sweep") return input.durationMs;
  if (input.kind === "wheel") return input.steps * input.intervalMs;
  return CLICK_HOLD_MS;
}

// 60 intermediate positions per planned second for the pointer. Keep every native move: skipping
// to the elapsed-time position after a delayed browser round trip creates an artificial jump.
// Pace each step after the previous move actually finishes, so a delayed driver cannot burst
// through overdue positions. A slow driver may take longer, as the wheel already does, and the
// recorder retains that real input duration and its safety bound.
async function driveInput(page, probe) {
  const input = probe.input;
  if (input.kind === "pointer-sweep") {
    const moveTo = (ratio) => page.mouse.move(input.from[0] + (input.to[0] - input.from[0]) * ratio, input.from[1] + (input.to[1] - input.from[1]) * ratio);
    const steps = Math.ceil(input.durationMs / STEP_MS);
    await moveTo(0);
    for (let step = 1; step <= steps; step += 1) {
      await sleep(input.durationMs / steps);
      await moveTo(step / steps);
    }
    return;
  }
  if (input.kind === "wheel") {
    // A wheel event goes to whatever is under the cursor, so park it on the target first.
    const centre = await targetCentre(page, probe.target);
    await page.mouse.move(centre.x, centre.y);
    for (let step = 0; step < input.steps; step += 1) {
      await page.mouse.wheel({ deltaY: input.deltaY / input.steps });
      await sleep(input.intervalMs);
    }
    return;
  }
  // A real press: pointerdown/mousedown, a human-length hold, then the release that makes a click.
  await page.mouse.move(input.at[0], input.at[1]);
  await page.mouse.down();
  await sleep(CLICK_HOLD_MS);
  await page.mouse.up();
}

// Runs in the real page. Resolve one component node per declaration; an unrelated or absent
// node is not the boolean false or missing attribute a caller may have expected.
function observeJourney(wrapperSelector, assertions) {
  const wrappers = document.querySelectorAll(wrapperSelector);
  if (wrappers.length !== 1) return { wrapperFound: false, observations: [] };
  const wrapper = wrappers[0];
  function reachable(element) {
    const origin = [window.scrollX, window.scrollY];
    const ancestors = [];
    for (let node = element.parentElement; node; node = node.parentElement) {
      ancestors.push([node, node.scrollLeft, node.scrollTop]);
    }
    try {
      element.scrollIntoView({ behavior: "instant", block: "center", inline: "center" });
      const { left, top, width, height } = element.getBoundingClientRect();
      const hit = document.elementFromPoint(left + width / 2, top + height / 2);
      return element.contains(hit);
    } finally {
      for (const [node, left, top] of ancestors) {
        if (node.scrollLeft !== left || node.scrollTop !== top) node.scrollTo({ left, top, behavior: "instant" });
      }
      if (window.scrollX !== origin[0] || window.scrollY !== origin[1]) {
        window.scrollTo({ left: origin[0], top: origin[1], behavior: "instant" });
      }
    }
  }
  const observations = assertions.map(assertion => {
    const matches = document.querySelectorAll(assertion.selector);
    const element = matches.length === 1 && wrapper.contains(matches[0]) ? matches[0] : null;
    const identity = { selector: assertion.selector, kind: assertion.kind, ...(assertion.kind === "attribute" ? { name: assertion.name } : {}) };
    if (!element) return { ...identity, found: false, actual: null };
    let actual;
    if (assertion.kind === "text") actual = (element.textContent || "").trim();
    else if (assertion.kind === "attribute") actual = element.getAttribute(assertion.name);
    else if (assertion.kind === "focused") actual = document.activeElement === element;
    else {
      actual = [...element.getClientRects()].some(box => box.width > 0 && box.height > 0);
      for (let current = element; actual && current; current = current.parentElement) {
        const style = getComputedStyle(current);
        if (style.display === "none" || ["hidden", "collapse"].includes(style.visibility) || Number(style.opacity) === 0) actual = false;
      }
      if (actual && assertion.kind === "reachable") actual = reachable(element);
    }
    return { ...identity, found: true, actual };
  });
  return { wrapperFound: true, observations };
}

async function recordJourney(page, probe, recordedRequests, mark, assertLocalTarget) {
  const steps = [];
  for (const step of probe.steps) {
    assertLocalTarget();
    if (step.input && step.input.kind !== "key") {
      const { kind, selector, value } = step.input;
      const error = await page.evaluate((wrapperSelector, selector, kind, value) => {
        const wrappers = document.querySelectorAll(wrapperSelector), elements = document.querySelectorAll(selector);
        const element = elements[0];
        if (wrappers.length !== 1 || elements.length !== 1 || !wrappers[0].contains(element)) {
          return `must name one element inside ${wrapperSelector}`;
        }
        if (kind !== "select") return null;
        if (!(element instanceof HTMLSelectElement)) return "must name a <select> element";
        const options = [...element.options].filter(option => !option.matches(":disabled"));
        const chosen = options.find(option => option.value === value);
        if (!chosen || element.matches(":disabled")) {
          const available = element.matches(":disabled") ? [] : options.map(option => option.value);
          return `cannot select ${JSON.stringify(value)}; available values: ${JSON.stringify(available)}`;
        }
        element.selectedIndex = chosen.index;
        element.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
        element.dispatchEvent(new Event("change", { bubbles: true }));
        return null;
      }, probe.target, selector, kind, value);
      assertLocalTarget();
      if (error) fail(SCOPE, `probe "${probe.id}" step "${step.id}": ${kind} selector ${selector} ${error}`);
      if (step.input.kind === "click") await page.click(step.input.selector);
      else if (kind === "type") {
        await page.focus(step.input.selector);
        assertLocalTarget();
        await page.keyboard.type(step.input.text);
      }
    } else if (step.input?.kind === "key") await page.keyboard.press(step.input.key);
    assertLocalTarget();
    const startedAt = Date.now();
    await sleep(step.timeoutMs);
    // A timer may fire a millisecond before the wall clock agrees; the window is measured on the wall clock.
    while (Date.now() - startedAt < step.timeoutMs) await sleep(1);
    assertLocalTarget();
    const observed = await page.evaluate(observeJourney, probe.target, step.assertions);
    assertLocalTarget();
    if (!observed.wrapperFound) fail(SCOPE, `probe "${probe.id}" step "${step.id}": stable wrapper ${probe.target} is missing or ambiguous`);
    steps.push({ id: step.id, elapsedMs: Date.now() - startedAt, observations: observed.observations });
  }
  return { id: probe.id, steps, requests: recordedRequests.slice(mark) };
}

// Runs in the page before an audit: the measurement waits for the page's fonts and for two
// frames, so layout, font swaps and first-frame style changes have landed.
async function settleForAudit() {
  await document.fonts.ready;
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}

// The long-content stress pass on the loaded page: lengthen its text, let layout and fonts settle,
// measure it again with the same audit (given the reduce snapshot of this viewport), classify the clipped text as reachable truncation or not,
// and check that the page did not revert the rewrite.
async function recordStress(page, options, stressing, reducedMotion, assertLocalTarget) {
  const applied = await page.evaluate(applyStress, stressing);
  assertLocalTarget();
  if (applied.contractErrors.length || applied.changed === 0) return { applied };
  await page.evaluate(settleForAudit);
  const result = await page.evaluate(auditPage, options, auditPass("audit", { reducedMotion }));
  assertLocalTarget();
  const truncation = result.contractErrors?.length ? [] : await page.evaluate(classifyClipping, clippedItems(result));
  assertLocalTarget();
  // Last, so a re-render anywhere between the rewrite and the classification is caught.
  const { reverted } = await page.evaluate(checkStressHeld);
  return { applied, result, truncation, reverted };
}

// The view pass (interaction/views.cjs): open every tab and scroll region and measure each stop.
function readViews(page, probe, options, assertLocalTarget) {
  return recordViews(page, viewOptions(probe), {
    measure: (tiles) => page.evaluate(auditPage, options, auditPass("view", { tiles })),
    assertLocalTarget,
  });
}

// The view pass on the load the audit just read, or null when it needs a load of its own: the page
// has something to open or scroll, or a declaration made the audit drive the page.
async function recordRestingView(page, probe, options, assertLocalTarget) {
  if (DRIVING_DECLARATIONS.some((key) => options.declare[key].length)) return null;
  const single = await hasSingleView(page, viewOptions(probe));
  assertLocalTarget();
  return single ? readViews(page, probe, options, assertLocalTarget) : null;
}

// The view pass on a fresh load, because the passes before it left focus, forced states or
// rewritten text behind.
async function recordOpenedViews(page, probe, options, url, timeoutMs, assertLocalTarget) {
  await page.goto(url, { waitUntil: "networkidle0", timeout: timeoutMs });
  assertLocalTarget();
  await page.evaluate(settleForAudit);
  await sleep(REDUCED_MOTION_SETTLE_MS);
  return readViews(page, probe, options, assertLocalTarget);
}

// The cold-load layout-shift pass: a fresh navigation with the cache off, an observer installed before
// any page script, and every image, font, media and fetch request held `holdMs` before it is
// answered (a local page is read from disk, so network throttling would not slow it). The page
// settles for `settleMs` after the load, then the buffered entries are read. Interception, cache
// setting and observer are all undone, so the next load is the one the other passes measure.
async function recordLayoutShift(page, url, shifting, timeoutMs, assertLocalTarget) {
  const held = { count: 0 };
  const hold = (request) => {
    if (request.isInterceptResolutionHandled()) return;
    if (!HELD_TYPES.includes(request.resourceType()) || shifting.holdMs === 0) { request.continue(); return; }
    held.count += 1;
    setTimeout(() => { if (!request.isInterceptResolutionHandled()) request.continue().catch(() => {}); }, shifting.holdMs);
  };
  const observer = await page.evaluateOnNewDocument(observeLayoutShifts);
  await page.setCacheEnabled(false);
  await page.setRequestInterception(true);
  page.on("request", hold);
  try {
    await page.goto(url, { waitUntil: "networkidle0", timeout: timeoutMs });
    assertLocalTarget();
    await page.evaluate(() => document.fonts.ready);
    await sleep(shifting.settleMs);
    const recorded = await page.evaluate(collectLayoutShifts);
    assertLocalTarget();
    // The observer is installed in every frame the page loads, so a same-origin frame keeps its own
    // buffer: read each readable one and name its selectors by frame. A frame that cannot be read is
    // already counted by the main frame's collector as cross-origin content, which stays blind.
    const frames = page.frames().filter((frame) => frame !== page.mainFrame());
    for (const [index, frame] of frames.entries()) {
      let framed = null;
      try { framed = await frame.evaluate(collectLayoutShifts); } catch { framed = null; }
      if (!framed?.installed) continue;
      for (const entry of framed.entries) recorded.entries.push({ ...entry, sources: entry.sources.map((source) => ({ ...source, selector: `iframe ${index + 1}: ${source.selector}` })) });
      recorded.unsupported ||= framed.unsupported;
    }
    return { ...recorded, settleMs: shifting.settleMs, holdMs: shifting.holdMs, held: held.count };
  } finally {
    page.off("request", hold);
    await page.setRequestInterception(false).catch(() => {});
    await page.setCacheEnabled(true).catch(() => {});
    if (observer?.identifier) await page.removeScriptToEvaluateOnNewDocument(observer.identifier).catch(() => {});
  }
}

// Runs in the page between state passes: every finite animation or transition the forced state
// started jumps to its end, so a state is measured as it rests rather than halfway there.
async function finishTransitions() {
  for (const animation of document.getAnimations()) {
    if (animation.effect?.getComputedTiming().endTime === Infinity) continue;
    try { animation.finish(); } catch { /* an animation that cannot finish keeps running; the state is still measured */ }
  }
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}

// :hover and :focus-visible forced on controls through the DevTools protocol (a real
// pointer or Tab reaches one element at a time), after the resting styles were read. Each state is
// cleared before the next, and the sum of the state checks is the row's audit.state-contrast.
async function recordStates(page, options, assertLocalTarget) {
  const session = await page.createCDPSession();
  try {
    await session.send("DOM.enable");
    await session.send("CSS.enable");
    const { root } = await session.send("DOM.getDocument", { depth: 0 });
    const rest = await page.evaluate(auditPage, options, auditPass("rest"));
    assertLocalTarget();
    // Forcing a blocked control can change the open dialog through :has() even when
    // the control itself is excluded from measurements. Reuse the active controls.
    const selector = rest.modal ? Object.keys(rest.controls).join(",") : CONTROL_SELECTOR;
    const { nodeIds } = selector ? await session.send("DOM.querySelectorAll", { nodeId: root.nodeId, selector }) : { nodeIds: [] };
    const force = (classes) => Promise.all(nodeIds.map((nodeId) => session.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: [...classes] })));
    const parts = [];
    for (const [state, classes] of Object.entries(STATE_PSEUDO_CLASSES)) {
      await force(classes);
      await page.evaluate(finishTransitions);
      parts.push(await page.evaluate(auditPage, options, auditPass("state", { state, rest: { controls: rest.controls, texts: rest.texts } })));
      assertLocalTarget();
      await force([]);
      await page.evaluate(finishTransitions);
    }
    return combineStateChecks(parts);
  } finally {
    await session.detach().catch(() => {});
  }
}

// Per declared viewport at device scale 1: a load with prefers-reduced-motion: reduce, then a fresh
// load without the preference for the full audit (which compares the two) and the state passes.
// Both loads are read REDUCED_MOTION_SETTLE_MS after the fonts and two frames. Each viewport keeps the requests of both its loads, and
// the probe's whole log also holds what the page requested while the document viewport was
// restored for the probes that follow; the audit fails any the gate cannot hash with the
// verifier's external-request finding.
async function recordAudit(page, probe, url, recordedRequests, timeoutMs, assertLocalTarget, restore) {
  const mark = recordedRequests.length;
  const options = auditOptions(probe);
  const stressing = stressOptions(probe);
  const shifting = layoutShiftOptions(probe);
  const checking = formErrorOptions(probe);
  const viewports = [];
  try {
    for (const viewport of probe.viewports) {
      const viewportMark = recordedRequests.length;
      await page.setViewport({ width: viewport.width, height: viewport.height, deviceScaleFactor: 1 });
      await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
      await page.goto(url, { waitUntil: "networkidle0", timeout: timeoutMs });
      assertLocalTarget();
      await page.evaluate(settleForAudit);
      await sleep(REDUCED_MOTION_SETTLE_MS);
      assertLocalTarget();
      const reduced = await page.evaluate(auditPage, options, auditPass("reduced-motion"));
      assertLocalTarget();
      await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "no-preference" }]);
      await page.goto(url, { waitUntil: "networkidle0", timeout: timeoutMs });
      assertLocalTarget();
      await page.evaluate(settleForAudit);
      // The same moment as the reduce reading, so script timers (a preloader, a toast, a rotator)
      // stand at the same point in both and only the preference differs.
      await sleep(REDUCED_MOTION_SETTLE_MS);
      assertLocalTarget();
      // The state-announced check reads the accessibility tree from the page through a protocol reader.
      const axReader = options.declare.announce.length ? await bindAxReader(page) : null;
      let result;
      try {
        result = await page.evaluate(auditPage, options, auditPass("audit", { reducedMotion: reduced.contractErrors.length ? null : { hidden: reduced.hidden, moving: reduced.moving, animations: reduced.animations } }));
      } finally {
        await axReader?.close();
      }
      assertLocalTarget();
      // Before the state passes, which leave the page changed.
      const restingView = result.contractErrors.length ? null : await recordRestingView(page, probe, options, assertLocalTarget);
      if (!result.contractErrors.length) result.checks["audit.state-contrast"] = await recordStates(page, options, assertLocalTarget);
      if (!result.contractErrors.length && options.declare.keyboard) result.checks["audit.keyboard-walk"] = await recordKeyboardWalk(page, options.declare.keyboard, assertLocalTarget);
      if (!result.contractErrors.length && options.declare.a11yTree) Object.assign(result.checks, await recordA11yTree(page, options.declare.a11yTree, assertLocalTarget));
      // The stress pass runs last on this load: it rewrites the page's text in place, and the next
      // viewport starts from a fresh navigation.
      const reducedMotion = reduced.contractErrors.length ? null : { hidden: reduced.hidden, moving: reduced.moving, animations: reduced.animations };
      const stress = stressing && !result.contractErrors?.length ? await recordStress(page, options, stressing, reducedMotion, assertLocalTarget) : null;
      const views = result.contractErrors?.length ? null : restingView ?? await recordOpenedViews(page, probe, options, url, timeoutMs, assertLocalTarget);
      // The layout-shift pass loads the page again, so it runs after everything that reads the loaded one.
      const layoutShift = shifting && !result.contractErrors?.length ? await recordLayoutShift(page, url, shifting, timeoutMs, assertLocalTarget) : null;
      const formErrors = checking && !result.contractErrors?.length ? await recordFormErrors(page, url, checking, timeoutMs, assertLocalTarget) : null;
      viewports.push({ viewport: { width: viewport.width, height: viewport.height }, result, ...(stress ? { stress } : {}), ...(views ? { views } : {}), ...(layoutShift ? { layoutShift } : {}), ...(formErrors ? { formErrors } : {}), requests: recordedRequests.slice(viewportMark) });
    }
  } finally {
    await page.emulateMediaFeatures();
    await page.setViewport(restore);
  }
  return { id: probe.id, kind: "audit", viewports, requests: recordedRequests.slice(mark) };
}

// A labelled contact sheet of one pass, drawn in a separate page of the same browser so the
// probed page keeps its scroll state. The frames are the "settled" screenshots of each point.
async function writeScrollSheet(browser, frames, labels, viewport, file) {
  const cellWidth = viewport.width >= 1000 ? 360 : 180;
  const cellHeight = Math.round((cellWidth * viewport.height) / viewport.width);
  const columns = viewport.width >= 1000 ? 4 : 7;
  const rows = Math.ceil(frames.length / columns);
  const sheet = await browser.newPage();
  try {
    await sheet.setViewport({ width: columns * cellWidth, height: rows * (cellHeight + 20), deviceScaleFactor: 1 });
    const figures = frames.map((frame, index) => `<figure><img src="data:image/png;base64,${frame.toString("base64")}"><figcaption>${labels[index]}</figcaption></figure>`).join("");
    await sheet.setContent(`<!doctype html><style>body{margin:0;background:#666;display:grid;grid-template-columns:repeat(${columns},${cellWidth}px);font:12px/20px system-ui,sans-serif;color:#fff}figure{margin:0}img{display:block;width:${cellWidth}px;height:${cellHeight}px;outline:1px solid #666}figcaption{padding-left:6px;background:#111}</style>${figures}`, { waitUntil: "load" });
    await sheet.evaluate(() => Promise.all([...document.images].map((image) => image.decode().catch(() => {}))));
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await sheet.screenshot({ path: file, type: "jpeg", quality: 78, fullPage: true });
  } finally {
    await sheet.close();
  }
}

// One scroll pass: a fresh load at this viewport with prefers-reduced-motion set, then for every
// planned point an instant scroll, the settle wait, the scene state and a screenshot, the rest
// window, and how much the scene still moved (its elements, and its visible pixels).
async function recordScrollPass(page, browser, probe, url, viewport, passName, timeoutMs, framesDir, assertLocalTarget, pageErrors) {
  await page.setViewport({ width: viewport.width, height: viewport.height, deviceScaleFactor: 1, isMobile: viewport.mobile, hasTouch: viewport.mobile });
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: passName === "reduced" ? "reduce" : "no-preference" }]);
  await page.goto(url, { waitUntil: "networkidle0", timeout: timeoutMs });
  assertLocalTarget();
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  const settleMs = passSettleMs(probe, passName);
  await sleep(settleMs);
  const geometry = await page.evaluate(scrollSceneGeometry, probe.target, probe.ignore);
  const at = `probe "${probe.id}" at ${viewport.width}x${viewport.height} (${passName})`;
  if (!geometry.found) fail(SCOPE, `${at}: no element matches ${probe.target} on ${url}${pageErrors.length ? ` (page errors: ${pageErrors.slice(0, 3).join(" | ")})` : ""}. Fix: point "target" at the scroll scene's section, rendered by load; a target the scene's script creates (a GSAP .pin-spacer) is missing when that script did not run`);
  if (geometry.invalidIgnore) fail(SCOPE, `${at}: ignore selector ${JSON.stringify(geometry.invalidIgnore)} is not a valid CSS selector. Fix: correct it in the probe, then rerun`);
  if (!(geometry.maxScroll > 0)) fail(SCOPE, `${at}: the target is not inside a scrollable area (${geometry.scroller} cannot scroll at this viewport). Fix: point "target" at a scene inside the page's scrolling content, or make the page or the scene's container scroll`);
  if (!(geometry.height > 0)) fail(SCOPE, `${at}: ${probe.target} has no height. Fix: target the scene's section itself, which spans the scroll distance the scene plays over`);
  const plan = planScrollPoints(geometry, geometry.viewportHeight, probe.points);
  const points = [];
  const frames = [];
  for (const planned of plan.points) {
    await page.evaluate(scrollSceneTo, planned.plannedY);
    await sleep(settleMs);
    assertLocalTarget();
    const state = await page.evaluate(scrollSceneState, probe.target, probe.ignore);
    if (!state.found) fail(SCOPE, `${at}: ${probe.target} disappeared at ${planned.label}. Fix: probe an element that stays in the page while it scrolls`);
    const settled = Buffer.from(await page.screenshot({ type: "png", captureBeyondViewport: false }));
    await sleep(probe.restWindowMs);
    const rest = await page.evaluate(scrollSceneRest, probe.target);
    if (!rest.found) fail(SCOPE, `${at}: ${probe.target} disappeared during the rest window at ${planned.label}. Fix: probe an element that stays in the page while it scrolls`);
    const later = Buffer.from(await page.screenshot({ type: "png", captureBeyondViewport: false }));
    const first = decodePng(settled, "scroll frame");
    const second = decodePng(later, "scroll frame");
    const masks = state.masks.map((rect) => toImageRect(rect, state.frame, first));
    const mediaRects = state.media.map((rect) => toImageRect(rect, state.frame, first));
    points.push({
      label: planned.label,
      progress: planned.progress,
      plannedY: planned.plannedY,
      scrollY: state.scrollY,
      state: state.hash,
      media: settledMedia(mediaFingerprints(first, mediaRects), mediaFingerprints(second, mediaRects)),
      elements: state.elements,
      rest: { structural: rest.structural, shiftPx: rest.shiftPx, opacity: rest.opacity, pixelShare: Math.round(changedPixelShare(first, second, toImageRect(state.visible, state.frame, first), masks) * 10000) / 10000 },
    });
    frames.push(settled);
  }
  const entry = { viewport: { width: viewport.width, height: viewport.height, mobile: viewport.mobile }, pass: passName, range: plan.range, scroller: geometry.scroller, points };
  if (framesDir) {
    const name = `${String(probe.id).replace(/[^A-Za-z0-9._-]+/g, "-")}-${viewport.width}x${viewport.height}-${passName}.jpg`;
    await writeScrollSheet(browser, frames, plan.points.map((point) => `${probe.id} ${point.label}`), viewport, path.join(framesDir, name));
    entry.sheet = name;
  }
  return entry;
}

async function recordScroll(page, browser, probe, url, recordedRequests, timeoutMs, assertLocalTarget, restore, framesDir, pageErrors) {
  const mark = recordedRequests.length;
  const passes = [];
  try {
    for (const viewport of probe.viewports) {
      for (const passName of PASSES) passes.push(await recordScrollPass(page, browser, probe, url, viewport, passName, timeoutMs, framesDir, assertLocalTarget, pageErrors));
    }
  } finally {
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "no-preference" }]);
    await page.setViewport(restore);
  }
  return { id: probe.id, kind: "scroll", passes, pageErrors: pageErrors.slice(0, 10), requests: recordedRequests.slice(mark) };
}

async function recordProbe(page, probe, url, recordedRequests, timeoutMs, viewport, browser, framesDir) {
  const mark = recordedRequests.length;
  const pageErrors = [];
  const onError = (error) => pageErrors.push(error.message);
  const assertLocalTarget = () => {
    if (!url.startsWith("file:")) return;
    const actualUrl = page.url();
    if (!actualUrl.startsWith("file:") || path.relative(fs.realpathSync(fileURLToPath(url)), fs.realpathSync(fileURLToPath(actualUrl))) !== "") {
      fail(SCOPE, `probe "${probe.id}": actual local page ${actualUrl} differs from the requested target ${url}. Fix: remove the redirect or bind the probe to the page that is actually measured`, { code: "INTERACTION_TARGET_MISMATCH" });
    }
  };
  page.on("pageerror", onError);
  try {
    if (probe.kind === "audit") return await recordAudit(page, probe, url, recordedRequests, timeoutMs, assertLocalTarget, viewport);
    if (probe.kind === "scroll") return await recordScroll(page, browser, probe, url, recordedRequests, timeoutMs, assertLocalTarget, viewport, framesDir, pageErrors);
    // A reload per probe is the reset: fresh DOM, fresh listeners, and its own load requests.
    await page.goto(url, { waitUntil: "networkidle0", timeout: timeoutMs });
    assertLocalTarget();
    const present = await page.evaluate((css) => Boolean(document.querySelector(css)), probe.target);
    if (!present) fail(SCOPE, `probe "${probe.id}": no element matches ${probe.target} on ${url}. Fix: point "target" at a selector the page has rendered by load, or probe a wrapper that is always present`);
    if (probe.steps) return await recordJourney(page, probe, recordedRequests, mark, assertLocalTarget);

    // Normalization has one owner (validateProbeFile); a missing field here is a caller bug.
    const settleWithinMs = probe.expect && typeof probe.expect.settleWithinMs === "number" ? probe.expect.settleWithinMs : null;
    if (settleWithinMs === null) fail(SCOPE, `probe "${probe.id}": expect.settleWithinMs is missing. Fix: pass the document returned by validateProbeFile, which fills the probe defaults in`);
    // No cap on the recording itself: design.md caps the settle window, and validateProbeFile
    // already limits settleWithinMs. Truncating a long but legal probe would hand the evaluator a
    // moving box as if it were the resting one. The safety bound below only catches a dead page.
    const inputMs = plannedInputMs(probe.input);
    const abortAfterMs = PRE_INPUT_MS + inputMs + settleWithinMs + SAFETY_MS;

    await page.evaluate(installRecorder, probe.target, abortAfterMs);
    await sleep(PRE_INPUT_MS);
    await page.evaluate(() => { window.__interactionRecording.phase = "input"; });
    await driveInput(page, probe);
    // The deadline is stamped on the page's own frame clock at the instant the input ends, and the
    // recorder stops on the first frame at or after it: the last sample is always at or beyond
    // inputEnd + settleWithinMs, whatever the frame jitter is.
    await page.evaluate((settleMs) => {
      const state = window.__interactionRecording;
      state.phase = "post";
      state.deadline = (state.start === null ? 0 : performance.now() - state.start) + settleMs;
    }, settleWithinMs);
    // Polled on a timer, not on frames: a page that stopped animating would never poll on rAF.
    await page.waitForFunction(() => {
      const state = window.__interactionRecording;
      return state.done || state.truncated || state.lost;
    }, { polling: 100, timeout: abortAfterMs + SAFETY_MS }).catch(() => {});
    const state = await page.evaluate(() => {
      const recording = window.__interactionRecording;
      return { samples: recording.samples, lost: recording.lost, done: recording.done };
    });
    if (state.lost) fail(SCOPE, `probe "${probe.id}": ${probe.target} disappeared from ${url} while the input was running. Fix: probe an element that survives the interaction, such as the wrapper the page re-renders into`);
    // A short recording is never read as "it settled": the page stopped animating before the
    // deadline, so the measurement is missing rather than clean.
    if (!state.done) fail(SCOPE, `probe "${probe.id}": the recording was truncated after ${state.samples.length} frame(s) — ${url} stopped producing animation frames before ${inputMs + settleWithinMs}ms of input and settle had elapsed${pageErrors.length ? ` (page errors: ${pageErrors.join(" | ")})` : ""}. Fix: check the page loads and animates without a script error, or lower expect.settleWithinMs to the time the motion actually takes`);
    assertLocalTarget();
    return { id: probe.id, samples: state.samples, requests: recordedRequests.slice(mark) };
  } finally {
    page.off("pageerror", onError);
  }
}

// The form-error pass (interaction/form-errors.cjs). Each field gets a fresh load, so an autofocused
// field or an error left by another field cannot hide a move. Typing is real key input, so the page's
// own handlers run. Browser dialogs the page opens (alert, leave-page warnings) are closed as they come.
async function recordFormErrors(page, url, checking, timeoutMs, assertLocalTarget) {
  const closeDialog = (dialog) => { (dialog.type() === "beforeunload" ? dialog.accept() : dialog.dismiss()).catch(() => {}); };
  page.on("dialog", closeDialog);
  const guard = await page.evaluateOnNewDocument(`(${formErrorStep})("guard")`);
  // A page may navigate by itself when a field changes; what was asked of the old page has no answer.
  const ask = (...step) => page.evaluate(formErrorStep, ...step).catch((error) => {
    if (/context was destroyed|cannot find context|detached|navigat/i.test(error.message)) return null;
    throw error;
  });
  // Entrance and scroll-reveal motion is over when the button keeps its place for a few readings.
  const settled = async (index) => {
    await sleep(checking.settleMs);
    let place = await ask("place", index);
    for (let still = 0, left = 40; place && still < 3 && left > 0; left -= 1) {
      await sleep(50);
      const next = await ask("place", index);
      still = next && Math.hypot(next.x - place.x, next.y - place.y) < 0.5 ? still + 1 : 0;
      place = next;
    }
    return place;
  };
  const load = async () => {
    await page.goto(url, { waitUntil: "networkidle0", timeout: timeoutMs });
    assertLocalTarget();
    await page.evaluate(() => document.fonts.ready);
    return (await ask("list")) || [];
  };
  try {
    const fields = await load();
    for (const [index, field] of fields.entries()) {
      // A page that remembers the last visit can list other fields now; never report one as another.
      const listed = index ? (await load())[index] : field;
      if (listed?.like !== field.like) {
        field.moves = TRIES.map(() => null);
        continue;
      }
      // Delayed entrance motion has started by the time every finite animation is done.
      await ask("motion");
      field.moves = [];
      for (const [n] of TRIES.entries()) {
        const entered = await ask("enter", index);
        if (entered && n === 1) await page.keyboard.type("a");
        await ask("motion");
        const place = entered ? await settled(index) : null;
        const before = place && (await ask("held", index)) ? place : null;
        await ask("leave", index);
        const after = await settled(index);
        assertLocalTarget();
        field.moves.push(before && after ? Math.hypot(after.x - before.x, after.y - before.y) : null);
      }
    }
    return { fields: fields.map(({ selector, submit, moves }) => ({ selector, submit, moves })), settleMs: checking.settleMs };
  } finally {
    if (guard?.identifier) await page.removeScriptToEvaluateOnNewDocument(guard.identifier).catch(() => {});
    // Leave the page while the handler is still here to answer its leave-page warning.
    await page.goto("about:blank").catch(() => {});
    page.off("dialog", closeDialog);
  }
}

// Audit probes of a local file cannot affect each other, so each gets a browser of its own (focus,
// storage and frames are not shared) and several run at once. A page behind a server shares that
// server's state, and journeys and scroll probes keep the one page they always had.
function auditsRunApart(doc, url) {
  return url.startsWith("file:") && doc.probes.length > 1 && doc.probes.every((probe) => probe.kind === "audit");
}

// These measure against the clock (frame steps, open deadlines, load shifts), so they run alone.
function measuresTime(probe) {
  const { overlays, transitions, stateRooms } = auditOptions(probe).declare;
  return Boolean(layoutShiftOptions(probe) || formErrorOptions(probe) || overlays.length || transitions.length || stateRooms.length);
}

// At most half the cores get a browser, so a small machine still renders each page on time.
// Results come back in probe order. After a failure no further probe starts, and of the failures
// the one of the earliest probe is reported.
async function runApart(probes, record) {
  const results = new Array(probes.length);
  const failures = [];
  const runAll = async (queue, workers) => {
    await Promise.all(Array.from({ length: Math.min(workers, queue.length) }, async () => {
      while (queue.length && !failures.length) {
        const index = queue.shift();
        try { results[index] = await record(probes[index]); } catch (error) { failures.push({ index, error }); }
      }
    }));
  };
  const indexes = probes.map((_, index) => index);
  await runAll(indexes.filter((index) => !measuresTime(probes[index])), Math.max(1, Math.min(AUDIT_CONCURRENCY, Math.floor(os.availableParallelism() / 2))));
  await runAll(indexes.filter((index) => measuresTime(probes[index])), 1);
  if (failures.length) throw failures.sort((a, b) => a.index - b.index)[0].error;
  return results;
}

async function captureInteraction(probeFile, options = {}) {
  const doc = options.doc;
  if (!doc || typeof doc !== "object" || !Array.isArray(doc.probes) || !doc.probes.length) fail(SCOPE, "options.doc must be the probe document returned by validateProbeFile. Fix: validate the file first, then pass it as options.doc");
  if (typeof doc.url !== "string" || !doc.url) fail(SCOPE, "options.doc.url is missing. Fix: pass the document returned by validateProbeFile instead of a hand-built object");
  if (!doc.viewport || typeof doc.viewport.width !== "number" || typeof doc.viewport.height !== "number") fail(SCOPE, "options.doc.viewport is missing. Fix: pass the document returned by validateProbeFile, which fills the viewport default in");
  if (!probeFile) fail(SCOPE, "probe file path is required. Fix: pass the path of the interaction.json the document came from, so a relative url resolves");
  const file = path.resolve(probeFile);
  const url = resolvePageUrl(file, doc.url);
  const pageOrigin = originOf(url);
  const puppeteer = interactionPuppeteer(path.dirname(file), options.puppeteerModule);
  // Throttling would stretch animation frames to hundreds of milliseconds and make every settle
  // window a lie, so the flags that background a headless renderer are all off.
  const executablePath = resolveBrowser(options.chrome);
  const viewport = { width: doc.viewport.width, height: doc.viewport.height, deviceScaleFactor: 1 };
  const record = async (docProbes) => {
    const browser = await puppeteer.launch({
      executablePath,
      headless: true,
      args: ["--allow-file-access-from-files", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows"],
    });
    try {
      const page = await browser.newPage();
      await page.setViewport(viewport);
      await page.bringToFront();
      const requests = [];
      // Listening before the first navigation is what makes the load requests observable at all.
      // Only the non-network schemes are dropped: a favicon from another origin is exactly the
      // remote runtime resource the gate downstream exists to catch.
      page.on("request", (request) => { if (isNetworkUrl(request.url())) requests.push(request.url()); });
      const probes = [];
      for (const probe of docProbes) probes.push(await recordProbe(page, probe, url, requests, options.timeoutMs || 30000, viewport, browser, options.framesDir ? path.resolve(options.framesDir) : null));
      // Every request of the run, in order: the gate binds the local files the page loaded. A probe's
      // log runs from its start to its return, and the next probe starts before another request event
      // can arrive (no await in between), so the probe logs cover this one. The snapshot keeps out
      // requests made while the browser closes, which no probe saw.
      return { schema: CAPTURE_SCHEMA, browser: await browserIdentity(browser, executablePath), url: url.startsWith("file:") ? page.url() : url, pageOrigin, probes, requests: requests.slice() };
    } finally {
      await browser.close();
    }
  };
  if (!auditsRunApart(doc, url)) return record(doc.probes);
  const captures = await runApart(doc.probes, (probe) => record([probe]));
  return { ...captures[0], probes: captures.flatMap((capture) => capture.probes), requests: captures.flatMap((capture) => capture.requests) };
}

function exploreInteraction(file, options = {}) {
  return require("./interaction/explore.cjs").explore(file, options, { interactionPuppeteer, resolveBrowser, recordJourney });
}

module.exports = { captureInteraction, exploreInteraction, resolvePageUrl };
