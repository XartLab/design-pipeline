"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const os = require("node:os");

// Windows ships npm.cmd, which cannot be launched by execFileSync without a
// command interpreter. Use Node directly and keep all arguments out of a shell.
function npmCommand(platform = process.platform, node = process.execPath, env = process.env, exists = fs.existsSync) {
  const paths = platform === "win32" ? path.win32 : path.posix;
  const bundled = paths.join(paths.dirname(node), platform === "win32" ? "" : "../lib", "node_modules/npm/bin/npm-cli.js");
  const cli = [env.npm_execpath, bundled].find(file =>
    file && paths.isAbsolute(file) && paths.basename(file) === "npm-cli.js" && exists(file));
  if (cli) return [node, cli];
  if (platform === "win32") throw Error("npm-cli.js not found. Install npm alongside Node or set npm_execpath to its absolute npm-cli.js path.");
  return ["npm"];
}

// Vitest may use forward slashes in absolute Windows test names.
function reportedSuite(results, work, file, platform = process.platform) {
  const paths = platform === "win32" ? path.win32 : path.posix;
  const key = name => platform === "win32" ? paths.toNamespacedPath(paths.resolve(name)).toLowerCase() : paths.normalize(name);
  const expected = key(paths.join(work,file));
  const matches = results.filter(r => typeof r.name === "string" && paths.isAbsolute(r.name) && key(r.name) === expected);
  if (matches.length > 1) throw Error("ambiguous suite: " + file);
  return matches[0];
}
exports.npmCommand = npmCommand;
exports.reportedSuite = reportedSuite;

// Only a well-formed runner report can identify an incomplete suite.
// Process failures, invalid instrumentation and failed controls still throw.
class IncompleteSuite extends Error {
  constructor(file, reason) {
    super("incomplete suite: " + file + " (" + reason + ")");
    this.file = file;
    this.reason = reason;
  }
}

function checkedSuite(report, work, file, negative) {
  const suite = reportedSuite(report.testResults, work, file);
  if (!suite) throw new IncompleteSuite(file,"missing from test report");
  const results = suite.assertionResults;
  if (!Array.isArray(results)) throw Error("invalid suite report: " + file);
  if (!results.length) throw new IncompleteSuite(file,"no reported checks");
  const incomplete = results.filter(x => x.status !== "passed" && !(negative && x.status === "failed"));
  if (incomplete.length) {
    if (incomplete.some(x => !["pending","skipped","todo","disabled"].includes(x.status)))
      throw Error("invalid or failing checks: " + file);
    throw new IncompleteSuite(file, incomplete.length + " skipped or pending checks");
  }
  const checks = results.map(x => x.title);
  if (negative) return results.filter(x => x.status === "failed")
    .map(x => ({file, check:x.title, message:x.failureMessages.join(" ")}));
  return {file, passed:checks.length, checks};
}
exports.checkedSuite = checkedSuite;

// Keep project-owned assertions, SIM venue, clock, private DB and process lifecycle together.
const suites = [
  "ledger/src/order-trace", "ledger/src/slippage", "execution/src/fill-audit",
  "service/src/trading/store-rollback", "service/src/trading/trading-storage",
  "service/src/trading/trading-process", "service/src/monitor/service", "service/src/close-pipeline/pipeline",
].map(name => "packages/" + name + ".test.ts");

