#!/usr/bin/env node
"use strict";

const path = require("node:path");
const fs = require("node:fs");
const crypto = require("node:crypto");
const { validateReceipt } = require("./evidence-core.cjs");
const { validateAuditProbe, evaluateStateAudit } = require("./state-audit-core.cjs");
const { jsonResult, readJson } = require("./contract-utils.cjs");
function arg(name) { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1] : null; }
function checkEvidence({ receiptFile, evidenceRoot = path.dirname(receiptFile), probeFile, requireFiles = false }) {
  const receipt = validateReceipt(readJson(receiptFile, "evidence"), { evidenceRoot, requireFiles: requireFiles || Boolean(probeFile) });
  if (!probeFile) return { status: receipt.status, receipt };
  const bytes = fs.readFileSync(probeFile);
  const probe = validateAuditProbe(JSON.parse(bytes.toString("utf8")));
  const probeSha256 = crypto.createHash("sha256").update(bytes).digest("hex");
  const audit = evaluateStateAudit(readJson(path.resolve(evidenceRoot, receipt.artifacts.accessibility), "state audit"), { probe, probeSha256, evidenceRoot });
  if (receipt.target.url !== new URL(probe.url).href || receipt.target.viewport.width !== probe.viewport.width || receipt.target.viewport.height !== probe.viewport.height) throw new Error("receipt target does not match the audit probe");
  return { status: audit.status, receipt, audit };
}

if (require.main === module) {
  try {
    const result = checkEvidence({ receiptFile: path.resolve(arg("--receipt") || "evidence-receipt.json"), evidenceRoot: arg("--evidence-root") || undefined, probeFile: arg("--probe"), requireFiles: process.argv.includes("--require-files") });
    process.stdout.write(`${JSON.stringify(jsonResult(true, { ...result, status: result.audit ? result.status : "valid" }))}\n`);
    if (result.audit && result.audit.status !== "passed") process.exitCode = 2;
  } catch (error) { process.stdout.write(`${JSON.stringify(jsonResult(false, {}, error))}\n`); process.exitCode = 1; }
}
module.exports = { checkEvidence };
