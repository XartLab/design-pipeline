"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const test = require("node:test");
const { parseParams } = require("../scripts/import-blender2dkits.cjs");
const { LEVELS, load, plan, resolve } = require("../skill/scripts/effect-runtime.cjs");
const { lockedSource } = require("./helpers/locked-source.cjs");

const repoRoot = path.resolve(__dirname, "..");
const data = load();
const { catalog, matrix } = data;
const ids = catalog.effects.map((effect) => effect.id);

test("the catalog is the locked blender2dkits import", () => {
  const locked = lockedSource("blender-2d-kits-beta");
  assert.equal(locked.kind, "adapted-reference");
  assert.equal(catalog.source.revision, locked.revision);
  assert.equal(catalog.effects.length, 77);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(catalog.source.excluded, ["adjustment_in", "adjustment_mix"]);
  assert.equal(catalog.translations.length, 242);
  for (const effect of catalog.effects) {
    assert.ok(["pixel", "composite", "bake"].includes(effect.stage), effect.id);
    assert.ok(effect.summary.length > 0, effect.id);
  }
  const guide = fs.readFileSync(path.join(repoRoot, "skill", "references", "effect-catalog.md"), "utf8");
  assert.match(guide, new RegExp(`reviewedRevision: ${locked.revision}`));
});

test("translations link only to catalog effects and cover all three tools", () => {
  const known = new Set(ids);
  for (const row of catalog.translations) {
    assert.ok(["ae", "fusion", "resolve"].includes(row.source), row.name);
    assert.ok(["kit", "native", "custom"].includes(row.route), row.name);
    for (const id of row.effects) assert.ok(known.has(id), `${row.name} -> ${id}`);
  }
  const glow = catalog.translations.find((row) => row.source === "ae" && row.name === "Glow");
  assert.ok(glow.aliases.includes("发光"));
});

test("every catalog effect is classified and every native claim names a catalog effect", () => {
  assert.deepEqual(Object.keys(matrix.effects).sort(), [...ids].sort());
  const needs = new Set(Object.keys(matrix.needs));
  for (const [id, effect] of Object.entries(matrix.effects)) {
    assert.ok(effect.needs.length > 0, id);
    for (const need of effect.needs) assert.ok(needs.has(need), `${id}: ${need}`);
  }
  const registry = JSON.parse(fs.readFileSync(path.join(repoRoot, "skill", "references", "adapter-registry.json"), "utf8"));
  const adapters = new Set(registry.adapters.map((adapter) => adapter.id));
  const seen = new Set();
  for (const runtime of matrix.runtimes) {
    assert.ok(adapters.has(runtime.adapter), `${runtime.adapter} is not in adapter-registry.json`);
    assert.ok(!seen.has(runtime.adapter), `duplicate ${runtime.adapter}`);
    seen.add(runtime.adapter);
    assert.deepEqual(Object.keys(runtime).sort(), ["adapter", "composed", "native", "notes", "program", "sources"], `${runtime.adapter} carries facts the registry owns`);
    for (const id of [...runtime.native, ...runtime.composed]) assert.ok(ids.includes(id), `${runtime.adapter}: ${id}`);
    for (const need of runtime.program) assert.ok(needs.has(need), `${runtime.adapter}: ${need}`);
    if (runtime.native.length && runtime.adapter !== "blender2dkits") assert.ok(runtime.sources.length > 0, `${runtime.adapter} cites no source`);
  }
});

test("resolution follows native, composed, shader, bake", () => {
  assert.equal(resolve("blur", "dom-css-waapi", data), "native");
  assert.equal(resolve("linear_wipe", "dom-css-waapi", data), "composed");
  assert.equal(resolve("glow", "rive-runtime", data), "native");
  assert.equal(resolve("duotone", "lottie-thorvg", data), "native");
  assert.equal(resolve("chromatic_aberration", "vello", data), "bake");
  assert.equal(resolve("pixel_sort", "webgl2-glsl", data), "bake");
  assert.equal(resolve("pixel_sort", "webgpu-wgsl", data), "shader");
  assert.equal(resolve("chromatic_aberration", "rive-runtime+wgpu", data), "shader");
  assert.equal(resolve("glow", "rive-runtime+wgpu", data), "native");
  assert.throws(() => resolve("glow", "flash", data), /unknown runtime/);
  assert.throws(() => resolve("sparkle", "dom-css-waapi", data), /unknown effect/);
});

test("every effect resolves on every runtime, and the offline toolkit has all of them", () => {
  const rows = plan(ids, matrix.runtimes.map((runtime) => runtime.adapter), data);
  for (const row of rows) {
    assert.equal(LEVELS.reduce((sum, level) => sum + row.counts[level], 0), ids.length, row.runtime);
  }
  assert.equal(rows.find((row) => row.runtime === "blender2dkits").counts.native, ids.length);
  assert.equal(rows.find((row) => row.runtime === "webgpu-wgsl").counts.bake, 0);
});

test("the CLI resolves a stack and rejects an unknown option", () => {
  const cli = path.join(repoRoot, "skill", "scripts", "effect-runtime.cjs");
  const ok = spawnSync(process.execPath, [cli, "--effects", "glow,blur", "--runtimes", "rive-runtime+wgpu", "--json"], { encoding: "utf8" });
  assert.equal(ok.status, 0, ok.stderr);
  assert.deepEqual(JSON.parse(ok.stdout).rows[0].cells, { glow: "native", blur: "shader" });
  const bad = spawnSync(process.execPath, [cli, "--colour"], { encoding: "utf8" });
  assert.equal(bad.status, 1);
});

test("the importer reads nested parameter defaults", () => {
  assert.deepEqual(parseParams("blur=0 [0.0,None], color=[0.0, 0.0, 0.0, 1.0], mode=0 [0,3]"), [
    { name: "blur", default: "0", range: [0, null] },
    { name: "color", default: "[0.0, 0.0, 0.0, 1.0]" },
    { name: "mode", default: "0", range: [0, 3] },
  ]);
});

test("the layer scene contract holds the four slots, units and readback, under MIT by the owner", () => {
  const contract = fs.readFileSync(path.join(repoRoot, "skill", "references", "layer-scene-contract.md"), "utf8");
  for (const phrase of ["| Source |", "| Effects |", "| Drivers |", "| Structure |", "origin at the top left", "hard cut", "**describe**", "**diff**", "**to-script**"]) {
    assert.ok(contract.includes(phrase), phrase);
  }
  const notices = fs.readFileSync(path.join(repoRoot, "THIRD_PARTY_NOTICES.md"), "utf8");
  assert.match(notices, /agreed on 2026-12-11 that the imported rows and the adapted contract/);
  const required = JSON.parse(fs.readFileSync(path.join(repoRoot, "skill", "references", "package-resources.json"), "utf8")).required;
  assert.ok(required.includes("references/layer-scene-contract.md"));
});
