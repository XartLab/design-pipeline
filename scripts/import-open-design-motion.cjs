#!/usr/bin/env node
"use strict";

// Imports the motion composition templates of OpenDesign (https://github.com/nexu-io/open-design,
// Apache-2.0) as the `open-design-motion` bundle: every `plugins/_official/examples/motion-*`
// template plus the motion-design skill and its replication guide.
//
// Text (guides, HTML compositions, manifests, small scripts) is copied into
// skill/vendor/open-design-motion/upstream/ (shipped). Binaries and minified libraries (soundtracks,
// images, fonts, gsap.min.js) are recorded with SHA-256 in the manifest's `fetched` section and
// downloaded on demand by `designer-pipeline sources fetch --bundle open-design-motion`
// (skill/scripts/vendor-cache.cjs). Nothing upstream is executed by the import.
//
// Rights: the upstream licence covers OpenDesign's own code and text. Each template remakes a film
// someone else posted; its soundtrack is that film's own track and some images are crops of it. The
// manifest records the credited source of every template and marks that media as third-party,
// `commercialUse: false`. skills/motion-design/SOURCES.md is left out: it names a reference project
// this repository keeps out of tracked files (scripts/reference-name-scope.cjs).

const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { storedPath } = require("../skill/scripts/upstream-path.cjs");
const { copyTrackedFiles, fail, inspectCheckout } = require("./git-tree-snapshot.cjs");

const destination = path.resolve(__dirname, "../skill/vendor/open-design-motion");
const repository = "https://github.com/nexu-io/open-design";
const copyright = "Copyright 2026 Open Design contributors";
const TEMPLATE = /^plugins\/_official\/examples\/(motion-[a-z0-9-]+)\//;

const include = (file) => file === "LICENSE"
  || TEMPLATE.test(file)
  || file === "skills/motion-design/SKILL.md"
  || file.startsWith("skills/motion-design/references/");

const textExtension = /\.(md|html|js|json|txt|css|svg)$/i;
const sha256 = (content) => crypto.createHash("sha256").update(content).digest("hex");

function isText(content) {
  if (content.includes(0)) return false;
  try { new TextDecoder("utf-8", { fatal: true }).decode(content); return true; } catch { return false; }
}

// Minified libraries are fetched with the binaries: identical copies in every template.
const ships = (file, content) => (file === "LICENSE" || (textExtension.test(file) && !/\.min\.js$/i.test(file))) && isText(content);

function parseArgs(argv) {
  const options = {};
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--help" || token === "-h") return { help: true };
    if (token !== "--source" && token !== "--reviewed-at") fail(`unknown option: ${token}`);
    const value = argv[++index];
    if (!value || value.startsWith("--")) fail(`${token} requires a value`);
    options[token.slice(2)] = value;
  }
  if (!options.source) fail("--source is required");
  const date = options["reviewed-at"];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "") || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date) fail("--reviewed-at requires a valid YYYY-MM-DD");
  return { source: path.resolve(options.source), reviewedAt: date };
}

function treeSha256(entries, blobs) {
  const lines = entries.map((entry) => entry.path).sort().map((file) => `${file}\0${sha256(blobs.get(file))}\n`);
  return sha256(lines.join(""));
}

function section(entries, blobs, root) {
  const objects = entries.map(({ path: file, mode, oid, size }) => ({ path: file, mode, oid, size, sha256: sha256(blobs.get(file)) }));
  return {
    root,
    fileCount: objects.length,
    byteCount: objects.reduce((sum, object) => sum + object.size, 0),
    treeSha256: treeSha256(entries, blobs),
    executableFiles: objects.filter((object) => object.mode === "100755").map((object) => object.path).sort(),
    objects,
  };
}

const text = (blobs, file) => (blobs.has(file) ? blobs.get(file).toString("utf8") : "");

// The credited source film: the first URL in the template guide's "## Source" section.
function sourceOf(guide) {
  const parts = guide.split(/^## /m);
  const block = parts.find((part) => /^(Source|来源)/.test(part)) || parts.find((part) => /^参考\s*$/m.test(part.split("\n")[0])) || "";
  const url = block.match(/https?:\/\/[^\s)）。，,：]+/)?.[0] || null;
  const credit = block.match(/@[A-Za-z0-9_]+/)?.[0] || null;
  return { url, credit };
}

