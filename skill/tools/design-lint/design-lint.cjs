#!/usr/bin/env node
"use strict";

// Source-level design-system lint for agents: raw colours, off-scale spacing / radius / font size,
// primitive tokens used in components, bare HTML where a component exists, per-file component limits, and selectors
// that restyle the whole page on a small change. Text scan, no dependencies,
// meant to finish in well under a second. Config: design-lint.json at --root (shape in README.md).
// Run: node design-lint.cjs --root <project> [--config <file>] [--fix] | --explain <Component>
// Exit 0 clean, 2 with findings, 1 when the config is unusable.

const fs = require("node:fs");
const path = require("node:path");
const { snap, onScale, gridScale, modularScale } = require("../scale-model/scale-model.cjs");
const selectorCost = require("./selector-cost.cjs");

const SCHEMA = "design-pipeline.design-lint.v1";
const SOURCE = /\.(css|scss|less|js|jsx|ts|tsx|mjs|cjs|vue|svelte|html|astro)$/;
const MARKUP = /\.(html|vue|svelte|astro)$/;
// CSS inside markup: <style> blocks and plain style="…" attributes (not :style / v-bind:style bindings, which are code).
const STYLE_BLOCK = /<style\b[^>]*>([\s\S]*?)<\/style\s*>/gid;
const STYLE_ATTR = /(?<![\w:.@-])style\s*=\s*(["'])([\s\S]*?)\1/gd;
const SKIP_DIRS = new Set(["node_modules", ".git", "dist", "build", "out", "coverage", ".next", ".turbo", ".cache", "vendor", "storybook-static"]);
const MAX_FILE_BYTES = 1_000_000;
const ROOT_PX = 16;

const SPACING = /^(margin|padding)(-(top|right|bottom|left|block|inline)(-(start|end))?)?$|^(row-|column-)?gap$/;
const RADIUS = /^border(-(top|bottom|start|end)-(left|right|start|end))?-radius$/;
const FONT = /^font-size$/;
const CAMEL = (name) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const COLOR_FN = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(\s*[^)]*\)/g;
const HEX = /#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})(?![0-9a-zA-Z_-])/g;
const TW = /(?<![\w-])(-?)(p|px|py|pt|pr|pb|pl|ps|pe|m|mx|my|mt|mr|mb|ml|ms|me|gap|gap-x|gap-y|space-x|space-y|rounded(?:-[a-z]{1,2})?|text)-\[([^\]\s]+)\]/g;

const FIX = {
  "lint.raw-color": "Use a semantic colour token (var(--…) or the theme key) instead of a literal colour; add the colour to the token file if it is new.",
  "lint.off-scale": "Use the nearest value on the scale (or its token); a value off the scale is a one-off.",
  "lint.primitive-token": "Use the semantic token that points at this primitive; primitives belong only in the token files.",
  "lint.component-limit": "Keep one of these per view: demote the others to the secondary form, or split the view.",
  "lint.raw-element": "Use the design-system component instead of the bare HTML element, so its states, sizes and limits apply.",
  "lint.selector-cost": "Give the elements a class or attribute and end the selector with it, or style the container; a list of attribute tests gets the attribute asked first (--fix writes that).",
  "lint.scroll-snap": "This project keeps scroll snapping off by default. Remove the declaration (--fix does), or suppress it with the reason when a user setting turns it on.",
};

function fail(message) {
  const error = new Error(message);
  error.config = true;
  throw error;
}

