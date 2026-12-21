#!/usr/bin/env node
"use strict";

// Runs a Rive scene on a fixed timestep with the low-level runtime (@rive-app/canvas-advanced, its
// WebAssembly, no browser), reads what the runtime exposes and judges it with rive-core.cjs.
// Usage: node capture-rive.cjs --probe <probe.json> [--rive-module <dir of @rive-app/canvas-advanced>]

const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { fail, isObject, jsonResult } = require("../../scripts/contract-utils.cjs");
const core = require("./rive-core.cjs");

const SCOPE = "rive capture";
const FITS = ["fill", "contain", "cover", "fitWidth", "fitHeight", "none", "scaleDown"];
const ALIGNMENTS = ["topLeft", "topCenter", "topRight", "centerLeft", "center", "centerRight", "bottomLeft", "bottomCenter", "bottomRight"];
const PROBE_KEYS = ["file", "artboard", "stateMachine", "canvas", "fit", "alignment", "fps", "targets", "thresholds", "transitions"];
const TRANSITION_KEYS = ["id", "input", "to", "back", "nodes", "durations", "maxMs"];
const SETTLE_FRAMES = 10;
const MAX_MS = 5000;
const MAX_GRID = 2048;

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 2) {
    const [k, v] = [argv[i], argv[i + 1]];
    if (!v || v.startsWith("--")) fail(SCOPE, `${k} requires a value`);
    if (k === "--probe") out.probe = v;
    else if (k === "--rive-module") out.module = v;
    else fail(SCOPE, `unknown option ${k}`);
  }
  if (!out.probe) fail(SCOPE, "--probe <probe.json> is required");
  return out;
}

function readProbe(file) {
  let probe;
  try { probe = JSON.parse(fs.readFileSync(file, "utf8")); } catch (e) { fail(SCOPE, `cannot read probe ${file}: ${e.message}`); }
  if (!isObject(probe)) fail(SCOPE, "the probe must be an object");
  const extra = Object.keys(probe).filter((k) => !PROBE_KEYS.includes(k));
  if (extra.length) fail(SCOPE, `unsupported probe keys: ${extra.join(", ")}; allowed: ${PROBE_KEYS.join(", ")}`);
  if (typeof probe.file !== "string") fail(SCOPE, "probe.file (the .riv path, relative to the probe) is required");
  const c = probe.canvas;
  if (!isObject(c) || !(c.width > 0) || !(c.height > 0)) fail(SCOPE, "probe.canvas { width, height } in CSS px is required");
  if (probe.fit !== undefined && !FITS.includes(probe.fit)) fail(SCOPE, `probe.fit must be one of ${FITS.join(", ")}`);
  if (probe.alignment !== undefined && !ALIGNMENTS.includes(probe.alignment)) fail(SCOPE, `probe.alignment must be one of ${ALIGNMENTS.join(", ")}`);
  const positive = (v) => Number.isFinite(v) && v > 0;
  if (probe.fps !== undefined && !positive(probe.fps)) fail(SCOPE, `probe.fps must be a positive number of frames a second, got ${JSON.stringify(probe.fps)}; omit it for 60`);
  if (isObject(probe.targets) && probe.targets.step !== undefined && !positive(probe.targets.step)) fail(SCOPE, `probe.targets.step must be a positive number of artboard units, got ${JSON.stringify(probe.targets.step)}; omit it for half a CSS px`);
  for (const [i, t] of (probe.transitions || []).entries()) {
    if (!isObject(t) || typeof t.input !== "string" || t.to === undefined || t.back === undefined) fail(SCOPE, `transitions[${i}] needs input, to and back`);
    const bad = Object.keys(t).filter((k) => !TRANSITION_KEYS.includes(k));
    if (bad.length) fail(SCOPE, `transitions[${i}] has unsupported keys: ${bad.join(", ")}`);
    if (!Array.isArray(t.nodes) || !t.nodes.length) fail(SCOPE, `transitions[${i}].nodes must list at least one node`);
  }
  return { ...probe, file: path.resolve(path.dirname(file), probe.file) };
}

