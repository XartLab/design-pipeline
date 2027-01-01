"use strict";

// The owner's taste as rules (OpenSpec change taste-rules). Verdicts are the owner's accepts and
// rejects with their reasons; rules are distilled from them by an agent and validated here. The
// project store is .design-pipeline/taste/: verdicts.json, rules.json, a rendered TASTE.md and samples/.
// The user store (OpenSpec change learn-taste-from-corrections) has the same files in
// ~/.design-pipeline/taste/ and holds the rules the owner confirmed for every project. Functions take a
// project root, or userStore() for the user's.

const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const { canonicalJson, fail, isObject, nonEmpty, resolveInside, sha256 } = require("./contract-utils.cjs");
const { redactText } = require("./record-feedback.cjs");
const { projectId } = require("./appearance-ledger-core.cjs");

const DIR = path.join(".design-pipeline", "taste");
const VERDICTS_SCHEMA = "design-pipeline.taste-verdicts.v1";
const RULES_SCHEMA = "design-pipeline.taste-rules.v1";
const PROPOSALS_SCHEMA = "design-pipeline.taste-proposals.v1";
const VERDICTS = ["accept", "reject"];
const SOURCES = ["owner", "critique", "decide", "edit", "notes"];
// Sources whose reason an agent wrote: a rule that cites nothing else waits for the owner's answer.
const INFERRED = ["edit", "notes"];
const OUTCOMES = ["broken", "overruled"];
const WORDS = ["when", "prefer", "over", "because", "quote", "unless"];
// Where an answer was recorded, not a command whose items a rule could decide.
const RECORDERS = ["decide", "confirm"];
const DELIVERABLES = ["film", "edit", "web", "ui"];
const DESIGN_START = "<!-- taste-rules:start (generated from .design-pipeline/taste/rules.json; edit there) -->";
const DESIGN_END = "<!-- taste-rules:end -->";
const SHARE_LINES = ["!.design-pipeline/", ".design-pipeline/*", "!.design-pipeline/taste/"];
const DIMENSIONS = ["command", "component", "tags", "surface"];
const VERDICT_ID = /^tv-[a-f0-9]{12}$/;
const RULE_ID = /^tr-[a-f0-9]{12}$/;
const FORECAST_ID = /^tf-[a-f0-9]{12}$/;
const MIN_SUPPORT = 2;
const CONTESTED_AT = 2;
const MAX_RULES = 20;
const MAX_SAMPLES = { accept: 3, reject: 1 };
const SAMPLE_BYTES = 5 * 1024 * 1024;
const SAMPLE_TYPES = /^\.(png|jpe?g|webp|gif|avif|svg|html?|css|scss|less|jsx?|tsx?|mjs|cjs|vue|svelte|astro|py|json|md)$/;
const GUIDE = "designer-pipeline skill --reference taste-rules --section distill";

const userStore = () => ({ user: true, dir: process.env.DESIGN_PIPELINE_TASTE ? path.resolve(process.env.DESIGN_PIPELINE_TASTE) : path.join(os.homedir(), ".design-pipeline", "taste") });

const FORECASTS_SCHEMA = "design-pipeline.taste-forecasts.v1";
const LATEST = 10; // forecasts that show where things stand now

const files = (target) => {
  const dir = target.user ? target.dir : path.join(target, DIR);
  return { dir, verdicts: path.join(dir, "verdicts.json"), rules: path.join(dir, "rules.json"), markdown: path.join(dir, "TASTE.md"), forecasts: path.join(dir, "forecasts.json"), open: path.join(path.dirname(dir), "open-forecasts.json") };
};

const squash = (text) => String(text ?? "").replace(/\s+/g, " ").trim();
const lower = (text) => squash(text).toLowerCase();
const list = (value) => [].concat(value ?? []).flatMap((item) => String(item).split(",")).map(squash).filter(Boolean);
const uniqueSorted = (items) => [...new Set(items)].sort();
const hash12 = (value) => sha256(JSON.stringify(value)).slice(0, 12);

function now(at) {
  const raw = at || process.env.DESIGN_PIPELINE_NOW || new Date().toISOString();
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) fail("taste", `invalid time ${raw}; use an ISO date-time`);
  return date.toISOString();
}

function atomicWrite(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temporary = `${file}.tmp-${process.pid}-${crypto.randomBytes(4).toString("hex")}`;
  fs.writeFileSync(temporary, text, { encoding: "utf8", flag: "wx" });
  for (let attempt = 0; ; attempt += 1) {
    try {
      fs.renameSync(temporary, file);
      return;
    } catch (error) {
      // Windows refuses to replace a file another process is reading at that moment.
      if (attempt < 40 && ["EPERM", "EACCES", "EBUSY"].includes(error.code)) { sleep(25); continue; }
      fs.rmSync(temporary, { force: true });
      throw error;
    }
  }
}

const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const LOCK_WAIT = 15000;
const LOCK_STALE = 60000;
let lockDepth = 0;

// One writer at a time: a change reads a store, edits it and writes it back, and several projects share
// the user store. The lock is a file beside the user store, so every process finds it whatever its TEMP says,
// and a refused change leaves no trace in a store.
const locked = (change) => (...args) => {
  if (lockDepth) return change(...args);
  // Where that folder cannot be written, neither can the user store, so only the project's own store is
  // left to guard, by a lock beside it. A change to the user store itself has nowhere else to go.
  const beside = `${files(userStore()).dir}.lock`;
  const fallback = `${files(args[0]).dir}.lock`;
  const useFallback = (cause) => {
    if (fallback === file) fail("taste", `cannot write ${path.dirname(file)} (${cause.code}). Fix: give this account write access to that folder, or set DESIGN_PIPELINE_TASTE to one it can write`, { code: "TASTE_UNWRITABLE" });
    file = fallback;
    fs.mkdirSync(path.dirname(file), { recursive: true });
  };
  let file = beside;
  let refusedSince = 0;
  try { fs.mkdirSync(path.dirname(file), { recursive: true }); } catch (error) { useFallback(error); }
  const started = Date.now();
  for (;;) {
    try {
      fs.closeSync(fs.openSync(file, "wx"));
      break;
    } catch (error) {
      if (!["EEXIST", "EPERM", "EACCES", "EROFS"].includes(error.code)) throw error;
      const held = fs.statSync(file, { throwIfNoEntry: false });
      // Windows also answers EPERM for the moment a lock takes to disappear, so wait before giving up on the folder.
      refusedSince = error.code === "EEXIST" || held ? 0 : refusedSince || Date.now();
      if (refusedSince && Date.now() - refusedSince > 1000) { useFallback(error); continue; }
      if (held && Date.now() - held.mtimeMs > LOCK_STALE) fs.rmSync(file, { force: true });
      else if (Date.now() - started > LOCK_WAIT) fail("taste", `another process is changing the taste store. Fix: run the command again; if nothing else is running, delete ${file}`, { code: "TASTE_BUSY" });
      else sleep(20);
    }
  }
  lockDepth += 1;
  try {
    return change(...args);
  } finally {
    lockDepth -= 1;
    fs.rmSync(file, { force: true });
  }
};

function readStore(file, schema, key) {
  if (!fs.existsSync(file)) return { schema, [key]: [] };
  let value;
  try {
    value = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    fail("taste", `cannot parse ${file}: ${error.message}. Fix: repair the JSON by hand; the file is never reset`, { code: "TASTE_INVALID" });
  }
  if (!isObject(value) || value.schema !== schema || !Array.isArray(value[key])) fail("taste", `${file} is not a ${schema} file with a ${key} array. Fix: repair it by hand; the file is never reset`, { code: "TASTE_INVALID" });
  return value;
}

function normalizeContext(raw = {}) {
  const command = lower(raw.command);
  if (!command) fail("taste", "a verdict needs the command it was about (--command), for example review or polish", { code: "OPTION_REQUIRED" });
  const component = squash(raw.component);
  const surface = lower(raw.surface);
  return { command, ...(component ? { component } : {}), tags: uniqueSorted(list(raw.tags).map(lower)), ...(surface ? { surface } : {}) };
}

function normalizeWhen(raw) {
  if (!isObject(raw)) return null;
  const when = {};
  for (const key of DIMENSIONS) {
    const values = uniqueSorted(list(raw[key]).map((item) => (key === "component" ? squash(item) : lower(item))));
    if (values.length) when[key] = values;
  }
  return when;
}

