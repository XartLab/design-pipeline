"use strict";

// The owner's taste as rules (OpenSpec change taste-rules). Verdicts are the owner's accepts and
// rejects with their reasons; rules are distilled from them by an agent and validated here. The
// store is the project's .design-pipeline/taste/: verdicts.json, rules.json and a rendered TASTE.md.

const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const { fail, isObject, nonEmpty, resolveInside, sha256 } = require("./contract-utils.cjs");
const { redactText } = require("./record-feedback.cjs");

const DIR = path.join(".design-pipeline", "taste");
const VERDICTS_SCHEMA = "design-pipeline.taste-verdicts.v1";
const RULES_SCHEMA = "design-pipeline.taste-rules.v1";
const PROPOSALS_SCHEMA = "design-pipeline.taste-proposals.v1";
const VERDICTS = ["accept", "reject"];
const SOURCES = ["owner", "critique", "decide"];
const WORDS = ["when", "prefer", "over", "because", "quote"];
const DESIGN_START = "<!-- taste-rules:start (generated from .design-pipeline/taste/rules.json; edit there) -->";
const DESIGN_END = "<!-- taste-rules:end -->";
const SHARE_LINES = ["!.design-pipeline/", ".design-pipeline/*", "!.design-pipeline/taste/"];
const DIMENSIONS = ["command", "component", "tags"];
const VERDICT_ID = /^tv-[a-f0-9]{12}$/;
const RULE_ID = /^tr-[a-f0-9]{12}$/;
const MIN_SUPPORT = 2;
const GUIDE = "designer-pipeline skill --reference taste-rules --section distill";

const files = (project) => {
  const dir = path.join(project, DIR);
  return { dir, verdicts: path.join(dir, "verdicts.json"), rules: path.join(dir, "rules.json"), markdown: path.join(dir, "TASTE.md") };
};

const squash = (text) => String(text ?? "").replace(/\s+/g, " ").trim();
const lower = (text) => squash(text).toLowerCase();
const list = (value) => [].concat(value ?? []).flatMap((item) => String(item).split(",")).map(squash).filter(Boolean);
const uniqueSorted = (items) => [...new Set(items)].sort();
const hash12 = (value) => sha256(JSON.stringify(value)).slice(0, 12);

// The owner's taste follows them across projects: every verdict is also kept in this folder's store.
const personalHome = () => path.resolve(process.env.DESIGN_PIPELINE_TASTE_HOME || os.homedir());

// Scratch projects under the temp directory never feed the real personal store.
function feedsPersonal(project) {
  if (path.resolve(project) === personalHome()) return false;
  if (process.env.DESIGN_PIPELINE_TASTE_HOME) return true;
  return path.relative(os.tmpdir(), path.resolve(project)).startsWith("..") || path.isAbsolute(path.relative(os.tmpdir(), path.resolve(project)));
}

// Several projects write the personal store at once, and atomicWrite alone lets one read-modify-write
// drop another's. Writers wait their turn; a lock older than 30s was left by a dead process.
function withStoreLock(project, operation) {
  const lock = path.join(files(project).dir, ".lock");
  fs.mkdirSync(path.dirname(lock), { recursive: true });
  const deadline = Date.now() + 10000;
  for (;;) {
    try { fs.closeSync(fs.openSync(lock, "wx")); break; } catch (error) {
      // Windows reports EPERM while the previous holder's file is still being removed.
      if (!["EEXIST", "EPERM"].includes(error.code)) throw error;
      let age = 0;
      try { age = Date.now() - fs.statSync(lock).mtimeMs; } catch {}
      if (age > 30000) fs.rmSync(lock, { force: true });
      else if (Date.now() > deadline) fail("taste", `${lock} is held by another process; run the command again`, { code: "STATE_LOCKED" });
      else Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);
    }
  }
  try { return operation(); } finally { fs.rmSync(lock, { force: true }); }
}

// The artifact path means nothing outside its project, so the personal copy drops it. A broken
// personal store is reported and never costs the project its verdict.
function keepPersonal(record) {
  const { artifact, ...content } = record;
  const home = personalHome();
  try {
    const id = `tv-${verdictDigest(content)}`;
    withStoreLock(home, () => {
      const store = loadVerdicts(home);
      if (store.verdicts.some((item) => item.id === id)) return;
      store.verdicts.push({ id, ...content });
      atomicWrite(files(home).verdicts, `${JSON.stringify(store, null, 2)}\n`);
    });
    return { status: "kept", id, path: files(home).verdicts };
  } catch (error) {
    return { status: "failed", reason: error.message, path: files(home).verdicts };
  }
}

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
  fs.renameSync(temporary, file);
}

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
  return { command, ...(component ? { component } : {}), tags: uniqueSorted(list(raw.tags).map(lower)) };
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
  if (verdict.measured !== undefined && !isObject(verdict.measured)) problems.push(`${label} measured must be an object`);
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

