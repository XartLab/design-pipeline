"use strict";


const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const test = require("node:test");
const { canonicalTree } = require("../scripts/git-tree-snapshot.cjs");
const { REVIEWED, SKILL_SETS, reviewedBoundary, reviewedScope, reviewedSkills, skillMetadata } = require("../scripts/import-ui-craft-sources.cjs");
const { storedPath } = require("../skill/scripts/upstream-path.cjs");
const { restoreUpstreamNames, storedTree, upstreamFilesIn } = require("./helpers/upstream-names.cjs");
const { DATE, SHA1, TIME, lockedSource } = require("./helpers/locked-source.cjs");

const repoRoot = path.resolve(__dirname, "..");
const skillRoot = path.join(repoRoot, "skill");
const vendorRoot = path.join(skillRoot, "vendor");
const GUIDES = ["references/ui-craft-sources.md", "references/react-doctor.md", ...Object.keys(SKILL_SETS).map(name => `references/${name}.md`)];
const GUIDE_ANCHORS = ["emil-design-eng", "emilkowalski-skills", "ui-perspective-shots", "make-interfaces-feel-better", "fixing-accessibility", "shadcn", "playwright-cli", "react-doctor"];
const BOUNDARY = { mode: "built-in-reference-adaptation", installsUpstreamDependencies: false, executesUpstreamCommands: false, fetchesRemotePrompts: false, changesProjectRuntime: false };

// A bundle holds exactly its scope at the locked upstream revision: its skill folders and extra paths
// plus the listed root files. The inventory follows upstream; the lock's treeSha256 pins the bytes.
const inScope = (name, file) => reviewedScope(REVIEWED[name]).some(prefix => file.startsWith(prefix)) || REVIEWED[name].rootFiles.includes(file);

function run(command, args, cwd, env = {}) {
  const result = spawnSync(command, args, { cwd, encoding: "utf8", windowsHide: true, env: { ...process.env, ...env }, maxBuffer: 64 * 1024 * 1024 });
  assert.equal(result.error, undefined, result.error?.message);
  return result;
}

const sha256 = content => crypto.createHash("sha256").update(content).digest("hex");
const gitBlobId = content => crypto.createHash("sha1").update(`blob ${content.length}\0`).update(content).digest("hex");

// Every stored byte matches its manifest object, and the tree hash matches the lock.
function verifyObjects(manifest, upstream, files, locked) {
  assert.deepEqual(manifest.snapshot.objects.map(object => object.path).sort(), files);
  assert.equal(manifest.snapshot.root, "upstream");
  let bytes = 0;
  for (const object of manifest.snapshot.objects) {
    const content = fs.readFileSync(path.join(upstream, storedPath(object.path)));
    bytes += content.length;
    assert.ok(["100644", "100755"].includes(object.mode), object.path);
    assert.equal(object.size, content.length, object.path);
    assert.equal(object.oid, gitBlobId(content), object.path);
    assert.equal(object.sha256, sha256(content), object.path);
  }
  assert.equal(manifest.snapshot.fileCount, files.length);
  assert.equal(manifest.snapshot.byteCount, bytes);
  assert.equal(manifest.snapshot.treeSha256, locked.treeSha256);
  assert.equal(canonicalTree(upstream, files), locked.treeSha256);
  assert.deepEqual(manifest.snapshot.executableFiles, manifest.snapshot.objects.filter(object => object.mode === "100755").map(object => object.path).sort());
}

function verifyMitLicense(name, license, manifest, upstream) {
  const text = fs.readFileSync(path.join(upstream, license.file), "utf8");
  assert.ok(text.split(/\r?\n/).some(line => line.trim() === license.copyright), `${name} copyright line`);
  assert.ok(text.startsWith("MIT License") && text.includes("Permission is hereby granted, free of charge"), name);
  assert.deepEqual(manifest.licenses, [{ path: `upstream/${license.file}`, license: "MIT", copyright: license.copyright }]);
}

