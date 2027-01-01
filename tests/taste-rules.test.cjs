"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn, spawnSync } = require("node:child_process");
const test = require("node:test");
const taste = require("../skill/scripts/taste-core.cjs");

const fixtures = path.join(__dirname, "fixtures", "taste-rules");
const cli = path.join(__dirname, "..", "skill", "scripts", "designer-pipeline.cjs");
// A fixed empty personal store: these tests never read or write the real one.
const home = fs.mkdtempSync(path.join(os.tmpdir(), "taste-home-"));
process.env.DESIGN_PIPELINE_TASTE_HOME = home;
test.after(() => fs.rmSync(home, { recursive: true, force: true }));
const proposals = () => JSON.parse(fs.readFileSync(path.join(fixtures, "proposals.json"), "utf8"));

function project(t, { withFixture = true } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "taste-rules-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  if (withFixture) {
    fs.mkdirSync(path.join(root, taste.DIR), { recursive: true });
    fs.copyFileSync(path.join(fixtures, "verdicts.json"), path.join(root, taste.DIR, "verdicts.json"));
  }
  return root;
}

const read = (root, name) => JSON.parse(fs.readFileSync(path.join(root, taste.DIR, name), "utf8"));
const at = "2026-12-10T00:00:00.000Z";

test("a verdict records what it was about: command, component, artifact hash, measured values, redacted reason", (t) => {
  const root = project(t, { withFixture: false });
  fs.writeFileSync(path.join(root, "card.css"), ".card{border:1px solid}");
  const result = taste.recordVerdict(root, { verdict: "reject", about: "border on card", reason: `too heavy, see ${root}/card.css api_key=abc123`, command: "Review", component: "Card", tags: "Elevation,surface", artifact: "card.css", measured: ["borderWidth=1", "tone=dark"], at });
  assert.equal(result.status, "recorded");
  const { verdict } = result;
  assert.match(verdict.id, /^tv-[a-f0-9]{12}$/);
  assert.deepEqual(verdict.context, { command: "review", component: "Card", tags: ["elevation", "surface"] });
  assert.equal(verdict.artifact.path, "card.css");
  assert.match(verdict.artifact.sha256, /^[a-f0-9]{64}$/);
  assert.deepEqual(verdict.measured, { borderWidth: 1, tone: "dark" });
  assert.ok(!verdict.reason.includes(root) && verdict.reason.includes("<PROJECT_ROOT>"));
  assert.ok(verdict.reason.includes("[REDACTED]"));
  assert.equal(taste.recordVerdict(root, { verdict: "reject", about: "border on card", reason: `too heavy, see ${root}/card.css api_key=abc123`, command: "review", component: "Card", tags: "elevation,surface", artifact: "card.css", measured: ["borderWidth=1", "tone=dark"], at }).status, "exists");
});

test("a verdict is refused without its command, its subject, or a reject's reason", (t) => {
  const root = project(t, { withFixture: false });
  assert.throws(() => taste.recordVerdict(root, { verdict: "reject", about: "x", command: "review" }), /reason/);
  assert.throws(() => taste.recordVerdict(root, { verdict: "accept", about: "x" }), /--command/);
  assert.throws(() => taste.recordVerdict(root, { verdict: "accept", command: "review" }), /--about/);
  assert.throws(() => taste.recordVerdict(root, { verdict: "maybe", about: "x", command: "review" }), /accept or reject/);
  assert.throws(() => taste.recordVerdict(root, { verdict: "accept", about: "x", command: "review", measured: ["oops"] }), /name=value/);
  assert.equal(fs.existsSync(path.join(root, taste.DIR, "verdicts.json")), false);
});

test("a verdict's artifact must be a file inside the project", (t) => {
  const root = project(t, { withFixture: false });
  const outside = `${root}-outside.css`;
  fs.writeFileSync(outside, ".card{}");
  t.after(() => fs.rmSync(outside, { force: true }));
  for (const artifact of [outside, path.relative(root, outside)]) assert.throws(() => taste.recordVerdict(root, { verdict: "accept", about: "x", command: "review", artifact, at }), /--artifact .+ must stay inside/);
  assert.equal(fs.existsSync(path.join(root, taste.DIR, "verdicts.json")), false);
});