function parseMeasured(items) {
  const measured = {};
  for (const item of [].concat(items ?? [])) {
    const text = String(item);
    const split = text.indexOf("=");
    if (split < 1) fail("taste", `--measured ${JSON.stringify(text)} must be name=value, for example shadowOpacity=0.2`);
    const name = squash(text.slice(0, split));
    const raw = squash(text.slice(split + 1));
    measured[name] = raw !== "" && Number.isFinite(Number(raw)) ? Number(raw) : raw;
  }
  return measured;
}

function verdictDigest(verdict) {
  const { id, ...content } = verdict;
  return hash12({ at: content.at, verdict: content.verdict, reason: content.reason, about: content.about, context: content.context, artifact: content.artifact || null });
}

function validateVerdict(verdict, label) {
  const problems = [];
  if (!isObject(verdict)) return [`${label} must be an object`];
  if (!VERDICT_ID.test(verdict.id || "")) problems.push(`${label} id must match tv-<12 hex>`);
  if (!VERDICTS.includes(verdict.verdict)) problems.push(`${label} verdict must be accept or reject`);
  if (!nonEmpty(verdict.about)) problems.push(`${label} needs about: what the owner judged`);
  if (typeof verdict.reason !== "string") problems.push(`${label} reason must be a string`);
  if (verdict.verdict === "reject" && !nonEmpty(verdict.reason)) problems.push(`${label} is a reject without the owner's reason`);
  if (Number.isNaN(new Date(verdict.at).getTime())) problems.push(`${label} at must be a date-time`);
  if (!isObject(verdict.context) || !nonEmpty(verdict.context.command) || !Array.isArray(verdict.context.tags)) problems.push(`${label} context needs command and tags`);
  if (verdict.source !== undefined && !SOURCES.includes(verdict.source)) problems.push(`${label} source must be ${SOURCES.join(", ")}`);
  if (verdict.artifact !== undefined && (!isObject(verdict.artifact) || !nonEmpty(verdict.artifact.path) || !/^[a-f0-9]{64}$/.test(verdict.artifact.sha256 || ""))) problems.push(`${label} artifact needs path and sha256`);
  if (verdict.sample !== undefined && !/^samples\/[a-f0-9]{64}\.[a-z]+$/.test(verdict.sample)) problems.push(`${label} sample must be samples/<sha256>.<ext>`);
  if ((verdict.rule !== undefined || verdict.outcome !== undefined) && !(RULE_ID.test(verdict.rule || "") && OUTCOMES.includes(verdict.outcome))) problems.push(`${label} needs rule (tr-<12 hex>) and outcome (${OUTCOMES.join(" or ")}) together`);
  if (verdict.measured !== undefined && !isObject(verdict.measured)) problems.push(`${label} measured must be an object`);
  if (verdict.forecast !== undefined && (!isObject(verdict.forecast) || !nonEmpty(verdict.forecast.guess) || !nonEmpty(verdict.forecast.because))) problems.push(`${label} forecast needs guess and because`);
  if (verdict.occasion !== undefined && !nonEmpty(verdict.occasion)) problems.push(`${label} occasion must say what the work was for`);
  if (verdict.over !== undefined && (verdict.verdict !== "accept" || !Array.isArray(verdict.over) || !verdict.over.length || !verdict.over.every((item) => isObject(item) && nonEmpty(item.about)))) problems.push(`${label} over must list what an accept was picked over, each with about`);
  return problems;
}

function loadVerdicts(project) {
  const store = readStore(files(project).verdicts, VERDICTS_SCHEMA, "verdicts");
  const problems = store.verdicts.flatMap((verdict, index) => validateVerdict(verdict, `verdict ${verdict?.id || index}`));
  const ids = store.verdicts.map((verdict) => verdict.id);
  if (new Set(ids).size !== ids.length) problems.push("verdict ids repeat");
  if (problems.length) fail("taste", `${files(project).verdicts}: ${problems.join("; ")}. Fix: repair or delete the named verdicts`, { code: "TASTE_INVALID", problems });
  return store;
}

const writeVerdicts = (target, store) => atomicWrite(files(target).verdicts, `${JSON.stringify(store, null, 2)}\n`);

function sampleName(file, hash) {
  const extension = path.extname(file).toLowerCase();
  if (!SAMPLE_TYPES.test(extension)) fail("taste", `${extension || "a file without an extension"} cannot be kept as a sample; keep an image, HTML, SVG, CSS or source file`);
  const { size } = fs.statSync(file);
  if (size > SAMPLE_BYTES) fail("taste", `a sample may be at most 5 MB; ${path.basename(file)} is ${(size / 1024 / 1024).toFixed(1)} MB. Fix: keep a smaller export`);
  return `samples/${hash}${extension}`;
}

function keepSample(from, target, sample) {
  const file = path.join(files(target).dir, sample);
  if (fs.existsSync(file)) return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.copyFileSync(from, file);
}

// Taste text is the owner's prose: "Password: above the field" is a label, not a password.
const redact = (text, project) => redactText(text, { root: project, feedbackRoot: project, prose: true });

// A verdict as the user store keeps it: the owner's words and the context, and a hash for the project.
// What was shown, what was passed over and what it was for describe the project's work, so they stay there.
// A picture the workflow kept shows the project; one kept with --keep-sample was chosen to travel.
const travels = (verdict) => Boolean(verdict.sample) && !verdict.sampleStays;

function withoutProject(verdict, project) {
  const { artifact, sample, sampleStays, finding, occasion, over, mixed, forecast, ...rest } = verdict;
  // The workflow's direction verdicts name the project's versions.
  if (rest.source === "decide" && rest.context.tags.includes("concept")) rest.about = `${rest.context.surface} direction the owner judged`;
  return { ...redactDeep(rest, project), project: projectId(project), ...(travels(verdict) ? { sample } : {}) };
}

function redactDeep(value, project) {
  if (typeof value === "string") return redact(value, project);
  if (Array.isArray(value)) return value.map((item) => redactDeep(item, project));
  return isObject(value) ? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, redactDeep(item, project)])) : value;
}

// Where an outcome is counted beside the project: the user store when the rule holds in every project,
// also where the project keeps its own copy. An unreadable user store does not stop a project's own rule.
function outcomeStore(project, { rule, outcome }) {
  if (!RULE_ID.test(rule) || !OUTCOMES.includes(outcome)) fail("taste", `--rule tr-<12 hex> and --outcome ${OUTCOMES.join("|")} go together: which rule the owner's answer is about, and whether the work broke it or the owner overruled it`, { code: "OPTION_REQUIRED" });
  const { store, byId } = loadRules(project);
  const own = store.rules.find((item) => item.id === rule);
  const user = userStore();
  let shared = false;
  let userError;
  try {
    shared = loadRules(user).store.rules.some((item) => item.id === rule);
  } catch (error) {
    if (!own) throw error;
    userError = error.message;
  }
  if (!own && !shared) fail("taste", `no rule ${rule} in this project or at the user level`, { code: "NOT_FOUND" });
  if (own && !shared && isCandidate(own, byId)) fail("taste", `${rule} is a candidate and has decided nothing yet; confirm it or delete it`);
  return { shared: shared ? user : null, userError };
}

// How often the owner took what the agent expected. One project has a handful of picks, so the count is
// kept beside the user's rules for every project, and holds no words: when, how many versions, right or not.
function countStore() {
  const file = files(userStore()).forecasts;
  const store = readStore(file, FORECASTS_SCHEMA, "forecasts");
  const broken = store.forecasts.findIndex((item) => !(item?.of > 1) || typeof item.right !== "boolean");
  if (broken >= 0) fail("taste", `${file} entry ${broken} needs of (a number) and right (true or false). Fix: repair it by hand; the file is never reset`, { code: "TASTE_INVALID" });
  return store;
}

function forecastRecord() {
  const { forecasts } = countStore();
  const sum = (list) => ({ made: list.length, right: list.filter((item) => item.right).length, byChance: Math.round(list.reduce((total, item) => total + 1 / item.of, 0) * 10) / 10 });
  return forecasts.length ? { ...sum(forecasts), ...(forecasts.length > LATEST ? { before: sum(forecasts.slice(0, -LATEST)), latest: sum(forecasts.slice(-LATEST)) } : {}) } : null;
}