function recordVerdict(project, options) {
  const verdict = squash(options.verdict);
  if (!VERDICTS.includes(verdict)) fail("taste", "--verdict must be accept or reject", { code: "OPTION_REQUIRED" });
  const about = squash(options.about);
  if (!about) fail("taste", "--about is required: what the owner judged (the finding, the choice or the element)", { code: "OPTION_REQUIRED" });
  const redact = (text) => redactText(text, { root: project, feedbackRoot: project });
  const reason = redact(options.reason);
  if (verdict === "reject" && !reason) fail("taste", "a reject needs --reason in the owner's words; a rule is never written without the owner's why", { code: "OPTION_REQUIRED" });
  const source = options.source ? squash(options.source) : "owner";
  if (!SOURCES.includes(source)) fail("taste", `--source must be ${SOURCES.join(", ")}`);
  const record = {
    at: now(options.at),
    verdict,
    by: "owner",
    source,
    about: redact(about),
    reason,
    context: normalizeContext(options),
    ...(options.stated ? { stated: true } : {}),
    ...(options.finding ? { finding: squash(options.finding) } : {}),
  };
  if (options.artifact) {
    const file = resolveInside(project, String(options.artifact), `--artifact ${options.artifact}`, { scope: "taste" });
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) fail("taste", `--artifact ${options.artifact} is not a file in the project`, { code: "INPUT_MISSING" });
    record.artifact = { path: path.relative(project, file).replaceAll("\\", "/"), sha256: sha256(fs.readFileSync(file)) };
  }
  const measured = parseMeasured(options.measured);
  if (Object.keys(measured).length) record.measured = measured;
  const store = loadVerdicts(project);
  const id = `tv-${verdictDigest(record)}`;
  const existing = store.verdicts.find((item) => item.id === id);
  const personal = feedsPersonal(project) ? keepPersonal(record) : null;
  if (existing) return { status: "exists", verdict: existing, path: files(project).verdicts, ...(personal ? { personal } : {}) };
  const saved = { id, ...record };
  store.verdicts.push(saved);
  atomicWrite(files(project).verdicts, `${JSON.stringify(store, null, 2)}\n`);
  return { status: "recorded", verdict: saved, path: files(project).verdicts, ...(personal ? { personal } : {}), next: `Run \`designer-pipeline taste distill --project-root <project>\` when verdicts pile up; ${GUIDE}` };
}

// Every dimension the rule names must hold for the context; tags are all required.
function contextMatches(when, context) {
  if (when.command && !when.command.includes(lower(context.command))) return false;
  if (when.component && !(context.component && when.component.some((item) => lower(item) === lower(context.component)))) return false;
  if (when.tags && !when.tags.every((tag) => (context.tags || []).includes(tag))) return false;
  return true;
}

// A rule's identity ignores component casing, as matching does; the stored words keep the owner's casing.
const identityWhen = (when) => (when.component ? { ...when, component: uniqueSorted(when.component.map(lower)) } : when);
const ruleId = (rule) => `tr-${hash12({ when: identityWhen(rule.when), prefer: lower(rule.prefer), over: lower(rule.over) })}`;
const words = (rule) => Object.fromEntries(WORDS.map((key) => [key, rule[key]]));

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
  if (cited.length < MIN_SUPPORT && !stated) problems.push(`${label} cites ${cited.length} verdict; a rule needs ${MIN_SUPPORT} consistent verdicts, or one the owner stated as a rule`);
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
    Object.assign(rule, derive(rule, byId), edited ? { edited: true, diff } : {});
  }
  if (problems.length) fail("taste", `${files(project).rules}: ${problems.join("; ")}. Fix: delete the rule (taste delete --id <rule>) or restore what it cites`, { code: "TASTE_INVALID", problems });
  return { store, byId };
}

function ruleText(rule) {
  const parts = [];
  if (rule.when.command) parts.push(`/${rule.when.command.join(", /")}`);
  if (rule.when.component) parts.push(rule.when.component.join(" or "));
  if (rule.when.tags) parts.push(`tagged ${rule.when.tags.join(" + ")}`);
  return `When ${parts.join(", ")}: prefer ${rule.prefer} over ${rule.over}, because ${rule.because}`;
}

