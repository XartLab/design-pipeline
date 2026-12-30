"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { canonicalJson, fail, isObject, sha256, sortValue } = require("./contract-utils.cjs");

const SCHEMA = "design-pipeline.job-registry.v1";
const ROUTE_SCHEMA = "design-pipeline.job-route.v1";
const PLAN_SCHEMA = "design-pipeline.job-plan.v1";
const SHA256 = /^[a-f0-9]{64}$/;
const ACTIVATIONS = new Set(["explicit", "scored", "default"]);
const ADMISSIONS = new Set(["ready", "review", "reference-only", "inert"]);
const DELIVERABLE_FORMS = Object.freeze([
  "product-launch-video",
  "motion-graphics-video",
  "scrollytelling-page",
  "interactive-page",
  "ui-motion",
]);
const KERNEL_STEPS = Object.freeze([
  { command: "foundation", action: "check" },
  { command: "toolchain", action: "resolve" },
]);
const defaultRegistry = path.resolve(__dirname, "../references/job-registry.json");
const COMMAND_ROUTE_SCHEMA = "design-pipeline.command-route.v1";
const commandsDir = path.resolve(__dirname, "../commands");

function invalid(message) {
  fail("job-route", message);
}

function loadJobRegistry(file = defaultRegistry) {
  let registry;
  try { registry = JSON.parse(fs.readFileSync(file, "utf8")); } catch (error) {
    invalid(`cannot read job registry: ${error.message}`);
  }
  return validateJobRegistry(registry);
}

function validateJobRegistry(registry) {
  if (!isObject(registry) || registry.schema !== SCHEMA || registry.version !== "1") {
    invalid("unsupported job registry schema");
  }
  if (!Array.isArray(registry.jobs) || !registry.jobs.length) invalid("job registry has no jobs");
  const ids = new Set();
  let defaults = 0;
  for (const [index, job] of registry.jobs.entries()) {
    if (!isObject(job) || typeof job.id !== "string" || !job.id.trim()) invalid(`jobs[${index}].id is invalid`);
    if (ids.has(job.id)) invalid(`duplicate job ${job.id}`);
    ids.add(job.id);
    if (!ACTIVATIONS.has(job.activation)) invalid(`jobs[${index}].activation is invalid`);
    if (job.activation === "default") defaults += 1;
    if (!Number.isInteger(job.priority) || job.priority < 0) invalid(`jobs[${index}].priority is invalid`);
    if (!Array.isArray(job.keywords) || job.keywords.some((keyword) => typeof keyword !== "string" || !keyword.trim())) {
      invalid(`jobs[${index}].keywords is invalid`);
    }
    validateKnowledge(job.primaryKnowledge, `jobs[${index}].primaryKnowledge`);
    if (!Array.isArray(job.secondaries)) invalid(`jobs[${index}].secondaries is invalid`);
    for (const [secondaryIndex, secondary] of job.secondaries.entries()) {
      validateKnowledge(secondary, `jobs[${index}].secondaries[${secondaryIndex}]`);
    }
    if (!Array.isArray(job.kernel) || !job.kernel.length || job.kernel.some((item) => item !== "foundation" && item !== "toolchain")) {
      invalid(`jobs[${index}].kernel is invalid`);
    }
  }
  if (defaults !== 1) invalid("job registry must contain exactly one default job");
  return registry;
}

function validateKnowledge(value, label) {
  if (!isObject(value) || typeof value.id !== "string" || !value.id.trim()) invalid(`${label}.id is invalid`);
  if (typeof value.command !== "string" || !value.command.trim()) invalid(`${label}.command is invalid`);
  if (typeof value.action !== "string" || !value.action.trim()) invalid(`${label}.action is invalid`);
  if (!ADMISSIONS.has(value.admission)) invalid(`${label}.admission is invalid`);
}

function fold(text) {
  return String(text).toLocaleLowerCase("en-US");
}

