#!/usr/bin/env node
"use strict";

const childProcess = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");
const OUTPUT = path.join(repoRoot, "skill", "references", "effect-catalog.json");
const EDITORIAL_OUTPUT = path.join(repoRoot, "skill", "references", "editorial-motion.json");
const PACK = "packs/editorial-motion/editorial_motion";
const SLOTS = {
  onset: "drivers", beat_frame: "drivers", crop: "structure", contrast: "drivers", overlap: "structure", patch: "source",
  stroke: "drivers", rule: "source", focus: "drivers", hold: "drivers", wipe: "structure", track: "drivers", oval: "source",
  arc: "source", repeat: "structure", displace: "effects", cut: "drivers", sky: "source", bend: "drivers", project: "structure",
  shadow: "source", settle: "drivers",
};
const INTERNAL = new Set(["adjustment_in", "adjustment_mix"]);
const SOURCES = { "After Effects": "ae", Fusion: "fusion", "DaVinci Resolve OpenFX": "resolve" };
const ROUTES = { "工具包": "kit", "原生": "native", "自写": "custom", kit: "kit", native: "native", custom: "custom" };
const STAGES = { shader: "pixel", comp: "composite", bake: "bake" };

function splitTop(text, separator = ",") {
  const parts = [];
  let depth = 0;
  let current = "";
  for (const char of text) {
    if ("[(".includes(char)) depth += 1;
    if ("])".includes(char)) depth -= 1;
    if (char === separator && depth === 0) {
      parts.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function parseParams(text) {
  if (!text.trim()) return [];
  return splitTop(text).map((part) => {
    const match = /^([a-z_][a-z0-9_]*)=(.*?)(?:\s+\[([^\]]*)\])?$/i.exec(part);
    if (!match) return { name: part };
    const param = { name: match[1], default: match[2].trim() };
    if (match[3] !== undefined) {
      const [low, high] = match[3].split(",").map((value) => value.trim());
      param.range = [low === "None" ? null : Number(low), high === "None" ? null : Number(high)];
    }
    return param;
  });
}

function summarize(text) {
  const sentences = text.replace(/\s+/g, " ").trim().split(/(?<=\.)\s+/);
  let summary = "";
  for (const sentence of sentences) {
    if (summary && summary.length >= 60) break;
    summary = summary ? `${summary} ${sentence}` : sentence;
  }
  return summary.length > 240 ? `${summary.slice(0, 237).trimEnd()}...` : summary;
}

function rows(block) {
  return block
    .split("\n")
    .filter((line) => line.startsWith("| ") && !/^\|\s*-/.test(line))
    .map((line) => line.slice(1, line.endsWith("|") ? -1 : undefined).split(" | ").map((cell) => cell.trim()));
}

function parseEffects(apiMd) {
  const start = apiMd.indexOf("## fx effects");
  if (start < 0) throw new Error("docs/API.md has no '## fx effects' section");
  const body = apiMd.slice(start).split(/\n## /)[0];
  const effects = [];
  const excluded = [];
  for (const [id, stage, params, doc] of rows(body).slice(1)) {
    if (INTERNAL.has(id)) {
      excluded.push(id);
      continue;
    }
    if (!STAGES[stage]) throw new Error(`unknown stage ${stage} for ${id}`);
    effects.push({ id, stage: STAGES[stage], params: parseParams(params ?? ""), summary: summarize(doc ?? "") });
  }
  return { effects, excluded };
}

function parseTranslations(translateMd, effectIds) {
  const translations = [];
  let source = null;
  let category = null;
  for (const line of translateMd.split("\n")) {
    const h2 = /^## (.+)$/.exec(line);
    if (h2) {
      source = SOURCES[h2[1].trim()] ?? null;
      category = null;
      continue;
    }
    const h3 = /^### (.+)$/.exec(line);
    if (h3) {
      category = h3[1].trim();
      continue;
    }
    if (!source || !category || !line.startsWith("| ") || /^\|\s*-/.test(line) || line.startsWith("| 优先级")) continue;
    const [priority, name, aliases, route, , kit, fidelity] = line.slice(1, -1).split(" | ").map((cell) => cell.trim());
    if (!/^\d$/.test(priority)) continue;
    const linked = [...new Set([...(kit ?? "").matchAll(/\bfx\.([a-z_]+)\(/g)].map((match) => match[1]))].filter((id) => effectIds.has(id));
    translations.push({
      source,
      category,
      name,
      aliases: aliases ? aliases.split(/,\s*/).filter(Boolean) : [],
      route: ROUTES[route] ?? route,
      effects: linked,
      kit: kit && kit !== "—" && kit !== "-" ? kit : null,
      fidelity: fidelity || null,
      priority: Number(priority),
    });
  }
  return translations;
}

function buildEditorial(readJson, revision) {
  const library = readJson(`${PACK}/techniques.json`);
  const study = readJson(`${PACK}/all-these-nights.json`);
  for (const [id, primitive] of Object.entries(library.primitives)) {
    if (!SLOTS[id]) throw new Error(`editorial primitive ${id} has no scene-contract slot`);
    primitive.slot = SLOTS[id];
  }
  return {
    schema: "design-pipeline.editorial-motion.v1",
    source: {
      repo: "https://github.com/2233admin/blender-2d-kits-beta",
      revision,
      files: [`blender2dkits/${PACK}/techniques.json`, `blender2dkits/${PACK}/all-these-nights.json`, `blender2dkits/${PACK}/schema.json`],
    },
    library,
    studies: [study],
    upstreamSchema: readJson(`${PACK}/schema.json`),
  };
}

function main() {
  const checkout = process.argv[2];
  if (!checkout) {
    console.error("usage: node scripts/import-blender2dkits.cjs <blender-2d-kits-beta checkout>");
    process.exit(1);
  }
  const kit = path.join(path.resolve(checkout), "blender2dkits");
  const read = (rel) => fs.readFileSync(path.join(kit, rel), "utf8");
  const revision = childProcess.execFileSync("git", ["-C", kit, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  const { effects, excluded } = parseEffects(read("docs/API.md"));
  const translations = parseTranslations(read("docs/translate.md"), new Set(effects.map((effect) => effect.id)));
  const catalog = {
    schema: "design-pipeline.effect-catalog.v1",
    source: {
      repo: "https://github.com/2233admin/blender-2d-kits-beta",
      revision,
      files: ["blender2dkits/docs/API.md", "blender2dkits/docs/translate.md"],
      excluded,
    },
    effects,
    translations,
  };
  fs.writeFileSync(OUTPUT, `${JSON.stringify(catalog, null, 2)}\n`);
  const editorial = buildEditorial((rel) => JSON.parse(read(rel)), revision);
  fs.writeFileSync(EDITORIAL_OUTPUT, `${JSON.stringify(editorial, null, 2)}\n`);
  console.log(`effects ${effects.length}, translations ${translations.length}, methods ${Object.keys(editorial.library.methods).length}, revision ${revision.slice(0, 7)}`);
}

if (require.main === module) main();

module.exports = { SLOTS, buildEditorial, parseEffects, parseParams, parseTranslations };