function templatesOf(entries, blobs) {
  const ids = [...new Set(entries.map((entry) => entry.path.match(TEMPLATE)?.[1]).filter(Boolean))].sort();
  return ids.map((dir) => {
    const base = `plugins/_official/examples/${dir}`;
    const files = entries.map((entry) => entry.path).filter((file) => file.startsWith(`${base}/`));
    let meta = {};
    try { meta = JSON.parse(text(blobs, `${base}/open-design.json`) || "{}"); } catch { fail(`${base}/open-design.json is not JSON`); }
    const html = text(blobs, `${base}/example.html`);
    const attr = (name) => Number(html.match(new RegExp(`data-${name}="([0-9.]+)"`))?.[1]) || null;
    const guide = text(blobs, `${base}/SKILL.md`);
    const media = files.filter((file) => /\/assets\/.+\.(mp3|wav|png|jpe?g|webp|gif|mp4)$/i.test(file) && !/\/assets\/cover\.jpg$/i.test(file));
    return {
      id: dir.replace(/^motion-/, ""),
      title: meta.title || dir,
      summary: meta.description || "",
      tags: (meta.tags || []).filter((tag) => !["example", "first-party", "video", "motion-design", "motion"].includes(tag)),
      composition: html ? `upstream/${base}/example.html` : null,
      guide: guide ? `upstream/${storedPath(`${base}/SKILL.md`)}` : null,
      durationSec: attr("duration"),
      width: attr("width"),
      height: attr("height"),
      soundtrack: files.some((file) => /\/assets\/soundtrack\.(mp3|wav)$/i.test(file)),
      source: sourceOf(guide),
      // The film this template remakes belongs to its credited author; the upstream Apache-2.0 grant
      // cannot cover its soundtrack, crops, people or brand material.
      rights: { code: "Apache-2.0", referenceMedia: media.map((file) => file.slice(base.length + 1)), referenceMediaCommercialUse: false },
    };
  });
}

function importSnapshot(source, reviewedAt) {
  const checkout = inspectCheckout(source, { include });
  const license = checkout.blobs.get("LICENSE")?.toString("utf8") || "";
  if (!license.includes("Apache License") || !license.includes(copyright)) fail("source LICENSE does not match the reviewed Apache-2.0 attribution");
  if (!checkout.blobs.has("skills/motion-design/references/replicate.md")) fail("source has no skills/motion-design/references/replicate.md; the layout moved");
  const shippedEntries = [], fetchedEntries = [];
  for (const entry of checkout.indexEntries) (ships(entry.path, checkout.blobs.get(entry.path)) ? shippedEntries : fetchedEntries).push(entry);
  const templates = templatesOf(checkout.indexEntries, checkout.blobs);
  if (templates.length < 13) fail(`expected at least 13 motion templates, found ${templates.length}`);
  for (const template of templates) if (!template.composition || !template.guide) fail(`template ${template.id} has no example.html or SKILL.md`);

  const shipped = section(shippedEntries, checkout.blobs, "upstream");
  const fetched = section(fetchedEntries, checkout.blobs, "fetched");
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  const backup = `${destination}.backup-${process.pid}`;
  if (fs.existsSync(backup)) fail(`stale import backup already exists: ${backup}`);
  const stage = fs.mkdtempSync(path.join(path.dirname(destination), ".open-design-motion-stage-"));
  let movedOld = false;
  let manifest;
  try {
    const upstream = path.join(stage, "upstream");
    fs.mkdirSync(upstream);
    copyTrackedFiles(upstream, shippedEntries, checkout.blobs);
    manifest = {
      schema: "design-pipeline.motion-template-source.v1",
      bundle: "open-design-motion",
      source: {
        repository, revision: checkout.revision, committedAt: checkout.committedAt, license: "Apache-2.0", reviewedAt,
        scope: ["LICENSE", "plugins/_official/examples/motion-*/**", "skills/motion-design/SKILL.md", "skills/motion-design/references/**"],
        excluded: ["skills/motion-design/SOURCES.md: names a reference project kept out of tracked files; credits are in THIRD_PARTY_NOTICES.md"],
      },
      licenses: [{ path: "upstream/LICENSE", license: "Apache-2.0", copyright }],
      snapshot: shipped,
      fetched,
      templates,
      boundary: {
        mode: "reference-material",
        rendersOrChecksTemplates: false,
        executesUpstreamScripts: false,
        referenceMedia: "Soundtracks and reference crops belong to each template's credited source film. They are kept as upstream shipped them for study and reconstruction; they carry no licence from this package and must not ship in commercial work.",
      },
    };
    for (const entry of shippedEntries) {
      if (!fs.existsSync(path.join(upstream, ...storedPath(entry.path).split("/")))) fail(`stage is missing ${entry.path}`);
    }
    fs.writeFileSync(path.join(stage, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
    if (fs.existsSync(destination)) { fs.renameSync(destination, backup); movedOld = true; }
    fs.renameSync(stage, destination);
  } catch (error) {
    if (!fs.existsSync(destination) && movedOld && fs.existsSync(backup)) fs.renameSync(backup, destination);
    if (fs.existsSync(stage)) fs.rmSync(stage, { recursive: true, force: true });
    throw error;
  }
  if (movedOld) fs.rmSync(backup, { recursive: true, force: true });
  return manifest;
}

try {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) process.stdout.write("Usage: node scripts/import-open-design-motion.cjs --source <clean-reviewed-checkout> --reviewed-at YYYY-MM-DD\n");
  else {
    const manifest = importSnapshot(options.source, options.reviewedAt);
    process.stdout.write(`${JSON.stringify({ status: "imported", revision: manifest.source.revision, shipped: manifest.snapshot.fileCount, fetched: manifest.fetched.fileCount, templates: manifest.templates.length })}\n`);
  }
} catch (error) {
  process.stderr.write(`FAIL ${error.message}\n`);
  process.exitCode = 1;
}