const PROMO_MEDIA = "(?:films?|movies?|reels?|clips?|spots?|trailers?|teasers?|videos?|animations?)";
const PROMO_NON_FILM = "(?:codes?|coupons?|pages?|sites?|websites?|landing|banners?|emails?|newsletters?|cards?|posts?|forms?|plans?|strateg(?:y|ies)|campaigns?|offers?|deals?|discounts?|copy|text|posters?|flyers?|brochures?|images?|graphics?|sections?|components?|modals?|popups?|links?|prices?|pricing|sales?|ads?|budgets?|calendars?|schedules?|reports?|templates?|widgets?|dashboards?)";
const PRODUCT_PROMO_VIDEO = new RegExp([
  `\\b(?:promotional|promo|launch)[\\s-]+${PROMO_MEDIA}\\b`,
  `\\bproduct(?:[\\s-]+(?:launch|demo|showcase|promo(?:tional)?|intro|overview|teaser|explainer|walkthrough|tour|feature))?[\\s-]+${PROMO_MEDIA}\\b`,
  `\\bproduct[\\s-]+promo\\b(?![\\s-]+${PROMO_NON_FILM}\\b)`,
  `\\bshowcase[\\s-]+(?:videos?|films?|reels?|trailers?)\\b`,
  "(?:宣传|推广)(?:短视频|视频|动画|短片|片)",
  "广告(?:短视频|视频|短片|片)",
  "产品(?:发布|推广|宣传展示|宣传|展示|演示|介绍|广告)(?:宣传)?(?:短视频|视频|动画|短片|片)",
].join("|"));

function classifyDeliverableForm(query) {
  const text = fold(query);
  if (/scrollytelling|scroll[- ]driven|scrolling narrative|scroll page|滚动叙事|滚动页面|滚动故事/.test(text)) return "scrollytelling-page";
  if (/interactive (?:page|website|web)|互动页面|交互页面/.test(text)) return "interactive-page";
  if (PRODUCT_PROMO_VIDEO.test(text)) return "product-launch-video";
  if (/\bvideo\b|\bfilms?\b|\breels?\b|motion graphics?|animated explainer|short-form|短视频|片头|视频/.test(text)) return "motion-graphics-video";
  return "ui-motion";
}

function scoreJob(job, text) {
  const matchedKeywords = job.keywords.filter((keyword) => text.includes(fold(keyword)));
  return { job, score: matchedKeywords.length, matchedKeywords, priority: job.priority };
}

function compareHits(left, right) {
  return right.score - left.score || right.priority - left.priority || left.job.id.localeCompare(right.job.id);
}

function kernelNext(job) {
  const seen = new Set();
  const steps = [];
  for (const item of KERNEL_STEPS) {
    const key = `${item.command}:${item.action}`;
    seen.add(key);
    steps.push({ ...item, required: true, role: "kernel" });
  }
  const primary = { command: job.primaryKnowledge.command, action: job.primaryKnowledge.action, required: true, role: "primary" };
  const primaryKey = `${primary.command}:${primary.action}`;
  if (!seen.has(primaryKey)) steps.push(primary);
  for (const secondary of job.secondaries) {
    const key = `${secondary.command}:${secondary.action}`;
    if (seen.has(key) || key === primaryKey) continue;
    seen.add(key);
    steps.push({ command: secondary.command, action: secondary.action, required: false, role: "secondary" });
  }
  return steps;
}

function readyResult(query, hit, registrySha, confidence) {
  const job = hit.job;
  return sortValue({
    schema: ROUTE_SCHEMA,
    status: "ready",
    query,
    deliverableForm: classifyDeliverableForm(query),
    job: job.id,
    confidence,
    primaryKnowledge: job.primaryKnowledge,
    secondaries: job.secondaries,
    kernel: job.kernel,
    next: kernelNext(job),
    ambiguous: false,
    candidates: [{ id: job.id, score: hit.score, matchedKeywords: hit.matchedKeywords, priority: hit.priority }],
    instruction: "Open only the primary knowledge door. Kernel steps always run. Do not search every catalog.",
    registrySha256: registrySha,
  });
}

function clarifyResult(query, hits, registrySha) {
  return sortValue({
    schema: ROUTE_SCHEMA,
    status: "needs-clarification",
    query,
    deliverableForm: classifyDeliverableForm(query),
    job: null,
    confidence: hits[0]?.score ? "low" : "none",
    primaryKnowledge: null,
    secondaries: [],
    kernel: ["foundation", "toolchain"],
    next: [],
    ambiguous: true,
    candidates: hits.map((hit) => ({ id: hit.job.id, score: hit.score, matchedKeywords: hit.matchedKeywords, priority: hit.priority })),
    instruction: "Ask one question that distinguishes the top jobs. Do not search every catalog.",
    registrySha256: registrySha,
  });
}

