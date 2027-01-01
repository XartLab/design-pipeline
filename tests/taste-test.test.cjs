"use strict";

// `taste test`: questions that hide the owner's answers, and a grade that keeps verdicts a rule was
// made from apart from those it never saw.
const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const taste = require("../skill/scripts/taste-core.cjs");
const { ANSWERS_SCHEMA, grade, quiz } = require("../skill/scripts/taste-test.cjs");

// No test may read or write the real user store.
const noStore = fs.mkdtempSync(path.join(os.tmpdir(), "taste-test-none-"));
process.env.DESIGN_PIPELINE_TASTE = path.join(noStore, "user");
test.after(() => fs.rmSync(noStore, { recursive: true, force: true }));

const cli = path.join(__dirname, "..", "skill", "scripts", "designer-pipeline.cjs");

function project(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "taste-test-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}
const say = (root, verdict, about, reason, extra = {}) => taste.recordVerdict(root, { verdict, about, reason, command: "review", component: "Card", ...extra }).verdict.id;

// Two rejected borders make a rule; a third border it never saw, and an accepted one it gets wrong.
function judged(t) {
  const root = project(t);
  const first = say(root, "reject", "1px border around the pricing card", "borders feel heavy here", { stated: true });
  const applied = taste.applyProposals(root, { schema: taste.PROPOSALS_SCHEMA, rules: [{ when: { command: "review", component: "Card" }, prefer: "a soft shadow", over: "a 1px border", because: "borders feel heavy", quote: "borders feel heavy", cites: [first] }] });
  assert.deepEqual(applied.refused, [], JSON.stringify(applied.refused));
  const unseen = say(root, "reject", "2px border around the plan card", "still too heavy for me");
  const wrong = say(root, "accept", "hairline border on the table card", "a table needs its edge");
  const rule = taste.loadRules(root).store.rules[0].id;
  return { root, first, unseen, wrong, rule };
}
const answers = (packet, given) => ({ schema: ANSWERS_SCHEMA, quiz: packet.quiz, answers: Object.entries(given).map(([id, [verdict, rule]]) => ({ id, verdict, ...(rule ? { rule } : {}) })) });

test("the questions carry the rules and the item, never the owner's answer or reason", (t) => {
  const { root, rule } = judged(t);
  const packet = quiz(root);
  assert.equal(packet.cases.length, 3);
  for (const one of packet.cases) {
    assert.deepEqual(Object.keys(one).sort(), ["about", "context", "id", "rules"]);
    assert.deepEqual(one.rules.map((item) => item.id), [rule]);
  }
  const text = JSON.stringify(packet.cases);
  for (const hidden of ["still too heavy", "a table needs its edge", '"verdict"', '"cites"', '"quote"']) assert.ok(!text.includes(hidden), hidden);
  assert.ok(quiz(root, { withRules: false }).cases.every((one) => !("rules" in one)));
  assert.equal(quiz(project(t)).status, "empty");
});

test("the grade separates unseen verdicts, shows the owner's reason for each miss and the one-answer share", (t) => {
  const { root, first, unseen, wrong, rule } = judged(t);
  const result = grade(root, answers(quiz(root), { [first]: ["reject", rule], [unseen]: ["reject", rule], [wrong]: ["reject", rule] }));
  assert.deepEqual(result.all, { cases: 3, agreed: 2, disagreed: 1, unsure: 0 });
  assert.deepEqual(result.cited, { cases: 1, agreed: 1, disagreed: 0, unsure: 0 });
  assert.deepEqual(result.unseen, { cases: 2, agreed: 1, disagreed: 1, unsure: 0 });
  assert.deepEqual(result.alwaysOneAnswer, { verdict: "reject", cases: 3, agreed: 2 });
  assert.equal(result.disagreed.length, 1);
  assert.equal(result.disagreed[0].reason, "a table needs its edge");
  assert.match(result.disagreed[0].next, new RegExp(`Rule ${rule} points the other way`));
  const bare = grade(root, answers(quiz(root, { withRules: false }), { [first]: ["unsure"], [unseen]: ["unsure"], [wrong]: ["reject"] }));
  assert.equal(bare.withRules, false);
  assert.equal(bare.all.unsure, 2);
  assert.match(bare.disagreed[0].next, /No rule decided this/);
});

test("answers that skip a case, name an unknown rule or belong to other questions are refused", (t) => {
  const { root, first, unseen, wrong } = judged(t);
  const packet = quiz(root);
  const full = { [first]: ["reject"], [unseen]: ["reject"], [wrong]: ["accept"] };
  assert.throws(() => grade(root, answers(packet, { [first]: ["reject"] })), /every case needs an answer/);
  assert.throws(() => grade(root, answers(packet, { ...full, [wrong]: ["accept", "tr-000000000000"] })), /was not offered/);
  assert.throws(() => grade(root, answers(packet, { ...full, [wrong]: ["maybe"] })), /verdict must be accept, reject, unsure/);
  assert.throws(() => grade(root, { schema: "other", answers: [] }), /--input must be/);
  say(root, "reject", "a thick divider in the card", "too much line");
  assert.throws(() => grade(root, answers(packet, full)), /answers are for other questions/);
});

test("the command asks and grades, and writes nothing to the store", (t) => {
  const { root, first, unseen, wrong } = judged(t);
  const before = fs.readdirSync(path.join(root, taste.DIR)).map((name) => [name, fs.statSync(path.join(root, taste.DIR, name)).mtimeMs]);
  const run = (...args) => {
    const child = spawnSync(process.execPath, [cli, "taste", "test", "--root", root, "--project-root", root, ...args, "--json"], { encoding: "utf8" });
    assert.equal(child.status, 0, child.stdout + child.stderr);
    return JSON.parse(child.stdout);
  };
  const asked = run();
  const packet = asked.result || asked;
  fs.writeFileSync(path.join(root, "answers.json"), JSON.stringify(answers(packet, { [first]: ["reject"], [unseen]: ["reject"], [wrong]: ["accept"] })));
  const graded = run("--input", "answers.json");
  assert.equal((graded.result || graded).all.agreed, 3);
  assert.deepEqual(fs.readdirSync(path.join(root, taste.DIR)).map((name) => [name, fs.statSync(path.join(root, taste.DIR, name)).mtimeMs]), before);
});

test("a verdict behind a rule kept for all projects is not counted as unseen, and that store can be tested", (t) => {
  const { root, first, unseen, wrong, rule } = judged(t);
  t.after(() => fs.rmSync(process.env.DESIGN_PIPELINE_TASTE, { recursive: true, force: true }));
  taste.confirmRule(root, { id: rule, scope: "user", answer: "yes, use this everywhere" });
  const all = { [first]: ["reject"], [unseen]: ["reject"], [wrong]: ["accept"] };
  assert.equal(grade(root, answers(quiz(root), all)).unseen.cases, 2);
  const shared = quiz(taste.userStore());
  assert.deepEqual(shared.cases.map((one) => one.id), [first]);
  assert.equal(shared.cases[0].rules.length, 1);
  const graded = grade(taste.userStore(), answers(shared, { [first]: ["reject"] }));
  assert.equal(graded.unseen.cases, 0);
  assert.match(graded.oneSided, /Every verdict here is a reject/);
  assert.equal("oneSided" in grade(root, answers(quiz(root), all)), false);
});

test("verdicts that only name a workflow step are left out, and a broken user store does not stop the grade", (t) => {
  const { root, first, unseen, wrong } = judged(t);
  say(root, "accept", "web concept b over the recommended a", "B feels less crowded", { command: "decide", source: "decide" });
  const packet = quiz(root, { withRules: false });
  assert.equal(packet.cases.length, 3);
  assert.equal(packet.leftOut, 1);
  t.after(() => fs.rmSync(process.env.DESIGN_PIPELINE_TASTE, { recursive: true, force: true }));
  fs.mkdirSync(process.env.DESIGN_PIPELINE_TASTE, { recursive: true });
  fs.writeFileSync(path.join(process.env.DESIGN_PIPELINE_TASTE, "rules.json"), "{");
  const result = grade(root, answers(packet, { [first]: ["reject"], [unseen]: ["reject"], [wrong]: ["accept"] }));
  assert.equal(result.all.agreed, 3);
  assert.match(result.userStoreUnread, /could not be read/);
});

test("a pick is asked as its versions, without saying which was taken, and only the latest pick stands", (t) => {
  const root = project(t);
  const shown = ["Ledger: one table, dark", "Poster: one huge number, light", "Atlas: a map of sectors"];
  const pick = (index, at, reason) => taste.recordVerdict(root, { verdict: "accept", about: shown[index], over: shown.filter((_, other) => other !== index), occasion: "a trader glances at it at the open", reason, command: "decide", surface: "web", tags: ["concept"], source: "decide", at }).verdict.id;
  pick(0, "2027-01-01T00:00:00.000Z", "the table reads quickest");
  const last = pick(1, "2027-01-02T00:00:00.000Z", "one number is all I need then");
  const packet = quiz(root);
  assert.equal(packet.cases.length, 1);
  assert.equal(packet.leftOut, 1);
  const [item] = packet.cases;
  assert.equal(item.id, last);
  assert.equal(item.occasion, "a trader glances at it at the open");
  assert.deepEqual(Object.values(item.versions).sort(), [...shown].sort());
  assert.equal(JSON.stringify(packet).includes("one number is all I need"), false, "the reason would give the answer away");
  assert.equal("about" in item, false);
  const right = Object.keys(item.versions).find((key) => item.versions[key] === shown[1]);
  const other = Object.keys(item.versions).find((key) => key !== right);
  const say2 = (verdict) => grade(root, { schema: ANSWERS_SCHEMA, quiz: packet.quiz, answers: [{ id: last, verdict }] });
  assert.deepEqual(say2(right).picks, { cases: 1, agreed: 1, disagreed: 0, unsure: 0, byChance: 0.3 });
  assert.equal("oneSided" in say2(right), false, "a pick always has something it was better than");
  const missed = say2(other).disagreed[0];
  assert.deepEqual([missed.took, missed.insteadOf, missed.reason], [shown[1], item.versions[other], "one number is all I need then"]);
  assert.throws(() => say2("accept"), /verdict must be 1, 2, 3, unsure/);
});

test("where the taken version sits among the numbers does not give it away", (t) => {
  const root = project(t);
  for (let index = 0; index < 24; index += 1) taste.recordVerdict(root, { verdict: "accept", about: `taken ${index}`, over: [`left ${index}`, `other ${index}`], reason: "reads better to me", command: "review" });
  const at = quiz(root).cases.map((item) => Object.keys(item.versions).find((key) => item.versions[key].startsWith("taken")));
  assert.deepEqual([...new Set(at)].sort(), ["1", "2", "3"]);
});
