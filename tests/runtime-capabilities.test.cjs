"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { LEVELS, load, resolve } = require("../skill/scripts/effect-runtime.cjs");

const references = path.resolve(__dirname, "../skill/references");
const readJson = (name) => JSON.parse(fs.readFileSync(path.join(references, name), "utf8"));
const registry = new Set(readJson("adapter-registry.json").adapters.map((adapter) => adapter.id));
const data = load();
const { matrix } = data;
const effects = Object.keys(matrix.effects);
const runtimes = matrix.runtimes.map((runtime) => runtime.adapter);

test("motion primitives name runtimes only by adapter-registry id and keep the DOM adapters assessed", () => {
  const vocabulary = new Set(["supported", "degraded", "unsupported"]);
  for (const primitive of readJson("motion-primitives.json").primitives) {
    for (const [adapter, level] of Object.entries(primitive.runtimeCapabilities)) {
      assert.ok(registry.has(adapter), `${primitive.id}: ${adapter} is not in adapter-registry.json`);
      assert.ok(vocabulary.has(level), `${primitive.id}: ${adapter} is ${level}`);
    }
    for (const adapter of ["dom-css-waapi", "animejs", "gsap"]) assert.ok(primitive.runtimeCapabilities[adapter], `${primitive.id} lost ${adapter}`);
  }
});

test("a runtime claims an effect once, and every built-in or composed claim cites a source", () => {
  for (const runtime of matrix.runtimes) {
    const both = runtime.native.filter((id) => runtime.composed.includes(id));
    assert.deepEqual(both, [], `${runtime.adapter} claims ${both.join(", ")} twice`);
    for (const list of ["native", "composed"]) assert.equal(new Set(runtime[list]).size, runtime[list].length, `${runtime.adapter} repeats a ${list} effect`);
    if (runtime.native.length + runtime.composed.length && runtime.adapter !== "blender2dkits") assert.ok(runtime.sources.length > 0, `${runtime.adapter} cites no source`);
    for (const source of runtime.sources) assert.match(source, /^https:\/\//, `${runtime.adapter}: ${source}`);
  }
});

test("bake is exactly what no claim and no programmable stage reaches", () => {
  for (const runtime of matrix.runtimes) {
    const claimed = new Set([...runtime.native, ...runtime.composed]);
    for (const id of effects) {
      const reachable = claimed.has(id) || matrix.effects[id].needs.every((need) => runtime.program.includes(need));
      assert.equal(resolve(id, runtime.adapter, data) === "bake", !reachable, `${id} on ${runtime.adapter}`);
    }
  }
});

test("a stack is never worse than its best member, and adding a member never makes it worse", () => {
  const rank = (level) => LEVELS.indexOf(level);
  for (const left of runtimes) {
    for (const right of runtimes) {
      for (const id of effects) {
        const stacked = rank(resolve(id, `${left}+${right}`, data));
        assert.equal(stacked, Math.min(rank(resolve(id, left, data)), rank(resolve(id, right, data))), `${id} on ${left}+${right}`);
        assert.equal(stacked, rank(resolve(id, `${right}+${left}`, data)), `${id}: stacking order matters for ${left}, ${right}`);
      }
    }
  }
});

test("verified cells: ThorVG layer effects and mattes, Velato through a sink, Rive GPU Canvas, pixi-filters, Canvas 2D and CanvasKit", () => {
  const cells = [
    ["duotone", "lottie-thorvg", "native"], ["gradient_map", "lottie-thorvg", "native"], ["linear_wipe", "lottie-thorvg", "composed"],
    ["motion_blur", "lottie-thorvg", "bake"], ["twirl", "lottie-thorvg", "bake"],
    ["blur", "velato", "bake"], ["blur", "velato+wgpu", "shader"],
    ["glow", "rive-runtime", "native"], ["chromatic_aberration", "rive-runtime", "shader"], ["pixel_sort", "rive-runtime", "bake"], ["pixel_sort", "rive-runtime+wgpu", "shader"],
    ["glow", "pixijs-v8", "shader"], ["glow", "pixijs-v8+pixi-filters", "native"], ["light_rays", "pixijs-v8+pixi-filters", "native"], ["curves", "pixijs-v8+pixi-filters", "composed"],
    ["blur", "canvas-2d", "native"], ["chromatic_aberration", "canvas-2d", "bake"],
    ["displace", "canvaskit", "native"], ["chromatic_aberration", "canvaskit", "shader"], ["pixel_sort", "canvaskit", "bake"],
    ["chromatic_aberration", "vello", "bake"], ["chromatic_aberration", "vello+wgpu", "shader"],
  ];
  assert.deepEqual(cells.filter(([id, runtime, level]) => resolve(id, runtime, data) !== level), []);
});
