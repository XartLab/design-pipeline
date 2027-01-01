"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn, spawnSync } = require("node:child_process");
const test = require("node:test");
const taste = require("../skill/scripts/taste-core.cjs");

// No test may read or write the real user store.
const noStore = fs.mkdtempSync(path.join(os.tmpdir(), "taste-none-"));
process.env.DESIGN_PIPELINE_TASTE = path.join(noStore, "user");
test.after(() => fs.rmSync(noStore, { recursive: true, force: true }));

const fixtures = path.join(__dirname, "fixtures", "taste-rules");
const cli = path.join(__dirname, "..", "skill", "scripts", "designer-pipeline.cjs");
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

// ---- OpenSpec change learn-taste-from-corrections ----

const PILLS = "no pill buttons, they look like a toy";
const pillRule = (cites, more = {}) => ({ when: { surface: "web" }, prefer: "square buttons", over: "pill buttons", because: "pills look like a toy to the owner", quote: "no pill buttons", cites: [].concat(cites), ...more });
const propose = (root, ...rules) => taste.applyProposals(root, { schema: taste.PROPOSALS_SCHEMA, rules }, { at });
const say = (root, more = {}) => taste.recordVerdict(root, { verdict: "reject", about: "pill buttons", reason: PILLS, command: "decide", surface: "web", tags: "concept", source: "decide", stated: true, at, ...more }).verdict;

// An empty project and a user store of its own, so no test reads the real one.
function fresh(t) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "taste-memory-"));
  const before = process.env.DESIGN_PIPELINE_TASTE;
  process.env.DESIGN_PIPELINE_TASTE = path.join(base, "user");
  t.after(() => {
    if (before === undefined) delete process.env.DESIGN_PIPELINE_TASTE; else process.env.DESIGN_PIPELINE_TASTE = before;
    fs.rmSync(base, { recursive: true, force: true });
  });
  const make = (name) => { const dir = path.join(base, name); fs.mkdirSync(dir); return dir; };
  return { base, make, user: path.join(base, "user") };
}

const pillsProject = (root, more) => propose(root, pillRule(say(root, more).id)).added[0];

test("what the owner says in the workflow reaches every command on that surface, and no other surface", (t) => {
  const root = fresh(t).make("a");
  const rule = pillsProject(root);
  for (const command of ["build", "polish"]) assert.deepEqual(taste.matchRules(root, { command, surface: "web" }).rules.map((item) => [item.id, item.pending]), [[rule.id, undefined]]);
  assert.deepEqual(taste.matchRules(root, { command: "build" }).rules[0].pending, ["surface"], "an unnamed surface is left to check");
  assert.equal(taste.matchRules(root, { command: "build", surface: "film" }).status, "none");
  const useless = propose(root, pillRule(taste.loadVerdicts(root).verdicts[0].id, { when: { command: "decide" } }));
  assert.match(useless.refused[0].problems.join(), /names decide, which is where the answer was recorded/);
});

test("a rule the owner confirms for every project reaches the next project without project paths", (t) => {
  const { make, user } = fresh(t);
  const [a, b] = [make("a"), make("b")];
  fs.writeFileSync(path.join(a, "button.css"), "a{}");
  const rule = pillsProject(a, { artifact: "button.css", keepSample: true });
  assert.equal(taste.matchRules(b, { command: "build", surface: "web" }).status, "none");
  assert.throws(() => taste.confirmRule(a, { id: rule.id, scope: "user" }), /--answer is required/);
  assert.equal(fs.existsSync(user), false, "a refused confirmation writes nothing");
  fs.writeFileSync(path.join(b, "DESIGN.md"), "# B\n");
  const confirmed = taste.confirmRule(a, { id: rule.id, scope: "user", answer: "yes, everywhere", at });
  assert.equal(confirmed.status, "confirmed");
  const found = taste.matchRules(b, { command: "build", surface: "web" });
  assert.deepEqual(found.rules.map((item) => [item.id, item.scope, item.count]), [[rule.id, "user", 2]]);
  assert.equal(found.samples.length, 1, "the kept work travels with the rule");
  assert.equal(fs.readFileSync(path.join(b, "DESIGN.md"), "utf8"), "# B\n");
  const stored = fs.readFileSync(path.join(user, "verdicts.json"), "utf8");
  assert.ok(!stored.includes("button.css") && !stored.includes(path.basename(path.dirname(a))));
  assert.deepEqual(JSON.parse(stored).verdicts.map((item) => [item.reason, Boolean(item.confirms), /^p-[a-f0-9]{16}$/.test(item.project)]), [[PILLS, false, true], ["yes, everywhere", true, true]]);
  assert.deepEqual(taste.matchRules(a, { command: "build", surface: "web" }).rules.map((item) => item.scope), ["project"], "listed once where both stores have it");
  assert.equal(taste.confirmRule(a, { id: rule.id, scope: "user", answer: "yes, everywhere", at }).rule.count, 2, "the same answer twice is one");
  const answer = JSON.parse(stored).verdicts.find((item) => item.confirms).id;
  assert.deepEqual(taste.deleteEntry(taste.userStore(), answer).droppedRules, [rule.id], "without the owner's yes a user rule does not stand");
  assert.equal(taste.matchRules(b, { command: "build", surface: "web" }).status, "none");
});

