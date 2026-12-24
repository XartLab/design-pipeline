#!/usr/bin/env node
"use strict";

// Web evidence adapter over vercel-labs/agent-browser (Apache-2.0): one isolated session
// supplies every artifact of the v1 evidence receipt. The executable and the
// browser come only from the host's explicit options, never from ambient discovery: inside the
// bounded adapter environment agent-browser finds no browser on its own (measured 2026-10-06).

const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");
const { execFile, spawnSync } = require("node:child_process");

const ARTIFACTS = {
  screenshot: "page.png",
  trace: "trace.json.gz",
  dom: "page.html",
  console: "console.json",
  network: "network.json",
  accessibility: "accessibility.json",
  performance: "performance.json",
};
const IDLE_TIMEOUT = "2m";

function tool() {
  const bin = process.env.DESIGN_PIPELINE_AGENT_BROWSER;
  if (!bin || !path.isAbsolute(bin)) throw new Error("DESIGN_PIPELINE_AGENT_BROWSER must be an explicit absolute path");
  // Windows npm shims (.cmd) need a shell, which would also route the capture URL through it.
  if (/\.(cmd|bat|ps1)$/i.test(bin)) throw new Error("DESIGN_PIPELINE_AGENT_BROWSER must not be a shell shim; pass node_modules/agent-browser/bin/agent-browser.js or the native executable");
  // The npm wrapper (bin/agent-browser.js) picks the native binary for this platform.
  return /\.[cm]?js$/i.test(bin) ? { command: process.execPath, prefix: [bin] } : { command: bin, prefix: [] };
}

function run(args, input) {
  const { command, prefix } = tool();
  const child = spawnSync(command, [...prefix, ...args], { input, encoding: "utf8", env: process.env, windowsHide: true, maxBuffer: 64 << 20 });
  if (child.error) throw child.error;
  return child;
}

function version() {
  const child = run(["--version"]);
  const match = /(\d+\.\d+\.\d+\S*)/.exec(child.stdout || "");
  if (child.status !== 0 || !match) throw new Error(`agent-browser --version failed: ${(child.stderr || child.stdout || "").trim()}`);
  return match[1];
}

function withoutLifecycle(result) {
  const { lifecycle, ...rest } = result || {};
  return rest;
}

async function batch(launch, commands) {
  // Keep the CDP connection responsive while agent-browser loads frames and workers.
  const { command, prefix } = tool();
  const child = await new Promise((resolve, reject) => {
    const proc = execFile(command, [...prefix, ...launch, "batch", "--json"], { windowsHide: true, maxBuffer: 64 << 20 },
      (error, stdout, stderr) => {
        if (error && typeof error.code !== "number") reject(error);
        else resolve({ status: error?.code ?? 0, stdout, stderr });
      });
    proc.stdin.on("error", reject);
    proc.stdin.end(JSON.stringify(commands));
  });
  let results;
  try { results = JSON.parse(child.stdout); } catch { throw new Error(`agent-browser batch returned no JSON (exit ${child.status}): ${(child.stderr || "").trim()}`); }
  if (!Array.isArray(results)) throw new Error("agent-browser batch output must be an array");
  return results;
}

// Consume Chrome's stream directly. The native trace stop command otherwise
// parses and re-serializes the entire recording before acknowledging the request.
async function streamTrace(playwright, endpoint, destination, actions, measureVitals) {
  const url = new URL(endpoint);
  if (url.protocol !== "ws:" || !["127.0.0.1", "[::1]"].includes(url.hostname)) throw new Error("expected a local agent-browser CDP endpoint");
  const browser = await playwright.chromium.connectOverCDP(endpoint);
  try {
    const [context] = browser.contexts();
    const cdp = await context.newCDPSession(context.pages()[0]);
    await cdp.send("Tracing.start", {
      // The DevTools performance timeline, including loading, interaction, frames,
      // JavaScript and paint. An unrestricted Chrome trace also records background
      // scheduler activity across processes, even on a blank page.
      traceConfig: {
        recordMode: "recordUntilFull",
        includedCategories: [
          "devtools.timeline", "disabled-by-default-devtools.timeline", "disabled-by-default-devtools.timeline.frame",
          "blink.user_timing", "blink.console", "v8.execute", "loading", "navigation", "latencyInfo", "rail",
        ],
        excludedCategories: ["*"],
      },
      transferMode: "ReturnAsStream",
    });
    const results = await actions();
    const complete = new Promise((resolve) => cdp.once("Tracing.tracingComplete", resolve));
    await cdp.send("Tracing.end");
    // Vitals reloads the page. Trace the captured navigation once, then collect
    // the separate reload measurement while Chrome drains the first recording.
    // Both operations own this session. Do not close it underneath a pending
    // vitals request when Chrome reports a lost or interrupted recording.
    const [vitals, trace] = await Promise.allSettled([measureVitals(), saveTrace(cdp, complete, destination)]);
    if (trace.status === "rejected") throw trace.reason;
    if (vitals.status === "rejected") throw vitals.reason;
    return [...results, ...vitals.value];
  } finally {
    await browser.close();
  }
}

