#!/usr/bin/env node
"use strict";
const path = require("node:path");
const { checkComponentMatrix } = require("./motion-evidence-core.cjs");
const { checkInteractionStateCoverage, STATE_COVERAGE_SCHEMA } = require("./gate-core.cjs");
const { mapContract, motionTable } = require("./interaction-contract-core.cjs");
const { jsonResult, readJson } = require("./contract-utils.cjs");
function arg(name) { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1] : null; }
try {
  const file = path.resolve(arg("--matrix") || "component-state-matrix.json");
  const matrix = readJson(file, "component states");
  if (matrix.schema === STATE_COVERAGE_SCHEMA && (arg("--map") || process.argv.includes("--motion-table"))) {
    // Generated projections of each entry's contract: a runtime mapping, or motion.md's state table.
    const entries = matrix.entries.filter((entry) => entry.contract && (!arg("--entry") || entry.id === arg("--entry")));
    if (!entries.length) throw new Error("no entry with a contract matches");
    if (process.argv.includes("--motion-table")) process.stdout.write(entries.map((entry) => `### ${entry.component || entry.id}\n\n${motionTable(entry.contract)}`).join("\n"));
    else process.stdout.write(`${JSON.stringify(jsonResult(true, { mappings: entries.map((entry) => ({ entry: entry.id, ...mapContract(entry.contract, arg("--map"), entry.component || entry.id) })) }))}\n`);
  } else {
    const result = String(matrix.schema).startsWith("design-pipeline.interaction-state-matrix.")
      ? checkInteractionStateCoverage(matrix)
      : checkComponentMatrix(matrix, { evidenceRoot: arg("--evidence-root") || path.dirname(file), requireFiles: process.argv.includes("--require-files") });
    process.stdout.write(`${JSON.stringify(jsonResult(true, result))}\n`);
    if (result.status === "blocked") process.exitCode = 2;
  }
} catch (error) { process.stdout.write(`${JSON.stringify(jsonResult(false, {}, error))}\n`); process.exitCode = 1; }