function pickWinner(hits) {
  if (!hits.length) return { kind: "none" };
  const [top, second] = hits;
  if (second && top.score === second.score && top.priority === second.priority) return { kind: "tie", hits };
  return { kind: "win", hit: top };
}

function routeJob(options = {}) {
  const query = options.query;
  if (typeof query !== "string" || !query.trim()) invalid("query is required");
  const registry = options.registry ? validateJobRegistry(options.registry) : loadJobRegistry(options.registryFile);
  const registrySha = sha256(canonicalJson(registry));
  const text = fold(query);
  const jobs = registry.jobs;
  const explicitHits = jobs.filter((job) => job.activation === "explicit").map((job) => scoreJob(job, text)).filter((hit) => hit.score > 0).sort(compareHits);
  const scoredHits = jobs.filter((job) => job.activation === "scored").map((job) => scoreJob(job, text)).filter((hit) => hit.score > 0).sort(compareHits);
  const defaultJob = jobs.find((job) => job.activation === "default");

  const explicit = pickWinner(explicitHits);
  if (explicit.kind === "tie") return clarifyResult(query, explicitHits.slice(0, 4), registrySha);
  if (explicit.kind === "win") return readyResult(query, explicit.hit, registrySha, explicit.hit.score >= 3 ? "high" : "medium");

  const scored = pickWinner(scoredHits);
  if (scored.kind === "tie") return clarifyResult(query, scoredHits.slice(0, 4), registrySha);
  if (scored.kind === "win") return readyResult(query, scored.hit, registrySha, scored.hit.score >= 3 ? "high" : "medium");

  return readyResult(query, { job: defaultJob, score: 0, matchedKeywords: [], priority: defaultJob.priority }, registrySha, "low");
}

function loadCommandCatalog(dir = commandsDir) {
  let commands;
  let routes;
  try {
    commands = JSON.parse(fs.readFileSync(path.join(dir, "commands.json"), "utf8")).commands;
    routes = JSON.parse(fs.readFileSync(path.join(dir, "command-routes.json"), "utf8"));
  } catch (error) {
    invalid(`cannot read command catalog: ${error.message}`);
  }
  if (!Array.isArray(commands) || !isObject(routes) || routes.schema !== "design-pipeline.command-routes.v1" || !isObject(routes.routes)) {
    invalid("unsupported command routes schema");
  }
  const missing = commands.filter((command) => !routes.routes[command.name]).map((command) => command.name);
  if (missing.length) invalid(`commands without routing keywords: ${missing.join(", ")}`);
  const ids = new Set();
  const phrase = (value) => typeof value === "string" && value.trim().length > 0;
  const cues = (items) => Array.isArray(items) && items.every((cue) =>
    phrase(cue) || (Array.isArray(cue) && cue.length >= 2 && cue.every(phrase)));
  const anchor = (value) => typeof value === "string" && /^[a-z0-9]+(?:-+[a-z0-9]+)*$/.test(value);
  // A companion practice hands over to one whole tip of the installed kubai-design-tips skill.
  // Its action must name that file, so the tip is read in full and never retold here.
  function companionTip(item) {
    return typeof item.tip === "string" && /^(?:\d{3}-[a-z]+(?:-[a-z]+)*|notes\/[a-z]+(?:-[a-z]+)*)$/.test(item.tip)
      && phrase(item.action) && item.action.includes("kubai-design-tips/" + (item.tip.startsWith("notes/") ? "" : "tips/") + item.tip + ".md`");
  }
  function validSections(item) {
    if (item.sections === undefined) return true;
    if (item.basis !== "public" || !Array.isArray(item.sections) || !item.sections.length) return false;
    const headings = new Set();
    for (const part of item.sections) {
      if (!isObject(part) || !anchor(part.anchor) || headings.has(part.anchor)) return false;
      if (!cues(part.cues) || !part.cues.length) return false;
      if (part.local !== undefined && (!anchor(part.local) || !phrase(part.check))) return false;
      headings.add(part.anchor);
    }
    return true;
  }
  for (const [name, route] of Object.entries(routes.routes)) {
    if (!Array.isArray(route.keywords) || !route.keywords.length || !route.keywords.every(phrase)) {
      invalid(`command route ${name} keywords are invalid`);
    }
    if (route.practices === undefined) continue;
    if (!Array.isArray(route.practices) || !route.practices.length) invalid(`command route ${name} practices are invalid`);
    for (const item of route.practices) {
      if (!isObject(item) || !phrase(item.id) || !/^[a-z]+(-[a-z]+)*$/.test(item.id) || ids.has(item.id)
        || !["public", "bundled", "inferred", "local", "companion"].includes(item.basis) || !phrase(item.check)
        || (item.basis === "companion") !== (item.tip !== undefined)
        || (item.basis === "companion" && !companionTip(item))
        || (item.basis !== "public" && !phrase(item.action)) || !cues(item.cues)
        || (item.local !== undefined && !anchor(item.local))
        || !validSections(item)) {
        invalid(`command route ${name} has an invalid or duplicate practice`);
      }
      ids.add(item.id);
    }
  }
  // A package can omit its design guidance during ablation while keeping commands usable.
  const hasGuidance = fs.existsSync(path.resolve(dir, "../references/frontend-practice.md"));
  return { commands, routes: routes.routes, hasGuidance };
}