test("a project rule overrides the user's reverse rule; a second reverse rule for every project is refused", (t) => {
  const { make } = fresh(t);
  const [a, b] = [make("a"), make("b")];
  const shared = pillsProject(a);
  taste.confirmRule(a, { id: shared.id, scope: "user", answer: "everywhere", at });
  const wants = say(b, { verdict: "accept", about: "pill buttons here", reason: "pills fit this playful brand" });
  const own = propose(b, pillRule(wants.id, { prefer: "pill buttons", over: "square buttons", quote: "pills fit this playful brand" })).added[0];
  const found = taste.matchRules(b, { command: "build", surface: "web" });
  assert.deepEqual(found.rules.map((item) => item.id), [own.id]);
  assert.deepEqual(found.overridden.map((item) => [item.id, item.by]), [[shared.id, own.id]]);
  assert.throws(() => taste.confirmRule(b, { id: own.id, scope: "user", answer: "everywhere", at }), (error) => error.code === "TASTE_CONFLICT" && error.message.includes(shared.id));
});

test("a broken user store is reported, never reset, and the project's rules still apply", (t) => {
  const { make, user } = fresh(t);
  const root = make("a");
  const rule = pillsProject(root);
  fs.mkdirSync(user);
  fs.writeFileSync(path.join(user, "rules.json"), "{");
  const found = taste.matchRules(root, { command: "build", surface: "web" });
  assert.deepEqual(found.rules.map((item) => item.id), [rule.id]);
  assert.match(found.userError, /cannot parse/);
  assert.match(taste.checkStore(root).user.error, /cannot parse/);
  assert.match(taste.brief(root, { surface: "web" }).userError, /cannot parse/);
  assert.equal(fs.readFileSync(path.join(user, "rules.json"), "utf8"), "{");
});

