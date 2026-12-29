#!/usr/bin/env node
"use strict";

// Kernel for `verify interaction`: the browser capture is async, so it runs in its own process the
// way the film capture does and hands the recording back to the synchronous CLI as JSON on stdout.

const { captureInteraction, exploreInteraction } = require("./interaction-capture-core.cjs");
const { validateProbeFile } = require("./interaction-core.cjs");
const { fail, jsonResult, readJson } = require("./contract-utils.cjs");

const SCOPE = "interaction capture";
const SCAN_NOTICE = "只是线索，没有验证。Code and test matches are leads only. No tests ran and no business behavior was verified.";
const HELP = `Usage: node skill/scripts/capture-interaction.cjs [mode] [options]

  --isolate PROJECT --map RULES.json
    Scan only. ${SCAN_NOTICE}
  --isolate PROJECT --adapter TRUSTED.cjs [--map RULES.json]
    Run the reviewed adapter's isolation checks.
  --isolate PROJECT --map RULES.json --adapter TRUSTED.cjs --observe auto
    Run supported observations. Optional --complete start|BLOCKED.json
    starts or rechecks a repair in the same checkout. Use trusted local code only.
  --probe PROBE.json [--frames-dir DIR] [--timeout-ms MS]
  --explore PAGE [--depth N] [--budget N] [--restart-budget N] [--settle-ms MS]
    Both browser modes accept --chrome PATH and --puppeteer-module PATH.
  --help, -h    Print this help and exit.

Mapping and optional source freeze (UTF-8 JSON)
  RULES.json needs an HTTPS entry and a rules array. Each rule requires id,
  basis (documented, hypothesis or control), claim, source (HTTPS), section,
  scope, terms (AND of OR groups) and events (ordered objects with kind).
  For a freeze, save RULES.freeze.json next to RULES.json. Example:
    {"entry":"https://example.org/","source":"https://example.org/help","rules":["Claim A"]}
  entry must match. All documented rules use this source. The freeze rules are
  their exact claim strings in order, excluding hypothesis and control rules.
  Set the map's top-level freeze field to the lowercase SHA-256 of the exact
  freeze file bytes, including line endings. A path is not a digest.
  See skill/references/interaction-state-contract.md for a complete example.

Read stdout as JSON except for help. An exit code of 0 means the command
completed. Inspect each rule's status. Blocked or incomplete observations
exit 1 and keep available evidence in error.details. Keep stdout on failure.
`;

function parseArgs(argv) {
  const allowed = new Set(["--complete", "--observe", "--map", "--isolate", "--adapter", "--restart-budget", "--settle-ms", "--explore", "--depth", "--budget", "--probe", "--chrome", "--puppeteer-module", "--timeout-ms", "--frames-dir"]);
  const result = {};
  for (let index = 0; index < argv.length; index += 2) {
    const name = argv[index];
    if (!allowed.has(name)) fail(SCOPE, `unknown option ${name}; allowed: ${[...allowed].join(", ")}`);
    const value = argv[index + 1];
    if (!value || value.startsWith("--")) fail(SCOPE, `${name} requires a value`);
    result[name] = value;
  }
  if (result["--complete"] && !result["--observe"]) fail(SCOPE, "--complete start|<blocked.json> requires --observe auto");
  if (result["--observe"] && (result["--observe"] !== "auto" || !result["--map"] || !result["--adapter"]))
    fail(SCOPE, "--observe auto requires --map, --isolate and a trusted --adapter");
  if (result["--map"]) {
    if (!result["--isolate"] || argv.length !== (result["--complete"] ? 10 : result["--observe"] ? 8 : result["--adapter"] ? 6 : 4))
      fail(SCOPE, "use --map <rules.json> --isolate <project> [--adapter <trusted.cjs>]");
    return result;
  }
  if (result["--isolate"] || result["--adapter"]) {
    if (!result["--isolate"] || !result["--adapter"] || argv.length !== 4)
      fail(SCOPE, "use --isolate <project> --adapter <trusted.cjs> alone");
    return result;
  }
  if (result["--explore"]) {
    if (result["--probe"] || result["--frames-dir"] || result["--timeout-ms"]) fail(SCOPE, "exploration cannot be combined with capture options");
    return result;
  }
  if (result["--restart-budget"] || result["--settle-ms"] || result["--depth"] || result["--budget"]) fail(SCOPE, "exploration limits require --explore");
  if (!result["--probe"]) fail(SCOPE, "--probe <interaction.json> is required");
  return result;
}

