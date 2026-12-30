"use strict";

// Selectors that make a small change restyle the whole page, found from the source text.
//   invalidation: `:has()`, `:hover`, `:focus-*` or `:active` before a last part that names nothing
//     (`> *`, `:not(…)`, and after `:has()` a bare tag). Any insert or hover then restyles every such element.
//   ancestor-list: a list of substring tests on one attribute (`:is([data-slot^='a'], [data-slot^='b'])`)
//     before a `*` or bare tag. Every element walks up its ancestors and runs the whole list at each step.
// The second has a rewrite that selects the same elements with the same specificity: ask for the attribute
// first (`:where([data-slot]):is(…)`), so a step without it is dropped after one test.
// Measured cost of both: openspec/changes/lint-selector-cost/design.md.

const STATE = /:(?:hover|focus|focus-within|focus-visible|active)(?![\w-])/;
// Only where a declaration can start, and never the prelude of a nested rule.
const SNAP = /(?<=(?:^|[{};])\s*)scroll-snap-type\s*:(?!\s*none\b)[^;{}]+(?:;|(?=\})|$)/g;
const STRING = /"(?:\\[^]|[^"\\])*"|'(?:\\[^]|[^'\\])*'/g;
const SUBSTRING = /^\[\s*([\w-]+)\s*[\^*$]=[^\]]*\]$/;

function splitTop(text, isBreak) {
  const parts = [""];
  let depth = 0, quote = null;
  for (const c of text) {
    if (quote) { if (c === quote) quote = null; }
    else if (c === '"' || c === "'") quote = c;
    else if (c === "(" || c === "[") depth += 1;
    else if (c === ")" || c === "]") depth -= 1;
    if (depth === 0 && !quote && isBreak(c)) parts.push("");
    else parts[parts.length - 1] += c;
  }
  return parts.map((p) => p.trim()).filter(Boolean);
}
const alternatives = (selector) => splitTop(selector, (c) => c === ",");
const compounds = (selector) => splitTop(selector, (c) => /[\s>+~]/.test(c));

