"use strict";

/*
 * `taste test`: does what was learned from the owner still decide as the owner did? Their past
 * verdicts are handed back with the answer and the reason taken off. Someone who has not read them
 * decides each again, from the taste rules alone, and the answers are compared with the owner's.
 *
 * Verdicts a rule cites are counted apart from those no rule cites: a rule agreeing with its own
 * evidence says little, agreeing with a verdict it never saw says it carries. The share of the more
 * common answer is given beside the result, since always answering "reject" already earns that much.
 *
 * It reads the stores and writes nothing. A result is no Visual Acceptance.
 */

const taste = require("./taste-core.cjs");
const { canonicalJson, fail, isObject, sha256 } = require("./contract-utils.cjs");

const QUIZ_SCHEMA = "design-pipeline.taste-test.v1";
const ANSWERS_SCHEMA = "design-pipeline.taste-test-answers.v1";
const ANSWERS = ["accept", "reject", "unsure"];

// A verdict that confirms a rule is about the rule itself: asking it would print the answer. One the
// workflow recorded names only the step ("web section hero"), so nobody could judge it from its text,
// unless it is a pick, which says what was on the table. A mix was none of the versions shown.
const isPick = (verdict) => Boolean(verdict.over?.length) && !verdict.mixed;
const askable = (verdict) => !verdict.confirms && !verdict.mixed && (verdict.source !== "decide" || isPick(verdict));
const judged = (project) => taste.standing(taste.loadVerdicts(project).verdicts).filter(askable);

// A pick's versions in an order that says nothing about which one was taken.
const versions = (verdict) => [verdict.about, ...verdict.over.map((item) => item.about)].map((about) => ({ about, key: sha256(`${verdict.id}|${about}`) })).sort((a, b) => a.key.localeCompare(b.key)).map(({ about }) => about);
// The owner's answer in the words the case is answered with.
const ownerAnswer = (verdict) => (isPick(verdict) ? String(versions(verdict).indexOf(verdict.about) + 1) : verdict.verdict);
const answersFor = (item) => (item.versions ? [...Object.keys(item.versions), "unsure"] : ANSWERS);

function cases(project, withRules) {
  return judged(project).map((verdict) => {
    const { command, component, tags, surface } = verdict.context;
    if (isPick(verdict)) {
      const rules = withRules ? taste.brief(project, { surface })?.rules || [] : [];
      return {
        id: verdict.id, which: "Which version did the owner take?", versions: Object.fromEntries(versions(verdict).map((about, index) => [String(index + 1), about])),
        ...(verdict.occasion ? { occasion: verdict.occasion } : {}), context: verdict.context,
        ...(withRules ? { rules: rules.map(({ id, text, pending }) => ({ id, text, ...(pending ? { pending } : {}) })) } : {}),
      };
    }
    const rules = withRules ? taste.matchRules(project, { command, component, tags, surface }).rules.filter((rule) => !rule.pending) : [];
    return {
      id: verdict.id, about: verdict.about, ...(verdict.occasion ? { occasion: verdict.occasion } : {}), context: verdict.context,
      ...(verdict.measured ? { measured: verdict.measured } : {}),
      ...(withRules ? { rules: rules.map(({ id, text }) => ({ id, text })) } : {}),
    };
  }).sort((a, b) => a.id.localeCompare(b.id));
}

const digest = (items) => `sha256:${sha256(canonicalJson(items))}`;

// The questions: no answer, no reason, and an order that says nothing about when they were judged.
function quiz(project, { withRules = true } = {}) {
  const items = cases(project, withRules);
  const leftOut = taste.loadVerdicts(project).verdicts.length - items.length;
  if (!items.length) return { schema: QUIZ_SCHEMA, status: "empty", cases: [], leftOut, instruction: "No verdict here says what was judged; record verdicts first with `designer-pipeline taste verdict`." };
  return {
    schema: QUIZ_SCHEMA, status: "ready", quiz: digest(items), withRules, leftOut, cases: items,
    answer: { schema: ANSWERS_SCHEMA, quiz: digest(items), answers: [{ id: items[0].id, verdict: "accept|reject|unsure, or for a case with versions the number of the one the owner took", rule: "tr-… (the rule that decided it; leave out when none did)" }] },
    instruction: "Give the cases to an agent that has not read verdicts.json, TASTE.md or this conversation. It answers every case; `unsure` is an honest answer and beats a guess. Grade with the same command and --input <answers.json>.",
  };
}

