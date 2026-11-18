"use strict";

// The open-design-motion bundle: 19 runnable composition templates whose text ships in the package
// and whose soundtracks, images and fonts are fetched on demand. `film templates` lists and opens
// them beside the recipe library.

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const test = require("node:test");
const motion = require("../skill/scripts/motion-template-core.cjs");
const { fetchBundle, partialBundles } = require("../skill/scripts/vendor-cache.cjs");
const { storedPath } = require("../skill/scripts/upstream-path.cjs");

const repoRoot = path.resolve(__dirname, "..");
const cli = path.join(repoRoot, "skill/scripts/designer-pipeline.cjs");
const manifest = JSON.parse(fs.readFileSync(motion.MANIFEST, "utf8"));
const sha256 = (content) => crypto.createHash("sha256").update(content).digest("hex");
const blobId = (content) => crypto.createHash("sha1").update(`blob ${content.length}\0`).update(content).digest("hex");

function temporary(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "motion-templates-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function run(args) {
  const result = spawnSync(process.execPath, [cli, ...args], { cwd: repoRoot, encoding: "utf8", windowsHide: true, timeout: 120000 });
  return { status: result.status, json: result.stdout ? JSON.parse(result.stdout) : null, stderr: result.stderr };
}

test("the packaged bundle pins one upstream revision, ships text only and lists 19 templates", (t) => {
  assert.equal(manifest.schema, motion.SCHEMA);
  assert.ok(partialBundles().some((entry) => entry.schema === motion.SCHEMA), "registered as a partial bundle");
  assert.match(manifest.source.revision, /^[0-9a-f]{40}$/);
  assert.equal(manifest.templates.length, 19);
  assert.ok(manifest.snapshot.objects.every((object) => !/\.(mp3|wav|m4a|png|jpe?g|webp|woff2?|ttf|otf)$|\.min\.js$/i.test(object.path)), "no media in the package");
  assert.ok(manifest.fetched.objects.some((object) => /soundtrack\./.test(object.path)), "soundtracks are fetched");
  for (const template of manifest.templates) {
    assert.equal(template.rights.code, "Apache-2.0", template.id);
    assert.equal(template.rights.referenceMediaCommercialUse, false, template.id);
    assert.ok(fs.existsSync(path.join(path.dirname(motion.MANIFEST), template.composition)), `${template.id} composition`);
    assert.ok(fs.existsSync(path.join(path.dirname(motion.MANIFEST), template.guide)), `${template.id} guide`);
    if (template.id !== "frames") assert.match(template.source.url || "", /^https:\/\//, `${template.id} links its source film`);
  }
  // With an empty cache the shipped tree verifies and the media is reported missing with the fetch command.
  const env = { DESIGN_PIPELINE_CACHE: path.join(temporary(t), "cache") };
  const verified = motion.verifyMotionTemplates(motion.MANIFEST, { env });
  assert.equal(verified.status, "missing");
  assert.equal(verified.templates, 19);
  assert.match(verified.fetch, /sources fetch --bundle open-design-motion/);
});

test("search matches every term; detail lists the files to copy and the rights note", (t) => {
  const kinetic = motion.searchCompositions("kinetic");
  assert.ok(kinetic.some((item) => item.id === "kinetic-motion-designer"));
  assert.ok(kinetic.length < 19, "a term narrows the list");
  assert.deepEqual(motion.searchCompositions("kinetic motion-designer").map((item) => item.id), ["kinetic-motion-designer"]);
  assert.equal(motion.searchCompositions("").length, 19);
  assert.deepEqual(motion.searchCompositions("kinetic nonexistent-term"), []);
  const env = { DESIGN_PIPELINE_CACHE: path.join(temporary(t), "cache") };
  const detail = motion.compositionDetail("kinetic-motion-designer", motion.MANIFEST, { env });
  assert.equal(detail.kind, "composition");
  assert.equal(detail.media.status, "missing");
  assert.match(detail.media.fetch, /open-design-motion/);
  assert.ok(detail.files.shipped.length > 0 && detail.files.shipped.every((file) => fs.existsSync(file)));
  assert.ok(detail.files.shipped.includes(detail.files.composition));
  assert.ok(detail.files.media.some((file) => /soundtrack\./.test(file)));
  assert.match(detail.rights.note, /never ship them in commercial work/);
  assert.equal(motion.compositionDetail("no-such-template"), null);
});

// A one-template bundle in the real manifest shape, served by an injected fetch (no network).
function fixture(t, { tamper = false } = {}) {
  const dir = temporary(t);
  const root = path.join(dir, "vendor", "open-design-motion");
  const base = "plugins/_official/examples/motion-demo";
  const shippedFiles = { LICENSE: "Apache License\n", [`${base}/example.html`]: "<div data-composition-id=\"main\"></div>", [`${base}/SKILL.md`]: "# Demo\n" };
  const fetchedFiles = { [`${base}/assets/soundtrack.mp3`]: "ID3 fake soundtrack", [`${base}/assets/gsap.min.js`]: "/* gsap */" };
  const section = (files, rootName) => {
    const objects = Object.entries(files).map(([file, body]) => {
      const content = Buffer.from(body);
      return { path: file, mode: "100644", oid: blobId(content), size: content.length, sha256: sha256(content) };
    }).sort((left, right) => (left.path < right.path ? -1 : 1));
    const lines = objects.map((object) => `${object.path}\0${object.sha256}\n`);
    return { root: rootName, fileCount: objects.length, byteCount: objects.reduce((sum, object) => sum + object.size, 0), treeSha256: sha256(lines.join("")), executableFiles: [], objects };
  };
  for (const [file, body] of Object.entries(shippedFiles)) {
    // SKILL.md is stored as UPSTREAM-SKILL.md so the package has one SKILL.md (upstream-path.cjs).
    const stored = path.join(root, "upstream", storedPath(file));
    fs.mkdirSync(path.dirname(stored), { recursive: true });
    fs.writeFileSync(stored, body);
  }
  const fixtureManifest = {
    ...manifest,
    source: { ...manifest.source, repository: "https://github.com/example/motion", revision: "a".repeat(40) },
    snapshot: section(shippedFiles, "upstream"),
    fetched: section(fetchedFiles, "fetched"),
    templates: [{ ...manifest.templates[0], id: "demo", title: "Demo", composition: `upstream/${base}/example.html`, guide: `upstream/${base}/UPSTREAM-SKILL.md` }],
  };
  fs.writeFileSync(path.join(root, "manifest.json"), JSON.stringify(fixtureManifest));
  const fetch = async (url) => {
    const [owner, name, revision, ...rest] = new URL(url).pathname.slice(1).split("/").map(decodeURIComponent);
    assert.equal(`${owner}/${name}`, "example/motion");
    assert.equal(revision, "a".repeat(40));
    const body = fetchedFiles[rest.join("/")];
    assert.ok(body !== undefined, url);
    return { ok: true, status: 200, arrayBuffer: async () => Buffer.from(tamper ? `${body}!` : body) };
  };
  return { manifestFile: path.join(root, "manifest.json"), env: { DESIGN_PIPELINE_CACHE: path.join(dir, "cache") }, fetch };
}

test("sources fetch downloads the media from the pinned revision; detail and verify then report ready", async (t) => {
  const small = fixture(t);
  assert.equal(motion.compositionDetail("demo", small.manifestFile, { env: small.env }).media.status, "missing");
  await fetchBundle("open-design-motion", { manifestFile: small.manifestFile, fetch: small.fetch, env: small.env });
  const detail = motion.compositionDetail("demo", small.manifestFile, { env: small.env });
  assert.equal(detail.media.status, "ready");
  assert.ok(detail.files.media.every((file) => fs.existsSync(file)));
  assert.equal(motion.verifyMotionTemplates(small.manifestFile, { env: small.env }).status, "ready");
});

test("a download that does not match the manifest is refused and leaves no cache", async (t) => {
  const small = fixture(t, { tamper: true });
  await assert.rejects(fetchBundle("open-design-motion", { manifestFile: small.manifestFile, fetch: small.fetch, env: small.env }), /does not match the manifest/);
  assert.equal(motion.verifyMotionTemplates(small.manifestFile, { env: small.env }).status, "missing");
});

test("film templates lists compositions beside the recipes and opens one by id", (t) => {
  const listed = run(["film", "templates", "--query", "kinetic"]);
  assert.equal(listed.status, 0, listed.stderr);
  assert.ok(listed.json.compositions.some((item) => item.id === "kinetic-motion-designer" && item.kind === "composition"));
  const opened = run(["film", "templates", "--template", "kinetic-motion-designer"]);
  assert.equal(opened.status, 0, opened.stderr);
  assert.equal(opened.json.status, "composition");
  assert.equal(opened.json.template.id, "kinetic-motion-designer");
  assert.ok(opened.json.template.files.composition.endsWith("example.html"));
  const unknown = run(["film", "templates", "--template", "no-such-template"]);
  assert.equal(unknown.status, 1);
});