async function saveTrace(cdp, complete, destination) {
  const { stream, dataLossOccurred } = await complete;
  if (!stream || dataLossOccurred) throw new Error("Chrome reported an incomplete trace");
  const check = (text) => {
    const data = JSON.parse(text);
    if (!Array.isArray(data.traceEvents) || !data.traceEvents.length) throw new Error("Chrome returned no trace events");
  };
  async function* chunks() {
    // Chrome writes one event per line. Check complete batches and the final envelope
    // (including metadata) without inflating the gzip or retaining the whole timeline.
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let pending = "";
    for (;;) {
      const part = await cdp.send("IO.read", { handle: stream });
      if (part.data) {
        const bytes = Buffer.from(part.data, part.base64Encoded ? "base64" : "utf8");
        pending += decoder.decode(bytes, { stream: true });
        const boundary = pending.lastIndexOf("},\n{");
        if (boundary >= 0) {
          check(pending.slice(0, boundary + 1) + "]}");
          pending = '{"traceEvents":[' + pending.slice(boundary + 3);
        }
        yield bytes;
      }
      if (part.eof) break;
    }
    check(pending + decoder.decode());
  }
  try {
    const { pipeline } = require("node:stream/promises");
    await pipeline(chunks(), zlib.createGzip({ level: zlib.constants.Z_BEST_SPEED }), fs.createWriteStream(destination, { flags: "wx" }));
  } finally {
    await cdp.send("IO.close", { handle: stream });
  }
}

async function capture(request, session, chrome, state) {
  const stage = request.outputRoot;
  const modulePath = process.env.DESIGN_PIPELINE_PLAYWRIGHT_MODULE;
  const rawTrace = path.join(stage, "trace.json");
  const setup = [
    ["blank", ["open", "about:blank"]],
    ["viewport", ["set", "viewport", String(request.viewport.width), String(request.viewport.height)]],
  ];
  const steps = [
    ["navigate", ["open", request.url]],
    ["ready", request.readySelector ? ["wait", request.readySelector] : ["wait", "--load", "networkidle"]],
    ["screenshot", ["screenshot", path.join(stage, ARTIFACTS.screenshot), "--full"]],
    ["dom", ["eval", "document.documentElement.outerHTML"]],
    ["console", ["console"]],
    ["errors", ["errors"]],
    ["network", ["network", "requests"]],
    ["a11y", ["a11y"]],
  ];
  const vitals = ["vitals", ["vitals"]];
  // The host kills the adapter on timeout before `close` can run; the idle timeout then shuts the
  // orphaned daemon and its browser down instead of the default one hour.
  const reuse = ["--session", session, "--idle-timeout", IDLE_TIMEOUT, ...(chrome ? ["--executable-path", chrome] : [])];
  const launch = [...reuse, ...(state ? ["--state", state] : [])];
  const commands = (list) => list.map(([, command]) => command);
  let results;
  if (modulePath) {
    const initial = await batch(launch, [...commands(setup), ["get", "cdp-url"]]);
    const endpoint = initial.pop();
    if (!endpoint?.success || !endpoint.result?.cdpUrl) throw new Error("agent-browser did not provide its CDP endpoint");
    const captured = await streamTrace(require(modulePath), endpoint.result.cdpUrl, path.join(stage, ARTIFACTS.trace),
      () => batch(reuse, commands(steps)), () => batch(reuse, [vitals[1]]));
    steps.unshift(...setup);
    steps.push(vitals);
    results = [...initial, ...captured];
  } else {
    steps.unshift(...setup, ["traceStart", ["trace", "start"]]);
    steps.push(vitals, ["traceStop", ["trace", "stop", rawTrace]]);
    results = await batch(launch, commands(steps));
  }

  // Batch results come back in command order; a missing or unsuccessful entry is a failed step.
  const outcome = new Map(steps.map(([id, command], index) => {
    const entry = results[index];
    const ok = Boolean(entry && entry.success === true && Array.isArray(entry.command) && entry.command[0] === command[0]);
    return [id, ok ? withoutLifecycle(entry.result) : null];
  }));
  const failed = steps.filter(([id]) => outcome.get(id) === null).map(([, command]) => command.slice(0, 2).join(" "));
  const write = (key, content) => fs.writeFileSync(path.join(stage, ARTIFACTS[key]), content);
  const artifacts = Object.fromEntries(Object.keys(ARTIFACTS).map((key) => [key, null]));

  if (outcome.get("screenshot") && fs.existsSync(path.join(stage, ARTIFACTS.screenshot))) artifacts.screenshot = ARTIFACTS.screenshot;

  const dom = outcome.get("dom");
  if (dom && typeof dom.result === "string") {
    write("dom", dom.result);
    artifacts.dom = ARTIFACTS.dom;
  }

  const consoleResult = outcome.get("console");
  const errorsResult = outcome.get("errors");
  if (consoleResult && errorsResult) {
    const messages = (consoleResult.messages || []).map(({ type, text }) => ({ type, text }));
    const pageErrors = (errorsResult.errors || []).map(({ text }) => ({ type: "pageerror", text }));
    write("console", JSON.stringify([...messages, ...pageErrors], null, 2));
    artifacts.console = ARTIFACTS.console;
  }

  const network = outcome.get("network");
  if (network) {
    const requests = (network.requests || []).map(({ method, url, status, resourceType, mimeType }) => ({ method, url, status, resourceType, mimeType }));
    write("network", JSON.stringify(requests, null, 2));
    artifacts.network = ARTIFACTS.network;
  }

  const a11y = outcome.get("a11y");
  if (a11y) {
    const { axeVersion, counts, violations, incomplete } = a11y;
    write("accessibility", JSON.stringify({ axeVersion, counts, violations, incomplete }, null, 2));
    artifacts.accessibility = ARTIFACTS.accessibility;
  }

  const performance = outcome.get("vitals");
  if (performance) {
    write("performance", JSON.stringify(performance, null, 2));
    artifacts.performance = ARTIFACTS.performance;
  }

  if (modulePath) {
    artifacts.trace = ARTIFACTS.trace;
  } else if (outcome.get("traceStop") && fs.existsSync(rawTrace)) {
    write("trace", zlib.gzipSync(fs.readFileSync(rawTrace)));
    artifacts.trace = ARTIFACTS.trace;
  }
  if (fs.existsSync(rawTrace)) fs.rmSync(rawTrace);
  return { artifacts, failed };
}