function readAnswers(input, project) {
  if (!isObject(input) || input.schema !== ANSWERS_SCHEMA || !Array.isArray(input.answers)) fail("taste", `--input must be a ${ANSWERS_SCHEMA} file with an answers list; run \`taste test\` without --input for its shape`);
  const withRules = [true, false].find((flag) => digest(cases(project, flag)) === input.quiz);
  if (withRules === undefined) fail("taste", "these answers are for other questions: the verdicts or the rules changed since. Run `taste test` again and answer the new cases");
  const items = cases(project, withRules);
  const byId = new Map();
  for (const answer of input.answers) {
    const item = items.find((one) => one.id === answer?.id);
    if (!item || byId.has(answer.id)) fail("taste", `answer ${JSON.stringify(answer?.id ?? null)} is ${item ? "given twice" : "not one of the cases"}`);
    if (!answersFor(item).includes(String(answer.verdict))) fail("taste", `${answer.id}: verdict must be ${answersFor(item).join(", ")}`);
    if (answer.rule !== undefined && !(item.rules || []).some((rule) => rule.id === answer.rule)) fail("taste", `${answer.id}: rule ${JSON.stringify(answer.rule)} was not offered for this case`);
    byId.set(answer.id, answer);
  }
  const missing = items.filter((item) => !byId.has(item.id)).map((item) => item.id);
  if (missing.length) fail("taste", `every case needs an answer (unsure counts); missing: ${missing.join(", ")}`);
  return { withRules, items, byId };
}

function grade(project, input) {
  const { withRules, items, byId } = readAnswers(input, project);
  const verdicts = new Map(judged(project).map((verdict) => [verdict.id, { ...verdict, answer: ownerAnswer(verdict) }]));
  const saidOn = (id) => String(byId.get(id).verdict);
  // A rule promoted to all projects lives in the user store and still cites this project's verdicts.
  const cites = (store) => taste.loadRules(store).store.rules.flatMap((rule) => rule.cites);
  const cited = new Set(cites(project));
  let unread = null;
  try { for (const id of cites(taste.userStore())) cited.add(id); } catch (error) { unread = error.message; }
  const tally = (list) => {
    const count = { cases: list.length, agreed: 0, disagreed: 0, unsure: 0 };
    for (const { id } of list) {
      const said = saidOn(id);
      count[said === "unsure" ? "unsure" : said === verdicts.get(id).answer ? "agreed" : "disagreed"] += 1;
    }
    return count;
  };
  const picks = items.filter((item) => item.versions);
  const single = items.filter((item) => !item.versions);
  const accepts = single.filter(({ id }) => verdicts.get(id).verdict === "accept").length;
  const disagreed = items.filter(({ id }) => saidOn(id) !== "unsure" && saidOn(id) !== verdicts.get(id).answer).map(({ id, about, versions: shown }) => {
    const { answer, reason } = verdicts.get(id);
    const said = saidOn(id);
    const { rule } = byId.get(id);
    return {
      id, ...(shown ? { took: shown[answer], insteadOf: shown[said] } : { about }), owner: answer, ...(reason ? { reason } : {}), answered: said, ...(rule ? { rule } : {}),
      next: rule ? `Rule ${rule} points the other way here: narrow its when, or add unless for this case.` : "No rule decided this: see whether the owner's reason belongs in one (`taste distill`).",
    };
  });
  return {
    schema: QUIZ_SCHEMA, status: "graded", quiz: input.quiz, withRules,
    all: tally(items),
    unseen: tally(items.filter(({ id }) => !cited.has(id))),
    cited: tally(items.filter(({ id }) => cited.has(id))),
    ...(single.length ? { alwaysOneAnswer: { verdict: accepts * 2 > single.length ? "accept" : "reject", cases: single.length, agreed: Math.max(accepts, single.length - accepts) } } : {}),
    ...(picks.length ? { picks: { ...tally(picks), byChance: Math.round(picks.reduce((sum, item) => sum + 1 / Object.keys(item.versions).length, 0) * 10) / 10 } } : {}),
    disagreed,
    ...(!picks.length && (accepts === 0 || accepts === single.length) ? { oneSided: `Every verdict here is ${accepts ? "an accept" : "a reject"}, so always answering that is right each time and this test cannot tell good rules from habit. Record what the owner ${accepts ? "turned down" : "liked"} too, then test again.` } : {}),
    ...(unread ? { userStoreUnread: `The rules kept for all projects could not be read, so verdicts behind them count as unseen here: ${unread}` } : {}),
    note: "Read `unseen` first, against `alwaysOneAnswer` and the `byChance` of the picks: a handful of cases can be luck. This measures how well the rules stand in for the owner's past answers; it accepts no work.",
  };
}

module.exports = { ANSWERS_SCHEMA, QUIZ_SCHEMA, grade, quiz };
