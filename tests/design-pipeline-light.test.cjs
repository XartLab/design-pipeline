"use strict";


const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const test = require("node:test");
const { skillMetadata } = require("../scripts/import-ui-craft-sources.cjs");
const { storedPath } = require("../skill/scripts/upstream-path.cjs");

const repoRoot = path.resolve(__dirname, "..");
const lightRoot = path.join(repoRoot, "skill-light");
const manifestPath = path.join(lightRoot, "references/package-resources.json");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const sharedRoot = path.join(repoRoot, manifest.shared.root);
const skillText = fs.readFileSync(path.join(lightRoot, "SKILL.md"), "utf8");
const houseRules = fs.readFileSync(path.join(lightRoot, "references/house-rules.md"), "utf8");

// A path in the light package lives under skill-light/, or under the shared root when the
// manifest shares it.
function resolvePackaged(relative) {
  const normal = path.normalize(relative);
  const shared = manifest.shared.paths.some(prefix => normal === path.normalize(prefix) || normal.startsWith(path.normalize(prefix) + path.sep));
  return path.join(shared ? sharedRoot : lightRoot, relative);
}

function routeRows() {
  const lines = skillText.split(/\r?\n/);
  const start = lines.indexOf("## Route the job");
  const end = lines.findIndex((line, index) => index > start && line.startsWith("## "));
  return lines.slice(start, end).filter(line => /^\| (?!The job|---)/.test(line));
}

function run(command, args, cwd, env = {}) {
  const result = spawnSync(command, args, { cwd, encoding: "utf8", windowsHide: true, env: { ...process.env, ...env }, maxBuffer: 64 * 1024 * 1024 });
  assert.equal(result.error, undefined, result.error?.message);
  return result;
}

test("the light skill entry is design-pipeline-light and needs no CLI, state file or gate", () => {
  const { name, description } = skillMetadata(skillText);
  assert.equal(name, "design-pipeline-light");
  assert.ok(description.length > 100 && description.length <= 1024, "description length");
  assert.match(description, /design-pipeline\.$/, "description ends with the hand-off");
  for (const forbidden of ["designer-pipeline", "state.json", "--project-root"]) {
    assert.equal(skillText.includes(forbidden), false, forbidden);
  }
  assert.match(skillText, /## Hand off to design-pipeline/);
});

test("every route row names exactly one vendored file that the light package ships", () => {
  const rows = routeRows();
  assert.ok(rows.length >= 18, "route rows");
  for (const row of rows) {
    const vendored = [...row.matchAll(/`(vendor\/[^`]+)`/g)].map(match => match[1]);
    assert.equal(vendored.length, 1, row);
    assert.ok(fs.statSync(resolvePackaged(vendored[0]), { throwIfNoEntry: false })?.isFile(), `${row}: ${vendored[0]}`);
    const bundle = vendored[0].split("/")[1];
    assert.ok(manifest.shared.paths.includes(`vendor/${bundle}`), `${row}: bundle ${bundle} is not shared into the light package`);
  }
});

test("every bundled Emil skill has a direct Light route", () => {
  const routes = routeRows().join("\n");
  const upstream = resolvePackaged("vendor/emil-skills/upstream");
  const skills = fs.readdirSync(path.join(upstream, "skills"), { withFileTypes: true })
    .filter(entry => entry.isDirectory() && fs.existsSync(path.join(upstream, "skills", entry.name, "UPSTREAM-SKILL.md")));
  assert.ok(skills.length >= 22);
  for (const skill of skills) {
    const file = "vendor/emil-skills/upstream/skills/" + skill.name + "/UPSTREAM-SKILL.md";
    assert.ok(routes.includes(file), "no route for " + skill.name);
  }
  assert.ok(routes.includes("vendor/ui-perspective-shots/upstream/skills/ui-perspective-shots/UPSTREAM-SKILL.md"));
});

test("the shared tutorial guide links all bundled companion documents", () => {
  const file = "references/emil-tutorials.md";
  const guide = fs.readFileSync(resolvePackaged(file), "utf8");
  assert.ok(skillText.includes(file));
  const vendor = JSON.parse(fs.readFileSync(resolvePackaged("vendor/emil-skills/manifest.json"), "utf8"));
  for (const { path: name } of vendor.snapshot.objects) {
    if (!name.endsWith(".md") || name.endsWith("/SKILL.md")) continue;
    assert.ok(guide.includes("](../vendor/emil-skills/upstream/" + name + ")"), name);
  }
});

test("house rules set precedence, map upstream links and keep acceptance with the owner", () => {
  assert.match(houseRules, /`DESIGN\.md`, `MOTION\.md`/);
  assert.match(houseRules, /prefers-reduced-motion/);
  assert.match(houseRules, /letter-spacing: 0/);
  assert.match(houseRules, /Never say the owner accepted/);
  const mapped = "vendor/emil-skills/upstream/skills/choreograph/UPSTREAM-SKILL.md";
  assert.ok(houseRules.includes(`\`../choreograph/SKILL.md\` →\n  \`${mapped}\``), "choreograph mapping");
  assert.ok(fs.existsSync(resolvePackaged(mapped)));
});