const CJK = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;

function keywordWeight(keyword) {
  return CJK.test(keyword) ? 2 : keyword.trim().split(/\s+/).length;
}

function keywordMatches(text, keyword) {
  const folded = fold(keyword.trim());
  if (CJK.test(folded)) return text.includes(folded);
  const escaped = folded.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`).test(text);
}

// 方向 inside 弹出方向 is only a fragment. A separate 方向 elsewhere is still a candidate.
function wholePhrases(text, hits) {
  if (hits.length < 2) return hits;
  const phrases = hits.flatMap(hit => hit.matchedKeywords);
  return hits.filter(({ matchedKeywords }) => {
    const [word] = matchedKeywords;
    if (matchedKeywords.length !== 1 || !CJK.test(word)) return true;
    return !phrases.some(longer => longer !== word && longer.includes(word) && !text.replaceAll(longer, " ").includes(word));
  });
}

// Arrays join independent clues in either order, e.g. a drawer and a lost focus target.
// Count only the strongest cue per topic so paraphrases cannot inflate its score.
function bestCue(text, cues) {
  let score = 0;
  let terms = [];
  for (const cue of cues) {
    const parts = Array.isArray(cue) ? cue : [cue];
    if (!parts.every((part) => keywordMatches(text, part))) continue;
    const weight = parts.reduce((sum, part) => sum + keywordWeight(part), 0);
    if (weight > score) { score = weight; terms = parts; }
  }
  return { score, terms };
}

// A named invocation fixes the skill, but its arguments still select a chapter.
// With equal evidence for different chapters, offer the original index.
function selectSection(item, text) {
  const choices = (item.sections || []).map(s => ({ ...s, ...bestCue(text, s.cues) }))
    .filter(s => s.score).sort((a, b) => b.score - a.score);
  return choices[0]?.score > (choices[1]?.score || 0) ? choices[0] : undefined;
}

function describePractice(item, text) {
  const { id, basis } = item;
  const section = selectSection(item, text);
  const local = section?.local || item.local;
  const read = (reference, anchor) => "designer-pipeline skill --reference " + reference +
    (anchor ? " --section " + anchor : " --list");
  return {
    id, basis,
    action: basis === "public" ? read("emil/" + id, section?.anchor) : item.action,
    ...(local ? { supplement: read("design-engineering", local) } : {}),
    check: read("frontend-checks", section?.local || id),
  };
}

function matchPractice(text, practices = []) {
  const hits = [];
  for (const item of practices) {
    const { score, terms } = bestCue(text, item.sections
      ? item.cues.concat(item.sections.flatMap(section => section.cues))
      : item.cues);
    if (score) hits.push({ practice: item, matchedKeywords: terms, score });
  }
  if (!hits.length) return { practice: practices[0], words: [], score: 0 };
  // The first topic covers the command generally. A specific failure such as an
  // old response winning over a new one matters more than the word "input".
  const specific = hits.filter(hit => hit.practice !== practices[0]);
  const choices = specific.length ? wholePhrases(text, specific) : hits;
  const score = Math.max(...choices.map(hit => hit.score));
  const best = choices.filter(hit => hit.score === score);
  return { practice: best.length === 1 ? best[0].practice : undefined, words: best.flatMap(hit => hit.matchedKeywords), score };
}

function scoreCommand(command, route, text, named) {
  const explicit = route.practices?.find((item) => item.id === named);
  if (explicit) return { command, matchedKeywords: [named], score: 1, practice: explicit, explicit: true };
  const matchedKeywords = route.keywords.filter((keyword) => keywordMatches(text, keyword));
  const basic = matchedKeywords.reduce((sum, keyword) => sum + keywordWeight(keyword), 0);
  const { practice, words, score } = matchPractice(text, route.practices);
  // One bare topic word ("颜色" in "停在高亮的颜色") names a subject, not the symptom.
  const weak = !words.length && matchedKeywords.length === 1 && !/\s/.test(matchedKeywords[0].trim()) && named !== fold(matchedKeywords[0].trim());
  return { command, matchedKeywords: [...new Set([...matchedKeywords, ...words])], score: basic + score, practice, weak };
}

// The caller is an agent that can read the request. When keywords cannot decide, it gets
// every built command with one example ask and chooses by symptom instead of stopping.
function commandMenu(commands, routes) {
  return Object.fromEntries(commands.filter((command) => command.status !== "planned")
    .map((command) => [command.name, routes[command.name].example || command.summary]));
}

// Exact names and explicit slash invocations take priority. Otherwise tied commands still ask.
function routeCommand(options = {}) {
  const query = options.query;
  if (typeof query !== "string" || !query.trim()) invalid("query is required");
  const { commands, routes, hasGuidance = true } = options.catalog || loadCommandCatalog(options.dir);
  // An invocation returned by this router or copied from the guide already selects
  // its command. Only the arguments can select a more specific topic within it.
  const input = fold(query.trim());
  const invocation = input.match(/^\/design-pipeline:(\S*)/);
  const text = invocation ? input.slice(invocation[0].length).trimStart() : input;
  const named = text.match(/^\/(?:emil:)?([a-z-]+)(?:\s|$)/)?.[1] || text;
  const eligible = invocation ? commands.filter((command) => command.name === invocation[1]) : commands;
  const scored = eligible.map((command) => scoreCommand(command, routes[command.name], text, named));
  if (invocation && scored.length) {
    scored[0].explicit = true;
    scored[0].score += 1;
    scored[0].matchedKeywords.unshift(invocation[0]);
  }
  const explicit = scored.find((hit) => hit.explicit);
  const hits = (explicit ? [explicit] : wholePhrases(text, scored.filter((hit) => hit.score > 0)))
    .sort((a, b) => b.score - a.score || a.command.name.localeCompare(b.command.name));
  const candidates = hits.slice(0, 4).map((hit) => ({ command: hit.command.name, score: hit.score, matchedKeywords: hit.matchedKeywords, summary: hit.command.summary }));
  const base = { schema: COMMAND_ROUTE_SCHEMA, query, candidates };
  if (!hits.length || (hits[1] && hits[1].score === hits[0].score)) {
    return sortValue({
      ...base,
      status: "needs-clarification",
      command: null,
      ambiguous: true,
      instruction: invocation ? "Unknown design-pipeline command. Check its name before choosing a command." : hits.length
        ? "Ask one question that tells the top candidates apart, using their summaries. Do not run any of them yet."
        : "No keyword matches. Choose the command in `menu` whose example is closest to what the user sees, then route again with its name (`route --commands --query \"/design-pipeline:<command> <the ask>\"`). Ask the user only when the request itself leaves the outcome open; for a whole page, product or film run `route --query` without --commands.",
      ...(hits.length || invocation ? {} : { menu: commandMenu(commands, routes) }),
    });
  }
  const top = hits[0].command;
  const detail = hasGuidance ? hits[0].practice : undefined;
  const weak = hits[0].weak && !hits[0].explicit && top.status !== "planned";
  return sortValue({
    ...base,
    status: "ready",
    command: top.name,
    group: top.group,
    kind: top.kind,
    summary: top.summary,
    built: top.status !== "planned",
    invoke: `/design-pipeline:${top.name}`,
    ...(detail && top.status !== "planned" ? { practice: describePractice(detail, text) } : {}),
    ambiguous: false,
    ...(weak ? { confidence: "low", menu: commandMenu(commands, routes) } : {}),
    instruction: top.status === "planned"
      ? "This command is planned. Offer the closest built command."
      : weak ? "Only one topic word matched. Keep this command if its summary covers what the user sees; otherwise choose from `menu` and route again with its name."
      : "For a recommendation, name the command and why it fits, then stop. For a requested change, apply the matching guidance in the project. Load the relevant check when verifying.",
  });
}

