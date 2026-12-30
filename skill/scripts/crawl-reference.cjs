#!/usr/bin/env node
"use strict";

// Kernel for `reference features`: reads a reference product's public pages over plain HTTP and hands the
// feature tree to the synchronous CLI as JSON on stdout. It runs no page script, sends no cookies and
// writes nothing. A page it cannot read is listed as unread with the reason.

const { fail, jsonResult } = require("./contract-utils.cjs");
const { detectBlockPage, refuseBlockPage, signalsFromHtml } = require("./block-page-core.cjs");
const { buildTree, cleanUrl, readPage, selectPages, productChildren } = require("./feature-tree-core.cjs");

const SCOPE = "reference features";
const AGENT = "design-pipeline-reference";
const TIMEOUT_MS = 20000;
const MAX_BYTES = 8 * 1024 * 1024;
const PARALLEL = 4;
const MIN_CHARACTERS = 200;

function parseArgs(argv) {
  const result = {};
  for (let index = 0; index < argv.length; index += 2) {
    if (!["--url", "--scope", "--limit"].includes(argv[index]) || !argv[index + 1]) fail(SCOPE, `unknown or empty option ${argv[index]}`);
    result[argv[index]] = argv[index + 1];
  }
  return result;
}

async function download(url, { entry = false } = {}) {
  let response;
  try {
    const initial = new URL(url);
    let current = initial;
    const signal = AbortSignal.timeout(TIMEOUT_MS);
    for (let hop = 0; ; hop += 1) {
      response = await fetch(current, { redirect: "manual", credentials: "omit",
        headers: { "user-agent": AGENT, accept: "text/html,application/xhtml+xml,application/xml;q=0.9,text/plain;q=0.8" }, signal });
      if (![301, 302, 303, 307, 308].includes(response.status)) break;
      const location = response.headers.get("location");
      await response.body?.cancel();
      if (!location || hop >= 4) return { reason: "redirect-limit" };
      const next = new URL(location, current);
      const sameSiteEntry = entry && !initial.port && !next.port && next.protocol === "https:" &&
        next.hostname.replace(/^www\./, "") === initial.hostname.replace(/^www\./, "");
      if (next.username || next.password || !/^https?:$/.test(next.protocol) ||
          (next.origin !== initial.origin && !sameSiteEntry)) return { reason: "redirected-off-site" };
      current = next;
    }
    const chunks = [];
    let size = 0;
    for await (const chunk of response.body || []) {
      size += chunk.length;
      if (size > MAX_BYTES) return { reason: "too-large" };
      chunks.push(chunk);
    }
    return { status: response.status, url: response.url || url, type: response.headers.get("content-type") || "", body: Buffer.concat(chunks).toString("utf8") };
  } catch (error) {
    return { reason: error.name === "TimeoutError" ? "timeout" : "unreachable" };
  }
}