function renderMarkdown(rules, verdictPath) {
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
      "",
    );
  }
  lines.push(`Verdicts: ${verdictPath}`, "");
  return lines.join("\n");
}

function saveRules(project, store) {
  const { rules: file, markdown, verdicts } = files(project);
  const rules = store.rules.map(({ edited, diff, ...rule }) => rule);
  atomicWrite(file, `${JSON.stringify({ schema: RULES_SCHEMA, rules, deleted: store.deleted }, null, 2)}\n`);
  atomicWrite(markdown, renderMarkdown(store.rules, path.relative(path.dirname(markdown), verdicts)));
  return { design: writeDesign(project, store.rules), sharing: sharing(project) };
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
  if (path.resolve(project) === personalHome()) return { status: "skipped", reason: "personal rules are not written into a DESIGN.md" };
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
  return { id: rule.id, text: ruleText(rule), when: rule.when, prefer: rule.prefer, over: rule.over, because: rule.because, quote: rule.quote, cites: rule.cites, count: rule.count, lastAt: rule.lastAt, ...(rule.edited ? { edited: true, diff: rule.diff } : {}), ...extra };
}

function distillPacket(project) {
  const verdicts = loadVerdicts(project);
  const { store } = loadRules(project, verdicts);
  const cited = new Set(store.rules.flatMap((rule) => rule.cites));
  const open = verdicts.verdicts.filter((verdict) => !cited.has(verdict.id));
  const groups = new Map();
  for (const verdict of open) {
    const key = [verdict.context.command, verdict.context.component || "", verdict.context.tags.join("+")].join(" | ");
    groups.set(key, [...(groups.get(key) || []), verdict]);
  }
  return {
    status: open.length ? "ready" : "nothing",
    guide: GUIDE,
    open: [...groups].map(([context, items]) => ({ context, verdicts: items })),
    rules: store.rules.map((rule) => publicRule(rule)),
    deleted: store.deleted,
    contract: {
      schema: PROPOSALS_SCHEMA,
      rules: "[{ when: { command?, component?, tags? }, prefer, over, because, quote, cites: [verdict ids] }]",
      support: `at least ${MIN_SUPPORT} cited verdicts, or one the owner stated as a rule (stated: true)`,
      quote: "the owner's words, copied from a cited verdict's reason",
      apply: "designer-pipeline taste distill --project-root <project> --input <proposals.json>",
    },
  };
}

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
    const rule = { when: normalizeWhen(raw.when), prefer: squash(raw.prefer), over: squash(raw.over), because: squash(raw.because), quote: squash(raw.quote), cites: uniqueSorted(raw.cites) };
    problems.push(...supportProblems(rule, byId, label));
    const id = ruleId(rule);
    const conflict = store.rules.find((other) => JSON.stringify(identityWhen(other.when)) === JSON.stringify(identityWhen(rule.when)) && lower(other.prefer) === lower(rule.over) && lower(other.over) === lower(rule.prefer));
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
      Object.assign(existing, derive(existing, byId));
      merged.push(publicRule(existing));
      continue;
    }
    const saved = { id, ...rule, createdAt: at, validated: words(rule), ...derive(rule, byId) };
    if (gone) store.deleted = store.deleted.filter((item) => item.id !== id);
    store.rules.push(saved);
    added.push(publicRule(saved));
  }
  const saved = added.length || merged.length ? saveRules(project, store) : {};
  return { status: refused.length ? "partial" : "applied", added, merged, refused, path: files(project).rules, markdown: files(project).markdown, ...saved };
}

function rulesFor(store, context) {
  const rules = [];
  for (const rule of store.rules) {
    const pending = [];
    if (rule.when.command && !rule.when.command.includes(context.command)) continue;
    if (rule.when.component) {
      if (!context.component) pending.push("component");
      else if (!rule.when.component.some((item) => lower(item) === lower(context.component))) continue;
    }
    if (rule.when.tags) {
      const missing = rule.when.tags.filter((tag) => !context.tags.includes(tag));
      if (context.tags.length && missing.length) continue;
      if (!context.tags.length) pending.push("tags");
    }
    rules.push(publicRule(rule, pending.length ? { pending } : {}));
  }
  return rules;
}