// The functional pseudo-classes of one compound, with where each starts, and what is left without them.
function takeCalls(compound) {
  const calls = [];
  let rest = "";
  for (let i = 0; i < compound.length; i += 1) {
    const m = /^:([\w-]+)\(/.exec(compound.slice(i));
    if (!m) { rest += compound[i]; continue; }
    let depth = 1, end = i + m[0].length;
    for (; end < compound.length && depth > 0; end += 1) {
      if (compound[end] === "(") depth += 1;
      if (compound[end] === ")") depth -= 1;
    }
    calls.push({ name: m[1], inside: compound.slice(i + m[0].length, end - 1), lead: rest });
    i = end - 1;
  }
  return { rest, calls };
}

// What a compound is known by: named (class, id, attribute, pseudo-element), tag, or any (nothing).
function kindOf(compound) {
  const { rest, calls } = takeCalls(compound);
  // There is one root and one body, so they name an element as well as an id does.
  if (/[.#[]|::|:root(?![\w-])|^(?:html|body)(?![\w-])/.test(rest)) return "named";
  let best = /^[a-z]/i.test(rest) ? "tag" : "any";
  for (const { name, inside } of calls) {
    if (name !== "is" && name !== "where") continue;
    const kinds = alternatives(inside).map((one) => kindOf(compounds(one).at(-1) || ""));
    if (kinds.every((k) => k === "named")) return "named";
    if (kinds.every((k) => k !== "any")) best = "tag";
  }
  return best;
}

// The attribute an `:is()` / `:where()` list tests by substring in every one of its two or more alternatives.
function listAttribute({ name, inside }) {
  if (name !== "is" && name !== "where") return null;
  const names = alternatives(inside).map((one) => (SUBSTRING.exec(one) || [])[1]);
  return names.length > 1 && names[0] && names.every((n) => n === names[0]) ? names[0] : null;
}
const guarded = (lead, attribute, calls) => new RegExp(`\\[\\s*${attribute}\\s*[\\]=~|^$*]`).test(lead)
  || calls.some((c) => (c.name === "where" || c.name === "is") && new RegExp(`^\\s*\\[\\s*${attribute}\\s*\\]\\s*$`).test(c.inside));

function hasBareList(compound) {
  const { calls } = takeCalls(compound);
  return calls.some((c, i) => { const a = listAttribute(c); return a !== null && !guarded(c.lead, a, calls.slice(0, i)); });
}

function reasonOf(selector) {
  const parts = compounds(selector);
  // A selector that is one `:is()` / `:where()` holds whole selectors: judge each.
  if (parts.length === 1) {
    const { rest, calls } = takeCalls(parts[0]);
    if (!rest && calls.length === 1 && (calls[0].name === "is" || calls[0].name === "where")) {
      for (const one of alternatives(calls[0].inside)) { const r = reasonOf(one); if (r) return r; }
      return null;
    }
  }
  const subject = parts.at(-1) || "", before = parts.slice(0, -1), kind = kindOf(subject);
  if (before.some((p) => p.includes(":has(")) && kind !== "named") return { shape: "invalidation", message: "after :has() the last part is `*`, :not(…) or a bare tag, so any insert restyles every such element" };
  if (before.some((p) => p.includes(":has(") && kindOf(p) !== "named")) return { shape: "invalidation", message: ":has() hangs on a part with no class, id or attribute, so every level of the page is asked" };
  if (subject.includes(":has(") && kind === "any") return { shape: "invalidation", message: ":has() with nothing before it asks every element about its descendants" };
  if (before.some((p) => STATE.test(p)) && kind === "any") return { shape: "invalidation", message: "after a hover, focus or active state the last part is `*` or :not(…), so every move restyles the whole subtree" };
  if (before.some(hasBareList) && kind !== "named") return { shape: "ancestor-list", message: "a list of substring attribute tests on an ancestor, before `*` or a bare tag, runs at every ancestor of every element" };
  return null;
}

const nest = (parents, own) => (parents.length ? own.flatMap((one) => parents.map((p) => (one.includes("&") ? one.replaceAll("&", p) : `${p} ${one}`))) : own);

// Rule preludes of one CSS region: { start, end, text, selectors } with nesting resolved. Comments are already blank.
function rules(css) {
  const out = [], stack = [];
  let from = 0, quote = null;
  for (let i = 0; i < css.length; i += 1) {
    const c = css[i];
    if (quote) { if (c === "\\") i += 1; else if (c === quote) quote = null; continue; }
    if (c === '"' || c === "'") quote = c;
    else if (c === "{") {
      const raw = css.slice(from, i), start = from + (raw.length - raw.trimStart().length), text = raw.trim();
      const outer = stack.at(-1) || { selectors: [], keyframes: false };
      const at = text.startsWith("@");
      const keyframes = outer.keyframes || /^@(-\w+-)?keyframes/.test(text);
      const selectors = at ? outer.selectors : nest(outer.selectors, alternatives(text.replace(/\s+/g, " ")));
      stack.push({ selectors, keyframes });
      if (!at && !keyframes) out.push({ start, end: start + text.length, text, selectors });
      from = i + 1;
    } else if (c === "}") { stack.pop(); from = i + 1; }
    else if (c === ";") from = i + 1;
  }
  return out;
}

// Put the attribute test in front of every unguarded list. `:where()` keeps the specificity; a type selector stays first.
function guard(text) {
  let out = "";
  for (let i = 0; i < text.length; i += 1) {
    const m = /^:(?:is|where)\(/.exec(text.slice(i));
    if (m) {
      const [call] = takeCalls(text.slice(i)).calls;
      const attribute = listAttribute(call);
      const lead = /[^\s>+~,(]*$/.exec(out)[0];
      if (attribute && !guarded(lead, attribute, []) && !out.endsWith(`:where([${attribute}])`)) out += `:where([${attribute}])`;
    }
    out += text[i];
  }
  return out;
}

function check(css) {
  const found = [];
  for (const rule of rules(css)) {
    let hit = null, selector = null;
    for (const one of rule.selectors) { hit = reasonOf(one); if (hit) { selector = one; break; } }
    if (!hit) continue;
    const rewritten = hit.shape === "ancestor-list" ? guard(rule.text) : rule.text;
    found.push({ index: rule.start, selector, ...hit, ...(rewritten !== rule.text ? { edit: { start: rule.start, end: rule.end, guard: true } } : {}) });
  }
  return found;
}

// The declaration goes with its line when it has the line to itself.
const snaps = (css) => [...css.replace(STRING, (text) => " ".repeat(text.length)).matchAll(SNAP)].map((m) => {
  const end = m.index + m[0].length, lead = /\n[ \t]*$/.exec(css.slice(0, m.index));
  return { index: m.index, value: m[0].trim(), edit: { start: lead && /^[ \t]*\r?(?:\n|$)/.test(css.slice(end)) ? lead.index : m.index, end } };
});

module.exports = { check, snaps, guard, reasonOf };