// A skill set holds every `skills/<folder>/` plus its root files, one manifest skill per folder.
function verifySkillSet(name, root) {
  const set = SKILL_SETS[name];
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
  const upstream = path.join(root, "upstream");
  const locked = lockedSource(name);
  assert.deepEqual(fs.readdirSync(root).sort(), ["manifest.json", "upstream"]);
  assert.equal(manifest.schema, `design-pipeline.${name}-source.v1`);
  assert.equal(manifest.name, name);
  assert.equal(manifest.source.repository, set.repository);
  assert.equal(manifest.source.revision, locked.revision);
  assert.match(manifest.source.gitTree, SHA1);
  assert.match(manifest.source.committedAt, TIME);
  assert.equal(manifest.source.license, set.license.spdx);
  assert.match(manifest.source.reviewedAt, DATE);
  assert.deepEqual(manifest.source.scope, ["skills/**", ...set.rootFiles]);
  assert.match(manifest.source.contentHashScope, /^every skill folder and root metadata: .*gitTree is the upstream repository root, not this scoped snapshot$/);

  const files = upstreamFilesIn(upstream);
  assert.deepEqual(files.filter(file => !file.startsWith("skills/") && !set.rootFiles.includes(file)), [], `${name} files outside its scope`);
  for (const file of set.rootFiles) assert.ok(files.includes(file), `${name} lacks ${file}`);
  verifyObjects(manifest, upstream, files, locked);

  const folders = [...new Set(files.map(file => file.split("/")).filter(parts => parts.length > 2).map(parts => parts[1]))].sort();
  assert.ok(folders.length > 1, `${name} holds its skill folders`);
  assert.deepEqual(manifest.skills, folders.map(folder => {
    const entry = `skills/${folder}/SKILL.md`;
    assert.ok(files.includes(entry), `${name} lacks ${entry}`);
    const metadata = skillMetadata(fs.readFileSync(path.join(upstream, storedPath(entry)), "utf8"));
    assert.equal(metadata.name, folder, entry);
    assert.ok(metadata.description.length > 20, entry);
    return { name: folder, path: `upstream/${entry}`, description: metadata.description };
  }));
  verifyMitLicense(name, set.license, manifest, upstream);
  assert.deepEqual(manifest.boundary, { ...BOUNDARY, agentMayRun: set.agentMayRun });
  for (const file of set.agentMayRun) assert.ok(files.includes(file), `${name} lacks runnable ${file}`);
  return manifest;
}

function verifySnapshot(name, root) {
  const reviewed = REVIEWED[name];
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
  const upstream = path.join(root, "upstream");
  const locked = lockedSource(name);
  const skills = reviewedSkills(reviewed);
  const skillEntries = skills.map(skill => `skills/${skill}/SKILL.md`);
  assert.deepEqual(fs.readdirSync(root).sort(), ["manifest.json", "upstream"]);
  assert.equal(manifest.schema, "design-pipeline.ui-craft-source.v1");
  assert.equal(manifest.name, name);
  assert.equal(manifest.source.repository, reviewed.repository);
  assert.equal(manifest.source.revision, locked.revision);
  assert.match(manifest.source.gitTree, SHA1);
  assert.match(manifest.source.committedAt, TIME);
  assert.equal(manifest.source.license, reviewed.license.spdx);
  assert.match(manifest.source.reviewedAt, DATE);
  assert.deepEqual(manifest.source.scope, [...reviewedScope(reviewed).map(prefix => `${prefix}**`), ...reviewed.rootFiles]);
  assert.match(manifest.source.contentHashScope, /^selected skill and root metadata: .*gitTree is the upstream repository root, not this scoped snapshot$/);

  const files = upstreamFilesIn(upstream);
  assert.deepEqual(files.filter(file => !inScope(name, file)), [], `${name} files outside its scope`);
  for (const file of [...skillEntries, ...reviewed.rootFiles]) assert.ok(files.includes(file), `${name} lacks ${file}`);
  verifyObjects(manifest, upstream, files, locked);
  assert.deepEqual(manifest.snapshot.executableFiles, [], `${name} holds no executable file`);

  assert.deepEqual(manifest.skills, skillEntries.map((entry, index) => {
    const metadata = skillMetadata(fs.readFileSync(path.join(upstream, storedPath(entry)), "utf8"));
    assert.equal(metadata.name, skills[index]);
    assert.ok(metadata.description.length > 20, `${name} ${skills[index]}`);
    return { name: skills[index], path: `upstream/${entry}`, description: metadata.description };
  }));

  const license = reviewed.license;
  const text = fs.readFileSync(path.join(upstream, license.file), "utf8");
  assert.ok(text.split(/\r?\n/).some(line => line.trim() === license.copyright), `${name} copyright line`);
  if (license.kind === "mit-file") {
    verifyMitLicense(name, license, manifest, upstream);
  } else {
    assert.match(text, /^\s*Apache License\r?\n\s*Version 2\.0, January 2004\r?\n/);
    assert.equal(license.copyright, "Copyright (c) Microsoft Corporation.");
    assert.deepEqual(manifest.licenses, [{ path: "upstream/LICENSE", license: "Apache-2.0", copyright: license.copyright, notice: "No NOTICE file exists at the reviewed revision." }]);
    assert.deepEqual(files.filter(file => /^notice(?:\.|$)/i.test(path.posix.basename(file))), []);
  }
  assert.deepEqual(manifest.boundary, reviewedBoundary(reviewed));
  return manifest;
}