// A mix answers neither way, so it is not counted. A store that cannot be written never costs the verdict.
function keepForecast(verdict, project) {
  if (typeof verdict.forecast?.right !== "boolean") return null;
  try {
    const store = countStore();
    // --surface is free text and may name the project's work, so only a known one is kept.
    store.forecasts.push({ at: verdict.at, project: projectId(project), ...(DELIVERABLES.includes(verdict.context.surface) ? { surface: verdict.context.surface } : {}), of: verdict.forecast.of, right: verdict.forecast.right });
    atomicWrite(files(userStore()).forecasts, `${JSON.stringify(store, null, 2)}\n`);
    return forecastRecord();
  } catch (error) {
    return { error: `this forecast was not counted: ${error.message}` };
  }
}

// Right, wrong, or neither: a mix takes from several versions, so it does not grade one guess.
function gradeForecast(forecast, taken) {
  if (!forecast) return {};
  const { choice, ...kept } = forecast;
  return { forecast: { ...kept, ...(taken.length > 1 ? {} : { right: taken.length ? taken[0] === choice : choice === "none" }) } };
}

function forecastAnswer({ verdict, forecasts }) {
  const { guess, because, right } = verdict.forecast;
  return {
    ...(right === undefined ? {} : { right }), guess, because, ownerSaid: verdict.reason, ...(forecasts ? { record: forecasts } : {}),
    next: right ? "You named the version; compare your reason with theirs, since the right version for another reason is not understanding." : "Tell the owner in one line what you expected and why. Where your reason and theirs part is what the next rule, or an `unless`, should say.",
  };
}

// A question is its versions and what they are for, in any order.
const question = (versions, occasion) => JSON.stringify([occasion || null, ...[...versions].sort()]);
const openStore = (project) => {
  const store = readStore(files(project).open, FORECASTS_SCHEMA, "forecasts");
  if (!store.forecasts.every((item) => FORECAST_ID.test(item?.id))) fail("taste", `${files(project).open} has an entry without an id. Fix: repair it by hand; the file is never reset`, { code: "TASTE_INVALID" });
  return store;
};
const saveOpen = (project, store) => atomicWrite(files(project).open, `${JSON.stringify(store, null, 2)}\n`);
const numbered = (value, versions) => /^[1-9]\d*$/.test(value) && Number(value) <= versions.length;

// Most choices are made in conversation, where no workflow holds the question. Its id comes from the
// question, so it is guessed once: nothing here can tell a second thought from one that heard the answer.
function lockForecast(project, options) {
  const versions = [].concat(options.shown ?? []).map((item) => redact(item, project));
  if (versions.length < 2 || versions.some((item) => !item) || new Set(versions).size < versions.length) fail("taste", "--shown names one version you are about to show; give two or more, each in words an agent that was not here understands", { code: "OPTION_REQUIRED" });
  const choice = squash(options.expect).toLowerCase();
  if (choice !== "none" && !numbered(choice, versions)) fail("taste", `--expect must be 1 to ${versions.length}, counting the --shown versions in order, or none when you expect the owner to turn all of them down`, { code: "OPTION_REQUIRED" });
  const because = redact(require("./workflows/shared.cjs").ownerReason(options.because, "say what about this owner and this occasion makes them take it", "--because"), project);
  const occasion = redact(options.occasion, project);
  const asked = question(versions, occasion);
  const id = `tf-${sha256(asked).slice(0, 12)}`;
  const store = openStore(project);
  const chosen = loadVerdicts(project).verdicts.find((verdict) => verdict.over && question([verdict.about, ...verdict.over.map((item) => item.about)], verdict.occasion) === asked);
  const before = store.forecasts.find((item) => item.id === id);
  if (before && !before.answered) fail("taste", `${id} was already guessed${before.dropped ? " and dropped" : ""}, and the first guess stands: one that can still change after the owner has answered tests nothing`, { code: "TASTE_ANSWERED" });
  const answeredBy = before?.answered || chosen?.id;
  if (answeredBy) fail("taste", `the owner has already chosen among these versions for this (${answeredBy}), so a guess now is not one. If they changed their mind, record it with taste verdict and --over`, { code: "TASTE_ANSWERED" });
  store.forecasts = [...store.forecasts, { id, at: now(options.at), versions, ...(occasion ? { occasion } : {}), context: normalizeContext(options), choice, because }];
  saveOpen(project, store);
  return { status: "locked", id, next: `Show the owner the versions without saying or hinting which one you expect. When they have answered: designer-pipeline taste verdict --project-root <project> --forecast ${id} --took <number, or none; 1,3 for a mix> --reason "<their words>"` };
}

// The pick names the lock it answers, so a question stays closed even when its lock could not be rewritten.
const pickFor = (project, id) => loadVerdicts(project).verdicts.find((verdict) => verdict.forecast?.id === id)?.id;

// The owner's answer to a locked question: the verdict is built from what was shown, then the guess is graded.
function answerForecast(project, options) {
  const store = openStore(project);
  const id = squash(options.forecast);
  const open = store.forecasts.find((item) => item.id === id);
  if (!open || open.dropped) fail("taste", `no open forecast ${id || "given"}. Fix: give --forecast the id that taste forecast returned; taste check lists the open ones`, { code: "NOT_FOUND" });
  const answeredBy = open.answered || pickFor(project, id);
  if (answeredBy) fail("taste", `${id} was answered already (${answeredBy}). If the owner changed their mind, record it with taste verdict and --over`, { code: "TASTE_ANSWERED" });
  const { versions, occasion, context, choice, because } = open;
  const took = [...new Set(squash(options.took).toLowerCase().split(",").map(squash))];
  const none = took[0] === "none" && took.length === 1;
  if (!none && !took.every((item) => numbered(item, versions))) fail("taste", `--took must be 1 to ${versions.length}, several with commas for a mix, or none. Shown: ${versions.map((item, index) => `${index + 1} ${item}`).join("; ")}`, { code: "OPTION_REQUIRED" });
  const taken = none ? [] : took;
  const over = versions.filter((_, index) => !taken.includes(String(index + 1)));
  const result = recordVerdict(project, {
    ...options, ...context, occasion,
    ...(none ? { verdict: "reject", about: `none taken: ${versions.join(" | ")}`, over: [] } : { verdict: "accept", about: taken.map((item) => versions[item - 1]).join(" + "), over, mixed: taken.length > 1 }),
    ...gradeForecast({ id, choice, guess: choice === "none" ? "none of them" : versions[choice - 1], because, of: versions.length }, taken),
  });
  store.forecasts = store.forecasts.map((item) => (item.id === id ? { id, at: result.verdict.at, answered: result.verdict.id } : item));
  let lockError;
  try { saveOpen(project, store); } catch (error) { lockError = `the pick is recorded and the question is closed, but ${files(project).open} could not be rewritten: ${error.message}`; }
  const { forecasts, ...rest } = result;
  return { ...rest, ...(lockError ? { lockError } : {}), ...(result.verdict.forecast ? { forecast: forecastAnswer(result) } : {}) };
}