test("local links in the light skill resolve inside the light package", () => {
  for (const file of ["SKILL.md", ...manifest.shared.paths.filter(name => name.endsWith(".md")), ...fs.readdirSync(path.join(lightRoot, "references")).filter(name => name.endsWith(".md")).map(name => `references/${name}`)]) {
    const text = fs.readFileSync(resolvePackaged(file), "utf8");
    for (const [, target] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^https?:/.test(target)) continue;
      const relative = path.posix.normalize(path.posix.join(path.posix.dirname(file), target.split("#")[0]));
      assert.ok(fs.existsSync(resolvePackaged(relative)), `${file} links ${target}`);
    }
  }
});

test("the light manifest lists its references and only the bundles it routes to", () => {
  assert.equal(manifest.packageRoot, "skill-light");
  assert.equal(manifest.package.name, "design-pipeline-light");
  assert.deepEqual(manifest.shared, { root: "skill", paths: ["references/emil-tutorials.md", "references/design-engineering.md", "references/frontend-practice.md", "references/frontend-checks.md", "vendor/emil-skills", "vendor/ui-perspective-shots"] });
  assert.ok(skillText.includes("UPSTREAM-SKILL.md#tooltips-skip-delay-on-subsequent-hovers"));
  assert.ok(skillText.includes("design-engineering.md#loading-geometry"));
  assert.ok(!skillText.includes("frontend-procedures"));
  for (const file of manifest.required) assert.ok(fs.existsSync(resolvePackaged(file)), file);
  for (const reference of fs.readdirSync(path.join(lightRoot, "references")).filter(name => name.endsWith(".md"))) {
    assert.ok(manifest.required.includes(`references/${reference}`), reference);
  }
  assert.equal(fs.existsSync(path.join(lightRoot, "vendor")), false, "skill-light/vendor must not exist; bundles are shared from skill/vendor");
});

