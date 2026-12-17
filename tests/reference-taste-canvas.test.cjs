"use strict";

// `reference canvas` (OpenSpec change reference-taste-canvas): the measured design language of an
// extraction or a still, written as a page; unmeasured values stay marked, nothing is measured for a page.

const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const core = require("../skill/scripts/reference-canvas-core.cjs");

const cli = path.resolve(__dirname, "../skill/scripts/designer-pipeline.cjs");

const EXTRACTION = {
  schema: "design-pipeline.reference-extraction.v1",
  targetId: "example-com",
  url: "https://example.com/",
  finalUrl: "https://example.com/",
  capturedAt: "2026-12-15T00:00:00.000Z",
  viewport: { width: 1280, height: 800 },
  roles: [
    { role: "background", group: "background", hex: "#ffffff", share: 0.7, tier: "dominant" },
    { role: "text", group: "text", hex: "#111111", share: 0.8, tier: "dominant" },
    { role: "primary", group: "background", hex: "#2255cc", share: 0.06, tier: "accent" },
  ],
  type: {
    scale: [
      { size: "16px", px: 16, count: 40, lineHeight: "24px", fontWeight: "400", fontFamily: "Inter" },
      { size: "32px", px: 32, count: 3, lineHeight: "40px", fontWeight: "700", fontFamily: "Inter" },
    ],
    body: "16px",
    families: { heading: "Inter", body: "Inter" },
  },
  spacing: { scale: [{ value: "8px", px: 8, count: 20 }, { value: "16px", px: 16, count: 12 }], grid: { base: "8px", coverage: 0.9 } },
  lowConfidence: ["spacing grid: example"],
};

function run(args, cwd) {
  const child = spawnSync(process.execPath, [cli, ...args, "--root", cwd, "--json"], { encoding: "utf8" });
  let value = null;
  try { value = JSON.parse(child.stdout); } catch { /* not JSON */ }
  return { status: child.status, value, stderr: child.stderr, stdout: child.stdout };
}

test("a page extraction becomes a canvas with measured values and marked gaps", () => {
  const model = core.modelFromExtraction(EXTRACTION);
  assert.equal(model.slug, "example-com");
  assert.deepEqual(model.palette.map((item) => item.role), ["background", "text", "primary"]);
  assert.equal(model.radius, "unmeasured");
  const files = core.writeCanvas(model);
  assert.ok(files["index.html"].includes('src="canvas.js"'));
  assert.ok(files["canvas.js"].includes("#2255cc"));
  assert.ok(files["canvas.js"].includes("unmeasured"));
});

test("an extraction of another schema is refused with the fix", () => {
  assert.throws(() => core.modelFromExtraction({ schema: "other" }), /reference extract/);
  assert.throws(() => core.modelFromExtraction(null), /reference extract/);
});

test("a still never gets a font, role or component from pixels", () => {
  const model = core.modelFromPixels({ name: "Poster 1", measurement: { palette: [{ hex: "#102030", share: 0.6, L: 0.2, C: 0.03, hue: 250 }], measuredAt: [480, 270], features: {} } });
  assert.equal(model.slug, "poster-1");
  assert.equal(model.fonts.heading, "unmeasured");
  assert.equal(model.palette[0].role, "unmeasured");
  assert.ok(model.unmeasured.includes("font family"));
});

test("page strings cannot break out of the generated script", () => {
  const model = core.modelFromExtraction({ ...EXTRACTION, lowConfidence: ["</script><script>alert(1)</script>"] });
  assert.ok(!core.writeCanvas(model)["canvas.js"].includes("</script>"));
});

test("reference canvas writes the page, refuses to overwrite, and claims no acceptance", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "taste-canvas-"));
  try {
    fs.writeFileSync(path.join(dir, "extraction.json"), JSON.stringify(EXTRACTION));
    const first = run(["reference", "canvas", "--extraction", "extraction.json"], dir);
    assert.equal(first.status, 0, first.stdout + first.stderr);
    assert.equal(first.value.visualAcceptance, "not-assessed");
    assert.ok(fs.existsSync(path.join(dir, ".design-pipeline", "taste", "example-com", "index.html")));
    const again = run(["reference", "canvas", "--extraction", "extraction.json"], dir);
    assert.notEqual(again.status, 0);
    assert.match(again.stdout + again.stderr, /OUTPUT_EXISTS|already exist/);
    assert.equal(run(["reference", "canvas", "--extraction", "extraction.json", "--replace"], dir).status, 0);
    assert.notEqual(run(["reference", "canvas"], dir).status, 0);
    assert.notEqual(run(["reference", "canvas", "--extraction", "extraction.json", "--image", "x.png"], dir).status, 0);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("components carry the measured weight and line height and never a made-up size or spacing", () => {
  const script = core.writeCanvas(core.modelFromExtraction(EXTRACTION))["canvas.js"];
  assert.ok(script.includes("fontWeight") && script.includes("lineHeight"));
  assert.ok(!/\b16\b\s*\)\.px|\{ px: 16 \}|\? body\.px : 16/.test(script), "no 16px fallback");
  const bare = core.modelFromExtraction({ ...EXTRACTION, spacing: { scale: [], grid: null } });
  assert.ok(bare.unmeasured.some((item) => item.startsWith("components")));
  const noBody = core.modelFromExtraction({ ...EXTRACTION, type: { ...EXTRACTION.type, body: null } });
  assert.ok(noBody.unmeasured.some((item) => item.startsWith("components")));
  assert.equal(core.modelFromExtraction(EXTRACTION).unmeasured.length, 1);
});