(async () => {
  try {
    const argv = process.argv.slice(2);
    if (argv.length === 1 && ["--help", "-h"].includes(argv[0])) {
      process.stdout.write(HELP);
      return;
    }
    const options = parseArgs(argv);
    if (options["--isolate"]) {
      const { isolate } = require("./interaction/isolate.cjs");
      if (options["--map"]) {
        const { discover, compare } = require("./interaction/semantic.cjs");
        const index = discover(options["--isolate"], options["--map"]);
        index.authority = require("./interaction/authority.cjs").discoverAuthority(options["--isolate"], index);
        const repair = options["--complete"] && require("./interaction/complete.cjs");
        const cycle = repair && repair.begin(options["--isolate"], options["--adapter"], index, options["--complete"]);
        const result = options["--adapter"] ? await isolate(options["--isolate"], options["--adapter"], { trace: true, index: options["--observe"] ? index : undefined }) : [];
        const blocked = options["--observe"] && result.status === "unsupported";
        const incomplete = options["--observe"] && result.status === "incomplete";
        const isolation = blocked ? [] : incomplete ? result.isolation : result;
        const mapping = compare(index, isolation, incomplete ? result.incompleteSuites : []);
        const scanOnly = !options["--adapter"];
        if (scanOnly) for (const row of mapping.rows) {
          row.verified = false;
          row.notice = SCAN_NOTICE;
        }
        if (options["--observe"]) require("./interaction/binding.cjs").bind(options["--isolate"], mapping, isolation);
        if (incomplete) {
          // A broken measurement is never an implementation baseline or a verified repair.
          const incompleteSuites = result.incompleteSuites.map(item => ({...item,
            rules:mapping.rows.filter(row => row.incompleteSuite?.file === item.file).map(row => row.rule.id)}));
          const report = jsonResult(false, {}, { code:"EXPLORATION_BLOCKED",
            message:"Incomplete test evidence. See error.details.incompleteSuites.",
            details:{status:"incomplete", incompleteSuites, mapping, isolation} });
          process.stdout.write(JSON.stringify(report) + "\n");
          process.exitCode = 1;
          return;
        }
        let completion;
        if (cycle) {
          const after = repair.snapshot(options["--isolate"], options["--adapter"]);
          if (JSON.stringify(cycle.current) !== JSON.stringify(after)) throw Error("target changed during observation");
          completion = repair.complete(cycle, mapping, isolation);
        }
        if (blocked || (cycle && completion.phase !== "verified")) {
          const report = jsonResult(false, {}, { code: "EXPLORATION_BLOCKED", message: result.reason || "incomplete business evidence",
            details: { ...(blocked ? result : { status:"incomplete" }), mapping, isolation, completion } });
          process.stdout.write(JSON.stringify(report) + "\n");
          process.exitCode = 1;
          return;
        }
        process.stdout.write(JSON.stringify(jsonResult(true, {
          ...(scanOnly && { mode:"scan-only", verified:false, notice:SCAN_NOTICE }),
          status: isolation.length ? "observed" : "candidates", mapping, isolation, completion,
        })) + "\n");
        return;
      }
      const isolation = await isolate(options["--isolate"], options["--adapter"]);
      process.stdout.write(JSON.stringify(jsonResult(true, { status: "observed", isolation })) + "\n");
      return;
    }
    if (options["--explore"]) {
      const exploration = await exploreInteraction(options["--explore"], {
        chrome: options["--chrome"], puppeteerModule: options["--puppeteer-module"],
        restartBudget: Number(options["--restart-budget"] ?? 0), settleMs: Number(options["--settle-ms"] ?? 180),
        depth: Number(options["--depth"] ?? 3), budget: Number(options["--budget"] ?? 100),
      });
      const candidates = exploration.paths.filter(row => row.probe);
      const observed = candidates.filter(row => !row.weak.length).length;
      const report = candidates.length
        ? jsonResult(true, { status: "candidates", observed, exploration })
        : jsonResult(false, {}, { code: "EXPLORATION_BLOCKED", message: "No action path completed", details: exploration });
      process.stdout.write(JSON.stringify(report) + "\n");
      if (!report.ok) process.exitCode = 1;
      return;
    }
    const probeFile = options["--probe"];
    // Validating here as well as in the CLI keeps the kernel usable on its own and guarantees the
    // capture layer only ever sees a normalized document.
    const doc = validateProbeFile(readJson(probeFile, "interaction probe"));
    const capture = await captureInteraction(probeFile, {
      doc,
      chrome: options["--chrome"],
      puppeteerModule: options["--puppeteer-module"],
      timeoutMs: options["--timeout-ms"] ? Number(options["--timeout-ms"]) : undefined,
      // Contact sheets of scroll probes; without it a scroll probe still measures, it only draws nothing.
      framesDir: options["--frames-dir"],
    });
    process.stdout.write(`${JSON.stringify(jsonResult(true, { status: "captured", capture }))}\n`);
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
})();