test("distill input lists open verdicts by context with the proposal contract", (t) => {
  const root = project(t);
  const packet = taste.distillPacket(root);
  assert.equal(packet.status, "ready");
  assert.equal(packet.contract.schema, taste.PROPOSALS_SCHEMA);
  assert.match(packet.guide, /--reference taste-rules --section distill/);
  assert.deepEqual(packet.open.map((group) => group.context), ["review | Card | elevation", "review | Card | elevation+settings", "polish | Dropdown | motion", "polish | PriceCell | motion+trading"]);
});

test("distill output: rules need two consistent verdicts or one stated, and the owner's words as the quote", (t) => {
  const root = project(t);
  const result = taste.applyProposals(root, proposals(), { at });
  assert.equal(result.status, "partial");
  assert.equal(result.added.length, 2);
  const [card, trading] = result.added;
  assert.deepEqual(card.cites, ["tv-000000000001", "tv-000000000002"]);
  assert.equal(card.count, 2);
  assert.equal(card.lastAt, "2026-12-04T09:00:00.000Z");
  assert.match(card.text, /^When \/review, Card, tagged elevation: prefer a soft shadow \(shadow-raised\) over a 1px solid border, because/);
  assert.equal(trading.count, 1);
  assert.deepEqual(result.refused.map((item) => item.proposal), [2, 4]);
  assert.match(result.refused[0].problems.join(), /needs 2 consistent verdicts/);
  assert.match(result.refused[1].problems.join(), /quote is not the owner's words/);
  const stored = read(root, "rules.json");
  assert.equal(stored.schema, "design-pipeline.taste-rules.v1");
  assert.equal(stored.rules.length, 2);
  const markdown = fs.readFileSync(path.join(root, taste.DIR, "TASTE.md"), "utf8");
  assert.ok(markdown.includes(card.id) && markdown.includes('Owner: "the border makes the card look flat and heavy"'));
  assert.equal(taste.distillPacket(root).open.length, 1, "only the dropdown verdict stays open");
});

test("distill refuses cites outside the rule's context, unknown verdicts and reversals of a rule", (t) => {
  const root = project(t);
  taste.applyProposals(root, proposals(), { at });
  const [card] = proposals().rules;
  const outside = { ...card, when: { command: "review", component: "Card", tags: ["settings"] } };
  const unknown = { ...card, cites: ["tv-000000000001", "tv-0000000000ff"] };
  const reversed = { ...card, prefer: card.over, over: card.prefer };
  const result = taste.applyProposals(root, { schema: taste.PROPOSALS_SCHEMA, rules: [outside, unknown, reversed] }, { at });
  assert.equal(result.added.length, 0);
  assert.match(result.refused[0].problems.join(), /outside its when: tv-000000000001/);
  assert.match(result.refused[1].problems.join(), /do not exist: tv-0000000000ff/);
  assert.match(result.refused[2].problems.join(), /reverses tr-/);
  assert.throws(() => taste.applyProposals(root, { rules: [] }), /proposals file/);
});

test("a component's casing does not change a rule's identity: no second copy, no reversal, no return after deletion", (t) => {
  const root = project(t);
  const [card] = taste.applyProposals(root, proposals(), { at }).added;
  const [proposal] = proposals().rules;
  const lowered = { ...proposal, when: { ...proposal.when, component: "card" } };
  const apply = (rules) => taste.applyProposals(root, { schema: taste.PROPOSALS_SCHEMA, rules }, { at });
  const same = apply([lowered]);
  assert.deepEqual([same.added.length, same.merged.map((rule) => rule.id)], [0, [card.id]]);
  assert.match(apply([{ ...lowered, prefer: proposal.over, over: proposal.prefer }]).refused[0].problems.join(), new RegExp(`reverses ${card.id}`));
  taste.deleteEntry(root, card.id, { at: "2026-12-11T00:00:00.000Z" });
  const back = apply([lowered]);
  assert.equal(back.added.length, 0);
  assert.match(back.refused[0].problems.join(), new RegExp(`is ${card.id}, which the owner deleted`));
});

test("a repeated proposal merges its cites into the existing rule", (t) => {
  const root = project(t);
  taste.applyProposals(root, proposals(), { at });
  taste.recordVerdict(root, { verdict: "reject", about: "border on the billing card", reason: "flat and heavy again", command: "review", component: "Card", tags: "elevation", at: "2026-12-12T00:00:00.000Z" });
  const third = taste.distillPacket(root).open.find((group) => group.context === "review | Card | elevation").verdicts[0].id;
  const [card] = proposals().rules;
  const result = taste.applyProposals(root, { schema: taste.PROPOSALS_SCHEMA, rules: [{ ...card, cites: [third, "tv-000000000001"] }] }, { at });
  assert.equal(result.merged.length, 1);
  assert.equal(result.merged[0].count, 3);
  assert.equal(result.merged[0].lastAt, "2026-12-12T00:00:00.000Z");
});

test("matching goes by command, component and tags, and marks what the agent still has to check", (t) => {
  const root = project(t);
  assert.equal(taste.matchRules(root, { command: "review" }).status, "none");
  const [cardId] = taste.applyProposals(root, proposals(), { at }).added.map((rule) => rule.id);
  const loose = taste.matchRules(root, { command: "review" });
  assert.deepEqual(loose.rules.map((rule) => [rule.id, rule.pending]), [[cardId, ["component", "tags"]]]);
  assert.deepEqual(taste.matchRules(root, { command: "review", component: "card", tags: "elevation,surface" }).rules.map((rule) => rule.pending), [undefined]);
  assert.equal(taste.matchRules(root, { command: "review", component: "Button" }).status, "none");
  assert.equal(taste.matchRules(root, { command: "review", component: "Card", tags: "motion" }).status, "none");
  assert.equal(taste.matchRules(root, { command: "polish", component: "PriceCell", tags: "trading" }).rules.length, 1);
  assert.throws(() => taste.matchRules(root, {}), /--command/);
  assert.equal(taste.contextMatches({ command: ["review"], tags: ["elevation"] }, { command: "review", tags: ["elevation", "x"] }), true);
});

test("deleting a rule removes it and keeps it out until newer verdicts support it", (t) => {
  const root = project(t);
  const [card] = taste.applyProposals(root, proposals(), { at }).added;
  const deleted = taste.deleteEntry(root, card.id, { at: "2026-12-11T00:00:00.000Z" });
  assert.equal(deleted.status, "deleted");
  assert.equal(taste.matchRules(root, { command: "review", component: "Card", tags: "elevation" }).status, "none");
  assert.ok(!fs.readFileSync(path.join(root, taste.DIR, "TASTE.md"), "utf8").includes(card.id));
  const again = taste.applyProposals(root, { schema: taste.PROPOSALS_SCHEMA, rules: [proposals().rules[0]] }, { at });
  assert.match(again.refused[0].problems.join(), /owner deleted/);
  for (const day of ["13", "14"]) taste.recordVerdict(root, { verdict: "reject", about: `border on card ${day}`, reason: "the border makes the card look flat and heavy", command: "review", component: "Card", tags: "elevation", at: `2026-12-${day}T00:00:00.000Z` });
  const fresh = taste.distillPacket(root).open.find((group) => group.context === "review | Card | elevation").verdicts.filter((verdict) => verdict.at > "2026-12-12").map((verdict) => verdict.id);
  const back = taste.applyProposals(root, { schema: taste.PROPOSALS_SCHEMA, rules: [{ ...proposals().rules[0], cites: fresh }] }, { at });
  assert.equal(back.added[0].id, card.id);
  assert.deepEqual(read(root, "rules.json").deleted, []);
});

test("deleting a verdict drops the rules it left without support", (t) => {
  const root = project(t);
  const [card, trading] = taste.applyProposals(root, proposals(), { at }).added;
  const result = taste.deleteEntry(root, "tv-000000000002");
  assert.deepEqual(result.droppedRules, [card.id]);
  assert.deepEqual(read(root, "rules.json").rules.map((rule) => rule.id), [trading.id]);
  assert.equal(read(root, "verdicts.json").verdicts.length, 3);
  assert.throws(() => taste.deleteEntry(root, "nonsense"), /neither a rule/);
  assert.throws(() => taste.deleteEntry(root, "tv-0000000000ff"), /no verdict/);
});

test("validation: a hand edit is kept and marked, a broken cite or file fails closed", (t) => {
  const root = project(t);
  taste.applyProposals(root, proposals(), { at });
  const file = path.join(root, taste.DIR, "rules.json");
  const stored = JSON.parse(fs.readFileSync(file, "utf8"));
  stored.rules[0].because = "the owner rewrote this";
  fs.writeFileSync(file, JSON.stringify(stored));
  assert.deepEqual(taste.checkStore(root).edited, [{ id: stored.rules[0].id, diff: [{ field: "because", validated: "a border makes a raised card look flat and heavy", now: "the owner rewrote this" }] }]);
  const applied = taste.matchRules(root, { command: "review", component: "Card", tags: "elevation" });
  assert.equal(applied.rules[0].edited, true);
  assert.match(applied.instruction, /owner-edited rule/);
  stored.rules[1].cites = ["tv-0000000000aa"];
  fs.writeFileSync(file, JSON.stringify(stored));
  assert.throws(() => taste.checkStore(root), (error) => error.code === "TASTE_INVALID" && /do not exist: tv-0000000000aa/.test(error.message));
  fs.writeFileSync(file, "{");
  assert.throws(() => taste.matchRules(root, { command: "review" }), /never reset/);
  const universal = { schema: "design-pipeline.taste-rules.v1", rules: [{ ...stored.rules[0], when: {} }] };
  fs.writeFileSync(file, JSON.stringify(universal));
  assert.throws(() => taste.checkStore(root), /too broad/);
});

test("a rule that fails validation can be deleted, as the error advises", (t) => {
  const root = project(t);
  const [card, trading] = taste.applyProposals(root, proposals(), { at }).added;
  const file = path.join(root, taste.DIR, "rules.json");
  const stored = JSON.parse(fs.readFileSync(file, "utf8"));
  for (const rule of stored.rules) rule.cites = [...rule.cites, "tv-0000000000aa"];
  fs.writeFileSync(file, JSON.stringify(stored));
  assert.throws(() => taste.checkStore(root), /do not exist: tv-0000000000aa.*Fix: delete the rule/);
  assert.throws(() => taste.deleteEntry(root, card.id, { at }), (error) => error.code === "TASTE_INVALID" && error.message.includes(`rule ${trading.id} cites verdicts that do not exist`) && !error.message.includes(card.id));
  assert.deepEqual(read(root, "rules.json").rules.map((rule) => rule.id), [trading.id], "the named rule is gone even while another one is broken");
  const deleted = taste.deleteEntry(root, trading.id, { at });
  assert.equal(deleted.rule.id, trading.id);
  assert.deepEqual(read(root, "rules.json").deleted.map((item) => item.id), [card.id, trading.id]);
  assert.equal(taste.checkStore(root).rules, 0);
  assert.match(fs.readFileSync(path.join(root, taste.DIR, "TASTE.md"), "utf8"), /No rules yet/);
});

test("the CLI records, distills, matches and deletes; a refused proposal exits 2", (t) => {
  const root = project(t);
  const run = (...args) => spawnSync(process.execPath, [cli, "taste", ...args, "--project-root", root, "--root", root, "--json"], { encoding: "utf8", env: { ...process.env, DESIGN_PIPELINE_NOW: at } });
  fs.copyFileSync(path.join(fixtures, "proposals.json"), path.join(root, "proposals.json"));
  const distilled = run("distill", "--input", "proposals.json");
  assert.equal(distilled.status, 2, distilled.stderr);
  assert.equal(JSON.parse(distilled.stdout).added.length, 2);
  const matched = JSON.parse(run("match", "--command", "polish", "--tag", "trading").stdout);
  assert.equal(matched.rules.length, 1);
  const verdict = run("verdict", "--verdict", "accept", "--about", "steady price cell", "--command", "polish", "--component", "PriceCell", "--finding", "c-1", "--source", "critique", "--measured", "flashes=0");
  assert.equal(verdict.status, 0, verdict.stderr);
  assert.equal(JSON.parse(verdict.stdout).verdict.finding, "c-1");
  assert.equal(run("check").status, 0);
  assert.equal(JSON.parse(run("delete", "--id", matched.rules[0].id).stdout).status, "deleted");
});

const designWith = (body) => `---\nname: Demo\n---\n\n# Demo\n\n## Overview\n\nA demo.\n\n${body}`;

test("rules land in DESIGN.md's Do's and Don'ts between markers, and nothing else changes", (t) => {
  const root = project(t);
  const original = designWith("## Do's and Don'ts\n\n- Do keep it calm.\n\n## Product Context\n\nTraders.\n");
  fs.writeFileSync(path.join(root, "DESIGN.md"), original);
  const result = taste.applyProposals(root, proposals(), { at });
  assert.equal(result.design.status, "updated");
  const text = fs.readFileSync(path.join(root, "DESIGN.md"), "utf8");
  const block = text.slice(text.indexOf(taste.DESIGN_START), text.indexOf(taste.DESIGN_END) + taste.DESIGN_END.length);
  assert.ok(block.includes(result.added[0].id) && block.includes(result.added[1].id));
  assert.equal(text.replace(`${block}\n\n`, ""), original);
  assert.ok(text.indexOf(taste.DESIGN_END) < text.indexOf("## Product Context"));
  taste.deleteEntry(root, result.added[0].id, { at });
  const after = fs.readFileSync(path.join(root, "DESIGN.md"), "utf8");
  assert.ok(!after.includes(result.added[0].id) && after.includes(result.added[1].id));
  assert.equal(after.split(taste.DESIGN_START).length, 2, "one block, replaced in place");
});

test("a DESIGN.md without the section gets it before the local extensions; no DESIGN.md is skipped and said", (t) => {
  const root = project(t);
  fs.writeFileSync(path.join(root, "DESIGN.md"), designWith("## Components\n\nButtons.\n\n## Source Decisions\n\nNone.\n"));
  taste.applyProposals(root, proposals(), { at });
  const text = fs.readFileSync(path.join(root, "DESIGN.md"), "utf8");
  assert.ok(text.indexOf("## Components") < text.indexOf("## Do's and Don'ts") && text.indexOf(taste.DESIGN_END) < text.indexOf("## Source Decisions"));
  const bare = project(t);
  const result = taste.applyProposals(bare, proposals(), { at });
  assert.equal(result.design.status, "skipped");
  assert.match(result.design.reason, /no DESIGN.md/);
  assert.equal(fs.existsSync(path.join(bare, "DESIGN.md")), false);
});

test("a .gitignore that hides the taste folder is reported with the lines that share it", (t) => {
  const root = project(t);
  if (spawnSync("git", ["init", "-q", root]).status !== 0) return t.skip("git unavailable");
  fs.writeFileSync(path.join(root, ".gitignore"), ".design-pipeline/\n");
  assert.equal(taste.checkStore(root).sharing.status, "ignored");
  assert.deepEqual(taste.checkStore(root).sharing.lines, taste.SHARE_LINES);
  fs.appendFileSync(path.join(root, ".gitignore"), `${taste.SHARE_LINES.join("\n")}\n`);
  assert.equal(taste.checkStore(root).sharing.status, "shared");
});

test("only commands that make, stress or review a surface carry the Owner taste step", () => {
  const { commands } = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "skill", "commands", "commands.json"), "utf8"));
  const { TASTE_COMMANDS } = require("../scripts/build-commands.cjs");
  for (const c of commands.filter((item) => item.status !== "planned")) {
    const text = fs.readFileSync(path.join(__dirname, "..", "skill", "commands", `${c.name}.md`), "utf8");
    assert.equal(text.includes("Owner taste:"), c.kind !== "computed" && TASTE_COMMANDS.has(c.name), c.name);
  }
  for (const name of ["name-it", "eng-words", "spark", "learn", "measure"]) assert.ok(!fs.readFileSync(path.join(__dirname, "..", "skill", "commands", `${name}.md`), "utf8").includes("Owner taste:"), name);
});