function recordVerdict(project, options) {
  const verdict = squash(options.verdict);
  if (!VERDICTS.includes(verdict)) fail("taste", "--verdict must be accept or reject", { code: "OPTION_REQUIRED" });
  const about = squash(options.about);
  if (!about) fail("taste", "--about is required: what the owner judged (the finding, the choice or the element)", { code: "OPTION_REQUIRED" });
  const reason = redact(options.reason, project);
  if (verdict === "reject" && !reason) fail("taste", "a reject needs --reason in the owner's words; a rule is never written without the owner's why", { code: "OPTION_REQUIRED" });
  const source = options.source ? squash(options.source) : "owner";
  if (!SOURCES.includes(source)) fail("taste", `--source must be ${SOURCES.join(", ")}`);
  if (options.stated && INFERRED.includes(source)) fail("taste", `--stated marks the owner's own words; source ${source} is an agent's reading of them, so its rule waits for taste confirm`);
  const outcome = options.rule || options.outcome ? { rule: squash(options.rule), outcome: squash(options.outcome) } : null;
  const judged = outcome ? outcomeStore(project, outcome) : null;
  const record = {
    at: now(options.at),
    verdict,
    by: "owner",
    source,
    about: redact(about, project),
    reason,
    context: normalizeContext(options),
    ...(options.stated ? { stated: true } : {}),
    ...(options.finding ? { finding: squash(options.finding) } : {}),
    ...(outcome || {}),
  };
  if (options.artifact) {
    const file = resolveInside(project, String(options.artifact), `--artifact ${options.artifact}`, { scope: "taste" });
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) fail("taste", `--artifact ${options.artifact} is not a file in the project`, { code: "INPUT_MISSING" });
    record.artifact = { path: path.relative(project, file).replaceAll("\\", "/"), sha256: sha256(fs.readFileSync(file)) };
  }
  if (options.keepSample) {
    if (!record.artifact) fail("taste", "--keep-sample needs --artifact: the file to keep", { code: "OPTION_REQUIRED" });
    record.sample = sampleName(path.join(project, record.artifact.path), record.artifact.sha256);
    if (options.keepSample === "project") record.sampleStays = true;
  }
  const measured = parseMeasured(options.measured);
  if (Object.keys(measured).length) record.measured = measured;
  // A pick teaches by comparison: what it was for, and what was on the table and not taken.
  const occasion = redact(options.occasion, project);
  if (occasion) record.occasion = occasion;
  const over = [].concat(options.over ?? []).map((item) => (isObject(item) ? { ...item, about: redact(item.about, project) } : { about: redact(item, project) }));
  if (over.some((item) => !item.about)) fail("taste", "--over names one version the owner passed over, in words an agent that was not here understands");
  if (over.length && verdict !== "accept") fail("taste", "--over goes with --verdict accept: --about is the version the owner took, each --over one they passed over");
  if (over.length) record.over = over;
  if (options.mixed) record.mixed = true;
  if (options.forecast) record.forecast = { ...options.forecast, guess: redact(options.forecast.guess, project), because: redact(options.forecast.because, project) };
  const store = loadVerdicts(project);
  const id = `tv-${verdictDigest(record)}`;
  const existing = store.verdicts.find((item) => item.id === id);
  if (existing && (!record.sample || (existing.sample && !(existing.sampleStays && !record.sampleStays)))) return { status: "exists", verdict: existing, path: files(project).verdicts };
  const saved = existing ? Object.assign(existing, { sample: record.sample, sampleStays: record.sampleStays }) : { id, ...record };
  if (!existing) store.verdicts.push(saved);
  if (saved.sample) keepSample(path.join(project, record.artifact.path), project, saved.sample);
  writeVerdicts(project, store);
  if (judged?.shared) {
    const shared = loadVerdicts(judged.shared);
    if (!shared.verdicts.some((item) => item.id === id)) {
      if (travels(saved)) keepSample(path.join(files(project).dir, saved.sample), judged.shared, saved.sample);
      shared.verdicts.push(withoutProject(saved, project));
      writeVerdicts(judged.shared, shared);
    }
  }
  const kept = keepForecast(saved, project);
  return { status: "recorded", verdict: saved, path: files(project).verdicts, ...(kept ? { forecasts: kept } : {}), ...(judged?.userError ? { userError: judged.userError } : {}), next: `Run \`designer-pipeline taste distill --project-root <project>\` when verdicts pile up; ${GUIDE}` };
}

// Every dimension the rule names must hold for the context; tags are all required.
function contextMatches(when, context) {
  if (when.command && !when.command.includes(lower(context.command))) return false;
  if (when.component && !(context.component && when.component.some((item) => lower(item) === lower(context.component)))) return false;
  if (when.tags && !when.tags.every((tag) => (context.tags || []).includes(tag))) return false;
  if (when.surface && !(context.surface && when.surface.includes(lower(context.surface)))) return false;
  return true;
}

// A rule's identity ignores component casing, as matching does; the stored words keep the owner's casing.
const identityWhen = (when) => (when.component ? { ...when, component: uniqueSorted(when.component.map(lower)) } : when);
const ruleId = (rule) => `tr-${hash12({ when: identityWhen(rule.when), prefer: lower(rule.prefer), over: lower(rule.over) })}`;
const words = (rule) => Object.fromEntries(WORDS.map((key) => [key, rule[key]]));

const sameWhen = (a, b) => JSON.stringify(identityWhen(a.when)) === JSON.stringify(identityWhen(b.when));
const reverses = (a, b) => sameWhen(a, b) && lower(a.prefer) === lower(b.over) && lower(a.over) === lower(b.prefer);
const isCandidate = (rule, byId) => rule.cites.every((id) => INFERRED.includes(byId.get(id)?.source));
const confirmedBy = (rule, byId) => rule.cites.some((id) => byId.get(id)?.confirms === rule.id);

// Whether the owner said the rule themself or it was read out of their answers: `said` holds until they
// say otherwise, `learned` is a default the work at hand may outweigh.
const basisOf = (rule, byId) => (rule.edited || confirmedBy(rule, byId) || rule.cites.some((id) => byId.get(id)?.stated) ? "said" : "learned");

// What changed since the rule was last validated; empty when it was not edited by hand.
function editDiff(rule) {
  if (!isObject(rule.validated)) return WORDS.map((field) => ({ field, validated: null, now: rule[field] }));
  const validated = { ...rule.validated, when: normalizeWhen(rule.validated.when) };
  return WORDS.filter((field) => JSON.stringify(validated[field]) !== JSON.stringify(rule[field])).map((field) => ({ field, validated: validated[field], now: rule[field] }));
}

function supportProblems(rule, byId, label) {
  const problems = [];
  const cited = rule.cites.map((id) => byId.get(id));
  const missing = rule.cites.filter((id, index) => !cited[index]);
  if (missing.length) return [`${label} cites verdicts that do not exist: ${missing.join(", ")}`];
  const stated = cited.some((verdict) => verdict.stated);
  if (cited.length < MIN_SUPPORT && !stated && cited[0].source !== "notes") problems.push(`${label} cites ${cited.length} verdict; a rule needs ${MIN_SUPPORT} consistent verdicts, or one the owner stated as a rule`);
  const outside = cited.filter((verdict) => !contextMatches(rule.when, verdict.context)).map((verdict) => verdict.id);
  if (outside.length) problems.push(`${label} cites verdicts outside its when: ${outside.join(", ")}`);
  if (!cited.some((verdict) => lower(verdict.reason).includes(lower(rule.quote)))) problems.push(`${label} quote is not the owner's words in any cited verdict's reason`);
  return problems;
}

function shapeProblems(rule, label) {
  const problems = [];
  if (!isObject(rule)) return [`${label} must be an object`];
  const when = normalizeWhen(rule.when);
  if (!when || !Object.keys(when).length) problems.push(`${label} when must name a command, a component or tags; a rule for everything is too broad`);
  for (const key of ["prefer", "over", "because", "quote"]) if (!nonEmpty(rule[key])) problems.push(`${label} needs ${key}`);
  for (const key of ["unless", "check"]) if (rule[key] !== undefined && !nonEmpty(rule[key])) problems.push(`${label} ${key} must be text when it is given`);
  if (!Array.isArray(rule.cites) || !rule.cites.length || !rule.cites.every((id) => VERDICT_ID.test(id))) problems.push(`${label} cites must list verdict ids`);
  else if (new Set(rule.cites).size !== rule.cites.length) problems.push(`${label} cites repeat`);
  return problems;
}

function derive(rule, byId) {
  const dates = rule.cites.map((id) => byId.get(id)?.at).filter(Boolean).sort();
  return { count: rule.cites.length, lastAt: dates.at(-1) || null };
}

function loadRules(project, verdicts = loadVerdicts(project)) {
  const store = readStore(files(project).rules, RULES_SCHEMA, "rules");
  store.deleted = Array.isArray(store.deleted) ? store.deleted : [];
  const byId = new Map(verdicts.verdicts.map((verdict) => [verdict.id, verdict]));
  const problems = ruleProblems(project, store, byId);
  const remove = `taste delete ${project.user ? "--scope user " : ""}--id <rule>`;
  if (problems.length) fail("taste", `${files(project).rules}: ${problems.join("; ")}. Fix: delete the rule (${remove}) or restore what it cites`, { code: "TASTE_INVALID", problems });
  return { store, byId };
}