test("a rule read from silent edits or notes waits for the owner; their yes makes it active, their no keeps it out", (t) => {
  const root = fresh(t).make("a");
  fs.writeFileSync(path.join(root, "DESIGN.md"), designWith("## Do's and Don'ts\n\n- Calm.\n"));
  const edits = ["Menu", "Drawer"].map((component) => taste.recordVerdict(root, { verdict: "reject", about: `${component} duration`, reason: "changed duration 400 to 200", command: "motion", component, source: "edit", at }).verdict.id);
  assert.throws(() => say(root, { source: "edit" }), /--stated marks the owner's own words/);
  const note = say(root, { source: "notes", stated: false });
  const result = propose(root, { when: { command: "motion" }, prefer: "200ms", over: "400ms", because: "the owner shortened both", quote: "changed duration 400 to 200", cites: edits }, pillRule(note.id));
  const [fast, pills] = result.added;
  assert.deepEqual([fast.candidate, pills.candidate], [true, true], "one note is enough for a candidate");
  assert.equal(taste.matchRules(root, { command: "motion", surface: "web" }).status, "none");
  assert.ok(!fs.readFileSync(path.join(root, "DESIGN.md"), "utf8").includes(fast.id));
  assert.match(fs.readFileSync(path.join(root, taste.DIR, "TASTE.md"), "utf8"), /Candidate: not in the owner's own words/);
  assert.deepEqual(taste.brief(root, { surface: "web" }), null, "nothing to apply, and a making stage asks nothing");
  assert.deepEqual(taste.brief(root, { surface: "web", settle: true }).candidates.map((item) => item.id), [fast.id, pills.id]);
  taste.confirmRule(root, { id: fast.id, answer: "yes, 200 is right", at });
  assert.deepEqual(taste.matchRules(root, { command: "motion", surface: "web" }).rules.map((item) => item.id), [fast.id]);
  assert.ok(fs.readFileSync(path.join(root, "DESIGN.md"), "utf8").includes(fast.id));
  taste.deleteEntry(root, pills.id, { at: "2026-12-12T00:00:00.000Z" });
  assert.match(propose(root, pillRule(note.id)).refused[0].problems.join(), /owner deleted/);
});

test("a rule carries its exception and its check; an unknown check is refused", (t) => {
  const root = fresh(t).make("a");
  const { id } = say(root);
  assert.match(propose(root, pillRule(id, { check: "audit.pretty" })).refused[0].problems.join(), /not an audit or design-lint code/);
  propose(root, pillRule(id));
  const merged = propose(root, pillRule(id, { unless: "the market's own convention", check: "audit.target-size" })).merged[0];
  assert.match(merged.text, /; unless the market's own convention$/);
  const [found] = taste.matchRules(root, { command: "build", surface: "web" }).rules;
  assert.deepEqual([found.unless, found.check, found.edited], ["the market's own convention", "audit.target-size", undefined]);
  assert.equal(propose(root, pillRule(id, { check: "lint.raw-color" })).merged[0].check, "lint.raw-color");
});

test("kept work is returned as it was judged, newest first, and leaves with its last verdict", (t) => {
  const root = fresh(t).make("a");
  const keep = (day, verdict, text) => {
    fs.writeFileSync(path.join(root, "chart.svg"), text);
    return taste.recordVerdict(root, { verdict, about: `chart ${day}`, reason: `said on ${day}`, command: "review", component: "Chart", surface: "web", artifact: "chart.svg", keepSample: true, at: `2026-12-${day}T00:00:00.000Z` }).verdict;
  };
  const kept = ["10", "11", "12", "13"].map((day) => keep(day, "accept", `<svg id="${day}"/>`));
  keep("14", "reject", "<svg/>");
  const twin = keep("15", "reject", "<svg id=\"13\"/>");
  const samples = taste.matchRules(root, { command: "build", component: "chart", surface: "web" }).samples;
  assert.deepEqual(samples.map((item) => [item.verdict, item.reason]), [["accept", "said on 12"], ["accept", "said on 11"], ["accept", "said on 10"], ["reject", "said on 15"]]);
  assert.equal(fs.readFileSync(samples[0].path, "utf8"), '<svg id="12"/>');
  assert.equal(taste.matchRules(root, { command: "build", component: "Button" }).samples.length, 0);
  const file = path.join(root, taste.DIR, twin.sample);
  taste.deleteEntry(root, twin.id);
  assert.ok(fs.existsSync(file), "another verdict still uses it");
  taste.deleteEntry(root, kept[3].id);
  assert.equal(fs.existsSync(file), false);
  fs.writeFileSync(path.join(root, "clip.mp4"), "x");
  const refuse = (artifact) => () => say(root, { artifact, keepSample: true });
  assert.throws(refuse("clip.mp4"), /cannot be kept as a sample/);
  fs.writeFileSync(path.join(root, "big.png"), Buffer.alloc(5 * 1024 * 1024 + 1));
  assert.throws(refuse("big.png"), /at most 5 MB/);
  assert.throws(refuse(undefined), /needs --artifact/);
});

test("later answers show whether a rule works: broken and overruled are counted across projects, twice overruled is contested", (t) => {
  const { make } = fresh(t);
  const [a, b] = [make("a"), make("b")];
  const rule = pillsProject(a);
  taste.confirmRule(a, { id: rule.id, scope: "user", answer: "everywhere", at });
  const later = (root, day, outcome) => say(root, { rule: rule.id, outcome, stated: false, source: "owner", command: "review", about: `button ${day}`, at: `2026-12-${day}T00:00:00.000Z` });
  later(b, "12", "broken");
  later(b, "13", "overruled");
  assert.deepEqual(taste.checkStore(b).user.outcomes, [{ id: rule.id, broken: 1, overruled: 1, contested: false }]);
  assert.equal(taste.matchRules(b, { command: "build", surface: "web" }).rules.length, 1);
  later(b, "14", "overruled");
  const found = taste.matchRules(b, { command: "build", surface: "web" });
  assert.deepEqual([found.rules.length, found.contested.map((item) => [item.id, item.overruled])], [0, [[rule.id, 2]]]);
  assert.throws(() => later(b, "15", "ignored"), /go together/);
  assert.throws(() => say(b, { rule: "tr-0000000000aa", outcome: "broken" }), /no rule tr-0000000000aa/);
});

test("overruling a shared rule in the project it came from reaches every project; confirming it again starts the count over", (t) => {
  const { make, user } = fresh(t);
  const [a, b] = [make("a"), make("b")];
  const rule = pillsProject(a);
  taste.confirmRule(a, { id: rule.id, scope: "user", answer: "everywhere", at });
  const overrule = (root, day) => say(root, { rule: rule.id, outcome: "overruled", stated: false, source: "owner", command: "review", about: `button ${day}`, at: `2026-12-${day}T00:00:00.000Z` });
  const contested = (root) => (taste.matchRules(root, { command: "build", surface: "web" }).contested || []).map((item) => [item.id, item.overruled]);
  overrule(a, "12");
  overrule(b, "13");
  for (const root of [a, b]) assert.deepEqual(contested(root), [[rule.id, 2]], "one overrule in each project counts in both");
  assert.deepEqual(taste.checkStore(a).outcomes, taste.checkStore(a).user.outcomes);
  taste.confirmRule(a, { id: rule.id, scope: "user", answer: "no, keep it everywhere", at: "2026-12-14T00:00:00.000Z" });
  for (const root of [a, b]) assert.deepEqual(contested(root), []);
  fs.writeFileSync(path.join(user, "rules.json"), "{");
  const kept = taste.recordVerdict(a, { verdict: "reject", about: "pill", reason: PILLS, command: "review", surface: "web", rule: rule.id, outcome: "broken", at: "2026-12-15T00:00:00.000Z" });
  assert.deepEqual([kept.status, /cannot parse/.test(kept.userError)], ["recorded", true]);
});

test("confirming a shared rule again takes its new exception, check and words to every project, also from a project without it", (t) => {
  const { make, user } = fresh(t);
  const [a, b] = [make("a"), make("b")];
  const { id } = say(a, { measured: [`file=${a}/x.css`] });
  const rule = propose(a, pillRule(id, { because: `seen in ${a}/x.css` })).added[0];
  const confirm = (root, answer, day) => taste.confirmRule(root, { id: rule.id, scope: "user", answer, at: `2026-12-${day}T00:00:00.000Z` });
  confirm(a, "everywhere", "11");
  for (const name of ["rules.json", "verdicts.json"]) assert.ok(!fs.readFileSync(path.join(user, name), "utf8").includes(path.basename(path.dirname(a))), `${name} names no project path`);
  propose(a, pillRule(id, { unless: "the market's own convention", check: "audit.target-size" }));
  confirm(a, "yes, except market colours", "12");
  const seen = () => taste.matchRules(b, { command: "build", surface: "web" }).rules[0];
  assert.deepEqual([seen().unless, seen().check], ["the market's own convention", "audit.target-size"]);
  const again = confirm(b, "still right", "13");
  assert.deepEqual([again.status, seen().count, seen().unless, fs.existsSync(path.join(b, taste.DIR))], ["confirmed", 4, "the market's own convention", false]);
  assert.throws(() => taste.confirmRule(b, { id: rule.id, answer: "here only" }), /no rule/);
  assert.match(taste.deleteEntry(a, rule.id).next, /still holds in every project/);
});

test("a sample kept with an outcome on a shared rule reaches the other projects", (t) => {
  const { make } = fresh(t);
  const [a, b] = [make("a"), make("b")];
  const rule = pillsProject(a);
  taste.confirmRule(a, { id: rule.id, scope: "user", answer: "everywhere", at });
  fs.writeFileSync(path.join(a, "bad.svg"), "<svg/>");
  say(a, { rule: rule.id, outcome: "broken", stated: false, source: "owner", artifact: "bad.svg", keepSample: true });
  assert.equal(taste.matchRules(b, { command: "build", surface: "web" }).samples.length, 1);
});

test("projects that answer at the same moment all keep their answer in the user store", async (t) => {
  const { make, user } = fresh(t);
  const a = make("a");
  const rule = pillsProject(a);
  taste.confirmRule(a, { id: rule.id, scope: "user", answer: "everywhere", at });
  const roots = Array.from({ length: 8 }, (_, n) => make(`p${n}`));
  const codes = await Promise.all(roots.map((root, n) => new Promise((resolve) => spawn(process.execPath, [cli, "taste", "verdict", "--project-root", root, "--root", root, "--verdict", "reject", "--about", `button ${n}`, "--reason", PILLS, "--command", "review", "--surface", "web", "--rule", rule.id, "--outcome", "broken"], { stdio: "ignore" }).on("close", resolve))));
  assert.deepEqual(codes, roots.map(() => 0));
  assert.equal(JSON.parse(fs.readFileSync(path.join(user, "verdicts.json"), "utf8")).verdicts.filter((item) => item.outcome === "broken").length, 8);
});

test("more than 20 rules: the narrowest and then the latest are returned, with the number left out", (t) => {
  const root = fresh(t).make("a");
  const cites = Array.from({ length: 22 }, (_, at2) => say(root, { component: at2 === 0 ? "Card" : undefined, about: `thing ${at2}`, at: `2026-12-${String(at2 + 1).padStart(2, "0")}T00:00:00.000Z` }).id);
  propose(root, ...cites.map((id, n) => pillRule(id, { prefer: `choice ${n}`, ...(n === 0 ? { when: { surface: "web", component: "Card" } } : {}) })));
  const found = taste.matchRules(root, { command: "build", surface: "web", component: "Card" });
  assert.deepEqual([found.rules.length, found.omitted, found.rules[0].prefer, found.rules[1].prefer], [20, 2, "choice 0", "choice 21"]);
});

test("the CLI takes the surface from the project, and confirms and deletes at the user level", (t) => {
  const { make, user } = fresh(t);
  const [a, b] = [make("a"), make("b")];
  const env = { ...process.env, DESIGN_PIPELINE_NOW: at };
  const run = (root, ...args) => { const out = spawnSync(process.execPath, [cli, ...args, "--project-root", root, "--root", root, "--json"], { encoding: "utf8", env }); return { status: out.status, text: out.stdout + out.stderr, json: () => JSON.parse(out.stdout) }; };
  for (const root of [a, b]) assert.equal(run(root, "next", "--deliverable", "web", "--tier", "quick").status, 0);
  const rule = pillsProject(a);
  assert.deepEqual(run(a, "taste", "match", "--command", "build").json().rules.map((item) => item.pending), [undefined]);
  assert.notEqual(run(a, "taste", "confirm", "--id", rule.id, "--scope", "user").status, 0);
  assert.equal(run(a, "taste", "confirm", "--id", rule.id, "--scope", "user", "--answer", "yes everywhere").status, 0);
  assert.deepEqual(run(b, "taste", "match", "--command", "polish").json().rules.map((item) => [item.id, item.scope]), [[rule.id, "user"]]);
  assert.equal(run(b, "taste", "delete", "--id", rule.id, "--scope", "user").json().status, "deleted");
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(user, "rules.json"), "utf8")).rules, []);
  assert.match(run(b, "taste", "delete", "--id", rule.id, "--scope", "world").text, /--scope must be project or user/);
});

