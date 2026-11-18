"use strict";

// The `open-design-motion` bundle: runnable motion composition templates (HTML + GSAP compositions
// with their guides) imported by scripts/import-open-design-motion.cjs. Their text ships in the
// package; soundtracks, images, fonts and minified libraries are fetched on demand by
// `sources fetch --bundle open-design-motion` into the user cache. `film templates` lists and opens
// them next to the recipe library. Each template remakes a credited third-party film: its
// soundtrack and reference crops carry no licence from this package (manifest `rights`), and the
// pipeline neither renders nor checks a template until it is copied into a project.

const fs = require("node:fs");
const path = require("node:path");
const { upstreamRoot } = require("./vendor-cache.cjs");
const { verifyTree } = require("./design-direction-library-core.cjs");
const { storedPath } = require("./upstream-path.cjs");

const SCHEMA = "design-pipeline.motion-template-source.v1";
const VERIFICATION_SCHEMA = "design-pipeline.motion-template-verification.v1";
const MANIFEST = path.resolve(__dirname, "../vendor/open-design-motion/manifest.json");
const RIGHTS = "The template's code and text are Apache-2.0 (upstream/LICENSE). Its soundtrack and the images listed in rights.referenceMedia come from the credited source film and carry no licence from this package; study and rebuild with them, replace them before shipping, and never ship them in commercial work.";

function load(manifestFile = MANIFEST) {
  if (!fs.existsSync(manifestFile)) return null;
  const manifest = JSON.parse(fs.readFileSync(manifestFile, "utf8"));
  if (manifest.schema !== SCHEMA) throw new Error(`${manifestFile} is not a ${SCHEMA} manifest`);
  return manifest;
}

function verifyMotionTemplates(manifestFile = MANIFEST, options = {}) {
  let manifest;
  try { manifest = load(manifestFile); } catch (error) { return { schema: VERIFICATION_SCHEMA, status: "blocked", issues: [error.message] }; }
  if (!manifest) return { schema: VERIFICATION_SCHEMA, status: "blocked", issues: ["motion template manifest not found"] };
  const issues = [];
  const shippedRoot = path.join(path.dirname(path.resolve(manifestFile)), manifest.snapshot.root);
  if (!fs.existsSync(shippedRoot)) issues.push("shipped: root is missing");
  else issues.push(...verifyTree(shippedRoot, manifest.snapshot, "shipped"));
  const where = upstreamRoot(manifestFile, manifest, options);
  const fetched = { root: where.root, fileCount: manifest.fetched.fileCount, byteCount: manifest.fetched.byteCount, status: "ready" };
  if (!fs.existsSync(where.root)) fetched.status = "missing";
  else {
    const fetchedIssues = verifyTree(where.root, manifest.fetched, "fetched");
    if (fetchedIssues.length) fetched.status = "blocked";
    issues.push(...fetchedIssues);
  }
  const base = { schema: VERIFICATION_SCHEMA, bundle: manifest.bundle, revision: manifest.source.revision, templates: manifest.templates.length, fetched, issues };
  if (issues.length) return { ...base, status: "blocked", fetch: where.fetch };
  if (fetched.status === "missing") return { ...base, status: "missing", fetch: where.fetch, issues: [`template media not downloaded yet; run ${where.fetch}`] };
  return { ...base, status: "ready" };
}

const words = (template) => [template.id, template.title, template.summary, ...(template.tags || []), template.source?.credit || ""].join(" ").toLowerCase();

function brief(template) {
  const { id, title, summary, tags, durationSec, width, height, soundtrack, source } = template;
  return { id, kind: "composition", title, summary, tags, durationSec, width, height, soundtrack, source };
}

// Search: every term must appear in the template's id, title, summary, tags or source credit.
function searchCompositions(query = "", manifestFile = MANIFEST) {
  const manifest = load(manifestFile);
  if (!manifest) return [];
  const terms = String(query || "").toLowerCase().trim().split(/\s+/).filter(Boolean);
  return manifest.templates.filter((template) => terms.every((term) => words(template).includes(term))).map(brief);
}

// One template with the files to copy: shipped text in the package, media in the cache (or the
// fetch command when it is not downloaded yet).
function compositionDetail(id, manifestFile = MANIFEST, options = {}) {
  const manifest = load(manifestFile);
  const template = manifest?.templates.find((item) => item.id === id);
  if (!template) return null;
  const vendor = path.dirname(path.resolve(manifestFile));
  const base = `plugins/_official/examples/motion-${template.id}/`;
  const where = upstreamRoot(manifestFile, manifest, options);
  const shipped = manifest.snapshot.objects.filter((object) => object.path.startsWith(base)).map((object) => path.join(vendor, manifest.snapshot.root, ...storedPath(object.path).split("/")));
  const media = manifest.fetched.objects.filter((object) => object.path.startsWith(base)).map((object) => path.join(where.root, ...storedPath(object.path).split("/")));
  const mediaReady = fs.existsSync(where.root);
  return {
    ...brief(template),
    rights: { ...template.rights, note: RIGHTS },
    files: { root: path.join(vendor, manifest.snapshot.root, ...base.split("/")), composition: path.join(vendor, template.composition), guide: path.join(vendor, template.guide), shipped, media },
    media: mediaReady ? { status: "ready", root: path.join(where.root, ...base.split("/")) } : { status: "missing", fetch: where.fetch },
    upstream: { repository: manifest.source.repository, revision: manifest.source.revision, path: base },
    next: `Read the guide, copy the composition, its shipped files and its media into the project with the same relative layout, replace the copy, brand and reference media for the brief, then run film check. ${mediaReady ? "" : `Download the media first: ${where.fetch}.`}`.trim(),
  };
}

module.exports = { MANIFEST, RIGHTS, SCHEMA, compositionDetail, searchCompositions, verifyMotionTemplates };