test("the four reviewed UI craft sources and the emil and ibelick skill sets are exactly the contracted bundles; React Doctor is not vendored", () => {
  assert.deepEqual(Object.keys(REVIEWED), ["ui-perspective-shots", "make-interfaces-feel-better", "shadcn", "playwright-cli"]);
  assert.deepEqual(Object.keys(SKILL_SETS), ["emil-skills", "ibelick-skills"]);
  // Only ui-perspective-shots runs upstream code, and only in a separate shots project.
  assert.deepEqual(Object.keys(REVIEWED).filter(name => reviewedBoundary(REVIEWED[name]).executesUpstreamCommands), ["ui-perspective-shots"]);
  assert.equal(fs.existsSync(path.join(vendorRoot, "react-doctor")), false);
  // fixing-accessibility is one folder of the ibelick-skills bundle, not a bundle of its own.
  assert.equal(fs.existsSync(path.join(vendorRoot, "fixing-accessibility")), false);
  assert.throws(() => lockedSource("fixing-accessibility"), /has no fixing-accessibility/);
});

// Each bundle with its verifier, the skill folder the integrity test corrupts and a root file it removes.
const BUNDLES = [
  ...Object.keys(REVIEWED).map(name => ({ name, verify: verifySnapshot, skill: reviewedSkills(REVIEWED[name])[0], rootFile: REVIEWED[name].rootFiles[0] })),
  ...Object.keys(SKILL_SETS).map(name => ({
    name, verify: verifySkillSet, rootFile: SKILL_SETS[name].rootFiles[0],
    skill: JSON.parse(fs.readFileSync(path.join(vendorRoot, name, "manifest.json"), "utf8")).skills[0].name,
  })),
];

test("the dropped 12-principles-of-animation bundle leaves no route, lock entry or catalog link behind (#264)", () => {
  assert.equal(fs.existsSync(path.join(vendorRoot, "12-principles-of-animation")), false);
  assert.throws(() => lockedSource("12-principles-of-animation"), /has no 12-principles-of-animation/);
  const shipped = ["SKILL.md", ...fs.readdirSync(path.join(skillRoot, "references"), { recursive: true }).map(file => path.join("references", file)), "vendor/README.md"]
    .filter(file => fs.statSync(path.join(skillRoot, file)).isFile());
  for (const file of shipped) assert.equal(fs.readFileSync(path.join(skillRoot, file), "utf8").includes("12-principles-of-animation"), false, file);
});

for (const { name, verify, skill, rootFile } of BUNDLES) {
  test(`${name} preserves its reviewed scoped blobs, license evidence and inert boundary`, () => {
    verify(name, path.join(vendorRoot, name));
  });

  test(`${name} integrity check rejects changed, missing, added and rehashed bytes`, t => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), `design-pipeline-ui-craft-${name}-`));
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));
    fs.cpSync(path.join(vendorRoot, name), root, { recursive: true });
    verify(name, root);
    const entry = path.join(root, "upstream/skills", skill, "UPSTREAM-SKILL.md");
    const original = fs.readFileSync(entry);
    fs.writeFileSync(entry, Buffer.concat([original, Buffer.from("\nunreviewed\n")]));
    assert.throws(() => verify(name, root), assert.AssertionError);

    // Rehash the manifest to the corrupted bytes: the lock's tree hash still rejects it.
    const manifestFile = path.join(root, "manifest.json");
    const pristine = fs.readFileSync(manifestFile);
    const rehashed = JSON.parse(pristine);
    const changed = fs.readFileSync(entry);
    const object = rehashed.snapshot.objects.find(item => item.path === `skills/${skill}/SKILL.md`);
    rehashed.snapshot.byteCount += changed.length - object.size;
    Object.assign(object, { size: changed.length, oid: gitBlobId(changed), sha256: sha256(changed) });
    rehashed.snapshot.treeSha256 = storedTree(path.join(root, "upstream"));
    fs.writeFileSync(manifestFile, `${JSON.stringify(rehashed, null, 2)}\n`);
    assert.throws(() => verify(name, root), assert.AssertionError);
    fs.writeFileSync(manifestFile, pristine);
    fs.writeFileSync(entry, original);
    verify(name, root);

    const removed = path.join(root, "upstream", rootFile);
    const removedBytes = fs.readFileSync(removed);
    fs.rmSync(removed);
    assert.throws(() => verify(name, root), assert.AssertionError);
    fs.writeFileSync(removed, removedBytes);
    fs.writeFileSync(path.join(root, "upstream/skills", skill, "unreviewed.md"), "unreviewed\n");
    assert.throws(() => verify(name, root), assert.AssertionError);
  });
}

