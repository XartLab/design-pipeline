"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { SLOTS } = require("../scripts/import-blender2dkits.cjs");
const { lockedSource } = require("./helpers/locked-source.cjs");

const references = path.join(__dirname, "..", "skill", "references");
const read = (name) => fs.readFileSync(path.join(references, name), "utf8");
const editorial = JSON.parse(read("editorial-motion.json"));
const kits = JSON.parse(read("visual-kits.json"));
const effectIds = new Set(JSON.parse(read("effect-catalog.json")).effects.map((effect) => effect.id));

test("the editorial library is the locked import and every primitive has a scene-contract slot", () => {
  const locked = lockedSource("blender-2d-kits-beta");
  assert.equal(editorial.source.revision, locked.revision);
  assert.ok(locked.documents.includes("skill/references/visual-library.md"));
  assert.match(read("visual-library.md"), new RegExp(`reviewedRevision: ${locked.revision}`));
  const { library } = editorial;
  assert.equal(Object.keys(library.methods).length, 12);
  assert.equal(Object.keys(library.primitives).length, 22);
  for (const [id, primitive] of Object.entries(library.primitives)) {
    assert.ok(["source", "effects", "drivers", "structure"].includes(primitive.slot), id);
    assert.equal(primitive.slot, SLOTS[id]);
  }
});

test("method steps call known primitives and bind only to earlier steps", () => {
  const { library } = editorial;
  for (const [id, method] of Object.entries(library.methods)) {
    const seen = new Set();
    for (const step of method.steps) {
      assert.ok(library.primitives[step.op], `${id}.${step.id}: ${step.op}`);
      for (const source of Object.values(step.bind ?? {})) assert.ok(seen.has(source), `${id}.${step.id} binds ${source} before it exists`);
      assert.ok(!seen.has(step.id), `${id}: duplicate step ${step.id}`);
      seen.add(step.id);
    }
  }
});

test("the film study points at the library and its cues at known methods", () => {
  const [study] = editorial.studies;
  assert.equal(study.library, editorial.library.id);
  assert.equal(study.source.fps, 30);
  assert.equal(study.cues.length, 17);
  for (const cue of study.cues) {
    assert.ok(editorial.library.methods[cue.method], cue.id);
    assert.ok(cue.frames[0] < cue.frames[1] && cue.frames[1] <= study.source.frames, cue.id);
  }
  for (const sample of study.measurements) assert.ok(sample.unit && (sample.samples || sample.model), `${sample.cue}.${sample.step}`);
});

test("kits carry measured laws as numbers and only catalog effects", () => {
  assert.deepEqual(kits.kits.map((kit) => kit.id), ["analytical_grid", "chromatic_studio", "industrial_slice", "inspection_boxes", "reion"]);
  for (const kit of kits.kits) {
    assert.ok(kit.layerOrder.length >= 3, kit.id);
    assert.ok(kit.palette.rule.length > 0, kit.id);
    for (const id of kit.effects) assert.ok(effectIds.has(id), `${kit.id}: ${id}`);
    for (const law of kit.laws) {
      if (!("metric" in law)) continue;
      assert.equal(typeof law.min, "number", `${kit.id}.${law.id}`);
      if ("max" in law) assert.ok(law.max >= law.min, `${kit.id}.${law.id}`);
      assert.ok(law.unit, `${kit.id}.${law.id}`);
    }
  }
  const chromatic = kits.kits.find((kit) => kit.id === "chromatic_studio");
  assert.deepEqual(chromatic.laws.find((law) => law.id === "spectrum-axis"), {
    id: "spectrum-axis", statement: chromatic.laws.find((law) => law.id === "spectrum-axis").statement,
    metric: "spectrum_height_pct", min: 20, max: 24, unit: "percent",
  });
});

test("the guide lists every method, the medium table and the measurement recipe", () => {
  const guide = read("visual-library.md");
  for (const id of Object.keys(editorial.library.methods)) assert.ok(guide.includes(`| \`${id}\` |`), id);
  for (const phrase of ["Choose the medium per layer", "3D glass with refraction", "0.2126 R + 0.7152 G + 0.0722 B", "not adopted"]) {
    assert.ok(guide.includes(phrase), phrase);
  }
});