// A rule the project already has, or deleted, is the project's call; its own rules come first.
function matchRules(project, query = {}) {
  const context = { command: lower(query.command), component: squash(query.component), tags: uniqueSorted(list(query.tags).map(lower)) };
  if (!context.command) fail("taste", "--command is required: the command whose judged items are being decided", { code: "OPTION_REQUIRED" });
  const { store } = loadRules(project);
  const rules = rulesFor(store, context);
  let personalProblem;
  if (path.resolve(project) !== personalHome()) {
    try {
      const own = new Set([...store.rules.map((rule) => rule.id), ...store.deleted.map((entry) => entry.id)]);
      rules.push(...rulesFor(loadRules(personalHome()).store, context).filter((rule) => !own.has(rule.id)).map((rule) => ({ ...rule, scope: "personal" })));
    } catch (error) {
      personalProblem = error.message;
    }
  }
  const extra = personalProblem ? { personalProblem } : {};
  if (!rules.length && !fs.existsSync(files(project).rules)) return { status: "none", rules, ...extra, instruction: "No taste rules in this project or in the personal store: hand every judged item to the owner and record each answer with `designer-pipeline taste verdict`." };
  return {
    ...extra,
    status: rules.length ? "matched" : "none",
    context,
    rules,
    instruction: "Apply each rule to the judged items it covers (a rule with pending applies only to items whose component or tags match) and report each such item as decided by its rule id; for a rule with edited: true say \"owner-edited rule\". A rule with scope personal comes from the owner's other projects; this project's rules and DESIGN.md win over it. Hand the rest to the owner, and record each answer with `designer-pipeline taste verdict`.",
  };
}

function deleteEntry(project, id, options = {}) {
  return withStoreLock(project, () => deleteLocked(project, id, options));
}

function deleteLocked(project, id, options) {
  const value = squash(id);
  const at = now(options.at);
  if (RULE_ID.test(value)) {
    // The rule is removed before the rest is validated: deleting is the advised way out of a rule that fails validation.
    const verdicts = loadVerdicts(project);
    const raw = readStore(files(project).rules, RULES_SCHEMA, "rules");
    const rule = raw.rules.find((item) => item?.id === value);
    // A rule this project only inherits is excluded here and stays in the personal store.
    const inherited = !rule && path.resolve(project) !== personalHome() && loadRules(personalHome()).store.rules.find((item) => item.id === value);
    if (!rule && !inherited) fail("taste", `no rule ${value}`, { code: "NOT_FOUND" });
    raw.rules = raw.rules.filter((item) => item?.id !== value);
    raw.deleted = [...(Array.isArray(raw.deleted) ? raw.deleted : []).filter((item) => item?.id !== value), { id: value, at }];
    atomicWrite(files(project).rules, `${JSON.stringify(raw, null, 2)}\n`);
    const { store, byId } = loadRules(project, verdicts);
    if (inherited) return { status: "deleted", rule: publicRule(inherited), scope: "personal", ...saveRules(project, store) };
    const removed = shapeProblems(rule, value).length ? rule : publicRule({ ...rule, when: normalizeWhen(rule.when), ...derive(rule, byId) });
    return { status: "deleted", rule: removed, ...saveRules(project, store) };
  }
  if (VERDICT_ID.test(value)) {
    const store = loadVerdicts(project);
    if (!store.verdicts.some((item) => item.id === value)) fail("taste", `no verdict ${value}`, { code: "NOT_FOUND" });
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
      const keep = rule.cites.length > 0 && (edited || !supportProblems(rule, byId, rule.id).length);
      if (!keep) dropped.push(rule.id);
      else Object.assign(rule, derive(rule, byId));
      return keep;
    });
    atomicWrite(files(project).verdicts, `${JSON.stringify(store, null, 2)}\n`);
    const saved = fs.existsSync(files(project).rules) ? saveRules(project, rulesStore) : {};
    return { status: "deleted", verdict: value, droppedRules: dropped, ...saved };
  }
  fail("taste", `--id ${JSON.stringify(id)} is neither a rule (tr-…) nor a verdict (tv-…)`, { code: "OPTION_REQUIRED" });
}

function checkStore(project) {
  const verdicts = loadVerdicts(project);
  const { store } = loadRules(project, verdicts);
  return { status: "passed", verdicts: verdicts.verdicts.length, rules: store.rules.length, edited: store.rules.filter((rule) => rule.edited).map((rule) => ({ id: rule.id, diff: rule.diff })), sharing: sharing(project) };
}

module.exports = { personalHome, DESIGN_END, DESIGN_START, DIR, SHARE_LINES, MIN_SUPPORT, PROPOSALS_SCHEMA, applyProposals, checkStore, contextMatches, deleteEntry, distillPacket, loadRules, loadVerdicts, matchRules, recordVerdict, ruleText };