test("package resources list exactly every vendored UI craft file, its manifest and every guide", () => {
  const resources = JSON.parse(fs.readFileSync(path.join(skillRoot, "references/package-resources.json"), "utf8"));
  for (const guide of GUIDES) assert.equal(resources.required.filter(file => file === guide).length, 1, guide);
  assert.deepEqual(resources.required.filter(file => file.startsWith("vendor/react-doctor/")), []);
  for (const { name } of BUNDLES) {
    const listed = resources.required.filter(file => file.startsWith(`vendor/${name}/`));
    assert.equal(new Set(listed).size, listed.length, name);
    const objects = JSON.parse(fs.readFileSync(path.join(vendorRoot, name, "manifest.json"), "utf8")).snapshot.objects;
    const expected = [`vendor/${name}/manifest.json`, ...objects.map(object => `vendor/${name}/upstream/${storedPath(object.path)}`)].sort();
    assert.deepEqual([...listed].sort(), expected);
  }
});

test("review checklist ids run UC-01 upward without a gap, and every row states its check and its sources", () => {
  const lines = fs.readFileSync(path.join(skillRoot, GUIDES[0]), "utf8").split(/\r?\n/);
  const start = lines.indexOf("## Review checklist");
  const end = lines.indexOf("## Precedence");
  assert.ok(start > 0 && end > start, "the guide has a review checklist before Precedence");
  const isRow = line => /^\| UC-/.test(line);
  const rows = lines.slice(start, end).filter(isRow).map(line => line.replace(/^\| /, "").replace(/ \|$/, "").split(" | "));
  assert.ok(rows.length >= 62, "UC-01 to UC-62");
  assert.deepEqual(rows.map(row => row[0]), rows.map((row, index) => `UC-${String(index + 1).padStart(2, "0")}`));
  // The checklist is the one place a UC id is defined.
  assert.equal(lines.filter(isRow).length, rows.length);
  for (const [id, check, sources, ...rest] of rows) {
    assert.deepEqual(rest, [], `${id} has exactly three cells`);
    assert.ok(check.length > 40, `${id} states a check`);
    // A source is a key or path in backticks, a link to a project guide, or the archived-bundle note.
    assert.match(sources, /`[^`]+`|\]\([^)]+\)|^from the former /, `${id} names its source`);
  }
  // The rows added from the pinned rule lists cite them by key, and the guide explains the keys.
  for (const [id, , sources] of rows.slice(29)) assert.match(sources, /`(WIG|BU|FMP|FM|UIW|DF)`/, `${id} cites the upstream rule list`);
  const guide = lines.join("\n");
  for (const key of ["WIG", "BU", "FMP", "FM", "UIW", "DF"]) assert.match(guide, new RegExp(`\`${key}\` is\\s`), `source key ${key} is explained`);
  // Every new checklist row is a review record, so the QA checklist names each one.
  const qa = fs.readFileSync(path.join(skillRoot, "references/qa-checklist.md"), "utf8");
  for (const [id] of rows.slice(44)) assert.ok(qa.includes(`\`${id}\``), `qa-checklist.md names ${id}`);
});