// What loading would refuse. It also marks each rule as loaded: normalized, counted and diffed.
function ruleProblems(project, store, byId) {
  const problems = [];
  const ids = new Set();
  for (const [index, rule] of store.rules.entries()) {
    const label = `rule ${rule?.id || index}`;
    const shape = shapeProblems(rule, label);
    if (!RULE_ID.test(rule?.id || "")) shape.push(`${label} id must match tr-<12 hex>`);
    else if (ids.has(rule.id)) shape.push(`${label} repeats`);
    ids.add(rule?.id);
    problems.push(...shape);
    if (shape.length) continue;
    rule.when = normalizeWhen(rule.when);
    const diff = editDiff(rule);
    const edited = diff.length > 0;
    if (edited) {
      const missing = rule.cites.filter((id) => !byId.has(id));
      if (missing.length) problems.push(`${label} cites verdicts that do not exist: ${missing.join(", ")}`);
    } else {
      problems.push(...supportProblems(rule, byId, label));
    }
    if (project.user && !confirmedBy(rule, byId)) problems.push(`${label} has no answer from the owner that confirms it for every project`);
    Object.assign(rule, derive(rule, byId), edited ? { edited: true, diff } : {});
  }
  return problems;
}

function ruleText(rule) {
  const parts = [];
  if (rule.when.command) parts.push(`/${rule.when.command.join(", /")}`);
  if (rule.when.component) parts.push(rule.when.component.join(" or "));
  if (rule.when.tags) parts.push(`tagged ${rule.when.tags.join(" + ")}`);
  if (rule.when.surface) parts.push(`on ${rule.when.surface.join(" or ")}`);
  return `When ${parts.join(", ")}: prefer ${rule.prefer} over ${rule.over}, because ${rule.because}${rule.unless ? `; unless ${rule.unless}` : ""}`;
}

function renderMarkdown(rules, verdictPath, byId) {
  const lines = [
    "# Taste rules",
    "",
    "<!-- Generated from rules.json by designer-pipeline taste. Edit rules.json or use the CLI; this file is rewritten. -->",
    "",
    "Each rule comes from the owner's own verdicts (`verdicts.json`) and cites them. Delete one with",
    "`designer-pipeline taste delete --project-root <project> --id <rule id>`; edit its words in `rules.json`.",
    "",
  ];
  if (!rules.length) lines.push("No rules yet.", "");
  for (const rule of rules) {
    lines.push(
      `## ${rule.id}`,
      "",
      `${ruleText(rule)}.`,
      "",
      `- Owner: "${rule.quote}"`,
      `- ${rule.count} verdict${rule.count === 1 ? "" : "s"}, last ${String(rule.lastAt).slice(0, 10)}: ${rule.cites.join(", ")}${rule.edited ? " (edited by hand)" : ""}`,
      ...(rule.check ? [`- Checked by \`${rule.check}\``] : []),
      ...(isCandidate(rule, byId) ? ["- Candidate: not in the owner's own words, applies to nothing until they confirm it"] : []),
      "",
    );
  }
  lines.push(`Verdicts: ${verdictPath}`, "");
  return lines.join("\n");
}

function saveRules(project, store, byId) {
  const { rules: file, markdown, verdicts } = files(project);
  const rules = store.rules.map(({ edited, diff, ...rule }) => rule);
  atomicWrite(file, `${JSON.stringify({ schema: RULES_SCHEMA, rules, deleted: store.deleted }, null, 2)}\n`);
  atomicWrite(markdown, renderMarkdown(store.rules, path.relative(path.dirname(markdown), verdicts), byId));
  // DESIGN.md is shared with other people: it gets the project's active rules, never the user's own.
  if (project.user) return {};
  return { design: writeDesign(project, store.rules.filter((rule) => !isCandidate(rule, byId))), sharing: sharing(project) };
}

function designBlock(rules) {
  const lines = [DESIGN_START, "", "### Owner taste rules", ""];
  if (!rules.length) lines.push("No owner taste rules yet.");
  for (const rule of rules) lines.push(`- ${ruleText(rule)}. Owner: "${rule.quote}" (${rule.id}; ${rule.count} verdict${rule.count === 1 ? "" : "s"}, last ${String(rule.lastAt).slice(0, 10)}${rule.edited ? "; owner-edited" : ""})`);
  lines.push("", DESIGN_END);
  return lines.join("\n");
}

