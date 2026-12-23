#!/usr/bin/env node
"use strict";

// Changelog fragments: each PR adds changelog.d/<section>-<slug>.md instead of editing CHANGELOG.md, so
// parallel PRs never touch the same lines. `release` folds the fragments into CHANGELOG.md.
//   node scripts/changelog.cjs preview
//   node scripts/changelog.cjs check [--base <ref>]   (exit 2 on a problem)
//   node scripts/changelog.cjs release --version <x.y.z> [--date YYYY-MM-DD]

const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const SECTIONS = ["added", "changed", "deprecated", "removed", "fixed", "security"];
const TITLE = { added: "Added", changed: "Changed", deprecated: "Deprecated", removed: "Removed", fixed: "Fixed", security: "Security" };
const NAME = new RegExp(`^(${SECTIONS.join("|")})-[a-z0-9][a-z0-9-]*\\.md$`);
const UNRELEASED = "## [Unreleased]";
const STUB = `${UNRELEASED}\n\nEntries live in \`changelog.d/\` until a release folds them in (\`node scripts/changelog.cjs preview\`).\n`;

function fragments(root) {
  const dir = path.join(root, "changelog.d");
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((name) => name !== "README.md").sort().map((name) => {
    const text = fs.readFileSync(path.join(dir, name), "utf8").trim();
    const match = NAME.exec(name);
    return { name, section: match ? match[1] : null, text };
  });
}

function problems(list) {
  const out = [];
  for (const f of list) {
    if (!f.section) out.push(`${f.name}: name it <section>-<slug>.md, section one of ${SECTIONS.join(", ")}`);
    else if (!f.text.startsWith("- ")) out.push(`${f.name}: the entry is a Markdown list item starting with "- "`);
  }
  return out;
}

function render(list) {
  return SECTIONS.map((section) => {
    const items = list.filter((f) => f.section === section).map((f) => f.text);
    return items.length ? `### ${TITLE[section]}\n\n${items.join("\n")}\n` : "";
  }).filter(Boolean).join("\n");
}

function changedFiles(root, base) {
  const run = spawnSync("git", ["diff", "--name-only", `${base}...HEAD`], { cwd: root, encoding: "utf8" });
  if (run.status !== 0) throw new Error(`git diff against ${base} failed: ${run.stderr.trim()}`);
  return run.stdout.split("\n").filter(Boolean);
}

function changelogDiff(root, base) {
  const run = spawnSync("git", ["diff", "-U0", `${base}...HEAD`, "--", "CHANGELOG.md"], { cwd: root, encoding: "utf8" });
  return run.status === 0 ? run.stdout : "";
}

// A pull request may touch CHANGELOG.md only to release (add a version heading) or to move entries out
// into fragments (every added line belongs to the Unreleased stub).
function check(root, base) {
  const issues = problems(fragments(root));
  if (base) {
    const changed = changedFiles(root, base);
    const diff = changelogDiff(root, base);
    const added = diff.split("\n").filter((line) => line.startsWith("+") && !line.startsWith("+++")).map((line) => line.slice(1));
    const stubLines = new Set(STUB.split("\n"));
    const releasing = /^\+## \[\d+\.\d+\.\d+[^\]]*\]/m.test(diff);
    const onlyMovesOut = added.every((line) => !line.trim() || stubLines.has(line));
    if (changed.includes("CHANGELOG.md") && !releasing && !onlyMovesOut) {
      issues.push("CHANGELOG.md is edited without a release: add changelog.d/<section>-<slug>.md instead (see changelog.d/README.md)");
    }
  }
  return issues;
}

function release(root, version, date) {
  if (!/^\d+\.\d+\.\d+([-.][\w.]+)?$/.test(version || "")) throw new Error("--version must look like 1.2.3 or 1.2.3-beta.1");
  const list = fragments(root);
  const issues = problems(list);
  if (issues.length) throw new Error(issues.join("\n"));
  if (!list.length) throw new Error("no fragments in changelog.d/ to release");
  const file = path.join(root, "CHANGELOG.md");
  const text = fs.readFileSync(file, "utf8");
  const start = text.indexOf(UNRELEASED);
  if (start < 0) throw new Error(`CHANGELOG.md has no ${UNRELEASED} heading`);
  const next = text.indexOf("\n## [", start + UNRELEASED.length);
  const end = next < 0 ? text.length : next + 1;
  const block = `${STUB}\n## [${version}] - ${date}\n\n${render(list)}\n`;
  fs.writeFileSync(file, text.slice(0, start) + block + text.slice(end));
  for (const f of list) fs.rmSync(path.join(root, "changelog.d", f.name));
  return { version, date, entries: list.length };
}

function main(argv) {
  const [command, ...rest] = argv;
  const opt = (name) => { const i = rest.indexOf(name); return i >= 0 ? rest[i + 1] : undefined; };
  const root = path.resolve(__dirname, "..");
  if (command === "preview") return { code: 0, out: render(fragments(root)) || "(no fragments)\n" };
  if (command === "check") {
    const issues = check(root, opt("--base"));
    return { code: issues.length ? 2 : 0, out: issues.length ? `${issues.join("\n")}\n` : "OK changelog: fragments valid; CHANGELOG.md only changes at a release\n" };
  }
  if (command === "release") {
    const done = release(root, opt("--version"), opt("--date") || new Date().toISOString().slice(0, 10));
    return { code: 0, out: `released ${done.version} (${done.date}) with ${done.entries} entries\n` };
  }
  throw new Error("usage: changelog.cjs preview | check [--base <ref>] | release --version <x.y.z> [--date YYYY-MM-DD]");
}

if (require.main === module) {
  try {
    const { code, out } = main(process.argv.slice(2));
    process.stdout.write(out);
    process.exitCode = code;
  } catch (error) {
    process.stderr.write(`changelog: ${error.message}\n`);
    process.exitCode = 1;
  }
}

module.exports = { fragments, problems, render, check, release, SECTIONS, STUB };