function rejectionFixture(t, name) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `design-pipeline-ui-craft-import-${name}-`));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, "scripts"));
  fs.mkdirSync(path.join(root, "skill/scripts"), { recursive: true });
  fs.copyFileSync(path.join(repoRoot, "skill/scripts/upstream-path.cjs"), path.join(root, "skill/scripts/upstream-path.cjs"));
  for (const file of ["import-ui-craft-sources.cjs", "git-tree-snapshot.cjs"]) fs.copyFileSync(path.join(repoRoot, "scripts", file), path.join(root, "scripts", file));
  const destination = path.join(root, "skill/vendor", name);
  fs.mkdirSync(destination, { recursive: true });
  fs.writeFileSync(path.join(destination, "manifest.json"), "previous snapshot\n");
  fs.writeFileSync(path.join(destination, "preserved.txt"), "previous bytes\n");
  const before = storedTree(destination);
  const source = path.join(root, "source");
  fs.cpSync(path.join(vendorRoot, name, "upstream"), source, { recursive: true });
  restoreUpstreamNames(source);
  // An out-of-scope sibling proves the include filter keeps it out of the inventory.
  fs.mkdirSync(path.join(source, "apps"));
  fs.writeFileSync(path.join(source, "apps/out-of-scope.txt"), "outside the reviewed scope\n");
  const git = args => { const result = run("git", args, source); assert.equal(result.status, 0, result.stderr); };
  git(["init", "--quiet"]);
  git(["config", "core.autocrlf", "false"]);
  const commit = () => {
    git(["add", "--force", "--all", "."]);
    git(["-c", "user.name=UI Craft Test", "-c", "user.email=ui-craft-test@example.invalid", "commit", "--quiet", "--allow-empty", "-m", "fixture"]);
  };
  commit();
  const rejects = (pattern, args = ["--name", name, "--source", source, "--reviewed-at", "2026-10-13"]) => {
    const result = run(process.execPath, [path.join(root, "scripts/import-ui-craft-sources.cjs"), ...args], root);
    assert.equal(result.status, 1, result.stdout);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /^FAIL /);
    assert.match(result.stderr, pattern);
    assert.equal(storedTree(destination), before);
    assert.deepEqual(fs.readdirSync(path.dirname(destination)), [name]);
  };
  return { source, commit, rejects };
}

test("UI craft import rejects unknown, invalid, unreviewed, dirty and mismatched input without replacing prior output", t => {
  const name = "shadcn";
  const { source, commit, rejects } = rejectionFixture(t, name);
  rejects(/unknown option: --force/, ["--name", name, "--source", source, "--reviewed-at", "2026-10-13", "--force"]);
  rejects(/--name must be one of/, ["--name", "react-doctor", "--source", source, "--reviewed-at", "2026-10-13"]);
  rejects(/valid YYYY-MM-DD/, ["--name", name, "--source", source, "--reviewed-at", "2026-02-30"]);
  const entry = path.join(source, "skills/shadcn/SKILL.md");
  const entryBytes = fs.readFileSync(entry);
  fs.appendFileSync(entry, "dirty\n");
  rejects(/tracked working-tree changes/);
  fs.writeFileSync(entry, entryBytes);
  const license = path.join(source, "LICENSE.md");
  const licenseBytes = fs.readFileSync(license);
  fs.writeFileSync(license, "MIT License\n\nCopyright (c) 2023 someone else\n");
  commit();
  rejects(/LICENSE\.md does not match reviewed shadcn MIT attribution/);
  fs.writeFileSync(license, licenseBytes);
  fs.writeFileSync(entry, entryBytes.toString("utf8").replace(/^name: shadcn$/m, "name: shadcn-fork"));
  commit();
  rejects(/frontmatter name does not match reviewed shadcn entry/);
  fs.rmSync(entry);
  rejects(/missing skills\/shadcn\/SKILL\.md/);
});

test("UI craft import takes whatever revision the clean checkout is at and records it", t => {
  const { source } = rejectionFixture(t, "make-interfaces-feel-better");
  const root = path.dirname(source);
  const result = run(process.execPath, [path.join(root, "scripts/import-ui-craft-sources.cjs"), "--name", "make-interfaces-feel-better", "--source", source, "--reviewed-at", "2026-11-04"], root);
  assert.equal(result.status, 0, result.stderr);
  const head = run("git", ["rev-parse", "HEAD"], source).stdout.trim();
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "skill/vendor/make-interfaces-feel-better/manifest.json"), "utf8"));
  assert.equal(manifest.source.revision, head);
  assert.equal(manifest.source.reviewedAt, "2026-11-04");
  assert.equal(manifest.snapshot.treeSha256, lockedSource("make-interfaces-feel-better").treeSha256, "same bytes, same content hash at any revision");
  assert.deepEqual(manifest.snapshot.objects.map(object => object.path).includes("apps/out-of-scope.txt"), false);
});

