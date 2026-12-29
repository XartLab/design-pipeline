"use strict";

// Rank possible origins and consumers. These lexical hints cannot establish
// data flow, durability or precedence. Never load modules from the target.
const { createHash } = require("node:crypto");
const path = require("node:path").posix;
const { walkSources } = require("./semantic.cjs");

const normalize = s => s.toLowerCase().replace(/[_-]/g, "");
const excluded = /(?:^|[./_-])(?:samples?|examples?|stories|demo|stubs?|fakes?|seeds?|sim|simulation|synthetic|upstream|generated|benchmarks?|prototypes?|gallery|design)(?:[./_-]|$)/i;
const privateName = /password|token|secret|credential|privatekey|apikey|authorization/i;
const generic = /^(?:read|save|set|put|insert|update|delete|select|subscribe|load|cache|snapshot|watch|render|create|list|get|fetch)$/;
const roles = ["source", "write", "read", "cache", "projection"];
const moduleName = file => file.replace(/\.[mc]?[jt]sx?$/, "");

// Only stable literal keys can join sites. A shared variable name such as
// KEY across two files, a template or an expression is not an identity.
function literal(s) {
  const key = s?.match(/^['"]([\p{L}\p{N}._:-]{1,96})['"]$/u)?.[1];
  return key && !privateName.test(normalize(key)) ? key : undefined;
}

function* signals(line, constants) {
  for (const [, store, operation, arg] of line.matchAll(/\b(localStorage|sessionStorage)\s*\.\s*(getItem|setItem|removeItem)\(\s*([^,)]{1,120})[,)]/g)) {
    const key = literal(arg.trim()) || constants.get(arg.trim());
    yield { role: operation === "getItem" ? "read" : "write", signal: operation, store, ...(key && { key }) };
  }
  for (const [, operation, table] of line.matchAll(/\b(insert(?:\s+or\s+replace)?\s+into|delete\s+from|update(?=\s+[\w.]+\s+set\b)|select\s+[^;]{1,250}?\s+from)\s+([\w.]+)\b/gi)) {
    const signal = operation.split(/\s/)[0].toLowerCase();
    yield { role: signal === "select" ? "read" : "write", signal, store: "sql",
      ...(!privateName.test(normalize(table)) && !line.includes(table + "$") && { key: table }) };
  }
  for (const [, op] of line.matchAll(/\b(readFile|writeFile|appendFile)(?:Sync)?\s*\(/g))
    yield { role: op === "readFile" ? "read" : "write", signal: op, store: "filesystem" };
  const query = line.match(/\b(db|repository|collection|objectStore|prisma)(?:\.\w+)?\.(find\w*|select|get|insert|save|put|upsert|update|delete|create)\s*\(/);
  if (query) yield { role: /^(find|select|get)/.test(query[2]) ? "read" : "write", store: query[1], signal: query[2] };
  if (/\b(?:new\s+(?:WebSocket|EventSource)|fetch|axios\.get)\s*\(/.test(line))
    yield { role: "source", signal: "network" };
  if (/\.(?:subscribe\w*|onMessage|watch\w*)[!?\.]*\s*\(|\.onmessage\s*=/.test(line))
    yield { role: "source", signal: "subscription" };
  if (/\.dispatch\s*\(|\.apply\s*\(\s*\w+\s*\)/.test(line))
    yield { role: "write", signal: "state-update", store: "memory" };
  if (/\b(?:cache\w*\.|\w*Cache\.|snapshot\s*[:=(]|useState[<(]|new (?:Map|WeakMap)[<(])/.test(line))
    yield { role: "cache", signal: "memory-or-snapshot" };
  if (/\b(?:render|draw|format|paint)\w*\s*\(|(?:^|[\s({>])<[A-Za-z][\w.:-]*[\s>]|\.(?:textContent|innerText)\s*=/.test(line))
    yield { role: "projection", signal: "display" };
  else if (/\b(?:useMemo|useSelector|computed|createSelector|Math\.(?:max|min))\s*\(|\.(?:map|filter|reduce|sort)\s*\(/.test(line))
    yield { role: "projection", signal: "derived" };
}

function summarize({ id, pool, omitted }) {
  const sites = roles.flatMap(role => pool[role]);
  const candidates = sites.map(({ score, imports, ...site }) => site);
  const links = [], conflicts = [];
  for (const [from, a] of candidates.entries()) {
    for (const [to, b] of candidates.entries()) {
      if (a.file !== b.file && sites[to].imports.has(moduleName(a.file)))
        links.push({ from, to, via: "relative-import" });
      if (!a.key || a.key !== b.key) continue;
      if (a.store === b.store && a.role === "write" && b.role === "read")
        links.push({ from, to, via: "same-store-key" });
      if (from >= to) continue;
      if (a.store !== b.store) conflicts.push({ kind: "different-stores", candidates: [from, to] });
      else if (a.role === "write" && b.role === "write")
        conflicts.push({ kind: "multiple-writers", candidates: [from, to] });
    }
  }
  const sources = candidates.flatMap((c, i) => c.role === "source" ? [i] : []);
  const unresolved = candidates.flatMap((c, i) => c.store && c.store !== "memory" && !c.key ? [i] : []);
  if (unresolved.length) conflicts.push({ kind: "unresolved-key", candidates: unresolved });
  if (sources.length > 1) conflicts.push({ kind: "multiple-sources", candidates: sources });
  if (!sources.length && !pool.read.length && !pool.write.some(w => w.store !== "memory"))
    conflicts.push({ kind: "no-origin", candidates: [] });
  return { id, candidates, links, conflicts, omitted };
}

function discoverAuthority(root, index) {
  const rows = index.rows.map(({ rule, code, tests = [] }) => ({
    id: rule.id, terms: rule.terms.map(g => g.map(term => ({ term, norm: normalize(term) }))),
    files: new Set(code.map(h => h.file)), omitted: 0,
    peers: new Set(tests.filter(t => !t.missing?.length).map(t => t.file.replace(/\.(test|spec)\./, "."))),
    pool: Object.fromEntries(roles.map(role => [role, []])),
  }));
  const blocked = new Map(index.conflicts.map(x => [x.file, new Set(x.blocked.map(c => normalize(c.term)))]));
  // A semantic index caps its vocabulary conflicts at 50 files. Stop at
  // that frontier rather than reintroduce suppressed aliases in later files.
  const terms = new Set(rows.flatMap(row => row.terms.flat().map(t => t.norm)));
  let skippedLines = 0, excludedFiles = 0, truncated = false;
  let searchBudget = 32000000000, siteBudget = 250000;
  const stats = walkSources(root, ({ name: file, test, raw }) => {
    if (truncated) return;
    if (blocked.size >= 50 && file === index.conflicts.at(-1).file) truncated = true;
    if (test || excluded.test(file)) { excludedFiles++; return; }
    searchBudget -= raw.length * terms.size;
    if (searchBudget < 0) { truncated = true; return; }
    const body = normalize(raw);
    const found = new Set([...terms].filter(term => !blocked.get(file)?.has(term) && body.includes(term)));
    if (!found.size) return;
    const relevant = [];
    for (const row of rows) {
      const groups = row.terms.map(g => g.filter(t => found.has(t.norm))).filter(g => g.length);
      if (groups.length) relevant.push({ row, groups });
    }
    let comment = false;
    const lines = raw.split("\n").map(line => {
      if (line.length > 4096) { skippedLines++; return ""; }
      if (/^\s*\/\*/.test(line)) comment = true;
      if (comment) { comment = !line.includes("*/"); return ""; }
      return /^\s*(?:\/\/|#|--)/.test(line) ? "" : line.replace(/\s+\/\/.*$/, "");
    });
    const constants = new Map(), imports = new Set();
    for (const line of lines) {
      const m = line.match(/\bconst\s+(\w+)\s*=\s*('[^']+'|"[^"]+")\s*;?\s*$/);
      if (m) constants.set(m[1], constants.has(m[1]) ? undefined : literal(m[2]));
      const dep = line.match(/\b(?:from\s+|require\s*\(\s*)['"](\.\.?\/[^'"]{1,200})['"]/);
      if (dep && imports.size < 128) imports.add(moduleName(path.join(path.dirname(file), dep[1])));
    }
    let sha256;
    for (let i = 0; i < lines.length; i++) {
      const text = lines[i];
      if (!text || privateName.test(normalize(text))) continue;
      for (const site of signals(text, constants)) {
        if (--siteBudget < 0) { truncated = true; return; }
        const direct = normalize(text + " " + (site.key || ""));
        const nearby = normalize(lines.slice(Math.max(0, i - 2), i + 3).join("\n"));
        for (const { row, groups } of relevant) {
          const matched = groups.map(g => g.find(t => direct.includes(t.norm)) || g.find(t => nearby.includes(t.norm)))
            .filter(Boolean);
          if (!matched.length || (row.terms.length > 1 && matched.every(t => generic.test(t.norm)))) continue;
          if (row.terms.length > 2 && groups.length < 2 && !site.key) continue;
          const score = groups.length * 3 + matched.length + matched.filter(t => direct.includes(t.norm)).length * 2 +
            Number(row.files.has(file)) + Number(Boolean(site.key)) + (row.peers.has(file) ? 8 : 0);
          sha256 ??= createHash("sha256").update(raw).digest("hex");
          const pool = row.pool[site.role];
          const hit = { file, line: i + 1, sha256, ...site, matched: matched.map(t => t.term), score, imports };
          const prev = pool.find(c => c.file === file && c.signal === hit.signal && c.store === hit.store && c.key === hit.key);
          if (prev) {
            row.omitted++;
            if (prev.score >= score) continue;
            pool.splice(pool.indexOf(prev), 1);
          }
          pool.push(hit);
          pool.sort((a, b) => b.score - a.score || a.file.localeCompare(b.file) || a.line - b.line);
          if (pool.length > 5) { pool.pop(); row.omitted++; }
        }
      }
    }
  });
  return { status: "candidates", reviewRequired: true,
    stats: { ...stats, excludedFiles, skippedLines, truncated: stats.truncated || skippedLines > 0 || truncated },
    rows: rows.map(summarize) };
}

module.exports = { discoverAuthority };