test("next carries the owner's taste into a making stage of a new project, and a broken store does not block it", (t) => {
  const { make, user } = fresh(t);
  const [a, b, c] = [make("a"), make("b"), make("c")];
  const rule = propose(a, pillRule(say(a, { surface: "film" }).id, { when: { surface: "film" } })).added[0];
  taste.confirmRule(a, { id: rule.id, scope: "user", answer: "everywhere", at });
  const workflow = require("../skill/scripts/workflow-core.cjs");
  workflow.initState(b, { deliverable: "film", tier: "quick" });
  const step = workflow.nextAction(b);
  assert.equal(step.stage, "plan");
  assert.deepEqual(step.taste.rules.map((item) => [item.id, item.scope]), [[rule.id, "user"]]);
  workflow.initState(c, { deliverable: "web", tier: "quick" });
  assert.deepEqual([workflow.nextAction(c).stage, workflow.nextAction(c).taste], ["intake", undefined], "a stage that makes nothing carries no taste");
  fs.writeFileSync(path.join(user, "rules.json"), "{");
  fs.mkdirSync(path.join(b, taste.DIR), { recursive: true });
  assert.match(workflow.nextAction(b).taste.userError, /cannot parse/);
  fs.writeFileSync(path.join(b, taste.DIR, "verdicts.json"), "{");
  const blocked = workflow.nextAction(b);
  assert.deepEqual([blocked.stage, /cannot parse/.test(blocked.taste.error)], ["plan", true]);
});

const userFiles = (user) => ["rules.json", "verdicts.json"].map((name) => fs.readFileSync(path.join(user, name), "utf8"));
const editRules = (dir, change) => {
  const file = path.join(dir, "rules.json");
  const store = JSON.parse(fs.readFileSync(file, "utf8"));
  store.rules.forEach(change);
  fs.writeFileSync(file, JSON.stringify(store));
};