test("skill-set import records every skill folder and takes a folder upstream adds without a scope change", t => {
  const name = "ibelick-skills";
  const { source, commit } = rejectionFixture(t, name);
  const root = path.dirname(source);
  fs.mkdirSync(path.join(source, "skills/new-skill/scripts"), { recursive: true });
  fs.writeFileSync(path.join(source, "skills/new-skill/SKILL.md"), "---\nname: new-skill\ndescription: A skill that upstream added after the reviewed revision.\n---\n\n# New skill\n");
  fs.writeFileSync(path.join(source, "skills/new-skill/scripts/run.mjs"), "export {};\n");
  commit();
  const result = run(process.execPath, [path.join(root, "scripts/import-ui-craft-sources.cjs"), "--name", name, "--source", source, "--reviewed-at", "2026-12-07"], root);
  assert.equal(result.status, 0, result.stderr);
  const destination = path.join(root, "skill/vendor", name);
  const manifest = JSON.parse(fs.readFileSync(path.join(destination, "manifest.json"), "utf8"));
  const locked = JSON.parse(fs.readFileSync(path.join(vendorRoot, name, "manifest.json"), "utf8"));
  assert.equal(manifest.source.revision, run("git", ["rev-parse", "HEAD"], source).stdout.trim());
  assert.deepEqual(manifest.source.scope, locked.source.scope);
  assert.deepEqual(manifest.skills.map(skill => skill.name), [...locked.skills.map(skill => skill.name), "new-skill"].sort());
  assert.deepEqual(manifest.skills.find(skill => skill.name === "new-skill"), { name: "new-skill", path: "upstream/skills/new-skill/SKILL.md", description: "A skill that upstream added after the reviewed revision." });
  const paths = manifest.snapshot.objects.map(object => object.path);
  assert.deepEqual(paths.filter(file => !locked.snapshot.objects.some(object => object.path === file)), ["skills/new-skill/scripts/run.mjs", "skills/new-skill/SKILL.md"]);
  assert.ok(fs.existsSync(path.join(destination, "upstream/skills/new-skill/UPSTREAM-SKILL.md")));
  assert.deepEqual(manifest.boundary, locked.boundary);
});

test("skill-set import rejects a folder without SKILL.md, a renamed skill, a lost runnable file and a changed license", t => {
  const name = "ibelick-skills";
  const { source, commit, rejects } = rejectionFixture(t, name);
  const stray = path.join(source, "skills/notes");
  fs.mkdirSync(stray);
  fs.writeFileSync(path.join(stray, "README.md"), "no entry\n");
  commit();
  rejects(/upstream skills\/notes\/ has no SKILL\.md; the ibelick-skills bundle needs a decision/);
  fs.rmSync(stray, { recursive: true });
  const entry = path.join(source, "skills/extract-taste/SKILL.md");
  const entryBytes = fs.readFileSync(entry);
  fs.writeFileSync(entry, entryBytes.toString("utf8").replace(/^name: extract-taste$/m, "name: taste-extractor"));
  commit();
  rejects(/frontmatter name taste-extractor does not match its folder skills\/extract-taste\/ in ibelick-skills/);
  fs.writeFileSync(entry, entryBytes);
  const [runnable] = SKILL_SETS[name].agentMayRun;
  const runnableBytes = fs.readFileSync(path.join(source, runnable));
  fs.rmSync(path.join(source, runnable));
  commit();
  rejects(new RegExp(`upstream no longer provides ${runnable.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}, which ibelick-skills lets agents run`));
  fs.writeFileSync(path.join(source, runnable), runnableBytes);
  fs.writeFileSync(path.join(source, "LICENSE"), "MIT License\n\nCopyright (c) 2026 someone else\n");
  commit();
  rejects(/LICENSE does not match reviewed ibelick-skills MIT attribution/);
});