async function main() {
  const request = JSON.parse(fs.readFileSync(0, "utf8"));
  const chrome = process.env.DESIGN_PIPELINE_CHROME || null;
  if (chrome && !path.isAbsolute(chrome)) throw new Error("DESIGN_PIPELINE_CHROME must be an absolute path");
  // Saved cookies and localStorage, loaded when the session starts. The host passes a private copy it
  // read once, so the hash taken here is of the bytes the browser loads. The receipt names the file and
  // that hash; the contents (possibly session cookies) are never copied into the evidence.
  const state = process.env.DESIGN_PIPELINE_AGENT_BROWSER_STATE || null;
  if (state && !path.isAbsolute(state)) throw new Error("DESIGN_PIPELINE_AGENT_BROWSER_STATE must be an absolute path");
  const stateNote = state ? `state preloaded from ${path.basename(state)} (sha256 ${crypto.createHash("sha256").update(fs.readFileSync(state)).digest("hex")})` : null;
  const toolVersion = version();
  const session = `dp-${process.pid}-${crypto.randomBytes(4).toString("hex")}`;
  let outcome;
  let closed = false;
  try {
    outcome = await capture(request, session, chrome, state);
  } finally {
    closed = run(["--session", session, "--idle-timeout", IDLE_TIMEOUT, "close"]).status === 0;
  }
  const { artifacts, failed } = outcome;
  // A failed close does not change what was captured, so it does not make the receipt partial; the
  // probe message names it, and the session's idle timeout still shuts the browser down.
  const notes = [
    failed.length ? `agent-browser commands failed: ${failed.join(", ")}` : "agent-browser capture completed",
    request.readySelector ? `ready selector: ${request.readySelector}` : "wait: networkidle",
    ...(process.env.DESIGN_PIPELINE_PLAYWRIGHT_MODULE ? ["Chrome DevTools performance timeline streamed over CDP"] : []),
    ...(stateNote ? [stateNote] : []),
    ...(closed ? [] : [`close failed; the session shuts down after the ${IDLE_TIMEOUT} idle timeout`]),
  ];
  const hashes = {};
  for (const [key, name] of Object.entries(artifacts)) {
    if (name) hashes[key] = crypto.createHash("sha256").update(fs.readFileSync(path.join(request.outputRoot, name))).digest("hex");
  }
  // A failed navigation or idle wait means the artifacts may show the wrong page.
  const complete = failed.length === 0 && Object.values(artifacts).every(Boolean);
  process.stdout.write(JSON.stringify({
    schema: "design-pipeline.evidence-receipt.v1",
    id: `web-${Date.now()}`,
    status: complete ? "complete" : "partial",
    adapter: {
      id: "agent-browser",
      version: toolVersion,
      availability: "available",
      probe: { ok: true, message: notes.join("; ") },
    },
    target: { url: request.url, viewport: request.viewport },
    capturedAt: new Date().toISOString(),
    artifacts,
    hashes,
    redaction: artifacts.network
      ? { status: "applied", notes: ["network.json keeps method, url, status, resourceType and mimeType; request and response headers are removed"] }
      : { status: "not-required", notes: [] },
  }));
}

main().catch((error) => {
  process.stderr.write(error.stack || error.message);
  process.exitCode = 1;
});