test("a confirmation that would leave the user store invalid is refused and changes nothing", (t) => {
  const { make, user } = fresh(t);
  const [a, b] = [make("a"), make("b")];
  const rule = pillsProject(a);
  pillsProject(b, { about: "pill tabs" });
  editRules(path.join(a, taste.DIR), (item) => { item.when = { surface: ["ui"] }; });
  taste.confirmRule(a, { id: rule.id, scope: "user", answer: "everywhere", at });
  const before = [userFiles(user), userFiles(path.join(b, taste.DIR))];
  assert.throws(() => taste.confirmRule(b, { id: rule.id, scope: "user", answer: "yes", at }), (error) => error.code === "TASTE_INVALID" && error.message.includes(`taste delete --scope user --id ${rule.id}`));
  assert.deepEqual([userFiles(user), userFiles(path.join(b, taste.DIR))], before);
  editRules(user, (item) => { delete item.validated; item.quote = "never said"; item.validated = { ...item }; });
  assert.match(taste.matchRules(b, { command: "build", surface: "web" }).userError, /taste delete --scope user --id/);
});

test("an older copy cannot silently drop a confirmed exception or check", (t) => {
  const { make, user } = fresh(t);
  const [a, b] = [make("a"), make("b")];
  const rule = pillsProject(a);
  pillsProject(b, { about: "pill tabs" });
  propose(a, pillRule(taste.loadVerdicts(a).verdicts[0].id, { unless: "the market's own convention", check: "audit.target-size" }));
  taste.confirmRule(a, { id: rule.id, scope: "user", answer: "everywhere", at });
  const before = userFiles(user);
  assert.throws(() => taste.confirmRule(b, { id: rule.id, scope: "user", answer: "yes", at }), (error) => error.code === "TASTE_CONFLICT" && ["unless: \"the market's own convention\"", "check: \"audit.target-size\"", `--scope user --id ${rule.id}`].every((part) => error.message.includes(part)));
  assert.deepEqual(userFiles(user), before);
});

test("an older exception cannot replace the one confirmed since; the project that confirmed it may change it", (t) => {
  const { make, user } = fresh(t);
  const [a, b] = [make("a"), make("b")];
  const rule = pillsProject(a);
  pillsProject(b, { about: "pill tabs" });
  const verdict = (root) => taste.loadVerdicts(root).verdicts[0].id;
  const confirm = (root, hour) => taste.confirmRule(root, { id: rule.id, scope: "user", answer: "everywhere", at: `2027-01-02T0${hour}:00:00.000Z` });
  const setUnless = (root, unless) => { const file = path.join(root, taste.DIR, "rules.json"); const store = JSON.parse(fs.readFileSync(file, "utf8")); store.rules[0].unless = unless; fs.writeFileSync(file, JSON.stringify(store)); };
  const held = () => JSON.parse(fs.readFileSync(path.join(user, "rules.json"), "utf8")).rules[0].unless;
  propose(a, pillRule(verdict(a), { unless: "a modal" }));
  propose(b, pillRule(verdict(b), { unless: "a modal" }));
  confirm(a, 1);
  setUnless(a, "a modal or a dragged card");
  confirm(a, 2);
  assert.equal(held(), "a modal or a dragged card", "the project that holds the newest confirmation may change it");
  const before = userFiles(user);
  assert.throws(() => confirm(b, 3), (error) => error.code === "TASTE_CONFLICT" && /"a modal or a dragged card" at the user level, "a modal" in this project/.test(error.message));
  taste.confirmRule(b, { id: rule.id, answer: "yes, here", at: "2027-01-02T04:00:00.000Z" });
  assert.throws(() => confirm(b, 5), { code: "TASTE_CONFLICT" }, "confirming it for this project alone does not make it the newest word");
  assert.deepEqual(userFiles(user), before);
  setUnless(b, "a modal or a dragged card");
  confirm(b, 6);
  setUnless(b, "a dragged card");
  confirm(b, 7);
  assert.equal(held(), "a dragged card", "once it has the newest words, this project may change them too");
});

test("a home that cannot be written still lets a project keep its own verdicts", (t) => {
  const { base, make } = fresh(t);
  const a = make("a");
  fs.writeFileSync(path.join(base, "blocked"), "a file, so no folder can be made here");
  process.env.DESIGN_PIPELINE_TASTE = path.join(base, "blocked", "deep", "user");
  const started = Date.now();
  say(a);
  assert.ok(Date.now() - started < 5000);
  assert.equal(taste.loadVerdicts(a).verdicts.length, 1);
  assert.equal(fs.existsSync(`${path.join(a, taste.DIR)}.lock`), false, "the lock beside the project store is gone again");
});

test("a change to the user store fails at once when its folder cannot be written", (t) => {
  const { base, user } = fresh(t);
  const refused = (expected) => {
    const started = Date.now();
    assert.throws(() => taste.deleteEntry(taste.userStore(), "tr_missing"), expected);
    assert.ok(Date.now() - started < 5000);
  };
  fs.writeFileSync(path.join(base, "blocked"), "a file, so no folder can be made here");
  process.env.DESIGN_PIPELINE_TASTE = path.join(base, "blocked", "deep", "user");
  refused({ code: "TASTE_UNWRITABLE" });
  // The folder exists, but making the lock in it is refused.
  process.env.DESIGN_PIPELINE_TASTE = user;
  const open = fs.openSync;
  t.mock.method(fs, "openSync", (file, flags, ...rest) => {
    if (String(file).endsWith(".lock")) throw Object.assign(new Error("operation not permitted"), { code: "EPERM" });
    return open(file, flags, ...rest);
  });
  refused({ code: "TASTE_UNWRITABLE" });
});