test("UI craft import verifies the absent Apache NOTICE", t => {
  const playwright = rejectionFixture(t, "playwright-cli");
  fs.writeFileSync(path.join(playwright.source, "NOTICE"), "notice\n");
  playwright.commit();
  playwright.rejects(/expects no NOTICE file, but the source tracks NOTICE/);
  fs.rmSync(path.join(playwright.source, "NOTICE"));
  const license = path.join(playwright.source, "LICENSE");
  fs.writeFileSync(license, fs.readFileSync(license, "utf8").replace("Version 2.0, January 2004", "Version 1.1"));
  playwright.commit();
  playwright.rejects(/LICENSE does not match reviewed playwright-cli Apache-2\.0 license/);
});

let packaged = null;
test.after(() => { if (packaged) fs.rmSync(packaged.root, { recursive: true, force: true }); });

// Builds the release archive once, lists it and extracts the bundles plus the guides.
function packageArchive() {
  if (packaged) return packaged;
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "design-pipeline-ui-craft-package-"));
  packaged = { root, entries: new Set() };
  const built = run(process.execPath, [path.join(repoRoot, "scripts/package.cjs"), "--output-root", root], repoRoot, {
    PACKAGE_VERSION: "0.0.0-dev", RELEASE_MODE: "0", GITHUB_REF_NAME: "", SOURCE_DATE_EPOCH: "1791504000",
  });
  assert.equal(built.status, 0, built.stderr || built.stdout);
  const archive = path.join(root, "design-pipeline-skill.tgz");
  const listed = run("tar", ["-tzf", "design-pipeline-skill.tgz"], root);
  assert.equal(listed.status, 0, listed.stderr);
  packaged.entries = new Set(listed.stdout.split(/\r?\n/).filter(Boolean));
  const members = [...BUNDLES.map(({ name }) => `design-pipeline/vendor/${name}/`), ...GUIDES.map(guide => `design-pipeline/${guide}`)];
  const extracted = run("tar", ["-xzf", "design-pipeline-skill.tgz", ...members], root);
  assert.equal(extracted.status, 0, extracted.stderr);
  return packaged;
}

test("release archive carries every UI craft source blob and no React Doctor bundle", () => {
  const { root, entries } = packageArchive();
  assert.deepEqual([...entries].filter(entry => entry.startsWith("design-pipeline/vendor/react-doctor")), []);
  for (const { name, verify } of BUNDLES) {
    const installed = path.join(root, "design-pipeline/vendor", name);
    const manifest = verify(name, installed);
    assert.deepEqual(fs.readFileSync(path.join(installed, "manifest.json")), fs.readFileSync(path.join(vendorRoot, name, "manifest.json")));
    for (const object of manifest.snapshot.objects) {
      assert.deepEqual(fs.readFileSync(path.join(installed, "upstream", storedPath(object.path))), fs.readFileSync(path.join(vendorRoot, name, "upstream", storedPath(object.path))), object.path);
    }
  }
});

test("UI craft guides and vendor index resolve every local reference inside the packaged skill", () => {
  const { root, entries } = packageArchive();
  const packageRoot = path.join(root, "design-pipeline");
  const packagedFiles = [...entries].filter(entry => !entry.endsWith("/")).map(entry => entry.slice("design-pipeline/".length));
  const resolves = (relative, label) => {
    assert.ok(relative && !path.posix.isAbsolute(relative) && !relative.split("/").includes(".."), `${label} escapes the package`);
    if (relative.includes("*")) {
      // A backticked glob names a set of packaged files; it must match at least one.
      const pattern = new RegExp(`^${relative.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*\*\/?/g, "\u0000").replace(/\*/g, "[^/]*").replace(/\u0000/g, ".*")}$`);
      assert.ok(packagedFiles.some(file => pattern.test(file)), `${label} matches no packaged file`);
    } else if (relative.endsWith("/")) {
      assert.ok(entries.has(`design-pipeline/${relative}`), `${label} is not a packaged directory`);
    } else {
      assert.ok(packagedFiles.includes(relative), `${label} is not a packaged file`);
    }
  };
  for (const guide of GUIDES) {
    const text = fs.readFileSync(path.join(packageRoot, guide), "utf8");
    const links = [...text.matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)].map(match => match[1])
      .filter(target => !/^[a-z][a-z\d+.-]*:/i.test(target) && !target.startsWith("#"));
    for (const target of links) {
      const relative = path.posix.normalize(path.posix.join(path.posix.dirname(guide), decodeURIComponent(target.split("#")[0])));
      resolves(relative, `${guide} link ${target}`);
    }
    const codePaths = [...text.matchAll(/`((?:vendor|references)\/[^`\s]+)`/g)].map(match => match[1]);
    for (const reference of codePaths) resolves(reference.split("#")[0], `${guide} path ${reference}`);
  }

  const guide = fs.readFileSync(path.join(packageRoot, GUIDES[0]), "utf8");
  for (const anchor of GUIDE_ANCHORS) assert.ok(guide.split(/\r?\n/).includes(`### ${anchor}`), `ui-craft-sources.md heading ${anchor}`);
  const index = fs.readFileSync(path.join(vendorRoot, "README.md"), "utf8");
  for (const name of Object.keys(REVIEWED)) {
    const row = index.split(/\r?\n/).find(line => line.startsWith(`| \`${name}/\` |`));
    assert.ok(row, `vendor README row ${name}`);
    assert.ok(row.includes(`](../references/ui-craft-sources.md#${name})`), `vendor README link ${name}`);
    assert.match(row, /\| `manifest\.json`, scoped snapshot hash \|$/);
  }
  for (const name of Object.keys(SKILL_SETS)) {
    const row = index.split(/\r?\n/).find(line => line.startsWith(`| \`${name}/\` |`));
    assert.ok(row, `vendor README row ${name}`);
    assert.ok(row.includes(`](../references/${name}.md)`), `vendor README link ${name}`);
    assert.match(row, /\| `manifest\.json`, scoped snapshot hash \|$/);
  }
});