// Blank out comments, keeping offsets and line numbers.
function stripComments(text, kind) {
  const blank = (m) => m.replace(/[^\n]/g, " ");
  let out = text.replace(/\/\*[\s\S]*?\*\//g, blank).replace(/<!--[\s\S]*?-->/g, blank);
  if (kind !== "css") out = out.replace(/(^|[^:"'`\\])\/\/[^\n]*/g, (m, lead) => lead + blank(m.slice(lead.length)));
  return out;
}

function lineAt(text, index) {
  let line = 1, last = -1;
  for (let i = text.indexOf("\n"); i !== -1 && i < index; i = text.indexOf("\n", i + 1)) { line += 1; last = i; }
  return { line, column: index - last };
}

function resolveScale(spec, presets) {
  if (spec === undefined || spec === null) return null;
  if (Array.isArray(spec)) {
    if (!spec.length || !spec.every((v) => typeof v === "number" && Number.isFinite(v) && v >= 0)) fail("a scale list must hold numbers of 0 or more");
    return [...new Set(spec)].sort((a, b) => a - b);
  }
  if (typeof spec === "string") {
    const preset = presets[spec];
    if (!preset) fail(`unknown scale preset ${spec}; known: ${Object.keys(presets).join(", ")}`);
    const fn = { gridScale, modularScale }[preset.function];
    if (!fn || preset.valuesIn !== "px") fail(`scale preset ${spec} is not a px size scale`);
    return fn(preset.arguments);
  }
  fail("a scale is a preset name or a list of px values");
}

function loadConfig(root, file) {
  const where = file ? path.resolve(file) : path.join(root, "design-lint.json");
  if (!fs.existsSync(where)) fail(`no config at ${where}; write design-lint.json (see the tool's README.md)`);
  let config;
  try { config = JSON.parse(fs.readFileSync(where, "utf8")); } catch (error) { fail(`${where}: ${error.message}`); }
  const presets = JSON.parse(fs.readFileSync(path.join(__dirname, "../../references/scales.json"), "utf8")).presets;
  const known = ["tokens", "scales", "primitive", "components", "ignore", "scrollSnap"];
  for (const key of Object.keys(config)) if (!known.includes(key)) fail(`unknown config key ${key}; known: ${known.join(", ")}`);
  const tokens = (config.tokens || []).map((t) => path.resolve(root, t));
  for (const t of tokens) if (!fs.existsSync(t)) fail(`token file or folder not found: ${t}`);
  const scales = {};
  for (const [name, spec] of Object.entries(config.scales || {})) {
    if (!["spacing", "radius", "fontSize"].includes(name)) fail(`unknown scale ${name}; known: spacing, radius, fontSize`);
    scales[name] = resolveScale(spec, presets);
  }
  let primitive = null;
  if (config.primitive) {
    try { primitive = new RegExp(config.primitive); } catch (error) { fail(`primitive: ${error.message}`); }
  }
  const components = {};
  for (const [name, meta] of Object.entries(config.components || {})) {
    if (!/^[A-Z][\w.]*$/.test(name)) fail(`component ${name} must be a capitalised name`);
    const limits = (meta.limits || []).map((limit) => {
      if (!Number.isInteger(limit.maxPerFile) || limit.maxPerFile < 0) fail(`${name}: limits need a whole maxPerFile`);
      if (limit.where === undefined || limit.where === "") return { where: "", maxPerFile: limit.maxPerFile, match: null };
      // `where` names an attribute and its literal value; any literal spelling of that value matches.
      const parsed = typeof limit.where === "string" && /^\s*([A-Za-z_][\w.:-]*)\s*=\s*(["'])([^"'`]*)\2\s*$/.exec(limit.where);
      if (!parsed) fail(`${name}: a limit's where is an attribute and its value, such as variant="primary"`);
      const [attr, value] = [parsed[1], parsed[3]].map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
      const literal = `(?:"${value}"|'${value}'|\\{\\s*(?:"${value}"|'${value}'|\`${value}\`)\\s*\\}|${value}(?=[\\s/>]))`;
      return { where: limit.where, maxPerFile: limit.maxPerFile, match: new RegExp(`(?<![\\w:.@-])${attr}\\s*=\\s*${literal}`) };
    });
    const replaces = meta.replaces || [];
    if (!Array.isArray(replaces) || !replaces.every((tag) => /^[a-z][a-z0-9-]*$/.test(tag))) fail(`${name}: replaces is a list of lowercase HTML tag names`);
    const home = meta.source ? path.resolve(root, meta.source) : null;
    components[name] = { names: [name, ...(meta.aliases || [])], limits, replaces, home, whenToUse: meta.whenToUse || null, whenNotToUse: meta.whenNotToUse || null, aliases: meta.aliases || [] };
  }
  if (config.scrollSnap !== undefined && !["allow", "off"].includes(config.scrollSnap)) fail("scrollSnap is allow or off");
  const ignore = (config.ignore || []).map((glob) => new RegExp(`^${glob.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*\*/g, "\u0000").replace(/\*/g, "[^/]*").replace(/\u0000/g, ".*")}$`));
  return { where, tokens, scales, primitive, components, ignore, scrollSnap: config.scrollSnap || "allow" };
}

function* walk(dir, root, ignore) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".") && entry.name !== ".storybook") continue;
    const full = path.join(dir, entry.name);
    const rel = path.relative(root, full).split(path.sep).join("/");
    if (ignore.some((re) => re.test(rel))) continue;
    if (entry.isDirectory()) { if (!SKIP_DIRS.has(entry.name)) yield* walk(full, root, ignore); }
    else if (SOURCE.test(entry.name) && !/\.min\./.test(entry.name) && !/\.(test|spec|stories)\./.test(entry.name)) yield full;
  }
}

const pxOf = (raw) => {
  const m = /^(-?\d*\.?\d+)(px|rem)?$/.exec(raw.trim());
  if (!m) return null;
  const n = Number(m[1]) * (m[2] === "rem" ? ROOT_PX : 1);
  return m[2] || n === 0 ? Math.abs(n) : null;
};

function checkValue(kind, value, push) {
  for (const part of value.replace(/var\([^)]*\)/g, " ").split(/[\s,/()*+]+/)) {
    const px = pxOf(part);
    if (px === null || px === 0) continue;
    const result = onScale(px, kind.scale, 0);
    if (!result.on) push(part, `${kind.name} ${part} (${px}px) is not on the ${kind.name} scale; nearest ${result.nearest}px`, result.nearest);
  }
}

// `design-lint-disable-next-line <rule> -- <reason>` (or `-line` on the same line) drops that rule there.
// The reason is required, so a suppression says why the scan is wrong, for example two primary buttons
// in branches that never render together.
function suppressions(raw) {
  const out = new Map();
  const lines = raw.split("\n");
  lines.forEach((line, i) => {
    for (const m of line.matchAll(/design-lint-disable(-next)?-line\s+([\w.,\s-]+?)\s+--\s+\S/g)) {
      const target = m[1] ? i + 2 : i + 1;
      for (const rule of m[2].split(/[\s,]+/).filter(Boolean)) out.set(`${target} ${rule}`, true);
    }
  });
  return out;
}

function lintFile(file, rel, config, findings) {
  const raw = fs.readFileSync(file, "utf8");
  const quiet = suppressions(raw);
  const before = findings.length;
  const kind = /\.(css|scss|less)$/.test(file) ? "css" : "code";
  const text = stripComments(raw, kind);
  // CSS regions get the CSS checks; code text gets the code checks, with the CSS regions blanked out.
  let styles = [], code = kind === "code" ? text : null;
  if (kind === "css") styles = [{ start: 0, body: text }];
  else if (MARKUP.test(file)) {
    const blocks = [...text.matchAll(STYLE_BLOCK)].map((m) => ({ start: m.indices[1][0], body: m[1] }));
    const inBlock = (i) => blocks.some((b) => i >= b.start && i < b.start + b.body.length);
    const attrs = [...text.matchAll(STYLE_ATTR)].filter((m) => !inBlock(m.index)).map((m) => ({ start: m.indices[2][0], body: m[2] }));
    styles = [...blocks, ...attrs];
    for (const { start, body } of styles) code = code.slice(0, start) + body.replace(/[^\n]/g, " ") + code.slice(start + body.length);
  }
  const isToken = config.tokens.some((t) => file === t || file.startsWith(t + path.sep));
  const add = (rule, index, value, message, nearest) => findings.push({ rule, file: rel, ...lineAt(text, index), value, message, ...(nearest !== undefined ? { nearest } : {}), fix: FIX[rule] });
  // An edit is kept off the JSON; `--fix` applies the ones that were not suppressed.
  const editable = (start, edit) => { if (edit) Object.defineProperty(findings.at(-1), "edit", { value: { ...edit, start: start + edit.start, end: start + edit.end } }); };
  for (const { start, body } of styles) {
    for (const hit of selectorCost.check(body)) {
      add("lint.selector-cost", start + hit.index, hit.selector.length > 160 ? `${hit.selector.slice(0, 157)}...` : hit.selector, hit.message);
      editable(start, hit.edit);
    }
    if (config.scrollSnap === "off") for (const hit of selectorCost.snaps(body)) {
      add("lint.scroll-snap", start + hit.index, hit.value, "scroll snapping is on by default here");
      editable(start, hit.edit);
    }
  }
  const kinds = [
    { name: "spacing", test: SPACING, scale: config.scales.spacing },
    { name: "radius", test: RADIUS, scale: config.scales.radius },
    { name: "font size", test: FONT, scale: config.scales.fontSize },
  ].filter((k) => k.scale);

  if (!isToken) {
    // Colours: everything in CSS; in code only inside string literals and template text.
    const regions = [
      ...styles.map((r) => ({ ...r, css: true })),
      ...(code === null ? [] : [...code.matchAll(/(["'`])((?:\\.|(?!\1)[^\\])*)\1/g)].map((m) => ({ start: m.index + 1, body: m[2], css: false }))),
    ];
    for (const { start, body, css } of regions) {
      const declarations = css ? body.replace(/^\s*--[\w-]+\s*:[^;]*;/gm, (m) => m.replace(/[^\n]/g, " ")) : body;
      for (const m of declarations.matchAll(COLOR_FN)) if (!/var\(|\$\{/.test(m[0])) add("lint.raw-color", start + m.index, m[0], `literal colour ${m[0]}`);
      for (const m of declarations.matchAll(HEX)) {
        if (!css && !(body.trim() === m[0] || /(?:\[|:\s*|\s)$/.test(body.slice(0, m.index)) || /^[;\s\]]/.test(body.slice(m.index + m[0].length) || " "))) continue;
        if (css && !/:[^;{}]*$/.test(declarations.slice(0, m.index))) continue;
        add("lint.raw-color", start + m.index, m[0], `literal colour ${m[0]}`);
      }
    }
    if (config.primitive) {
      // A custom property defined from a primitive (`--card-bg: var(--gray-100)`) is a mapping, not a use.
      for (const m of text.matchAll(/var\(\s*(--[\w-]+)/g)) {
        if (!config.primitive.test(m[1])) continue;
        const statement = text.slice(Math.max(text.lastIndexOf(";", m.index), text.lastIndexOf("{", m.index), text.lastIndexOf("\n", m.index - 1) - 200) + 1, m.index);
        if (/(?:^|[\s{;'"])--[\w-]+['"]?\s*:[^;{}]*$/.test(statement)) continue;
        add("lint.primitive-token", m.index, m[1], `primitive token ${m[1]} used outside the token files`);
      }
    }
  }

  if (kinds.length && !isToken) {
    for (const { start, body } of styles) {
      for (const m of body.matchAll(/(?<![\w-])([a-z-]+)\s*:\s*([^;{}]+)/g)) {
        const k = kinds.find((x) => x.test.test(m[1]));
        if (k) checkValue(k, m[2], (part, message, nearest) => add("lint.off-scale", start + m.index, `${m[1]}: ${part}`, message, nearest));
      }
    }
    if (code !== null) {
      for (const m of code.matchAll(/\b([a-z][a-zA-Z]*)\s*:\s*(?:(-?\d*\.?\d+)\b(?![\w%.])|(["'`])([^"'`\n]*)\3)/g)) {
        const k = kinds.find((x) => x.test.test(CAMEL(m[1])));
        if (!k) continue;
        const value = m[2] !== undefined ? `${m[2]}px` : m[4];
        if (m[2] === undefined && !/\d(px|rem)\b/.test(value)) continue;
        checkValue(k, value, (part, message, nearest) => add("lint.off-scale", m.index, `${m[1]}: ${part}`, message, nearest));
      }
    }
    for (const m of text.matchAll(TW)) {
      const name = m[2].startsWith("rounded") ? "radius" : m[2] === "text" ? "font size" : "spacing";
      const k = kinds.find((x) => x.name === name);
      if (!k) continue;
      if (/^(#|rgb|hsl|oklch|color)/.test(m[3])) continue;
      checkValue(k, m[3], (part, message, nearest) => add("lint.off-scale", m.index, m[0], message, nearest));
    }
    if (kind === "code") {
      for (const m of text.matchAll(/(?<![\w-])(?:bg|text|border|fill|stroke|ring|outline|from|via|to|decoration|shadow)-\[(#[0-9a-fA-F]{3,8}|(?:rgb|hsl|oklch)a?\([^\]]*\))\]/g)) {
        if (!findings.some((f) => f.file === rel && f.line === lineAt(text, m.index).line && f.rule === "lint.raw-color")) add("lint.raw-color", m.index, m[0], `literal colour in ${m[0]}`);
      }
    }
  }

  if (kind === "code" || /\.html$/.test(file)) {
    // Raw HTML where a component exists: a lowercase tag in markup, outside the component's own source.
    for (const [name, meta] of Object.entries(config.components)) {
      if (!meta.replaces.length || (meta.home && (file === meta.home || file.startsWith(meta.home + path.sep)))) continue;
      for (const tag of meta.replaces) {
        for (const m of text.matchAll(new RegExp(`<${tag}(?=[\\s>/])`, "g"))) add("lint.raw-element", m.index, `<${tag}>`, `a bare <${tag}> where the design system has ${name}`);
      }
    }
  }

  if (kind === "code") {
    for (const [name, meta] of Object.entries(config.components)) {
      if (!meta.limits.length) continue;
      const tags = [];
      for (const alias of meta.names) {
        const open = new RegExp(`<${alias.replace(/\./g, "\\.")}(?![\\w.])`, "g");
        for (const m of text.matchAll(open)) {
          let depth = 0, quote = null, i = m.index + m[0].length;
          for (; i < text.length; i += 1) {
            const c = text[i];
            if (quote) { if (c === quote && text[i - 1] !== "\\") quote = null; continue; }
            if (c === '"' || c === "'" || c === "`") quote = c;
            else if (c === "{") depth += 1;
            else if (c === "}") depth -= 1;
            else if (c === ">" && depth === 0) break;
          }
          tags.push({ index: m.index, tag: text.slice(m.index, i + 1) });
        }
      }
      tags.sort((a, b) => a.index - b.index);
      for (const limit of meta.limits) {
        const hits = tags.filter((t) => !limit.match || limit.match.test(t.tag));
        for (const extra of hits.slice(limit.maxPerFile)) {
          add("lint.component-limit", extra.index, extra.tag.replace(/\s+/g, " ").slice(0, 120), `${name}${limit.where ? ` with ${limit.where}` : ""} appears ${hits.length} times in this file; at most ${limit.maxPerFile}`);
        }
      }
    }
  }
  if (quiet.size) {
    const kept = findings.splice(before).filter((f) => !quiet.has(`${f.line} ${f.rule}`));
    findings.push(...kept);
  }
}

function applyFixes(file, edits) {
  let raw = fs.readFileSync(file, "utf8");
  for (const { start, end, guard } of [...edits].sort((a, b) => b.start - a.start)) raw = raw.slice(0, start) + (guard ? selectorCost.guard(raw.slice(start, end)) : "") + raw.slice(end);
  fs.writeFileSync(file, raw);
}

function lint({ root, config: configFile, fix = false }) {
  const started = process.hrtime.bigint();
  const rootDir = path.resolve(root);
  if (!fs.existsSync(rootDir)) fail(`root not found: ${rootDir}`);
  const config = loadConfig(rootDir, configFile);
  const findings = [];
  let files = 0, skipped = 0, fixed = 0;
  for (const file of walk(rootDir, rootDir, config.ignore)) {
    if (fs.statSync(file).size > MAX_FILE_BYTES) { skipped += 1; continue; }
    files += 1;
    const rel = path.relative(rootDir, file).split(path.sep).join("/"), from = findings.length;
    lintFile(file, rel, config, findings);
    const edits = fix ? findings.slice(from).filter((f) => f.edit).map((f) => f.edit) : [];
    if (edits.length) {
      applyFixes(file, edits);
      fixed += edits.length;
      findings.length = from;
      lintFile(file, rel, config, findings);
    }
  }
  findings.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.column - b.column || a.rule.localeCompare(b.rule));
  const counts = {};
  for (const f of findings) counts[f.rule] = (counts[f.rule] || 0) + 1;
  return {
    schema: SCHEMA,
    root: rootDir,
    config: path.relative(rootDir, config.where) || config.where,
    status: findings.length ? "failed" : "passed",
    files,
    skippedLarge: skipped,
    ...(fix ? { fixed } : {}),
    ms: Number((process.hrtime.bigint() - started) / 1_000_000n),
    rules: { "lint.raw-color": true, "lint.off-scale": Object.keys(config.scales), "lint.primitive-token": Boolean(config.primitive), "lint.component-limit": Object.keys(config.components).filter((n) => config.components[n].limits.length), "lint.raw-element": Object.keys(config.components).filter((n) => config.components[n].replaces.length), "lint.selector-cost": true, "lint.scroll-snap": config.scrollSnap === "off" },
    counts,
    findings,
  };
}

function explain({ root, config: configFile }, name) {
  const config = loadConfig(path.resolve(root), configFile);
  const hit = Object.entries(config.components).find(([key, meta]) => key === name || meta.aliases.includes(name));
  if (!hit) fail(`no component ${name} in the config; known: ${Object.keys(config.components).join(", ") || "none"}`);
  const [key, meta] = hit;
  return { schema: SCHEMA, component: key, aliases: meta.aliases, replaces: meta.replaces, whenToUse: meta.whenToUse, whenNotToUse: meta.whenNotToUse, limits: meta.limits.map(({ where, maxPerFile }) => ({ where, maxPerFile })) };
}

function parseArgs(argv) {
  const out = { root: "." };
  for (let i = 0; i < argv.length; i += 2) {
    if (argv[i] === "--fix") { out.fix = true; i -= 1; continue; }
    const [k, v] = [argv[i], argv[i + 1]];
    if (v === undefined) fail(`${k} needs a value`);
    if (k === "--root") out.root = v;
    else if (k === "--config") out.config = v;
    else if (k === "--explain") out.explain = v;
    else fail(`unknown option ${k}`);
  }
  return out;
}

if (require.main === module) {
  try {
    const opts = parseArgs(process.argv.slice(2));
    const out = opts.explain ? explain(opts, opts.explain) : lint(opts);
    process.stdout.write(`${JSON.stringify(out, null, 2)}\n`);
    process.exitCode = out.status === "failed" ? 2 : 0;
  } catch (error) {
    process.stderr.write(`design-lint: ${error.message}\n`);
    process.exitCode = 1;
  }
}

module.exports = { lint, explain, loadConfig, stripComments, SCHEMA, FIX };
