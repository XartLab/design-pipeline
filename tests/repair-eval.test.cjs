"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { spawnSync } = require("node:child_process");
const { pathToFileURL } = require("node:url");

const repoRoot = path.resolve(__dirname, "..");
const runner = path.join(repoRoot, "evals/ablation/repair.mjs");
const fake = path.join(__dirname, "helpers/fake-repair-agent.cjs");
// import() takes a URL: a bare Windows path (D:...) is read as the scheme "d:" and refused
const load = () => import(pathToFileURL(runner).href);

const browser = (() => {
  try {
    require(path.join(repoRoot, "skill/scripts/browser-locate.cjs")).resolveBrowser();
    require.resolve("puppeteer-core", { paths: [repoRoot] });
    return false;
  } catch (error) {
    return `no browser for the repair eval (${error.message})`;
  }
})();

test("every repair case names a command, its targets, a prompt that names no command, a page and a reference fix", async () => {
  const { cases, loadCase } = await load();
  const commands = JSON.parse(fs.readFileSync(path.join(repoRoot, "skill/commands/commands.json"), "utf8")).commands.map((command) => command.name);
  const names = cases();
  assert.ok(names.length >= 6);
  for (const name of names) {
    const spec = loadCase(name);
    assert.ok(commands.includes(spec.command), `${name}: ${spec.command} is a command`);
    assert.ok(spec.targets.length && (spec.probe || spec.shift), name);
    assert.equal(/design-pipeline|\/[a-z-]+\b|audit\.|text-wrap|tabular|radius|hover:|min-height/.test(spec.prompt), false, `${name}: the prompt is a user's complaint, not a hint`);
    for (const dir of ["repo", "fixed"]) assert.ok(fs.existsSync(path.join(spec.dir, dir, spec.files[0])), `${name}/${dir}`);
  }
});

test("scoring: changed lines, tokens from the result event, routing from tool calls, and regressions only for new failures", async () => {
  const { changedLines, tokensUsed, routing, score, summary } = await load();
  assert.equal(changedLines("a\nb\nc", "a\nB\nc\nd"), 3);
  assert.equal(tokensUsed(`{"type":"assistant"}\n{"type":"result","usage":{"input_tokens":10,"cache_read_input_tokens":5,"output_tokens":2}}`), 17);
  assert.equal(tokensUsed("plain text"), "");
  const tool = (input) => JSON.stringify({ type: "assistant", message: { content: [{ type: "tool_use", input }] } });
  assert.deepEqual(routing(tool({ command: "node x/designer-pipeline.cjs route --commands --query y" }), "", "type"), { routed: true, commandRead: false });
  assert.deepEqual(routing(tool({ file_path: ".claude/skills/design-pipeline/commands/type.md" }), "", "type"), { routed: false, commandRead: true });
  const spec = { targets: ["audit.touch-hover"] };
  const baseline = { status: { "audit.touch-hover": "failed" }, failures: ["audit.touch-hover button", "audit.text-contrast p"] };
  assert.deepEqual(score(spec, baseline, { status: { "audit.touch-hover": "passed" }, failures: ["audit.text-contrast p", "audit.target-size a"] }, "x", "y"), { fixed: true, targets: "audit.touch-hover=passed", regressions: 1, changedLines: 2 });
  const table = summary("client\tvariant\tcase\tcommand\trun\tstatus\tfixed\ttargets\tregressions\tchangedLines\ttokens\trouted\tcommandRead\texit\tseconds\tworkdir\nc\tfull\tk\tt\t1\tok\t1\tx\t0\t2\t100\t1\t0\t0\t1\t\nc\tfull\tk\tt\t2\tok\t0\tx\t1\t4\t300\t0\t0\t0\t1\t");
  assert.match(table, /^k\tfull\t2\t0\.50\t0\.50\t2\t100\t0\.50\t0\.00$/m);
});

test("price-jitter accepts a fix scoped to the prices the user complained about", { skip: browser }, async (t) => {
  const { loadCase, measureCase } = await load();
  const spec = loadCase("price-jitter");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "price-jitter-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.copyFileSync(path.join(repoRoot, "skill/tools/art-motion/fonts/Inter-var.woff"), path.join(dir, "Inter-var.woff"));
  const page = fs.readFileSync(path.join(spec.dir, "repo", spec.files[0]), "utf8");
  const tools = { chrome: require(path.join(repoRoot, "skill/scripts/browser-locate.cjs")).resolveBrowser(), puppeteerModule: require.resolve("puppeteer-core", { paths: [repoRoot] }) };
  const status = async (html) => {
    fs.writeFileSync(path.join(dir, spec.files[0]), html);
    return (await measureCase(dir, spec, tools)).status["audit.tabular-numbers"];
  };
  assert.equal(await status(page), "failed");
  assert.equal(await status(page.replace("</style>", "td.price { font-variant-numeric: tabular-nums; }\n</style>")), "passed");
});

test("the runner tells a fixing agent from one that does nothing, with the real measurement", { skip: browser }, () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "repair-eval-"));
  try {
    for (const mode of ["good", "noop"]) {
      const run = spawnSync(process.execPath, [runner, "--client", "claude", "--command", JSON.stringify([process.execPath, fake, mode]), "--variants", "bare", "--cases", "sticky-hover,nested-corners", "--out", path.join(out, mode), "--work-root", path.join(out, "work"), "--allow-global-skill"], { encoding: "utf8", timeout: 300000 });
      assert.equal(run.status, 0, run.stderr);
      const rows = fs.readFileSync(path.join(out, mode, "repair.tsv"), "utf8").trim().split("\n").slice(1).map((line) => line.split("\t"));
      assert.equal(rows.length, 2);
      for (const row of rows) {
        assert.equal(row[5], "ok");
        assert.equal(row[6], mode === "good" ? "1" : "0", `${mode} ${row[2]}: ${row[7]}`);
        assert.equal(row[8], "0", "no new failures");
        assert.equal(row[10], "120");
      }
    }
  } finally {
    fs.rmSync(out, { recursive: true, force: true });
  }
});