test("the user store keeps the owner's words and nothing that describes one project's work", (t) => {
  const { make, user } = fresh(t);
  const a = make("a");
  const picked = say(a, { verdict: "accept", about: "ledger wall thesis", over: ["orbit map thesis"], occasion: "playback of the merger desk", reason: "the numbers have to lead for me", forecast: { guess: "the orbit guess", because: "they like the merger map", of: 2, right: false } });
  const told = say(a, { verdict: "accept", about: "one line of totals", over: ["a ring chart"], occasion: "read at the open", reason: "one line is enough for me", command: "review", source: "owner", tags: "" });
  const rule = propose(a, pillRule(picked.id, { cites: [picked.id, told.id], quote: "the numbers have to lead" })).added[0];
  taste.confirmRule(a, { id: rule.id, scope: "user", answer: "everywhere", at });
  const kept = ["verdicts.json", "rules.json", "TASTE.md"].map((name) => fs.readFileSync(path.join(user, name), "utf8")).join("\n");
  const asked = JSON.stringify(require("../skill/scripts/taste-test.cjs").quiz(taste.userStore()));
  for (const local of ["merger desk", "ledger wall", "orbit map", "read at the open", "a ring chart", "orbit guess", "merger map"]) assert.ok(!kept.includes(local) && !asked.includes(local), local);
  for (const own of ["the numbers have to lead for me", "one line is enough for me", "web direction the owner judged"]) assert.ok(kept.includes(own), own);
});

test("a later pick replaces an earlier one only for the same work", (t) => {
  const root = fresh(t).make("a");
  const pick = (about, over, occasion, hour) => say(root, { verdict: "accept", about, over: [over], occasion, command: "review", source: "owner", at: `2027-01-02T0${hour}:00:00.000Z` }).id;
  const first = pick("dense table", "card grid", "a trading desk", 1);
  const elsewhere = pick("card grid", "dense table", "a landing page", 2);
  const standing = () => taste.standing(taste.loadVerdicts(root).verdicts).map((item) => item.id).sort();
  assert.deepEqual(standing(), [first, elsewhere].sort());
  const changed = pick("card grid", "dense table", "a trading desk", 3);
  assert.deepEqual(standing(), [elsewhere, changed].sort());
});

test("a guess made in conversation is locked, kept from the owner, graded once and counted with the workflow's", (t) => {
  const { make, user } = fresh(t);
  const root = make("a");
  const shown = ["one large number with a line", "six equal cards", "a ring chart"];
  const ask = { shown, occasion: "a glance during the session", because: "they want one thing to lead", command: "review", surface: "ui", tags: "chart" };
  const lock = taste.lockForecast(root, { ...ask, shown: [...shown].reverse(), expect: "3" });
  assert.throws(() => taste.lockForecast(root, { ...ask, expect: "2" }), /first guess stands/, "the same question in another order");
  assert.throws(() => taste.lockForecast(root, { ...ask, expect: "2", tags: "table", component: "totals" }), /first guess stands/, "another tag does not buy a second guess");
  assert.ok(!JSON.stringify(lock).includes("one large number") && !JSON.stringify(lock).includes("one thing to lead"), "the answer does not carry the guess");
  const open = taste.checkStore(root).openForecasts;
  assert.deepEqual(open.map((item) => [item.id, item.occasion]), [[lock.id, ask.occasion]]);
  assert.ok(!JSON.stringify(open).includes("one thing to lead"));
  const done = taste.answerForecast(root, { forecast: lock.id, took: "3", reason: "one look is enough" });
  assert.deepEqual([done.verdict.verdict, done.verdict.about, done.verdict.over.map((item) => item.about), done.verdict.occasion, done.verdict.context.tags], ["accept", shown[0], [shown[2], shown[1]], ask.occasion, ["chart"]]);
  assert.deepEqual([done.forecast.right, done.forecast.because, done.forecast.ownerSaid, done.forecast.record], [true, ask.because, "one look is enough", { made: 1, right: 1, byChance: 0.3 }]);
  assert.throws(() => taste.answerForecast(root, { forecast: lock.id, took: "1" }), /answered already/);
  assert.throws(() => taste.lockForecast(root, { ...ask, expect: "1" }), /already chosen/, "the agent knows their answer now");
  assert.equal("openForecasts" in taste.checkStore(root), false);
  assert.ok(!fs.readFileSync(path.join(user, "forecasts.json"), "utf8").includes("number"), "the count holds no words");
  assert.ok(!fs.readFileSync(path.join(root, ".design-pipeline", "open-forecasts.json"), "utf8").includes("number"), "an answered question leaves only its id");
});

test("a conversation's none, mix, known answer and dropped question are each handled for what they are", (t) => {
  const { make } = fresh(t);
  const root = make("a");
  const lock = (shown, expect, more = {}) => taste.lockForecast(root, { shown, expect, because: "they turn down crowded screens", command: "review", surface: "ui", ...more }).id;
  const none = lock(["pills", "a button wall"], "none");
  assert.throws(() => taste.answerForecast(root, { forecast: none, took: "none" }), /needs --reason/);
  const refused = taste.answerForecast(root, { forecast: none, took: "none", reason: "too many buttons" });
  assert.deepEqual([refused.verdict.verdict, refused.verdict.about, refused.forecast.right], ["reject", "none taken: pills | a button wall", true]);
  const mixed = taste.answerForecast(root, { forecast: lock(["a table", "a chart", "a list"], "1"), took: "1,2", reason: "both together" });
  assert.deepEqual([mixed.verdict.about, mixed.verdict.mixed, "right" in mixed.forecast, taste.checkStore(root).forecasts.made], ["a table + a chart", true, false, 1]);
  taste.recordVerdict(root, { verdict: "accept", about: "dark", over: ["light"], command: "review" });
  assert.throws(() => lock(["light", "dark"], "2"), /already chosen/, "a pick recorded before the guess");
  const dropped = lock(["wide", "narrow"], "1");
  assert.equal(taste.deleteEntry(root, dropped).status, "deleted");
  assert.throws(() => taste.answerForecast(root, { forecast: dropped, took: "1" }), /no open forecast/);
  assert.throws(() => lock(["narrow", "wide"], "1"), /guessed and dropped/, "dropping is no way to guess again");
  assert.throws(() => taste.deleteEntry(root, none), /its verdict is tv-/);
  for (const [shown, expect, error] of [[["one"], "1", /two or more/], [["a", "a"], "1", /two or more/], [["a", "b"], "3", /1 to 2/], [["a", "b"], "", /1 to 2/]]) assert.throws(() => lock(shown, expect), error);
  const again = lock(["a", "b"], "1");
  assert.throws(() => taste.answerForecast(root, { forecast: again, took: "0" }), /Shown: 1 a; 2 b/);
  assert.throws(() => taste.answerForecast(root, { forecast: again, took: "1,none" }), /--took must be/);
});