test("taste follows the owner: two rejects in two projects make a personal rule that a third project matches", (t) => {
  const own = fs.mkdtempSync(path.join(os.tmpdir(), "taste-own-"));
  t.after(() => fs.rmSync(own, { recursive: true, force: true }));
  process.env.DESIGN_PIPELINE_TASTE_HOME = own;
  t.after(() => { process.env.DESIGN_PIPELINE_TASTE_HOME = home; });
  const [first, second, third] = [0, 1, 2].map(() => project(t, { withFixture: false }));
  const ids = [[first, "pill button in the toolbar"], [second, "pill tabs on the settings page"]].map(([root, about]) => {
    fs.writeFileSync(path.join(root, "a.css"), "a{}");
    return taste.recordVerdict(root, { verdict: "reject", about, reason: "no pills", command: "review", artifact: "a.css" }).personal.id;
  });
  assert.equal(taste.loadVerdicts(own).verdicts.some((item) => item.artifact), false);
  const applied = taste.applyProposals(own, { schema: taste.PROPOSALS_SCHEMA, rules: [{ when: { command: "review" }, prefer: "square corners", over: "pill shapes", because: "the owner rejects pills", quote: "no pills", cites: ids }] });
  assert.equal(applied.refused.length, 0, JSON.stringify(applied.refused));
  const matched = taste.matchRules(third, { command: "review" });
  assert.deepEqual(matched.rules.map((rule) => [rule.scope, rule.prefer]), [["personal", "square corners"]]);
});

