"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { spawnSync } = require("node:child_process");
const { fragments, problems, render, check, release, STUB } = require("../scripts/changelog.cjs");

const repoRoot = path.resolve(__dirname, "..");

function project(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "changelog-"));
  fs.mkdirSync(path.join(root, "changelog.d"));
  fs.writeFileSync(path.join(root, "CHANGELOG.md"), `# Changelog\n\nIntro.\n\n${STUB}\n## [1.0.0] - 2026-01-01\n\n### Added\n\n- Old.\n`);
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(root, "changelog.d", name), text);
  return root;
}
// autocrlf=false: with git for Windows' default the checked-out CHANGELOG.md is CRLF, the text edits below miss and a failed commit would go unnoticed
const git = (root, ...args) => {
  const run = spawnSync("git", ["-c", "core.autocrlf=false", "-c", "user.name=t", "-c", "user.email=t@t", ...args], { cwd: root, encoding: "utf8" });
  assert.equal(run.status, 0, `git ${args.join(" ")}: ${run.stderr}`);
  return run;
};

test("this repository's fragments are all valid and CHANGELOG.md keeps only the stub under Unreleased", () => {
  assert.deepEqual(problems(fragments(repoRoot)), []);
  const text = fs.readFileSync(path.join(repoRoot, "CHANGELOG.md"), "utf8");
  const unreleased = text.slice(text.indexOf("## [Unreleased]"), text.indexOf("\n## [", text.indexOf("## [Unreleased]") + 5) + 1);
  assert.equal(unreleased, STUB + "\n");
});

test("names and content are checked; sections render in Keep a Changelog order", () => {
  const root = project({ "fixed-b.md": "- Fixed B.\n", "added-a.md": "- Added A.\n", "added-z.md": "- Added Z.\n", "README.md": "ignored" });
  assert.deepEqual(problems(fragments(root)), []);
  assert.equal(render(fragments(root)), "### Added\n\n- Added A.\n- Added Z.\n\n### Fixed\n\n- Fixed B.\n");
  const bad = project({ "new-thing.md": "- x\n", "added-y.md": "no bullet\n", "added-Bad.md": "- x\n" });
  assert.equal(problems(fragments(bad)).length, 3);
});

test("release folds the fragments under a version heading, deletes them and keeps the stub and older entries", () => {
  const root = project({ "added-a.md": "- Added A.\n", "changed-c.md": "- Changed C.\n" });
  assert.deepEqual(release(root, "1.1.0", "2026-12-17"), { version: "1.1.0", date: "2026-12-17", entries: 2 });
  const text = fs.readFileSync(path.join(root, "CHANGELOG.md"), "utf8");
  assert.equal(text, `# Changelog\n\nIntro.\n\n${STUB}\n## [1.1.0] - 2026-12-17\n\n### Added\n\n- Added A.\n\n### Changed\n\n- Changed C.\n\n## [1.0.0] - 2026-01-01\n\n### Added\n\n- Old.\n`);
  assert.deepEqual(fs.readdirSync(path.join(root, "changelog.d")), []);
  assert.throws(() => release(root, "1.2.0", "2026-12-18"), /no fragments/);
  assert.throws(() => release(project({ "added-a.md": "- a\n" }), "v2", "2026-12-18"), /--version/);
});

test("check fails a pull request that edits CHANGELOG.md without a release and passes a fragment or a release", () => {
  const root = project({});
  for (const args of [["init", "-q"], ["add", "-A"], ["commit", "-qm", "base"], ["branch", "base"]]) git(root, ...args);
  fs.writeFileSync(path.join(root, "changelog.d", "added-x.md"), "- X.\n");
  git(root, "add", "-A"); git(root, "commit", "-qm", "fragment");
  assert.deepEqual(check(root, "base"), []);
  fs.appendFileSync(path.join(root, "CHANGELOG.md"), "\n- sneaked in\n");
  git(root, "commit", "-qam", "edit");
  assert.match(check(root, "base").join("\n"), /CHANGELOG\.md is edited without a release/);
  git(root, "reset", "-q", "--hard", "HEAD~1");
  const moved = fs.readFileSync(path.join(root, "CHANGELOG.md"), "utf8").replace("\n### Added\n\n- Old.\n", "\n");
  fs.writeFileSync(path.join(root, "CHANGELOG.md"), moved);
  git(root, "commit", "-qam", "move entries out");
  assert.deepEqual(check(root, "base"), [], "removing entries (moving them to fragments) is allowed");
  git(root, "reset", "-q", "--hard", "HEAD~1");
  release(root, "1.1.0", "2026-12-17");
  git(root, "add", "-A"); git(root, "commit", "-qm", "release");
  assert.deepEqual(check(root, "base"), []);
});

test("the CLI previews and exits 2 when a fragment is malformed", () => {
  // The CLI resolves its project from its own location, so run a copy inside a fixture, not the repository's changelog.d/
  const root = project({});
  fs.mkdirSync(path.join(root, "scripts"));
  fs.copyFileSync(path.join(repoRoot, "scripts/changelog.cjs"), path.join(root, "scripts/changelog.cjs"));
  const cli = (...args) => {
    const run = spawnSync(process.execPath, [path.join(root, "scripts/changelog.cjs"), ...args], { encoding: "utf8" });
    return [run.status, run.stdout];
  };
  assert.deepEqual(cli("preview"), [0, "(no fragments)\n"]);
  fs.writeFileSync(path.join(root, "changelog.d", "changed-c.md"), "- Changed C.\n");
  fs.writeFileSync(path.join(root, "changelog.d", "added-a.md"), "- Added A.\n");
  assert.deepEqual(cli("preview"), [0, "### Added\n\n- Added A.\n\n### Changed\n\n- Changed C.\n"]);
  assert.equal(cli("check")[0], 0);
  fs.writeFileSync(path.join(root, "changelog.d", "added-bad.md"), "no bullet\n");
  const [code, out] = cli("check");
  assert.equal(code, 2);
  assert.match(out, /^added-bad\.md: the entry is a Markdown list item/);
});