test("a broken count is reported before anything is added to it, and never costs the pick", (t) => {
  const { make, user } = fresh(t);
  const root = make("a");
  const counted = path.join(user, "forecasts.json");
  const broken = JSON.stringify({ schema: "design-pipeline.taste-forecasts.v1", forecasts: [null] });
  fs.mkdirSync(user, { recursive: true });
  fs.writeFileSync(counted, broken);
  const { id } = taste.lockForecast(root, { shown: ["a", "b"], expect: "1", because: "they read numbers", command: "review" });
  const done = taste.answerForecast(root, { forecast: id, took: "1", reason: "quick to read" });
  assert.match(done.forecast.record.error, /not counted: .*entry 0/);
  assert.equal(fs.readFileSync(counted, "utf8"), broken);
  assert.equal(taste.loadVerdicts(root).verdicts[0].id, done.verdict.id);
});

test("a lock that cannot be rewritten costs neither the pick nor a second count", (t) => {
  const { make, user } = fresh(t);
  const root = make("a");
  const { id } = taste.lockForecast(root, { shown: ["a", "b"], expect: "1", because: "they read numbers", command: "review", surface: "Merger desk" });
  const open = path.join(root, ".design-pipeline", "open-forecasts.json");
  const rename = fs.renameSync;
  fs.renameSync = (from, to) => { if (path.resolve(to) === path.resolve(open)) throw Object.assign(new Error("disk full"), { code: "ENOSPC" }); return rename(from, to); };
  let done;
  try { done = taste.answerForecast(root, { forecast: id, took: "1", reason: "quick to read" }); } finally { fs.renameSync = rename; }
  assert.match(done.lockError, /pick is recorded .* disk full/);
  assert.equal(done.forecast.right, true);
  assert.throws(() => taste.answerForecast(root, { forecast: id, took: "1", reason: "quick to read" }), /answered already/);
  const check = taste.checkStore(root);
  assert.deepEqual([check.forecasts.made, "openForecasts" in check], [1, false]);
  assert.ok(!/merger/i.test(fs.readFileSync(path.join(user, "forecasts.json"), "utf8")), "a free-text surface may name the project's work");
});

test("the command locks a guess and records the answer from its id alone", (t) => {
  const root = fresh(t).make("a");
  const run = (...args) => {
    const result = spawnSync(process.execPath, [cli, "taste", ...args, "--root", root, "--project-root", root, "--json"], { encoding: "utf8" });
    return JSON.parse(result.stdout || result.stderr);
  };
  const lock = run("forecast", "--shown", "a table", "--shown", "a chart", "--expect", "1", "--because", "they read numbers", "--command", "review", "--surface", "ui");
  assert.equal(lock.status, "locked");
  assert.match(run("verdict", "--forecast", lock.id, "--took", "2", "--about", "a chart").error.message, /already holds --about/);
  assert.match(run("verdict", "--forecast", lock.id).error.message, /go together/);
  const done = run("verdict", "--forecast", lock.id, "--took", "2", "--reason", "I see the turn at once");
  assert.deepEqual([done.forecast.right, done.verdict.about, done.verdict.context.surface], [false, "a chart", "ui"]);
});

test("the same versions judged for another component, surface or tag are another choice", (t) => {
  const root = fresh(t).make("a");
  const pick = (about, over, more, hour) => taste.recordVerdict(root, { verdict: "accept", about, over: [over], occasion: "the daily report", command: "review", surface: "ui", component: "transactions", ...more, at: `2027-01-02T0${hour}:00:00.000Z` }).verdict.id;
  const first = pick("dense table", "card grid", {}, 1);
  const others = [{ component: "accounts" }, { surface: "web" }, { tags: "print" }].map((more, index) => pick("card grid", "dense table", more, index + 2));
  const standing = () => taste.standing(taste.loadVerdicts(root).verdicts).map((item) => item.id).sort();
  assert.deepEqual(standing(), [first, ...others].sort());
  const changed = pick("card grid", "dense table", { command: "polish" }, 6);
  assert.deepEqual(standing(), [...others, changed].sort(), "a mind changed at a later step about the same piece");
});