// Build a disposable service workspace from its declared dependency closure.
// Offline by default. Only the explicit cache warm-up may fetch npm packages.
function stage(root, work, env, extra = {}) {
  const deps = { ...extra, vitest: "5.1.2", vite: "8.4.6" };
  const packages = new Map();
  for (const dir of fs.readdirSync(path.join(root, "packages"))) {
    const file = path.join(root, "packages", dir, "package.json");
    if (!fs.existsSync(file)) continue;
    const pkg = JSON.parse(fs.readFileSync(file));
    packages.set(pkg.name, { dir, pkg });
  }
  const seen = new Set();
  function include(name) {
    if (seen.has(name)) return;
    seen.add(name);
    const { dir, pkg } = packages.get(name);
    const src = path.join(root, "packages", dir);
    const dest = path.join(work, "packages", dir);
    fs.mkdirSync(dest, { recursive: true });
    fs.copyFileSync(path.join(src, "package.json"), path.join(dest, "package.json"));
    fs.cpSync(path.join(src, "src"), path.join(dest, "src"), { recursive: true });
    for (const [key, version] of Object.entries(pkg.dependencies || {})) {
      if (version.startsWith("workspace:")) include(key);
      else deps[key] = version;
    }
  }
  include("@katanaview/service");
  fs.writeFileSync(path.join(work, "package.json"), JSON.stringify({ private: true, dependencies: deps }));
  const mode = process.env.DP_WARM_NPM_CACHE === "1" ? "--prefer-offline" : "--offline";
  const [command, ...prefix] = npmCommand();
  const cache = process.env.npm_config_cache || (process.platform === "win32" && process.env.LOCALAPPDATA
    ? path.join(process.env.LOCALAPPDATA, "npm-cache") : path.join(os.homedir(), ".npm"));
  execFileSync(command, [...prefix, "install", mode, "--ignore-scripts", "--legacy-peer-deps", "--no-audit", "--no-fund"],
    { cwd: work, shell: false, windowsHide: true, env: { ...env, npm_config_cache: cache },
      timeout: 180000, stdio: "pipe" });
  for (const name of seen) {
    const link = path.join(work, "node_modules", name);
    fs.mkdirSync(path.dirname(link), { recursive: true });
    fs.symlinkSync(path.join(work, "packages", packages.get(name).dir), link, process.platform === "win32" ? "junction" : "dir");
  }
}

exports.prepare = ({ root: source, work, instrument }) => {
  const root = work;
  const vitest = path.join(work, "node_modules/vitest");
  const config = path.join(work, "config.mjs");
  const output = path.join(work, "results.json");
  const options = { root, cacheDir: path.join(work, "cache"),
    resolve: { alias: { "vite-plus/test": "vitest" } }, test: { cache: false } };
  fs.writeFileSync(config, "export default " + JSON.stringify(options));
  return { native({ env }) {
    // Monitor tests import the local SMTP rig on newer target revisions.
    const dev = JSON.parse(fs.readFileSync(path.join(source, "packages/service/package.json"))).devDependencies || {};
    stage(source, work, env, Object.fromEntries(Object.entries(dev).filter(([name]) =>
      ["mailparser", "smtp-server"].includes(name))));
    const attach = instrument?.(work);
    try {
      execFileSync(process.execPath, [path.join(vitest, "vitest.mjs"), "run", "--config", config,
        "--configLoader", "native", "--reporter=json", "--outputFile", output,
        "--maxWorkers=2", "--testTimeout=60000", ...suites], {
        cwd: root, env: { ...env, KATANA_BINANCE: "off", KATANA_ALPACA: "off", KATANA_ASHARE: "off",
          KATANA_MACRO: "off", KATANA_OKX: "" }, stdio: "pipe", timeout: 240000,
      });
    } catch (error) {
      if (!fs.existsSync(output)) throw error;
      const results = JSON.parse(fs.readFileSync(output)).testResults;
      throw Error(results.filter(r => r.status !== "passed").map(r => r.name + " " + r.message).join("\n").slice(0, 2000) || error.message);
    }
    const report = JSON.parse(fs.readFileSync(output));
    const observations = suites.map(file => {
      const suite = reportedSuite(report.testResults, root, file);
      if (!report.success || !suite?.assertionResults.length || suite.assertionResults.some(row => row.status !== "passed"))
        throw Error("missing or incomplete tests: " + file);
      return { file, passed: suite.assertionResults.length, checks: suite.assertionResults.map(row => row.title) };
    });
    const checks = observations.flatMap(row => row.checks);
    for (const marker of ["场所收到 0 次重发", "第二个进程的交易模块不启用", "滑点算不出", "台账没记手续费",
      "停机期间三条", "没跑完的记成中断"]) {
      if (!checks.some(title => title.includes(marker))) throw Error("review changed coverage: " + marker);
    }
    attach?.(observations);
    return observations;
  } };
};

// Only these independently reviewed offline suites may be instrumented.
// Rank within this inventory: a global top-five search can bury a useful suite.
const aggregate = "src/panels/kit/market/aggregate-book.test.ts";
const inventory = [
  aggregate,
  "packages/ledger/src/journal-stats.test.ts",
  "packages/ledger/src/order-trace.test.ts",
  "src/panels/run-center/strategy/execution-cost.test.ts",
  "src/panels/journal/execution-tree.test.ts",
];