// Only the marked block in DESIGN.md is ours; a missing section goes after the official ones, before the local extensions.
function writeDesign(project, rules) {
  const file = path.join(project, "DESIGN.md");
  if (!fs.existsSync(file)) return { status: "skipped", reason: "no DESIGN.md in the project; the rules are in .design-pipeline/taste/TASTE.md" };
  const text = fs.readFileSync(file, "utf8");
  const block = designBlock(rules);
  const start = text.indexOf(DESIGN_START);
  const end = text.indexOf(DESIGN_END);
  let next;
  if (start >= 0 && end > start) next = text.slice(0, start) + block + text.slice(end + DESIGN_END.length);
  else if (!rules.length) return { status: "unchanged", path: file };
  else {
    const lines = text.split("\n");
    const heading = lines.findIndex((line) => /^## Do'?s and Don'?ts\s*$/i.test(line.trim()));
    if (heading >= 0) {
      let stop = lines.findIndex((line, index) => index > heading && /^## /.test(line));
      if (stop < 0) stop = lines.length;
      while (stop > heading + 1 && !lines[stop - 1].trim()) stop -= 1;
      lines.splice(stop, 0, "", block);
    } else {
      let at = lines.findIndex((line) => /^## (Product Context|Source Decisions)\b/.test(line));
      if (at < 0) at = lines.length;
      lines.splice(at, 0, ...(at === lines.length && lines.at(-1) !== "" ? [""] : []), "## Do's and Don'ts", "", block, "");
    }
    next = lines.join("\n");
  }
  if (next === text) return { status: "unchanged", path: file };
  atomicWrite(file, next);
  return { status: "updated", path: file };
}

// The store should be committed so the rules travel with the project.
function sharing(project) {
  const probe = spawnSync("git", ["-C", project, "check-ignore", "-q", path.join(DIR, "rules.json")], { encoding: "utf8" });
  if (probe.error || probe.status === 128) return { status: "unknown", reason: "not a git repository" };
  if (probe.status !== 0) return { status: "shared" };
  return { status: "ignored", fix: `.gitignore hides ${DIR.replaceAll("\\", "/")}/, so the rules do not travel with the project. Append these lines to .gitignore and commit the folder: ${SHARE_LINES.join(" ; ")}`, lines: SHARE_LINES };
}

function publicRule(rule, extra = {}) {
  return { id: rule.id, text: ruleText(rule), when: rule.when, prefer: rule.prefer, over: rule.over, because: rule.because, quote: rule.quote, ...(rule.unless ? { unless: rule.unless } : {}), ...(rule.check ? { check: rule.check } : {}), cites: rule.cites, count: rule.count, lastAt: rule.lastAt, ...(rule.edited ? { edited: true, diff: rule.diff } : {}), ...extra };
}

// Among the same versions, for the same work, only the owner's latest pick stands; an earlier one is a mind they changed.
function standing(verdicts) {
  const last = new Map();
  // The command is left out: a mind can change at a later step about the same piece.
  const table = ({ context: { surface, component, tags }, about, over, occasion }) => JSON.stringify([surface, component, tags, question([about, ...over.map((item) => item.about)], occasion)]);
  for (const verdict of verdicts) if (verdict.over && !verdict.mixed && !(last.get(table(verdict))?.at > verdict.at)) last.set(table(verdict), verdict);
  return verdicts.filter((verdict) => !verdict.over || verdict.mixed || last.get(table(verdict)) === verdict);
}

function distillPacket(project) {
  const verdicts = loadVerdicts(project);
  const { store, byId } = loadRules(project, verdicts);
  const cited = new Set(store.rules.flatMap((rule) => rule.cites));
  const open = standing(verdicts.verdicts).filter((verdict) => !cited.has(verdict.id));
  const groups = new Map();
  for (const verdict of open) {
    const key = [verdict.context.command, verdict.context.component || "", verdict.context.tags.join("+"), ...(verdict.context.surface ? [`on ${verdict.context.surface}`] : [])].join(" | ");
    groups.set(key, [...(groups.get(key) || []), verdict]);
  }
  return {
    status: open.length ? "ready" : "nothing",
    guide: GUIDE,
    open: [...groups].map(([context, items]) => ({ context, verdicts: items })),
    rules: store.rules.map((rule) => publicRule(rule, isCandidate(rule, byId) ? { candidate: true } : {})),
    deleted: store.deleted,
    contract: {
      schema: PROPOSALS_SCHEMA,
      rules: "[{ when: { surface?, command?, component?, tags? }, prefer, over, because, quote, unless?, check?, cites: [verdict ids] }]",
      support: `at least ${MIN_SUPPORT} cited verdicts, or one the owner stated as a rule (stated: true); a rule cited only by edit or notes verdicts waits for taste confirm`,
      quote: "the owner's words, copied from a cited verdict's reason",
      apply: "designer-pipeline taste distill --project-root <project> --input <proposals.json>",
    },
  };
}

// The codes a rule may name as the check that decides its items. Ablation variants ship without the lint.
const LINT = path.join(__dirname, "..", "tools", "design-lint", "design-lint.cjs");
const checkCodes = () => new Set([...require("./interaction-audit.cjs").AUDIT_CODES, ...(fs.existsSync(LINT) ? Object.keys(require(LINT).FIX) : [])]);

function applyProposals(project, proposals, options = {}) {
  if (!isObject(proposals) || proposals.schema !== PROPOSALS_SCHEMA || !Array.isArray(proposals.rules)) fail("taste", `the proposals file must be { "schema": "${PROPOSALS_SCHEMA}", "rules": [...] }`, { code: "TASTE_INVALID" });
  const verdicts = loadVerdicts(project);
  const { store, byId } = loadRules(project, verdicts);
  const at = now(options.at);
  const added = [];
  const merged = [];
  const refused = [];
  for (const [index, raw] of proposals.rules.entries()) {
    const label = `proposal ${index + 1}`;
    const problems = shapeProblems(raw, label);
    if (problems.length) { refused.push({ proposal: index + 1, problems }); continue; }
    const extras = { ...(raw.unless ? { unless: squash(raw.unless) } : {}), ...(raw.check ? { check: squash(raw.check) } : {}) };
    const rule = { when: normalizeWhen(raw.when), prefer: squash(raw.prefer), over: squash(raw.over), because: squash(raw.because), quote: squash(raw.quote), ...extras, cites: uniqueSorted(raw.cites) };
    problems.push(...supportProblems(rule, byId, label));
    const recorder = rule.when.command?.find((item) => RECORDERS.includes(item));
    if (recorder) problems.push(`${label} when.command names ${recorder}, which is where the answer was recorded; name the surface, the component or the commands it should reach`);
    if (rule.check && !checkCodes().has(rule.check)) problems.push(`${label} check ${rule.check} is not an audit or design-lint code`);
    const id = ruleId(rule);
    const conflict = store.rules.find((other) => reverses(other, rule));
    if (conflict) problems.push(`${label} reverses ${conflict.id}; show both to the owner and record their answer as a verdict instead`);
    const gone = store.deleted.find((item) => item.id === id);
    if (gone) {
      const fresh = rule.cites.map((cite) => byId.get(cite)).filter((verdict) => verdict && verdict.at > gone.at);
      if (fresh.length < MIN_SUPPORT && !fresh.some((verdict) => verdict.stated)) problems.push(`${label} is ${id}, which the owner deleted on ${gone.at.slice(0, 10)}; it returns only on verdicts recorded after that`);
    }
    if (problems.length) { refused.push({ proposal: index + 1, id, problems }); continue; }
    const existing = store.rules.find((other) => other.id === id);
    if (existing) {
      existing.cites = uniqueSorted([...existing.cites, ...rule.cites]);
      if (!existing.edited) Object.assign(existing, extras, { validated: words({ ...existing, ...extras }) });
      Object.assign(existing, derive(existing, byId));
      merged.push(publicRule(existing, isCandidate(existing, byId) ? { candidate: true } : {}));
      continue;
    }
    const saved = { id, ...rule, createdAt: at, validated: words(rule), ...derive(rule, byId) };
    if (gone) store.deleted = store.deleted.filter((item) => item.id !== id);
    store.rules.push(saved);
    added.push(publicRule(saved, isCandidate(saved, byId) ? { candidate: true } : {}));
  }
  const saved = added.length || merged.length ? saveRules(project, store, byId) : {};
  return { status: refused.length ? "partial" : "applied", added, merged, refused, path: files(project).rules, markdown: files(project).markdown, ...saved };
}

// Outcomes the owner gave a rule since it became a rule or they last confirmed it. A rule that holds in
// every project is judged on all of them, so a project's copy counts the user store's verdicts too.
function outcomes(rule, ...lists) {
  const verdicts = [...new Map(lists.flat().map((verdict) => [verdict.id, verdict])).values()];
  const since = verdicts.filter((verdict) => verdict.confirms === rule.id).reduce((latest, verdict) => (verdict.at > latest ? verdict.at : latest), rule.createdAt || "");
  const about = verdicts.filter((verdict) => verdict.rule === rule.id && verdict.at >= since);
  const count = (outcome) => about.filter((verdict) => verdict.outcome === outcome).length;
  const overruled = count("overruled");
  return { broken: count("broken"), overruled, contested: overruled >= CONTESTED_AT };
}

// The dimensions still to check per item, or null when the rule is about something else. What the query
// does not name stays pending; a command is only unnamed when `next` asks for a whole stage.
function pendingFor(when, context) {
  const pending = [];
  if (when.command) {
    if (!context.command) pending.push("command");
    else if (!when.command.includes(context.command)) return null;
  }
  if (when.component) {
    if (!context.component) pending.push("component");
    else if (!when.component.some((item) => lower(item) === lower(context.component))) return null;
  }
  if (when.tags) {
    if (!context.tags.length) pending.push("tags");
    else if (!when.tags.every((tag) => context.tags.includes(tag))) return null;
  }
  if (when.surface) {
    if (!context.surface) pending.push("surface");
    else if (!when.surface.includes(context.surface)) return null;
  }
  return pending;
}

// Judged work the owner kept, for the same component, tags and surface where both sides name them.
function samplesFor(stores, context) {
  const fits = (own) => (!own.component || !context.component || lower(own.component) === lower(context.component))
    && (!own.tags.length || !context.tags.length || own.tags.some((tag) => context.tags.includes(tag)))
    && (!own.surface || !context.surface || own.surface === context.surface);
  const seen = new Set();
  const kept = stores.flatMap(({ target, scope, verdicts }) => verdicts.filter((verdict) => verdict.sample && fits(verdict.context))
    .map((verdict) => ({ verdict: verdict.verdict, about: verdict.about, reason: verdict.reason, at: verdict.at, scope, sample: verdict.sample, path: path.join(files(target).dir, verdict.sample) })))
    .sort((a, b) => b.at.localeCompare(a.at)) // the latest verdict on a file is the one that holds
    .filter((item) => !seen.has(item.sample) && seen.add(item.sample) && fs.existsSync(item.path));
  return VERDICTS.flatMap((verdict) => kept.filter((item) => item.verdict === verdict).slice(0, MAX_SAMPLES[verdict])).map(({ sample, ...item }) => item);
}

function collect(project, query) {
  const context = { command: lower(query.command), component: squash(query.component), tags: uniqueSorted(list(query.tags).map(lower)), ...(query.surface ? { surface: lower(query.surface) } : {}) };
  const read = (target, scope) => {
    const verdicts = loadVerdicts(target);
    const { store, byId } = loadRules(target, verdicts);
    return { target, scope, byId, verdicts: verdicts.verdicts, rules: store.rules.filter((rule) => !isCandidate(rule, byId)), candidates: store.rules.filter((rule) => isCandidate(rule, byId)) };
  };
  const stores = [read(project, "project")];
  // A user-level file never blocks a project: its error is reported and the project's rules still apply.
  let userError = null;
  try { stores.push(read(userStore(), "user")); } catch (error) { userError = error.message; }
  const own = stores[0].rules;
  const shared = stores[1]?.verdicts || [];
  const matched = [];
  const contested = [];
  const overridden = [];
  for (const { scope, rules, verdicts, byId } of stores) {
    for (const rule of rules) {
      const pending = pendingFor(rule.when, context);
      if (!pending) continue;
      if (scope === "user") {
        if (own.some((other) => other.id === rule.id)) continue;
        const by = own.find((other) => reverses(other, rule));
        if (by) { overridden.push({ ...publicRule(rule), scope, by: by.id }); continue; }
      }
      const item = publicRule(rule, { scope, basis: basisOf(rule, byId), ...(pending.length ? { pending } : {}) });
      const counts = outcomes(rule, verdicts, shared);
      if (counts.contested) contested.push({ ...item, contested: true, overruled: counts.overruled });
      else matched.push(item);
    }
  }
  const width = (rule) => Object.keys(rule.when).length;
  matched.sort((a, b) => width(b) - width(a) || String(b.lastAt).localeCompare(String(a.lastAt)));
  return {
    context,
    rules: matched.slice(0, MAX_RULES),
    ...(matched.length > MAX_RULES ? { omitted: matched.length - MAX_RULES } : {}),
    ...(contested.length ? { contested } : {}),
    ...(overridden.length ? { overridden } : {}),
    samples: samplesFor(stores, context),
    ...(userError ? { userError } : {}),
    stores,
  };
}

// How a preference is used. Taste depends on the occasion, so a rule opens the thinking and never ends it.
const WEIGH = "Start from these preferences, not from a checklist: first say what this work is for and what it must do, then take what serves that. `basis: said` is the owner's own word: when the work needs something else, show them that place and let them decide. `basis: learned` was read out of their picks: leave it when this occasion calls for something else. Never add something only because a preference names it. Whenever you leave one, say which and why when you show the work, and record the owner's answer with `designer-pipeline taste verdict --rule <id> --outcome broken|overruled`: that is how a rule learns its limits.";

function matchRules(project, query = {}) {
  if (!lower(query.command)) fail("taste", "--command is required: the command whose judged items are being decided", { code: "OPTION_REQUIRED" });
  const { stores, ...found } = collect(project, query);
  if (!stores.some((store) => store.rules.length)) return { status: "none", ...found, instruction: "No taste rules apply yet: hand every judged item to the owner and record each answer with `designer-pipeline taste verdict`." };
  return {
    status: found.rules.length ? "matched" : "none",
    ...found,
    instruction: `${WEIGH} At review a rule decides a judged item only when the item is the same kind of thing, for the same kind of use, as the answers behind the rule (a rule with pending applies only to items whose named dimensions match; where a rule has unless, leave that case alone; where its check has measured the item, the check decides). Report each such item as decided by its rule id; for a rule with edited: true say "owner-edited rule". Look at samples for what the owner accepted and rejected, and do not copy them. Hand the rest to the owner, contested rules' items included, and record each answer with \`designer-pipeline taste verdict\`.`,
  };
}

// What `next` shows before a stage, or null. A broken store never blocks a stage; the error is shown.
function brief(project, { surface, settle = false } = {}) {
  try {
    const { stores, context, samples, ...found } = collect(project, { surface });
    const [own] = stores;
    const cited = new Set([...own.rules, ...own.candidates].flatMap((rule) => rule.cites));
    const open = standing(own.verdicts).filter((verdict) => !cited.has(verdict.id)).length;
    const short = ({ id, text, scope, basis, count, pending, check }) => ({ id, text, scope, ...(basis ? { basis } : {}), ...(basis === "learned" ? { count } : {}), ...(pending ? { pending } : {}), ...(check ? { check } : {}) });
    const out = {
      ...(found.rules.length ? { rules: found.rules.map(short) } : {}),
      ...(found.omitted ? { omitted: found.omitted } : {}),
      ...(found.contested ? { contested: found.contested.map(short) } : {}),
      ...(found.overridden ? { overridden: found.overridden.map((rule) => ({ ...short(rule), by: rule.by })) } : {}),
      ...(samples.length ? { samples } : {}),
      ...(found.userError ? { userError: found.userError } : {}),
      ...(settle && own.candidates.length ? { candidates: own.candidates.map((rule) => short({ ...publicRule(rule), scope: "project" })) } : {}),
      ...(settle && open ? { open } : {}),
    };
    if (!Object.keys(out).length) return null;
    const asks = out.candidates || out.open ? ` Distill the open verdicts (${GUIDE}), then ask the owner once, in one list: which candidates are right, and which rules hold in every project. Record each yes with \`designer-pipeline taste confirm\`.` : "";
    return { ...out, instruction: `${out.rules || out.contested ? `${WEIGH} ` : ""}Samples show what they liked and turned down; do not copy them.${asks}` };
  } catch (error) {
    return { error: error.message };
  }
}

// The owner's answer that makes a candidate active, or takes a project's rule to every project.
function confirmRule(project, options = {}) {
  const id = squash(options.id);
  if (!RULE_ID.test(id)) fail("taste", "--id must be a rule (tr-...)", { code: "OPTION_REQUIRED" });
  const scope = options.scope ? squash(options.scope) : "project";
  if (!["project", "user"].includes(scope)) fail("taste", "--scope must be project or user");
  const answer = redact(options.answer, project);
  if (!answer) fail("taste", "--answer is required: the owner's own words agreeing to this rule; never confirm a rule for them", { code: "OPTION_REQUIRED" });
  const verdicts = loadVerdicts(project);
  const { store, byId } = loadRules(project, verdicts);
  const own = store.rules.find((item) => item.id === id);
  const user = userStore();
  const shared = scope === "user" ? { verdicts: loadVerdicts(user), ...loadRules(user) } : null;
  // A rule that already holds in every project can be confirmed again from any of them.
  const rule = own || shared?.store.rules.find((item) => item.id === id);
  if (!rule) fail("taste", `no rule ${id} in this project${scope === "user" ? " or at the user level" : ""}`, { code: "NOT_FOUND" });
  const conflict = shared?.store.rules.find((other) => reverses(other, rule));
  if (conflict) fail("taste", `${id} reverses ${conflict.id}, which the owner confirmed for every project. Fix: show both to the owner and delete the one they drop (taste delete --scope user --id ${conflict.id})`, { code: "TASTE_CONFLICT" });
  const record = {
    at: now(options.at), verdict: "accept", by: "owner", source: "owner", about: ruleText(rule), reason: answer, stated: true, confirms: id,
    context: { command: rule.when.command?.[0] || "confirm", ...(rule.when.component ? { component: rule.when.component[0] } : {}), tags: rule.when.tags || [], ...(rule.when.surface ? { surface: rule.when.surface[0] } : {}) },
  };
  const saved = { id: `tv-${verdictDigest(record)}`, ...record };
  const cite = (target, held, heldRule, map) => {
    if (!held.verdicts.some((item) => item.id === saved.id)) held.verdicts.push(target.user ? withoutProject(saved, project) : saved);
    map.set(saved.id, saved);
    heldRule.cites = uniqueSorted([...heldRule.cites, saved.id]);
    Object.assign(heldRule, derive(heldRule, map));
  };
  let saving = null;
  if (shared) {
    const samples = [];
    // Read before this project's verdicts are copied in: what it confirmed for itself alone is not the newest word.
    const newest = shared.verdicts.verdicts.filter((item) => item.confirms === id).reduce((last, item) => (last && last.at > item.at ? last : item), null);
    for (const cited of own ? rule.cites.map((cited) => byId.get(cited)) : []) {
      if (shared.byId.has(cited.id)) continue;
      if (travels(cited) && fs.existsSync(path.join(files(project).dir, cited.sample))) samples.push(cited.sample);
      const copy = withoutProject(cited, project);
      shared.verdicts.verdicts.push(copy);
      shared.byId.set(copy.id, copy);
    }
    let held = shared.store.rules.find((item) => item.id === id);
    const { edited, diff, ...plain } = redactDeep(rule, project);
    // An older copy must not silently take away an exception or a check confirmed since.
    // This project is behind when the newest confirmation is not among its own verdicts: then a different
    // exception or check here is the older one, not the owner's change.
    const behind = !newest || !byId.has(newest.id);
    const lost = (key) => held[key] !== undefined && (own[key] === undefined || (behind && canonicalJson(plain[key]) !== canonicalJson(held[key])));
    const dropped = held && own ? ["unless", "check"].filter(lost) : [];
    if (dropped.length) {
      const differences = dropped.map((key) => `${key}: ${JSON.stringify(held[key])} at the user level, ${plain[key] === undefined ? "none" : JSON.stringify(plain[key])} in this project`);
      fail("taste", `confirming ${id} from this project would drop what is confirmed for every project (${differences.join("; ")}). Fix: show the owner the difference; to keep it, copy it word for word into the rule in ${files(project).rules} and confirm again (then change the wording, if they want, and confirm once more); to drop it, run taste delete --scope user --id ${id} and confirm again`, { code: "TASTE_CONFLICT", differences });
    }
    // The owner just agreed to these words, so they replace the ones confirmed before.
    if (held && own) {
      for (const key of [...WORDS, "check", "validated"]) { if (plain[key] === undefined) delete held[key]; else held[key] = plain[key]; }
      held.cites = uniqueSorted([...held.cites, ...rule.cites]);
    } else if (!held) shared.store.rules.push(held = { ...plain, cites: [...rule.cites], createdAt: record.at });
    shared.store.deleted = shared.store.deleted.filter((item) => item.id !== id);
    cite(user, shared.verdicts, held, shared.byId);
    const result = JSON.parse(JSON.stringify({ rules: shared.store.rules.map(({ edited, diff, ...item }) => item) }));
    const problems = ruleProblems(user, result, shared.byId);
    if (problems.length) fail("taste", `confirming ${id} would leave ${files(user).rules} invalid, so nothing was written: ${problems.join("; ")}. Fix: make the rule in ${files(project).rules} match the one confirmed for every project, or delete that one (taste delete --scope user --id ${id}) and confirm again`, { code: "TASTE_INVALID", problems });
    for (const sample of samples) keepSample(path.join(files(project).dir, sample), user, sample);
    writeVerdicts(user, shared.verdicts);
    saveRules(user, shared.store, shared.byId);
    saving = { path: files(user).rules };
    if (!own) return { status: "confirmed", scope, rule: publicRule(held), verdict: saved.id, user: saving };
  }
  cite(project, verdicts, rule, byId);
  writeVerdicts(project, verdicts);
  const design = saveRules(project, store, byId);
  return { status: "confirmed", scope, rule: publicRule(rule), verdict: saved.id, ...(saving ? { user: saving } : {}), ...design };
}

function deleteEntry(project, id, options = {}) {
  const value = squash(id);
  const at = now(options.at);
  if (RULE_ID.test(value)) {
    // The rule is removed before the rest is validated: deleting is the advised way out of a rule that fails validation.
    const verdicts = loadVerdicts(project);
    const raw = readStore(files(project).rules, RULES_SCHEMA, "rules");
    const rule = raw.rules.find((item) => item?.id === value);
    if (!rule) fail("taste", `no rule ${value}`, { code: "NOT_FOUND" });
    raw.rules = raw.rules.filter((item) => item?.id !== value);
    raw.deleted = [...(Array.isArray(raw.deleted) ? raw.deleted : []).filter((item) => item?.id !== value), { id: value, at }];
    atomicWrite(files(project).rules, `${JSON.stringify(raw, null, 2)}\n`);
    const { store, byId } = loadRules(project, verdicts);
    const removed = shapeProblems(rule, value).length ? rule : publicRule({ ...rule, when: normalizeWhen(rule.when), ...derive(rule, byId) });
    const result = { status: "deleted", rule: removed, ...saveRules(project, store, byId) };
    if (project.user) return result;
    let shared = false;
    try { shared = loadRules(userStore()).store.rules.some((item) => item.id === value); } catch { /* taste check reports a broken user store */ }
    return shared ? { ...result, next: `${value} still holds in every project, this one included. To delete it there too: designer-pipeline taste delete --scope user --id ${value}` } : result;
  }
  if (VERDICT_ID.test(value)) {
    const store = loadVerdicts(project);
    const gone = store.verdicts.find((item) => item.id === value);
    if (!gone) fail("taste", `no verdict ${value}`, { code: "NOT_FOUND" });
    store.verdicts = store.verdicts.filter((item) => item.id !== value);
    const rulesStore = readStore(files(project).rules, RULES_SCHEMA, "rules");
    const byId = new Map(store.verdicts.map((verdict) => [verdict.id, verdict]));
    const dropped = [];
    rulesStore.deleted = Array.isArray(rulesStore.deleted) ? rulesStore.deleted : [];
    rulesStore.rules = rulesStore.rules.filter((rule) => {
      if (!rule.cites?.includes(value)) return true;
      rule.when = normalizeWhen(rule.when);
      const edited = editDiff(rule).length > 0;
      rule.cites = rule.cites.filter((cite) => cite !== value);
      rule.when = normalizeWhen(rule.when);
      const keep = rule.cites.length > 0 && (edited || !supportProblems(rule, byId, rule.id).length) && (!project.user || confirmedBy(rule, byId));
      if (!keep) dropped.push(rule.id);
      else Object.assign(rule, derive(rule, byId));
      return keep;
    });
    writeVerdicts(project, store);
    if (gone.sample && !store.verdicts.some((item) => item.sample === gone.sample)) fs.rmSync(path.join(files(project).dir, gone.sample), { force: true });
    const saved = fs.existsSync(files(project).rules) ? saveRules(project, rulesStore, byId) : {};
    return { status: "deleted", verdict: value, droppedRules: dropped, ...saved };
  }
  if (FORECAST_ID.test(value)) {
    const store = openStore(project);
    const gone = store.forecasts.find((item) => item.id === value);
    if (!gone || gone.dropped) fail("taste", `no open forecast ${value}`, { code: "NOT_FOUND" });
    if (gone.answered) fail("taste", `${value} is answered and holds no words; its verdict is ${gone.answered}`);
    store.forecasts = store.forecasts.map((item) => (item.id === value ? { id: value, at, dropped: true } : item));
    saveOpen(project, store);
    return { status: "deleted", forecast: value };
  }
  fail("taste", `--id ${JSON.stringify(id)} is neither a rule (tr-…), a verdict (tv-…) nor an open forecast (tf-…)`, { code: "OPTION_REQUIRED" });
}

function checkStore(project) {
  const summary = (target, shared = []) => {
    const verdicts = loadVerdicts(target);
    const { store, byId } = loadRules(target, verdicts);
    const known = checkCodes();
    return {
      verdicts: verdicts.verdicts.length,
      rules: store.rules.length,
      edited: store.rules.filter((rule) => rule.edited).map((rule) => ({ id: rule.id, diff: rule.diff })),
      candidates: store.rules.filter((rule) => isCandidate(rule, byId)).map((rule) => rule.id),
      outcomes: store.rules.map((rule) => ({ id: rule.id, ...outcomes(rule, verdicts.verdicts, shared) })).filter((item) => item.broken || item.overruled),
      unknownChecks: store.rules.filter((rule) => rule.check && !known.has(rule.check)).map((rule) => ({ id: rule.id, check: rule.check })),
      // Recorded before the surface had its own field: no command carries these names, so nothing matches them.
      misfiled: verdicts.verdicts.filter((verdict) => !verdict.context.surface && DELIVERABLES.includes(verdict.context.command)).map((verdict) => verdict.id),
    };
  };
  let user;
  let shared;
  try {
    user = { path: files(userStore()).dir, ...summary(userStore()) };
    shared = loadVerdicts(userStore()).verdicts;
  } catch (error) { user = { error: error.message }; }
  const own = summary(project, shared);
  let forecasts;
  try { forecasts = forecastRecord(); } catch (error) { forecasts = { error: error.message }; }
  // What is still to be answered, without the guess: this is often read beside the owner.
  const openForecasts = openStore(project).forecasts.filter((item) => item.versions && !pickFor(project, item.id)).map(({ id, at, versions, occasion }) => ({ id, at, versions, ...(occasion ? { occasion } : {}) }));
  return { status: "passed", ...own, sharing: sharing(project), user, ...(forecasts ? { forecasts } : {}), ...(openForecasts.length ? { openForecasts } : {}) };
}

module.exports = { DESIGN_END, DESIGN_START, DIR, SHARE_LINES, MIN_SUPPORT, PROPOSALS_SCHEMA, answerForecast: locked(answerForecast), applyProposals: locked(applyProposals), brief, checkStore, confirmRule: locked(confirmRule), contextMatches, deleteEntry: locked(deleteEntry), distillPacket, forecastAnswer, gradeForecast, loadRules, loadVerdicts, lockForecast: locked(lockForecast), matchRules, recordVerdict: locked(recordVerdict), ruleText, standing, userStore };