test("ordinary words after a Password label are kept; values that look like secrets are not", (t) => {
  const { make, user } = fresh(t);
  const a = make("a");
  const reasonOf = (reason) => say(a, { reason, about: reason }).reason;
  for (const text of ["label Password: above the field", "Password: Required.", "Secret: read-only text"]) assert.equal(reasonOf(text), text);
  const secrets = ["hunter2", "Xk9#qLm2pR", "qZvTrWmKpLxNbGhJdFsA", "aGVsbG8tV29ybGQ", "\"swordfish\""];
  for (const secret of secrets) assert.ok(!reasonOf(`password: ${secret}`).includes(secret), secret);
  for (const text of ["api_key=abc123", "password=swordfish", `token ghp_${"a1".repeat(12)}`, "Authorization: Bearer abcdef", `see ${a}/x.css`]) assert.match(reasonOf(text), /\[REDACTED\]|<PROJECT_ROOT>/, text);
  const label = "label Password: above the field";
  const rule = propose(a, pillRule(say(a, { reason: label, about: "field" }).id, { quote: label, because: label })).added[0];
  taste.confirmRule(a, { id: rule.id, scope: "user", answer: label, at });
  assert.ok(!userFiles(user).join("").includes("[REDACTED]"));
});

test("writers with different TEMP folders share one lock", async (t) => {
  const { make, user } = fresh(t);
  const a = make("a");
  const rule = pillsProject(a);
  taste.confirmRule(a, { id: rule.id, scope: "user", answer: "everywhere", at });
  const roots = Array.from({ length: 16 }, (_, n) => make(`p${n}`));
  const codes = await Promise.all(roots.map((root, n) => {
    const temp = make(`temp${n}`);
    return new Promise((resolve) => spawn(process.execPath, [cli, "taste", "verdict", "--project-root", root, "--root", root, "--verdict", "reject", "--about", `button ${n}`, "--reason", PILLS, "--command", "review", "--surface", "web", "--rule", rule.id, "--outcome", "broken"], { stdio: "ignore", env: { ...process.env, TEMP: temp, TMP: temp, TMPDIR: temp } }).on("close", resolve));
  }));
  assert.deepEqual(codes, roots.map(() => 0));
  assert.equal(JSON.parse(fs.readFileSync(path.join(user, "verdicts.json"), "utf8")).verdicts.filter((item) => item.outcome === "broken").length, 16);
});

test("a rule says whether the owner said it or it was read out of their picks, and is a default, not an order", (t) => {
  const root = project(t);
  const pick = (about, over, reason) => taste.recordVerdict(root, { verdict: "accept", about, over, occasion: "a trader scans it at the open", reason, command: "decide", surface: "web", tags: ["concept"], source: "decide" }).verdict;
  const picks = [pick("a dense table", ["a big hero"], "I see every row at once"), pick("a packed board", ["three large cards"], "I see more rows here too")];
  const stated = taste.recordVerdict(root, { verdict: "reject", about: "pill buttons", reason: "never use pills", stated: true, command: "review", surface: "web" }).verdict;
  const packet = taste.distillPacket(root);
  assert.deepEqual(packet.open.flatMap((group) => group.verdicts).find((verdict) => verdict.id === picks[0].id).over, [{ about: "a big hero" }], "distilling sees what the pick beat");
  const applied = taste.applyProposals(root, { schema: taste.PROPOSALS_SCHEMA, rules: [
    { when: { surface: ["web"] }, prefer: "many rows in view", over: "one big opening", because: "every row is seen at once", quote: "I see every row at once", unless: "the page introduces a product", cites: picks.map((verdict) => verdict.id) },
    { when: { surface: ["web"] }, prefer: "plain buttons", over: "pill buttons", because: "pills are ruled out", quote: "never use pills", cites: [stated.id] },
  ] });
  assert.deepEqual(applied.refused, [], JSON.stringify(applied.refused));
  const brief = taste.brief(root, { surface: "web" });
  const byText = (part) => brief.rules.find((rule) => rule.text.includes(part));
  assert.deepEqual([byText("many rows").basis, byText("many rows").count], ["learned", 2]);
  assert.equal(byText("plain buttons").basis, "said");
  for (const text of [brief.instruction, taste.matchRules(root, { command: "review", surface: "web" }).instruction]) {
    assert.match(text, /first say what this work is for/);
    assert.match(text, /leave it when this occasion calls for something else/);
    assert.doesNotMatch(text, /[Ff]ollow (it|each rule)/);
  }
});

test("only an accept is picked over something, and the command records both sides", (t) => {
  const root = project(t);
  assert.throws(() => taste.recordVerdict(root, { verdict: "reject", about: "A", over: ["B"], reason: "too loud for me", command: "review" }), /--over goes with --verdict accept/);
  assert.throws(() => taste.recordVerdict(root, { verdict: "accept", about: "A", over: [" "], command: "review" }), /--over names one version/);
  const run = spawnSync(process.execPath, [cli, "taste", "verdict", "--root", root, "--project-root", root, "--verdict", "accept", "--about", "one line of totals", "--over", "a card per total", "--over", "a ring chart", "--occasion", "read while trading", "--reason", "one glance is enough", "--command", "layout", "--json"], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr || run.stdout);
  const { verdict } = JSON.parse(run.stdout);
  assert.deepEqual([verdict.over, verdict.occasion], [[{ about: "a card per total" }, { about: "a ring chart" }], "read while trading"]);
});

test("a picture the workflow kept stays in its project when the rule goes to every project", (t) => {
  const { make, user } = fresh(t);
  const a = make("a");
  fs.writeFileSync(path.join(a, "button.css"), "a{}");
  const rule = pillsProject(a, { artifact: "button.css", keepSample: "project" });
  taste.confirmRule(a, { id: rule.id, scope: "user", answer: "yes, everywhere", at });
  const shared = JSON.parse(fs.readFileSync(path.join(user, "verdicts.json"), "utf8")).verdicts;
  assert.ok(shared.length);
  assert.equal(shared.some((item) => "sample" in item || "sampleStays" in item), false);
  assert.equal(fs.existsSync(path.join(user, "samples")) && fs.readdirSync(path.join(user, "samples")).length > 0, false);
});