function resolveRuntime(explicit) {
  const dirs = explicit ? [path.resolve(explicit)] : [];
  if (!explicit) {
    for (const base of [process.cwd(), __dirname]) {
      try { dirs.push(path.dirname(require.resolve("@rive-app/canvas-advanced/package.json", { paths: [base] }))); } catch { /* next base */ }
    }
  }
  for (const dir of dirs) {
    const mjs = path.join(dir, "canvas_advanced.mjs"), wasm = path.join(dir, "rive.wasm");
    if (fs.existsSync(mjs) && fs.existsSync(wasm)) return { dir, mjs, wasm, version: JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8")).version };
  }
  return fail(SCOPE, "@rive-app/canvas-advanced not found. Fix: npm i -D @rive-app/canvas-advanced in the project, or pass --rive-module <its directory>", { code: "TOOL_MISSING" });
}

const plain = (m) => ({ xx: m.xx, xy: m.xy, yx: m.yx, yy: m.yy, tx: m.tx, ty: m.ty });

async function measure(opts) {
  const probe = readProbe(opts.probe);
  if (!fs.existsSync(probe.file)) fail(SCOPE, `scene not found: ${probe.file}`);
  const runtime = resolveRuntime(opts.module);
  const rive = await (await import(pathToFileURL(runtime.mjs).href)).default({ wasmBinary: fs.readFileSync(runtime.wasm) });
  const file = await rive.load(new Uint8Array(fs.readFileSync(probe.file)));
  const fps = probe.fps || 60, dt = 1 / fps, frameMs = 1000 / fps;

  const artboardOf = () => {
    const ab = probe.artboard ? file.artboardByName(probe.artboard) : file.defaultArtboard();
    if (!ab) fail(SCOPE, `artboard not found: ${probe.artboard}`);
    return ab;
  };
  const machineOf = (ab) => {
    const def = probe.stateMachine ? ab.stateMachineByName(probe.stateMachine) : ab.stateMachineCount() ? ab.stateMachineByIndex(0) : null;
    if (!def) fail(SCOPE, probe.stateMachine ? `state machine not found: ${probe.stateMachine}` : "the artboard has no state machine");
    return { def, sm: new rive.StateMachineInstance(def, ab) };
  };

  const ab0 = artboardOf();
  const bounds = ab0.bounds;
  const frame = { minX: 0, minY: 0, maxX: probe.canvas.width, maxY: probe.canvas.height };
  const view = plain(rive.computeAlignment(rive.Fit[probe.fit || "contain"], rive.Alignment[probe.alignment || "center"], frame, bounds));
  const scale = Math.hypot(view.xx, view.xy);
  const { def, sm: sm0 } = machineOf(ab0);

  const inputOf = (sm, name) => {
    for (let i = 0; i < sm.inputCount(); i++) {
      const x = sm.input(i);
      if (x.name === name) return x.type === rive.SMIInput.number ? { kind: "number", h: x.asNumber() } : x.type === rive.SMIInput.bool ? { kind: "boolean", h: x.asBool() } : { kind: "trigger", h: x.asTrigger() };
    }
    return fail(SCOPE, `state machine input not found: ${name}`);
  };
  const scene = {
    runtime: { package: "@rive-app/canvas-advanced", version: runtime.version },
    artboard: { name: ab0.name, bounds: { ...bounds } },
    artboards: Array.from({ length: file.artboardCount() }, (_, i) => file.artboardByIndex(i).name),
    stateMachine: def.name,
    inputs: Array.from({ length: sm0.inputCount() }, (_, i) => { const n = sm0.input(i).name; const x = inputOf(sm0, n); return { name: n, kind: x.kind, ...(x.kind === "trigger" ? {} : { value: x.h.value }) }; }),
    animations: Array.from({ length: ab0.animationCount() }, (_, i) => { const a = ab0.animationByIndex(i); return { name: a.name, durationS: a.duration / a.fps, fps: a.fps, loop: ["oneShot", "loop", "pingPong"][a.loopValue] }; }),
    layout: { canvas: probe.canvas, fit: probe.fit || "contain", alignment: probe.alignment || "center", matrix: view },
    listeners: rive.hasListeners(sm0),
  };

  // Settle: advance until the machine stops or a cap, so looping idles do not stall.
  const settle = (sm, ab) => { const states = []; for (let k = 0; k < 2 * fps; k++) { const going = sm.advanceAndApply(k ? dt : 0); collect(sm, states, 0); if (!going && k) break; } ab.advance(0); return states; };
  const collect = (sm, out, t) => { for (let k = 0; k < sm.stateChangedCount(); k++) out.push({ ms: Math.round(t), state: sm.stateChangedNameByIndex(k) }); };
  scene.initialStates = settle(sm0, ab0).map((s) => s.state);

  // Hit areas: the runtime answers whether a pressable listener lies under an artboard point.
  let targets = { status: "not-declared" };
  if (probe.targets !== false) {
    const w = bounds.maxX - bounds.minX, h = bounds.maxY - bounds.minY;
    const step = Math.max(probe.targets?.step || 0.5 / scale, Math.max(w, h) / MAX_GRID);
    const cols = Math.ceil(w / step), rows = Math.ceil(h / step);
    const grid = new Uint8Array(cols * rows);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) grid[r * cols + c] = sm0.listensToButtonAt(bounds.minX + (c + 0.5) * step, bounds.minY + (r + 0.5) * step, 0) ? 1 : 0;
    const list = core.regions(grid, cols, rows).map((reg, i) => {
      const art = core.regionRect(reg, { x: bounds.minX, y: bounds.minY }, step);
      const rect = core.mapRect(view, art);
      return { id: `hit-${i + 1}`, artboardRect: art, rect: Object.fromEntries(Object.entries(rect).map(([k, v]) => [k, Math.round(v * 100) / 100])) };
    });
    targets = { ...core.checkTargets(list, probe.thresholds, step * scale), areas: list };
  }

  const setInput = (x, v) => { if (x.kind === "trigger") x.h.fire(); else x.h.value = v; };
  const run = (t, reverseAt) => {
    const ab = artboardOf(), { sm } = machineOf(ab);
    settle(sm, ab);
    const nodes = t.nodes.map((n) => { const name = typeof n === "string" ? n : n.name; const node = ab.node(name); if (!node) fail(SCOPE, `node not found: ${name}`); return { node, box: n.box }; });
    const sample = () => nodes.map(({ node, box }) => core.nodeSample(plain(node.worldTransform()), view, box));
    const input = inputOf(sm, t.input);
    const frames = [sample()], states = [];
    const limit = Math.round(((t.maxMs || MAX_MS) / 1000) * fps);
    setInput(input, t.to);
    let still = 0, reversed = reverseAt === null, backAt = null, stopAt = null, movedSince = false;
    for (let k = 1; k <= limit; k++) {
      if (!reversed && reverseAt(frames)) { setInput(input, t.back); reversed = true; backAt = k; still = 0; movedSince = false; }
      sm.advanceAndApply(dt);
      collect(sm, states, k * frameMs);
      frames.push(sample());
      const moved = core.lastMove(frames.slice(-2)) === 1;
      still = moved ? 0 : still + 1;
      movedSince ||= moved;
      if (reversed && movedSince && still >= SETTLE_FRAMES) { stopAt = k; break; }
    }
    return { frames, states, backAt, stopAt };
  };

  const transitions = (probe.transitions || []).map((t, ti) => {
    const id = t.id || `${t.input}:${JSON.stringify(t.to)}`;
    // Uninterrupted: forward until still, then the reverse input until still.
    let fullEnd = null;
    const full = run(t, (frames) => {
      const last = core.lastMove(frames);
      if (last > 0 && frames.length - 1 - last >= SETTLE_FRAMES) { fullEnd = last; return true; }
      return false;
    });
    if (fullEnd === null) return { id, status: "unmeasured", reason: `the sampled nodes ${core.lastMove(full.frames) < 0 ? "do not move" : "do not come to rest"} within ${t.maxMs || MAX_MS}ms after ${t.input} = ${JSON.stringify(t.to)}`, states: full.states };
    const durationMs = fullEnd * frameMs;
    const forward = full.frames.slice(0, fullEnd + 1);
    const exit = full.frames.slice(full.backAt);
    const fullRun = [...forward, ...exit];
    const cut = run(t, core.halfway(forward));
    const nodes = t.nodes.map((n, i) => ({ node: typeof n === "string" ? n : n.name, ...core.checkInterrupt({ full: fullRun, fullEnd, cut: cut.frames, reverseAt: cut.backAt, frameMs }, i) }));
    const interrupt = { status: core.status(nodes.filter((n) => n.status !== "one-way" && n.status !== "static")), reversedAtMs: Math.round(cut.backAt * frameMs), nodes };
    const duration = core.checkDuration(durationMs, t.durations, frameMs);
    return { id, index: ti, durationMs: Math.round(durationMs * 100) / 100, states: full.states, interrupt, duration, status: core.status([interrupt, duration]) };
  });

  return { scene, targets, transitions, status: core.status([targets, ...transitions]) };
}

if (require.main === module) {
  (async () => {
    try {
      process.stdout.write(`${JSON.stringify(jsonResult(true, await measure(parseArgs(process.argv.slice(2)))))}\n`);
    } catch (error) {
      process.stderr.write(`${error.message}\n`);
      process.exitCode = 1;
    }
  })();
}

module.exports = { measure };