test("the light package holds one SKILL.md, its references and the shared bundles, and nothing else", t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "design-pipeline-light-package-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const env = { PACKAGE_VERSION: "0.0.0-dev", RELEASE_MODE: "0", GITHUB_REF_NAME: "", SOURCE_DATE_EPOCH: "1791504000" };
  const build = out => run(process.execPath, [path.join(repoRoot, "scripts/package.cjs"), "--manifest", path.relative(repoRoot, manifestPath), "--output-root", out], repoRoot, env);
  const first = build(path.join(root, "a"));
  assert.equal(first.status, 0, first.stderr || first.stdout);
  assert.deepEqual(fs.readdirSync(path.join(root, "a")).sort(), ["checksums-light.txt", "design-pipeline-light-skill.tgz", "design-pipeline-light-skill.zip"]);
  const second = build(path.join(root, "b"));
  assert.equal(second.status, 0, second.stderr || second.stdout);
  assert.equal(fs.readFileSync(path.join(root, "a/checksums-light.txt"), "utf8"), fs.readFileSync(path.join(root, "b/checksums-light.txt"), "utf8"), "reproducible");

  const listed = run("tar", ["-tzf", "design-pipeline-light-skill.tgz"], path.join(root, "a"));
  assert.equal(listed.status, 0, listed.stderr);
  const files = listed.stdout.split(/\r?\n/).filter(entry => entry && !entry.endsWith("/"));
  assert.ok(files.every(entry => entry.startsWith("design-pipeline-light/")));
  const inside = files.map(entry => entry.slice("design-pipeline-light/".length));
  assert.deepEqual(inside.filter(file => path.posix.basename(file) === "SKILL.md"), ["SKILL.md"]);
  const expected = ["SKILL.md", "agents/openai.yaml", "PACKAGE.json", ".claude-plugin/plugin.json",
    ...fs.readdirSync(path.join(lightRoot, "references")).map(name => `references/${name}`)];
  for (const bundle of manifest.shared.paths) {
    if (bundle.startsWith("references/")) { expected.push(bundle); continue; }
    const vendorManifest = JSON.parse(fs.readFileSync(path.join(sharedRoot, bundle, "manifest.json"), "utf8"));
    expected.push(`${bundle}/manifest.json`, ...vendorManifest.snapshot.objects.map(object => `${bundle}/upstream/${storedPath(object.path)}`));
  }
  assert.deepEqual([...inside].sort(), expected.sort());

  const extracted = run("tar", ["-xzf", "design-pipeline-light-skill.tgz", "design-pipeline-light/PACKAGE.json", "design-pipeline-light/.claude-plugin/plugin.json", "design-pipeline-light/references/frontend-practice.md"], path.join(root, "a"));
  assert.equal(extracted.status, 0, extracted.stderr);
  assert.deepEqual(fs.readFileSync(path.join(root, "a/design-pipeline-light/references/frontend-practice.md")), fs.readFileSync(resolvePackaged("references/frontend-practice.md")));
  assert.equal(JSON.parse(fs.readFileSync(path.join(root, "a/design-pipeline-light/PACKAGE.json"), "utf8")).name, "design-pipeline-light");
  const plugin = JSON.parse(fs.readFileSync(path.join(root, "a/design-pipeline-light/.claude-plugin/plugin.json"), "utf8"));
  assert.equal(plugin.name, "design-pipeline-light");
  assert.equal(plugin.skills, "./");
});

test("a shared path that is missing or also present in the light root stops packaging", t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "design-pipeline-light-bad-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const bad = path.join(root, "package-resources.json");
  fs.writeFileSync(bad, JSON.stringify({ ...manifest, shared: { root: "skill", paths: ["vendor/not-a-bundle"] }, required: [] }));
  const result = run(process.execPath, [path.join(repoRoot, "scripts/package.cjs"), "--manifest", bad, "--output-root", path.join(root, "out")], repoRoot, { PACKAGE_VERSION: "0.0.0-dev", RELEASE_MODE: "0", GITHUB_REF_NAME: "" });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /shared package path is missing: skill\/vendor\/not-a-bundle/);
  assert.equal(fs.existsSync(path.join(root, "out")), false);
});

test("release uploads both packages from separate output roots", () => {
  const workflow = fs.readFileSync(path.join(repoRoot, ".github/workflows/release.yml"), "utf8");
  assert.match(workflow, /npm run package:skill -- --output-root dist\n/);
  assert.match(workflow, /npm run package:skill -- --manifest skill-light\/references\/package-resources\.json --output-root dist-light\n/);
  for (const file of ["dist/design-pipeline-skill.zip", "dist/checksums.txt", "dist-light/design-pipeline-light-skill.tgz", "dist-light/design-pipeline-light-skill.zip", "dist-light/checksums-light.txt"]) {
    assert.ok(workflow.includes(`            ${file}\n`), file);
  }
});

test("Light and craft use the same source and model judgment section", () => {
  const guide = fs.readFileSync(resolvePackaged("references/emil-tutorials.md"), "utf8");
  const commands = JSON.parse(fs.readFileSync(path.join(sharedRoot, "commands/commands.json"), "utf8")).commands;
  const craft = commands.find(command => command.name === "craft");
  assert.ok(craft.steps.some(step => step.includes("--reference emil-tutorials --section design-judgment")));
  assert.ok(houseRules.includes("emil-tutorials.md#design-judgment"));
  assert.match(guide, /^## Design judgment$/m);
  assert.match(guide, /^### Emil’s design philosophy$/m);
  assert.match(guide, /^### Codex’s design judgment$/m);
});