// Disallow and Allow prefixes for every agent; the longest match wins (RFC 9309, with * and $).
function robotsRules(body) {
  const rules = [];
  let applies = false;
  let inAgents = false;
  for (const line of body.split(/\r?\n/)) {
    const [, name, raw] = /^\s*([a-z-]+)\s*:\s*([^#]*)/i.exec(line) || [];
    if (!name) continue;
    const field = name.toLowerCase();
    const value = raw.trim();
    if (field === "user-agent") { applies = (inAgents && applies) || value === "*" || value.toLowerCase() === AGENT; inAgents = true; continue; }
    inAgents = false;
    if (applies && value && (field === "disallow" || field === "allow")) rules.push({ allow: field === "allow", length: value.length, pattern: new RegExp(`^${value.replace(/[*]+/g, "*").replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/[$](?!$)/g, "\\$").replace(/[*]/g, ".*")}`) });
  }
  return (url) => {
    const { pathname } = new URL(url);
    const best = rules.filter((rule) => rule.pattern.test(pathname)).sort((a, b) => b.length - a.length || Number(b.allow) - Number(a.allow))[0];
    return !best || best.allow;
  };
}

async function readSitemap(origin, robots) {
  const listed = /^\s*sitemap\s*:\s*(\S+)/im.exec(robots)?.[1];
  const queue = [listed && cleanUrl(listed, origin) || `${origin}/sitemap.xml`];
  const urls = [];
  for (let read = 0; queue.length && read < 6; read += 1) {
    const at = queue.shift();
    if (new URL(at).origin !== origin) continue;
    const file = await download(at);
    if (file.status !== 200) continue;
    const found = [...file.body.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((match) => match[1].replace(/&amp;/g, "&"));
    (/<sitemapindex/i.test(file.body) ? queue : urls).push(...found);
  }
  return urls;
}

function inspect(file, url, origin) {
  if (file.reason) return { reason: file.reason };
  if (new URL(file.url).origin !== origin) return { reason: "redirected-off-site" };
  const verdict = detectBlockPage({ ...signalsFromHtml(file.body), status: file.status });
  if (verdict.blocked) return { reason: "blocked", verdict };
  if (file.status !== 200) return { reason: `http-${file.status}` };
  if (!/html/i.test(file.type)) return { reason: "not-html" };
  const page = readPage(file.body, cleanUrl(file.url, url));
  return page.characters < MIN_CHARACTERS ? { reason: "needs-browser", page } : { page };
}

(async () => {
  try {
    const options = parseArgs(process.argv.slice(2));
    const requested = cleanUrl(options["--url"], options["--url"]);
    const first = await download(requested, { entry: true });
    if (first.reason) fail(SCOPE, `${requested} could not be read (${first.reason})`, { code: "REFERENCE_UNREACHABLE" });
    const entry = cleanUrl(first.url, requested);
    const { origin } = new URL(entry);
    const home = inspect(first, entry, origin);
    if (home.verdict) refuseBlockPage(SCOPE, entry, home.verdict);
    if (home.reason?.startsWith("http-")) fail(SCOPE, `${entry} answered ${home.reason.slice(5)}`, { code: "REFERENCE_HTTP_STATUS", status: first.status });
    if (home.reason === "not-html" || home.reason === "needs-browser" && !home.page.navigation.length) fail(SCOPE, `${entry} has no readable text without running its scripts. Fix: pass a page of the site that is served as HTML, for example its product or docs page`, { code: "REFERENCE_EMPTY" });
    const robotsFile = await download(`${origin}/robots.txt`);
    const robots = robotsFile.status === 200 ? robotsFile.body : "";
    const allowed = robotsRules(robots);
    if (!allowed(entry)) fail(SCOPE, `${entry} is disallowed by the site's robots.txt`, { code: "REFERENCE_BLOCKED" });
    const scope = options["--scope"] || null;
    const limit = Number(options["--limit"] || 40);
    const sitemap = await readSitemap(origin, robots);
    let selection = selectPages({ entry, navigation: home.page.navigation, sitemap, scope, limit });
    // Only use homepage content as discovery when navigation provided no product
    // entry. Otherwise promotion links can expand the whole editorial sitemap.
    if (!selection.pages.length) selection = selectPages({ entry, navigation: home.page.items.flatMap(item => item.links), sitemap, scope, limit });
    if (scope && !selection.pages.length) fail(SCOPE, `no page of ${origin} is under --scope ${scope}. Fix: pass a path prefix without a leading slash`, { code: "REFERENCE_EMPTY" });
    const unread = [...selection.unread];
    const read = [];
    const known = new Set([entry, ...selection.pages.map(item => item.url), ...selection.unread.map(item => item.url)]);
    // A one-page site, or an entry whose navigation leads nowhere, is its own product page.
    if (!selection.pages.length && !home.reason) read.push(home.page);
    // Read deeper product links found on already-read pages. A child must be under
    // its parent's URL or the parent's overview directory. Sibling marketing links
    // are handled by initial selection and are never a parent relationship.
    let offset = 0;
    while (offset < selection.pages.length) {
      const batch = selection.pages.slice(offset, offset + PARALLEL);
      const outcomes = await Promise.all(batch.map(async item => ({
        item, result: allowed(item.url) ? inspect(await download(item.url), item.url, origin) : { reason: "robots" }
      })));
      for (const [index, { item, result }] of outcomes.entries()) {
        if (result.reason) { unread.push({ url: item.url, reason: result.reason }); continue; }
        read.push({ ...result.page, url: item.url, order: offset + index, discovery: { from: item.from, via: item.via || entry } });
        for (const child of productChildren(result.page, scope)) {
          if (known.has(child.url)) continue;
          known.add(child.url);
          if (selection.pages.length >= limit) unread.push({ url: child.url, reason: "limit", via: item.url });
          else selection.pages.push({ ...child, from: "child-link", via: item.url });
        }
      }
      // Failed reads also consume the page budget and queue position.
      offset += outcomes.length;
    }
    read.sort((a, b) => a.order - b.order);
    if (!read.length) fail(SCOPE, `no product page under ${entry} could be read: ${unread.slice(0, 5).map((item) => `${item.url} (${item.reason})`).join(", ")}`, { code: "REFERENCE_EMPTY", unread });
    const tree = buildTree({ entry, readAt: new Date().toISOString().slice(0, 10), pages: read, selected: selection.pages, unread: unread.sort((a, b) => a.url.localeCompare(b.url)), skipped: selection.skipped });
    process.stdout.write(`${JSON.stringify(jsonResult(true, { status: "read", tree }))}\n`);
  } catch (error) {
    process.stdout.write(`${JSON.stringify(jsonResult(false, {}, error))}\n`);
    process.exitCode = 1;
  }
})();
