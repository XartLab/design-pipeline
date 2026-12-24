"use strict";

// The A-share board must hold its layout behind every tab of its three desks. This reads only the
// view pass of the audit in examples/a-share-board/interaction.json: clipped text, half columns,
// empty tiles, tabs that do not open. The audit's other checks (text contrast, control sizes) are
// still open work on the board (issue 553) and do not decide this test.

const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const { evaluateProbeFile, validateProbeFile } = require("../skill/scripts/interaction-core.cjs");
const { captureInteraction } = require("../skill/scripts/interaction-capture-core.cjs");
const { resolvePuppeteer } = require("../skill/scripts/film-capture-core.cjs");
const { resolveBrowser } = require("../skill/scripts/browser-locate.cjs");

const repoRoot = path.resolve(__dirname, "..");
const board = path.join(repoRoot, "examples/a-share-board");

function browserTools() {
  try {
    resolvePuppeteer(repoRoot, process.env.DESIGN_PIPELINE_PUPPETEER_MODULE);
    const puppeteerModule = process.env.DESIGN_PIPELINE_PUPPETEER_MODULE ? path.resolve(process.env.DESIGN_PIPELINE_PUPPETEER_MODULE) : require.resolve("puppeteer-core", { paths: [repoRoot] });
    return { chrome: resolveBrowser(), puppeteerModule, skip: false };
  } catch (error) {
    if (error.code !== "TOOL_MISSING") throw error;
    return { skip: `no browser for the board (${error.message})` };
  }
}
const tools = browserTools();

const file = path.join(board, "interaction.json");
const declared = JSON.parse(fs.readFileSync(file, "utf8"));
const audit = declared.probes.find((probe) => probe.kind === "audit");

// One browser per window size: each takes about a minute, and a failure names its size.
for (const viewport of audit.viewports) {
  const size = `${viewport.width}x${viewport.height}`;
  test(`every tab of the three desks shows whole text, whole columns and filled tiles at ${size}`, { skip: tools.skip, timeout: 600000 }, async () => {
    const doc = { ...declared, probes: [{ ...audit, viewports: [viewport] }] };
    const recorded = await captureInteraction(file, { doc: validateProbeFile(doc), chrome: tools.chrome, puppeteerModule: tools.puppeteerModule });
    const row = evaluateProbeFile(doc, recorded, { project: board }).probes[0];
    assert.deepEqual(row.findings.filter((finding) => finding.pass === "views").map((finding) => `${finding.message} | ${finding.actual} | ${finding.selector}`), []);
    const [{ views }] = row.coverage;
    assert.equal(views.status, "passed");
    assert.ok(views.opened.length >= 30, `only ${views.opened.length} tabs opened`);
  });
}