// The lines between a level-2 heading and the next one.
function sectionText(text, heading) {
  const lines = text.split(/\r?\n/);
  const start = lines.indexOf(heading);
  assert.ok(start >= 0, `heading ${heading}`);
  const end = lines.findIndex((line, index) => index > start && line.startsWith("## "));
  return lines.slice(start + 1, end < 0 ? lines.length : end);
}

for (const name of Object.keys(SKILL_SETS)) {
  test(`${name} guide has one row per bundled skill and names exactly the scripts an agent may run`, () => {
    const guideFile = `references/${name}.md`;
    const guide = fs.readFileSync(path.join(skillRoot, guideFile), "utf8");
    const manifest = JSON.parse(fs.readFileSync(path.join(vendorRoot, name, "manifest.json"), "utf8"));
    const [header, rule, ...rows] = sectionText(guide, "## Skills").filter(line => line.startsWith("|"))
      .map(line => line.split("|").slice(1, -1).map(cell => cell.trim()));
    assert.deepEqual(header, ["Skill", "Use it when", "Entry", "Needs", "Disposition"]);
    assert.ok(rule.every(cell => /^-+$/.test(cell)));
    const named = rows.map(([skill]) => skill.replace(/^`|`$/g, ""));
    assert.equal(new Set(named).size, named.length, "one row per skill");
    // A folder upstream adds fails here until the guide gives it a row and a disposition.
    assert.deepEqual([...named].sort(), manifest.skills.map(skill => skill.name).sort());
    for (const [skill, use, entry, needs, disposition] of rows) {
      const record = manifest.skills.find(item => `\`${item.name}\`` === skill);
      assert.equal(entry, `\`vendor/${name}/upstream/${storedPath(record.path.slice("upstream/".length))}\``, skill);
      assert.ok(use && needs, `${skill} states when to use it and what it needs`);
      assert.ok(["`guided`", "`rules held`", "`not routed`"].includes(disposition), `${skill} disposition ${disposition}`);
    }

    const boundary = sectionText(guide, "## Execution boundary").join("\n");
    const runnable = [...boundary.matchAll(new RegExp(`\`vendor/${name}/upstream/([^\`\\s]+)\``, "g"))].map(match => match[1]);
    assert.deepEqual([...new Set(runnable)].sort(), [...manifest.boundary.agentMayRun].sort());
    for (const file of manifest.boundary.agentMayRun) assert.ok(boundary.includes(`node <skill-root>/vendor/${name}/upstream/${file} `), `run form for ${file}`);

    const catalog = JSON.parse(fs.readFileSync(path.join(skillRoot, "references/component-source-catalog.json"), "utf8"));
    const records = catalog.docs.filter(record => record.provenance?.source === name);
    assert.deepEqual(records.map(record => record.localPaths.guide), [guideFile]);
    assert.ok(fs.readFileSync(path.join(skillRoot, "SKILL.md"), "utf8").includes(`| \`${guideFile}\` |`), "SKILL.md route row");
  });
}