function planBody(route) {
  if (!isObject(route) || route.schema !== ROUTE_SCHEMA) invalid("unsupported job route schema");
  if (route.status !== "ready") invalid("only a ready route can be written as a job plan");
  if (typeof route.job !== "string" || !route.job.trim()) invalid("ready route has no job");
  if (typeof route.query !== "string" || !route.query.trim()) invalid("ready route query is invalid");
  if (!DELIVERABLE_FORMS.includes(route.deliverableForm)) invalid("ready route deliverableForm is invalid");
  if (classifyDeliverableForm(route.query) !== route.deliverableForm) invalid("deliverable-form conflict: route query does not match its form");
  if (!isObject(route.primaryKnowledge) || !ADMISSIONS.has(route.primaryKnowledge.admission)) {
    invalid("ready route has no frozen admission");
  }
  return sortValue({
    schema: PLAN_SCHEMA,
    query: route.query,
    deliverableForm: route.deliverableForm,
    jobId: route.job,
    registrySha256: route.registrySha256,
    routeSha256: sha256(canonicalJson(route)),
    primaryKnowledge: route.primaryKnowledge,
    secondaries: route.secondaries,
    admission: route.primaryKnowledge.admission,
    kernel: route.kernel,
    next: route.next,
  });
}

function buildJobPlan(route) {
  const body = planBody(route);
  return sortValue({ ...body, planSha256: sha256(canonicalJson(body)) });
}