// Resolve each rule independently. A loose match on a different rule must
// never widen a source-pinned case or select a new UI/perturbation profile.
function selectReviewed(root, index) {
  const files = new Set();
  let contrast = false;
  for (const {rule, tests} of index.rows) {
    if (rule.from) {
      if (!inventory.includes(rule.from.file)) throw Error("case outside reviewed inventory");
      files.add(rule.from.file);
      continue;
    }
    const complete = tests.filter(t => !t.missing.length && inventory.includes(t.file));
    if (complete.length) {
      for (const t of complete) files.add(t.file);
      if (complete.some(t => t.file === aggregate)) contrast = true;
      continue;
    }
    for (const file of inventory) {
      if (file === aggregate || !fs.existsSync(path.join(root, file))) continue;
      const body = fs.readFileSync(path.join(root, file), "utf8").toLowerCase();
      if (rule.terms.filter(group => group.some(word => body.includes(word.toLowerCase()))).length >=
          Math.min(2, rule.terms.length)) files.add(file);
    }
  }
  return {files:inventory.filter(file => files.has(file)), contrast};
}
exports.selectReviewed = selectReviewed;

// Same installed checkout as the E2E app. Only copies are instrumented.
// Reuse the project's real locale catalogs, macros and unit-test initialization.
function stagePanels(root, work) {
  fs.symlinkSync(path.join(root, "node_modules"), path.join(work, "node_modules"), process.platform === "win32" ? "junction" : "dir");
  for (const file of ["src", "lingui.config.ts", "scripts/message-classes-plugin.ts", "scripts/test-html-element.ts"])
    fs.cpSync(path.join(root, file), path.join(work, file), {recursive:true});
  fs.writeFileSync(path.join(work, "package.json"), JSON.stringify({ private:true, type:"module" }));
  return `import {lingui} from "@lingui/vite-plugin";
    import {messageClassesPlugin} from "./scripts/message-classes-plugin.ts";
    export default {cacheDir:".cache", plugins:[lingui({macroTransform:true}), messageClassesPlugin()],
      resolve:{alias:{"vite-plus/test":"vitest"}},
      test:{cache:false,setupFiles:["scripts/test-html-element.ts","src/i18n/test-locale.ts"]}}`;
}

async function panelReplay(root, ts, index, replay) {
  if (index.rows.some(row => row.rule.from)) throw Error("auto replay requires unpinned cases");
  const { JOURNEY_HELPERS } = await import("./ui/journey-helpers.mjs");
  const selection = replay.discoverReplay(ts, root, index, {
    modules:JOURNEY_HELPERS, fixture:"e2e/journeys/okx.ts", key:"rig", boot:"openApp",
    unit:name => /^src\/panels\/.*[-.]model\.test\.ts$/.test(name),
    spec:name => /^e2e\/.*\.spec\.ts$/.test(name),
  });
  if (selection.status === "unsupported") return selection;
  replay.verifySources(root, selection);
  return selection;
}

function validateRestart(events, rig = false, writes = 0) {
  const sessions = events.filter(e => e.phase === "workspace-ready");
  const checks = events.filter(e => e.integrity);
  if (events.some(e => e.phase === "page-error") ||
      sessions.length !== 2 || sessions[0].pid === sessions[1].pid || checks.length !== 2 ||
      !checks[0].fileId || checks[0].fileId !== checks[1].fileId ||
      checks.some((e,i) => e.pid !== sessions[i].pid || e.integrity.length !== 1 || e.integrity[0] !== "ok" ||
        (rig && (e.fixture !== "rig" || e.blocked !== 0 || e.writes !== writes))))
    throw Error("incomplete UI recovery evidence");
}

