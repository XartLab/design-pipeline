"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const os = require("node:os");

// Keep project-owned assertions, SIM venue, clock, private DB and process lifecycle together.
const suites = [
  "ledger/src/order-trace", "ledger/src/slippage", "execution/src/fill-audit",
  "service/src/trading/store-rollback", "service/src/trading/trading-storage",
  "service/src/trading/trading-process", "service/src/monitor/service", "service/src/close-pipeline/pipeline",
].map(name => "packages/" + name + ".test.ts");

// Build a disposable service workspace from its declared dependency closure.
// Offline by default. Only the explicit cache warm-up may fetch npm packages.
function stage(root, work, env) {
  const deps = { vitest: "5.1.2", vite: "8.4.6" };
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
  execFileSync("npm", ["install", mode, "--ignore-scripts", "--legacy-peer-deps", "--no-audit", "--no-fund"],
    { cwd: work, env: { ...env, npm_config_cache: process.env.npm_config_cache || path.join(os.homedir(), ".npm") },
      timeout: 180000, stdio: "pipe" });
  for (const name of seen) {
    const link = path.join(work, "node_modules", name);
    fs.mkdirSync(path.dirname(link), { recursive: true });
    fs.symlinkSync(path.join(work, "packages", packages.get(name).dir), link, "dir");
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
    stage(source, work, env);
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
      const suite = report.testResults.find(row => row.name === path.join(root, file));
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