function validateJobPlan(plan) {
  if (!isObject(plan) || plan.schema !== PLAN_SCHEMA) invalid("unsupported job plan schema");
  if (typeof plan.query !== "string" || !plan.query.trim()) invalid("job plan query is invalid");
  if (typeof plan.jobId !== "string" || !plan.jobId.trim()) invalid("job plan jobId is invalid");
  if (!DELIVERABLE_FORMS.includes(plan.deliverableForm)) invalid("job plan deliverableForm is invalid");
  for (const field of ["registrySha256", "routeSha256", "planSha256"]) {
    if (!SHA256.test(plan[field] || "")) invalid(`job plan ${field} is invalid`);
  }
  if (!isObject(plan.primaryKnowledge)) invalid("job plan primaryKnowledge is invalid");
  if (!ADMISSIONS.has(plan.admission)) invalid("job plan admission is invalid");
  if (plan.admission !== plan.primaryKnowledge.admission) invalid("job plan admission does not match primary knowledge");
  if (!Array.isArray(plan.secondaries) || !Array.isArray(plan.kernel) || !Array.isArray(plan.next)) {
    invalid("job plan steps are invalid");
  }
  const { planSha256, ...body } = plan;
  if (planSha256 !== sha256(canonicalJson(sortValue(body)))) invalid("job plan hash does not match contents");
  const classified = classifyDeliverableForm(plan.query);
  if (classified !== plan.deliverableForm) {
    invalid(`deliverable-form conflict: job plan query does not match its form (stored ${plan.deliverableForm}, query classifies as ${classified}); re-plan from the original brief, then rebind the plan to its project`);
  }
  return plan;
}

function bindJobPlan(request = {}, plan) {
  const missing = ["jobId", "jobPlanSha256", "jobPlanPath"].filter((field) => !request[field]);
  if (missing.length) invalid(`missing Stage 0 binding: ${missing.join(", ")}`);
  if (!plan) invalid("job plan is required for Stage 0 binding");
  const valid = validateJobPlan(plan);
  if (request.jobPlanSha256 !== valid.planSha256) invalid("jobPlanSha256 does not match the job plan");
  if (request.jobId !== valid.jobId) invalid("jobId does not match the job plan");
  if (request.deliverableForm !== undefined && request.deliverableForm !== valid.deliverableForm) invalid("deliverable-form conflict: request does not match the job plan");
  if (request.brief !== undefined && classifyDeliverableForm(request.brief) !== valid.deliverableForm) invalid("deliverable-form conflict: brief does not match the job plan");
  return valid;
}

module.exports = {
  KERNEL_STEPS,
  DELIVERABLE_FORMS,
  PLAN_SCHEMA,
  ROUTE_SCHEMA,
  SCHEMA,
  classifyDeliverableForm,
  bindJobPlan,
  buildJobPlan,
  COMMAND_ROUTE_SCHEMA,
  loadCommandCatalog,
  loadJobRegistry,
  routeCommand,
  routeJob,
  validateJobPlan,
  validateJobRegistry,
};
