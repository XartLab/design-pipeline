#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const LEVELS = ["native", "composed", "shader", "bake"];
const references = path.join(__dirname, "..", "references");

function load(dir = references) {
  const read = (name) => JSON.parse(fs.readFileSync(path.join(dir, name), "utf8"));
  return { catalog: read("effect-catalog.json"), matrix: read("render-runtimes.json") };
}

function resolve(effectId, runtimeId, data) {
  if (runtimeId.includes("+")) {
    const levels = runtimeId.split("+").map((part) => resolve(effectId, part, data));
    return LEVELS[Math.min(...levels.map((level) => LEVELS.indexOf(level)))];
  }
  const { matrix } = data;
  const effect = matrix.effects[effectId];
  if (!effect) throw new Error(`unknown effect ${effectId}`);
  const runtime = matrix.runtimes.find((item) => item.adapter === runtimeId);
  if (!runtime) throw new Error(`unknown runtime ${runtimeId}`);
  if (runtime.native.includes(effectId)) return "native";
  if (runtime.composed.includes(effectId)) return "composed";
  if (effect.needs.every((need) => runtime.program.includes(need))) return "shader";
  return "bake";
}

function plan(effectIds, runtimeIds, data) {
  return runtimeIds.map((runtimeId) => {
    const cells = Object.fromEntries(effectIds.map((id) => [id, resolve(id, runtimeId, data)]));
    const counts = Object.fromEntries(LEVELS.map((level) => [level, Object.values(cells).filter((value) => value === level).length]));
    return { runtime: runtimeId, cells, counts };
  });
}

function parseArgs(argv) {
  const args = {};
  for (let index = 0; index < argv.length; index += 1) {
    const key = argv[index];
    if (key === "--json") args.json = true;
    else if (["--effects", "--runtimes", "--family"].includes(key)) args[key.slice(2)] = argv[(index += 1)];
    else throw new Error(`unknown option ${key}`);
  }
  return args;
}

function main() {
  const data = load();
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
  let effects = args.effects ? args.effects.split(",") : Object.keys(data.matrix.effects);
  if (args.family) effects = effects.filter((id) => data.matrix.effects[id]?.family === args.family);
  const runtimes = args.runtimes ? args.runtimes.split(",") : data.matrix.runtimes.map((item) => item.adapter);
  let rows;
  try {
    rows = plan(effects, runtimes, data);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
  if (args.json) {
    console.log(JSON.stringify({ effects, rows }, null, 2));
    return;
  }
  for (const row of rows) {
    const summary = LEVELS.map((level) => `${level} ${row.counts[level]}`).join(" · ");
    console.log(`${row.runtime}: ${summary}`);
    if (effects.length <= 12) for (const id of effects) console.log(`  ${id}: ${row.cells[id]}`);
  }
}

if (require.main === module) main();

module.exports = { LEVELS, load, plan, resolve };