test("without an override, a scratch project under the temp directory never feeds the personal store", (t) => {
  delete process.env.DESIGN_PIPELINE_TASTE_HOME;
  t.after(() => { process.env.DESIGN_PIPELINE_TASTE_HOME = home; });
  const result = taste.recordVerdict(project(t, { withFixture: false }), { verdict: "accept", about: "x", command: "review" });
  assert.equal(result.personal, undefined);
});

test("a project excludes an inherited personal rule without touching the personal store", (t) => {
  const own = fs.mkdtempSync(path.join(os.tmpdir(), "taste-own-"));
  t.after(() => fs.rmSync(own, { recursive: true, force: true }));
  process.env.DESIGN_PIPELINE_TASTE_HOME = own;
  t.after(() => { process.env.DESIGN_PIPELINE_TASTE_HOME = home; });
  const source = project(t, { withFixture: false });
  const { id } = taste.recordVerdict(source, { verdict: "reject", about: "pill", reason: "no pills", command: "review", stated: true }).personal;
  taste.applyProposals(own, { schema: taste.PROPOSALS_SCHEMA, rules: [{ when: { command: "review" }, prefer: "square", over: "pill", because: "the owner rejects pills", quote: "no pills", cites: [id] }] });
  const other = project(t, { withFixture: false });
  const [rule] = taste.matchRules(other, { command: "review" }).rules;
  assert.equal(taste.deleteEntry(other, rule.id).scope, "personal");
  assert.equal(taste.matchRules(other, { command: "review" }).rules.length, 0);
  assert.equal(taste.matchRules(project(t, { withFixture: false }), { command: "review" }).rules.length, 1);
});

test("concurrent projects lose no personal verdict", async (t) => {
  const own = fs.mkdtempSync(path.join(os.tmpdir(), "taste-own-"));
  t.after(() => fs.rmSync(own, { recursive: true, force: true }));
  const writer = `const taste = require(process.argv[1]); for (let i = 0; i < 20; i += 1) { const r = taste.recordVerdict(process.argv[2], { verdict: "accept", about: "item " + i + " writer " + process.argv[3], command: "review" }); if (r.personal.status !== "kept") throw new Error(r.personal.reason); }`;
  const exits = [...Array(6)].map((_, writerNumber) => new Promise((resolve) => {
    const child = spawn(process.execPath, ["-e", writer, require.resolve("../skill/scripts/taste-core.cjs"), project(t, { withFixture: false }), `n${writerNumber}`], { env: { ...process.env, DESIGN_PIPELINE_TASTE_HOME: own }, stdio: "inherit" });
    child.on("close", resolve);
  }));
  assert.deepEqual(await Promise.all(exits), Array(6).fill(0));
  assert.equal(taste.loadVerdicts(own).verdicts.length, 120);
});