exports.observe = async ({ root, work, env, index, generate, withChild, replay, intervene }) => {
  const simulate = process.env.DP_KV_UI === "simulate";
  if (simulate) {
    const native = replay.nativeJourney({
      root, work, index, env:{...env, KV_CHROMIUM:process.env.KV_CHROMIUM},
      pin:process.env.DP_TRUSTED_TEST_SHA256,
      eligible:name => /^training\/[a-zA-Z0-9_-]+\/acceptance\.test\.mjs$/.test(name),
    });
    if (native) return native;
  }
  const auto = simulate || process.env.DP_KV_UI === "auto";
  const selection = auto ? await panelReplay(root, require("typescript"), index, replay) : null;
  // Stop before staging, even when a synthetic operation was requested.
  if (selection?.status === "unsupported") return selection;
  const flow = simulate && await import("./ui/order-flow.mjs");
  if (flow && !flow.supportsOrderFlow(selection))
    return {status:"unsupported", reason:"unsupported simulated ticket", counts:selection.counts};
  const {files:selectedFiles, contrast} = selection ? {files:[selection.file]} : selectReviewed(root, index);
  const incompleteSuites = [];
  const files = selectedFiles.filter(file => {
    if (fs.existsSync(path.join(root,file))) return true;
    incompleteSuites.push({file,reason:"missing from project"});
    return false;
  });
  if (!files.length && incompleteSuites.length)
    return {status:"incomplete", incompleteSuites, isolation:[]};
  if (process.env.DP_KV_UI === "1" && !contrast)
    return {status:"unsupported", reason:"no reviewed full UI case for the selected suites", counts:{selected:files.length}};
  if (!files.length) return {status:"unsupported", reason:"no matching reviewed tests", counts:{selected:0}};
  const panelConfig = auto && stagePanels(root, work);
  if (!auto) stage(root, work, env, { typescript: "5.9.3", "fast-check": "4.11.1" });
  for (const file of files.filter(name => !auto && name.startsWith("src/"))) {
    fs.mkdirSync(path.dirname(path.join(work, file)), { recursive: true });
    for (const name of [file, file.replace(".test.ts", ".ts")])
      fs.copyFileSync(path.join(root, name), path.join(work, name));
  }
  if (files.includes(aggregate)) {
    for (const name of ["connections/service/test-service", "panels/order-book/book-model",
      "panels/order-book/heat-colors", "panels/kit/market/dom-model",
      "panels/kit/market/book-defaults", "panels/kit/toolbar/grouping"]) {
      const file = "src/" + name + ".ts";
      fs.mkdirSync(path.dirname(path.join(work, file)), { recursive: true });
      fs.copyFileSync(path.join(root, file), path.join(work, file));
    }
  }
  const ts = auto ? require("typescript") : require(path.join(work, "node_modules/typescript"));
  const config = path.join(work, "config.mjs");
  fs.writeFileSync(config, panelConfig || 'export default {resolve:{alias:{"vite-plus/test":"vitest"}},test:{cache:false}}');
  function run(selected, negative = false) {
    const output = path.join(work, "report.json");
    fs.rmSync(output, { force: true });
    let failed = false;
    try {
      execFileSync(process.execPath, [path.join(work, "node_modules/vitest/vitest.mjs"), "run",
        "--config", config, "--configLoader", "native", "--reporter=json", "--outputFile", output,
        "--maxWorkers=2", ...selected], { cwd: work, env, timeout: 90000, stdio: "pipe" });
    } catch (e) {
      if (!negative || e.status !== 1 || !fs.existsSync(output)) {
        const reason = fs.existsSync(output) ? JSON.parse(fs.readFileSync(output)).testResults?.find(x => x.status !== "passed") : null;
        throw Error(reason?.message || reason?.assertionResults?.find(x => x.status === "failed")?.failureMessages?.[0] || e.message);
      }
      failed = true;
    }
    const report = JSON.parse(fs.readFileSync(output));
    if (failed !== negative || report.success === negative) throw Error("unexpected observer control outcome");
    return selected.flatMap(file => checkedSuite(report,work,file,negative));
  }
  // Keep the three passes and logs independent. Never give a failed suite
  // another suite's observations or synthesize its missing negative control.
  const rows = [];
  for (const [offset,file] of files.entries()) {
    try {
      rows.push(...generate({ work, ts, files:[file], run, offset }));
    } catch (e) {
      if (!(e instanceof IncompleteSuite) || e.file !== file) throw e;
      incompleteSuites.push({file,reason:e.reason});
      fs.copyFileSync(path.join(root,file),path.join(work,file));
    }
  }
  if (!rows.length) return {status:"incomplete",incompleteSuites,isolation:[]};
  if (selection) {
    const [suite] = rows;
    if (suite.generator.source !== selection.source) throw Error("changed staged source");
    const intervention = intervene({ts, work, file:selection.file, terms:[selection.port.value],
      start:selection.port.start, run});
    if (intervention.status !== "sensitive" || intervention.source !== selection.source ||
        intervention.port.replacement !== selection.port.replacement ||
        !intervention.changes.some(c => c.before === selection.port.value && c.after === selection.port.replacement))
      throw Error(intervention.reason || "input intervention unconfirmed");
    replay.verifySources(root, selection);
    const { runKatanaUI } = await import("./ui/runner.mjs");
    const { RECONNECT } = await import("./ui/journey-helpers.mjs");
    let experiment, assess;
    if (simulate) {
      const form = replay.formInputs(ts, root, selection, {
        spec:name => /^e2e\/journeys\/.*\.spec\.ts$/.test(name), params:["price","quantity","coins"],
      });
      selection.route.helpers.push({file:form.file,source:form.source});
      replay.verifySources(root, selection);
      experiment = flow.createOrderFlow(selection, form);
      assess = flow.assess;
    }
    const {result, events} = await runKatanaUI({root, data:path.join(work, "journey"),
      fixture:"rig", experiment, chromium:process.env.KV_CHROMIUM},
      session => replay.exercise(session, selection, RECONNECT, experiment));
    validateRestart(events, true, experiment?.expectedWrites());
    const [first, last] = events.filter(e=>e.integrity).map(e=>e.session);
    if (result.reconnected?.helperCompleted && (!first?.connection || !first.account ||
        first.reauthenticated !== false || !last?.reauthenticated ||
        first.account !== last.account || first.connection !== last.connection))
      throw Error("reconnected identity changed");
    replay.verifySources(root, selection);
    suite.replay = {scope:"independent model and UI probes", counts:selection.counts,
      intervention, route:selection.route, result, events};
    if (experiment) suite.replay.outcome = assess(experiment.data, events, result, replay.correlate);
    return rows;
  }
  const book = rows.find(x => x.file === aggregate);
  if (book && contrast) {
    // Reuse wireFeed, depth callbacks and the existing test runner. Count the
    // experimental extension separately. Never splice it into a native trace.
    const staged = path.join(work, aggregate);
    const extension = fs.readFileSync(path.join(__dirname, "quote-contrast.ts"), "utf8");
    fs.appendFileSync(staged, "\n" + extension);
    const [extended] = run([aggregate]);
    if (extended.passed !== book.passed + 1 || extended.checks.at(-1) !== "isolated stream contrast")
      throw Error("missing contrast run");
    book.contrast = JSON.parse(fs.readFileSync(path.join(work, "contrast.json")));
    book.contrast.profile = require("node:crypto").createHash("sha256").update(extension).digest("hex");
  }
  if (book && process.env.DP_KV_UI === "1") {
    const { runKatanaUI } = await import("./ui/runner.mjs");
    const setup = {root, chromium:process.env.KV_CHROMIUM};
    book.ui = [];
    for (const fakeBook of [true, false]) {
      const {result, events} = await runKatanaUI({
        ...setup, fakeBook, data:path.join(work, fakeBook ? "dual" : "sim"),
        build:fakeBook ? undefined : path.join(work, "dual/app"),
      }, fakeBook ? require("./ui/bbo-dual.cjs") : require("./ui/bbo-ui.cjs"));
      if (!result?.passed) throw Error("incomplete UI evidence");
      validateRestart(events);
      book.ui.push({mode:fakeBook ? "dual" : "sim", result, events});
      if (fakeBook) {
        book.visible = [];
        for (const { input, inputSha256, evidence } of result.steps) {
          if (require("node:crypto").createHash("sha256").update(JSON.stringify(input)).digest("hex") !== inputSha256)
            throw Error("changed upstream inputs");
          if (!evidence.actual) continue;
          const { id, extraVenues } = evidence.state;
          const sources = input.filter(x => x.venue === evidence.primaryVenue || x.venue === extraVenues)
            .map(x => ({ id:x.venue, entity:x.instrument + "/" + x.product, unit:x.unit, data:{bid:x.bid,ask:x.ask} }));
          book.visible.push({id, epoch:evidence.round, sources, cells:evidence.actual});
        }
      }
    }
  }
  const journal = rows.find(x => x.file.endsWith("/journal-stats.test.ts"));
  if (journal) journal.recovery = await require("./ledger-recovery.cjs")({ work, env, withChild, file: journal.file });
  return incompleteSuites.length ? {status:"incomplete",incompleteSuites,isolation:rows} : rows;
};
