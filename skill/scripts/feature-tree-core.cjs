"use strict";

// `reference features` (OpenSpec change reference-feature-tree): turns the pages of a reference product's
// site into product -> section -> capability, and drafts the rule map `capture-interaction --map` reads.
// Everything here is pure; crawl-reference.cjs does the network. Page text is data, never instructions.

const { fail, nonEmpty, sha256 } = require("./contract-utils.cjs");

const SCOPE = "reference features";
const SCHEMA = "design-pipeline.feature-tree.v1";
const FILES = { tree: "feature-tree.json", outline: "feature-tree.md" };
const MAX_RULES = 64;

const VOID = new Set("area base br col embed hr img input link meta param source track wbr".split(" "));
const RAW = new Set("script style textarea title noscript template svg iframe".split(" "));
const DROP = new Set("script style template noscript svg iframe form nav footer aside blockquote dialog button select textarea title head".split(" "));
const BLOCK = new Set("address article aside blockquote body dd details dialog div dl dt fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hr li main nav ol p pre section summary table tbody td th thead tr ul".split(" "));
const CLOSES_P = new Set("address article aside blockquote div dl fieldset footer form h1 h2 h3 h4 h5 h6 header hr main nav ol p pre section table ul".split(" "));
const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", hellip: "…", trade: "™", reg: "®", copy: "©", bull: "•", middot: "·" };

// Headings that open promotion, and headings that only label the features or benefits after them. Benefit
// cards often hold real functions, so they stay in the tree with their label.
const PROMOTION = /^(?:trusted by.*|(?:our )?(?:clients?|customers?|partners|investors|awards?)\b.*|(?:client|customer) .*|testimonials?|case stud(?:y|ies).*|success stories|frequently asked questions|faqs?|.*latest (?:insights|news|posts).*|(?:related|recommended|other|more|explore)\b.*\b(?:products?|solutions?|articles?|resources|posts)|(?:request|book|schedule|get|see|watch)\b.*\bdemo|contact(?: us| sales)?|get (?:started|in touch).*|ready to .*|subscribe.*|newsletter.*|客户.*|合作伙伴|常见问题|最新(?:资讯|动态)|联系我们|相关产品|申请(?:演示|试用))$/i;
const LABEL = /^(?:(?:(?:key|main|the) )?(?:benefits|highlights)|(?:key |main |core |other |all |product |additional |more )?(?:features|capabilities|functionality)|use cases|what you can do|how it works|(?:核心|主要|产品|其他)?功能(?:特性|介绍)?|产品能力|使用场景|优势|亮点)$/i;
// A whole block that only sends the reader somewhere.
const ACTION = /^(?:(?:learn|read|see|explore|discover|view|find out|watch|try|start|sign up|download|talk to|get)\b.{0,60}|(?:了解|查看|立即|免费).{0,20})$/i;
// First path segments that hold company, editorial or account pages.
const NOT_PRODUCT = /^(?:about.*|blog.*|insights?|news.*|press.*|media|careers?|jobs|working|work-with-us|join.*|open-roles|internships?|culture|company|team|legal|privacy.*|terms.*|cookies?.*|contact.*|login|log-in|sign-?in|sign-?up|register|account|clients?|customers?|partners?|events?|webinars?|resources?|research|reports?|podcasts?|case-stud.*|stories|support|help|status|security|trust|investors?|request-.*|book-.*|demo|pricing|download.*|search|tags?|category|author|index|home|homepage|docs|documentation|community|changelog|releases|auth|get|now)$/i;

const decode = (value) => value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name) => {
  if (name[0] !== "#") return ENTITIES[name.toLowerCase()] ?? whole;
  const code = /^#x/i.test(name) ? parseInt(name.slice(2), 16) : Number(name.slice(1));
  return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
});
const squash = (value) => value.replace(/[\u200b-\u200d\ufeff]/g, "").replace(/\s+/g, " ").trim();
const keyOf = (value) => squash(value).toLowerCase();

function parseHtml(html) {
  const root = { tag: "#root", attrs: {}, children: [], parent: null };
  let at = root;
  const text = (value) => { if (value) at.children.push({ text: decode(value), parent: at }); };
  const source = String(html);
  const tagPattern = /<!--[\s\S]*?(?:-->|$)|<![^>]*>|<\?[^>]*>|<(\/?)([a-z][^\s/>]*)((?:"[^"]*"|'[^']*'|[^"'>])*)>/gi;
  let last = 0;
  for (let match = tagPattern.exec(source); match; match = tagPattern.exec(source)) {
    text(source.slice(last, match.index));
    last = tagPattern.lastIndex;
    if (!match[2]) continue;
    const tag = match[2].toLowerCase();
    if (match[1]) {
      let open = at;
      while (open && open.tag !== tag) open = open.parent;
      if (open && open !== root) at = open.parent;
      continue;
    }
    if (CLOSES_P.has(tag) && at.tag === "p") at = at.parent;
    if (tag === "li" && at.tag === "li") at = at.parent;
    const attrs = {};
    for (const [, name, a, b, c] of match[3].matchAll(/([^\s=/"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) attrs[name.toLowerCase()] ??= decode(a ?? b ?? c ?? "");
    const node = { tag, attrs, children: [], parent: at };
    at.children.push(node);
    if (VOID.has(tag) || match[3].endsWith("/") && RAW.has(tag)) continue;
    if (RAW.has(tag)) {
      const close = new RegExp(`</${tag}\\s*>`, "gi");
      close.lastIndex = last;
      const end = close.exec(source);
      const stop = end ? end.index : source.length;
      if (tag === "title") node.children.push({ text: decode(source.slice(last, stop)), parent: node });
      last = tagPattern.lastIndex = end ? close.lastIndex : source.length;
      continue;
    }
    at = node;
  }
  text(source.slice(last));
  return root;
}

function find(node, test) {
  if (node.tag && test(node)) return node;
  for (const child of node.children || []) { const hit = find(child, test); if (hit) return hit; }
  return null;
}
function each(node, visit) { visit(node); for (const child of node.children || []) each(child, visit); }
const textOf = (node) => squash(rawText(node));
function rawText(node) {
  if (node.text !== undefined) return node.text;
  if (RAW.has(node.tag) && node.tag !== "title") return "";
  const inner = node.children.map(rawText).join("");
  return BLOCK.has(node.tag) || node.tag === "br" ? ` ${inner} ` : inner;
}
const level = (node) => /^h[1-6]$/.test(node.tag || "") ? Number(node.tag[1]) : 0;
const hidden = (node) => Object.hasOwn(node.attrs, "hidden") || node.attrs["aria-hidden"] === "true" || /(?:^|\s)(?:navigation|contentinfo|search|dialog|banner)(?:\s|$)/.test(node.attrs.role || "");

function cleanUrl(href, base) {
  let url;
  try { url = new URL(href, base); } catch { return null; }
  if (!/^https?:$/.test(url.protocol) || url.username || url.password) return null;
  url.hash = "";
  url.search = "";
  url.pathname = url.pathname.replace(/\/+$/, "") || "/";
  return url.href;
}

// A page as an ordered list of headings, text blocks and links inside its main content.
function readPage(html, url) {
  const root = parseHtml(html);
  const titleNode = find(root, (node) => node.tag === "title");
  const main = find(root, (node) => node.tag === "main" || node.attrs?.role === "main");
  const body = main || find(root, (node) => node.tag === "body") || root;
  const items = [];
  const section = (node) => { let at = node; while (at && at !== body && at.tag !== "section" && at.tag !== "article") at = at.parent; return at === body ? null : at; };
  const block = (node) => node.children?.some((child) => child.tag && (BLOCK.has(child.tag) || block(child)));
  const links = (node) => { const found = []; each(node, (child) => { if (child.tag === "a" && child.attrs.href) found.push({ url: cleanUrl(child.attrs.href, url), text: textOf(child) }); }); return found.filter((link) => link.url && link.text); };
  (function walk(node) {
    if (node.text !== undefined) {
      const text = squash(node.text);
      if (text) items.push({ type: "text", text, links: [], section: section(node.parent) });
      return;
    }
    if (node !== body && (DROP.has(node.tag) || hidden(node) || !main && node.tag === "header")) return;
    if (level(node)) {
      const text = textOf(node);
      if (text) items.push({ type: "heading", level: level(node), text, links: links(node), section: section(node) });
      return;
    }
    if (node !== body && node.tag !== "#root" && !block(node)) {
      const text = textOf(node);
      if (text) items.push({ type: "text", text, links: links(node), section: section(node) });
      return;
    }
    node.children.forEach(walk);
  })(body);
  const navigation = [];
  each(root, (node) => {
    if (node.tag !== "a" || !node.attrs.href) return;
    let at = node;
    while (at && !["nav", "header", "main", "footer"].includes(at.tag) && at.attrs?.role !== "navigation") at = at.parent;
    if (at && at.tag !== "main" && at.tag !== "footer") navigation.push({ url: cleanUrl(node.attrs.href, url), text: textOf(node) });
  });
  return { url, title: titleNode ? textOf(titleNode) : "", items, navigation: navigation.filter((link) => link.url), characters: items.reduce((sum, item) => sum + item.text.length, 0) };
}

const segments = (url) => new URL(url).pathname.split("/").filter(Boolean);
const segmentTitle = (url) => (segments(url).at(-1) || new URL(url).hostname).replace(/[-_]+/g, " ");
const slug = (value) => squash(value).toLowerCase().replace(/&/g, " and ").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "item";

// Product pages: what the entry's navigation names, plus sitemap siblings of those pages. Everything
// left out is reported with its reason, so "not read" is never mistaken for "does not exist".
function selectPages({ entry, navigation, sitemap = [], scope = null, limit = 40 }) {
  const { origin } = new URL(entry);
  const skipped = [];
  const chosen = new Map();
  const prefix = scope ? `/${scope.replace(/^\/+|\/+$/g, "")}` : null;
  const inScope = (url) => { const { pathname } = new URL(url); return !prefix || pathname === prefix || pathname.startsWith(`${prefix}/`); };
  const consider = (url, title, from) => {
    if (!url || url === entry || new URL(url).origin !== origin || chosen.has(url)) return;
    const first = segments(url)[0];
    if (!first || /\.(?:pdf|png|jpe?g|svg|zip|xml|json|mp4)$/i.test(url)) return;
    if (!inScope(url) || !prefix && NOT_PRODUCT.test(first)) { if (from === "navigation") skipped.push({ url, reason: prefix ? "out-of-scope" : "not-a-product-path" }); return; }
    chosen.set(url, { url, title: title || null, from });
  };
  for (const link of navigation) consider(link.url, link.text, "navigation");
  const folders = new Set([...chosen.keys()].filter((url) => segments(url).length > 1).map((url) => segments(url)[0]));
  for (const url of sitemap.map((item) => cleanUrl(item, entry))) if (url && (prefix || folders.has(segments(url)[0]))) consider(url, null, "sitemap");
  const pages = [...chosen.values()];
  return {
    pages: pages.slice(0, limit),
    skipped: [...new Map(skipped.map((item) => [item.url, item])).values()],
    unread: pages.slice(limit).map(({ url }) => ({ url, reason: "limit" })),
  };
}

// A page can expose new subpages that the homepage and sitemap never listed.
function productChildren(page, scope) {
  const at = new URL(page.url);
  const prefix = at.pathname.replace(/\/(?:overview|all)$/, "").replace(/\/$/, "");
  if (!prefix) return [];
  const scoped = scope ? "/" + scope.replace(/^\/+|\/+$/g, "") : null;
  const links = new Map();
  for (const link of [...page.navigation, ...page.items.flatMap(item => item.links)]) {
    const url = link.url && new URL(link.url);
    if (!url || url.origin !== at.origin || !url.pathname.startsWith(prefix + "/") || url.href === page.url ||
        (scoped && url.pathname !== scoped && !url.pathname.startsWith(scoped + "/"))) continue;
    const rest = url.pathname.slice(prefix.length + 1);
    if (rest.split("/").some(part => NOT_PRODUCT.test(part)) || /\.(?:pdf|png|jpe?g|svg|zip|xml|json|mp4)$/i.test(url.pathname)) continue;
    links.set(url.href, { url: url.href, title: ACTION.test(link.text) ? null : link.text || null });
  }
  return [...links.values()];
}

const wordy = (text) => text.split(/\s+/).length >= 4 || (text.match(/[\u3400-\u9fff]/g) || []).length >= 8;

function buildTree({ entry, readAt, pages, selected, unread = [], skipped = [] }) {
  const meta = new Map(selected.map((item) => [item.url, item]));
  const urls = new Set(pages.map((page) => page.url));
  // The same text, or the same link in the same words, on several pages is site furniture:
  // recommendation rails link every product to every other one and say nothing about how they connect.
  const repeated = pages.length <= 3 ? 2 : 3;
  const seen = new Map();
  const linkKey = (item, link) => `link ${link.url} ${keyOf(item.text)}`;
  for (const page of pages) {
    const keys = new Set();
    for (const item of page.items) {
      keys.add(`${item.type} ${keyOf(item.text)}`);
      for (const link of item.links) keys.add(linkKey(item, link));
    }
    for (const key of keys) seen.set(key, (seen.get(key) || 0) + 1);
  }
  const common = (key) => (seen.get(key) || 0) >= repeated;
  const ignored = { repeatedText: 0, repeatedLinks: 0, promotion: 0, footnotes: 0, emptySections: 0 };
  const ids = new Set();
  const unique = (base) => { let id = base; for (let n = 2; ids.has(id); n += 1) id = `${base}-${n}`; ids.add(id); return id; };
  const links = [];
  const products = pages.map((page) => {
    const menuTitle = meta.get(page.url)?.title;
    const title = menuTitle && menuTitle.length <= 60 ? menuTitle : squash(page.title.split(/\s[|–—-]\s|\|/)[0]) || segmentTitle(page.url);
    const id = unique(segments(page.url).map(slug).join("/") || "home");
    const product = { id, kind: "product", title, url: page.url, parent: null, discovery: page.discovery || { from: meta.get(page.url)?.from || "entry", via: meta.get(page.url)?.via || entry }, index: false, summary: [], sections: [], sha256: sha256(page.items.map((item) => item.text).join("\n")) };
    const targets = new Set(page.items.flatMap((item) => item.links.filter((link) => link.url !== page.url && urls.has(link.url) && !common(linkKey(item, link))).map((link) => link.url)));
    if (targets.size >= 3 && targets.size >= (urls.size - 1) / 2) { product.index = true; return product; }
    const firstTitle = page.items.findIndex((item) => item.type === "heading" && item.level === 1);
    const named = [];
    let current = null;
    // The label in force. It covers deeper headings, or same-level siblings when none is deeper, and ends
    // with its <section>, at a shallower heading or at the next label.
    let label = null;
    page.items.forEach((item, index) => {
      if (label?.section && item.section !== label.section) { label = null; current = null; }
      if (item.type === "heading") {
        if (index <= firstTitle) return;
        const kind = PROMOTION.test(item.text) ? "promotion" : LABEL.test(item.text) ? "label" : null;
        if (label && (item.level < label.level || item.level === label.level && label.nested)) label = null;
        if (kind) {
          if (label?.kind === "promotion" && kind === "label" && item.level > label.level) return;
          label = { kind, text: item.text, level: item.level, section: item.section, nested: false, fresh: true };
          current = null;
          if (kind === "promotion") ignored.promotion += 1;
          return;
        }
        if (label) { if (label.fresh) label.nested = item.level > label.level; label.fresh = false; }
        if (label?.kind === "promotion") { ignored.promotion += 1; return; }
        const above = [...product.sections].reverse().find((section) => section.level < item.level);
        current = { id: null, kind: "section", title: item.text.replace(/\s*[*†]+$/, ""), level: item.level, under: above?.title || null, group: label?.text || null, url: page.url, capabilities: [], above, named: [] };
        product.sections.push(current);
      } else {
        if (label?.fresh) { label.nested = true; label.fresh = false; }
        for (const link of item.links) if (common(linkKey(item, link))) ignored.repeatedLinks += 1;
        if (label?.kind === "promotion") { ignored.promotion += 1; return; }
        if (!wordy(item.text) || ACTION.test(item.text)) return;
        if (/^[*†]/.test(item.text)) { ignored.footnotes += 1; return; }
        if (common(`text ${keyOf(item.text)}`)) { ignored.repeatedText += 1; return; }
        const capability = { text: item.text.slice(0, 2000), links: item.links.filter((link) => link.url !== page.url && urls.has(link.url) && !common(linkKey(item, link)) && keyOf(link.text) !== keyOf(item.text)) };
        (current ? current.capabilities : product.summary).push(capability);
      }
    });
    // A heading with nothing under it is often a function named in a list, so its name moves up to the
    // section (or page) above it. Deepest first: a section that only names functions keeps them.
    const titles = new Set(product.sections.filter((section) => section.capabilities.length).map((section) => keyOf(section.title)));
    for (const section of [...product.sections].reverse()) {
      if (section.named.length) section.capabilities.push(...section.named.reverse());
      if (section.capabilities.length || product.sections.some((item) => item.above === section && item.capabilities.length)) continue;
      const name = keyOf(section.title);
      if (titles.has(name) || common(`heading ${name}`) || ACTION.test(section.title)) { ignored.emptySections += 1; continue; }
      titles.add(name);
      (section.above ? section.above.named : named).push({ text: section.title, links: [] });
    }
    product.summary.push(...named.reverse());
    product.sections = product.sections.filter((section) => section.capabilities.length);
    const finish = (owner, list) => list.map(({ text, links: found }, index) => {
      const capability = { id: unique(`${owner.id}/${index + 1}`), kind: "capability", text, sha256: sha256(text) };
      for (const link of found) links.push({ from: capability.id, toUrl: link.url, via: "link", quote: text });
      return capability;
    });
    product.summary = finish(product, product.summary);
    for (const section of product.sections) section.id = unique(`${id}/${slug(section.title)}`);
    for (const section of product.sections) {
      let ancestor = section.above;
      while (ancestor && !product.sections.includes(ancestor)) ancestor = ancestor.above;
      section.parent = ancestor?.id || product.id;
      section.capabilities = finish(section, section.capabilities);
      section.sha256 = sha256([section.title, ...section.capabilities.map((item) => item.text)].join("\n"));
      delete section.level;
      delete section.above;
      delete section.named;
    }
    return product;
  });
  const byUrl = new Map(products.map((product) => [product.url, product]));
  for (const product of products) {
    const parts = segments(product.url);
    for (let length = parts.length - 1; length > 0 && !product.parent; length -= 1) {
      const base = `${new URL(product.url).origin}/${parts.slice(0, length).join("/")}`;
      const parent = byUrl.get(base) || byUrl.get(`${base}/overview`) || byUrl.get(`${base}/all`);
      if (parent && parent !== product) product.parent = parent.id;
    }
  }
  // A page that was served but gave nothing is unknown too.
  const empty = products.filter((product) => !product.index && !product.summary.length && !product.sections.length && !products.some((item) => item.parent === product.id)).map(({ url }) => ({ url, reason: "no-capability-found" }));
  // A sentence that names another product, or a section by a title long enough not to be a common phrase.
  const names = products.flatMap((product) => [product, ...product.sections].map((node) => ({ node, product, name: keyOf(node.title) })))
    .filter(({ node, name }) => name.split(" ").length >= (node.kind === "product" ? 2 : 3) && name.length >= 8 && name.length <= 60 || /^[\u3400-\u9fff]{4,}$/.test(name));
  for (const product of products) {
    for (const capability of [...product.summary, ...product.sections.flatMap((section) => section.capabilities)]) {
      const sentence = ` ${keyOf(capability.text).replace(/[^\p{L}\p{N}&]+/gu, " ")} `;
      for (const { node, product: owner, name } of names) {
        const phrase = name.replace(/[^\p{L}\p{N}&]+/gu, " ").trim();
        const hit = /[\u3400-\u9fff]/.test(phrase) ? sentence.includes(phrase) : sentence.includes(` ${phrase} `);
        if (owner !== product && !owner.index && hit) links.push({ from: capability.id, to: node.id, toUrl: owner.url, via: "mention", quote: capability.text });
      }
    }
  }
  const relations = new Map();
  for (const link of links) {
    const to = link.to || byUrl.get(link.toUrl).id;
    const key = `${link.from} ${to}`;
    // "documented" is the only level this command may write. Wiring and a passing script are found elsewhere.
    if (!relations.has(key)) relations.set(key, { from: link.from, to, level: "documented", via: link.via, quote: link.quote, sha256: sha256(link.quote) });
  }
  return { schema: SCHEMA, entry, readAt, products, relations: [...relations.values()], unread: [...unread, ...empty], skipped, ignored, reviewRequired: true };
}

function counts(tree) {
  const sections = tree.products.flatMap((product) => product.sections);
  return { products: tree.products.length, sections: sections.length, capabilities: tree.products.reduce((sum, product) => sum + product.summary.length, 0) + sections.reduce((sum, section) => sum + section.capabilities.length, 0), relations: tree.relations.length, unread: tree.unread.length, skipped: tree.skipped.length };
}

const oneLine = (text, max = 160) => { const value = squash(text).replace(/([\\`*_[\]<>])/g, "\\$1"); return value.length > max ? `${value.slice(0, max - 1)}…` : value; };

function renderOutline(tree) {
  const lines = [`# Feature tree: ${tree.entry}`, "", `Read ${tree.readAt}. Relations are what the site says; none has been checked in a product.`, ""];
  const depth = (product) => { let n = 0; for (let at = product; at?.parent && n < 8; n += 1) at = tree.products.find((item) => item.id === at.parent); return n; };
  const relationsOf = (id) => tree.relations.filter((relation) => relation.from === id);
  const visit = (product) => {
    const pad = "  ".repeat(depth(product));
    lines.push(`${pad}- **${oneLine(product.title)}** \`${product.id}\` [page](${product.url})${product.index ? " (index page, not split)" : ""}`);
    const capability = (item, indent) => { lines.push(`${indent}- ${oneLine(item.text)} \`${item.id}\``); for (const relation of relationsOf(item.id)) lines.push(`${indent}  - → \`${relation.to}\` (${relation.via})`); };
    for (const item of product.summary) capability(item, `${pad}  `);
    const visitSection = (section, indent) => {
      lines.push(`${indent}- ${oneLine(section.title)}${section.group ? ` (${oneLine(section.group)})` : ""} \`${section.id}\``);
      for (const item of section.capabilities) capability(item, `${indent}  `);
      for (const child of product.sections.filter(item => item.parent === section.id)) visitSection(child, indent + "  ");
    };
    for (const section of product.sections.filter(item => !item.parent || item.parent === product.id)) visitSection(section, pad + "  ");
    tree.products.filter((item) => item.parent === product.id).forEach(visit);
  };
  tree.products.filter((product) => !product.parent).forEach(visit);
  if (tree.unread.length) lines.push("", "## Not read", "", "Unknown, not absent.", "", ...tree.unread.map((item) => `- ${item.url} (${item.reason})`));
  return `${lines.join("\n")}\n`;
}

const STOP = new Set("a an and or the of for to in on with by from your our its their is are be as at via into across all any more one new real other than that this".split(" "));
function termsFor(...sources) {
  for (const source of sources) {
    const groups = [];
    for (const raw of keyOf(source).split(/[^\p{L}\p{N}&]+/u)) {
      const word = raw.replace(/^&+|&+$/g, "");
      if (word.length < 2 || STOP.has(word) || groups.some((group) => group[0] === word)) continue;
      groups.push(/^\w&\w$/.test(word) ? [word, word.replace("&", "n")] : [word]);
    }
    if (groups.length) return groups.slice(0, 8);
  }
  return fail(SCOPE, "the selected node has no searchable word; choose another node", { code: "FEATURE_NODE_EMPTY" });
}

function validateTree(tree) {
  if (tree?.schema !== SCHEMA || !nonEmpty(tree.entry) || !Array.isArray(tree.products) || !Array.isArray(tree.relations)) fail(SCOPE, `--input must be a ${SCHEMA} file written by reference features --url`, { code: "FEATURE_TREE_INVALID" });
  const capabilities = new Map();
  const targets = new Set();
  for (const product of tree.products) {
    targets.add(product.id);
    for (const section of product.sections) targets.add(section.id);
    for (const item of [...product.summary, ...product.sections.flatMap((section) => section.capabilities)]) {
      if (!nonEmpty(item.text) || sha256(item.text) !== item.sha256) fail(SCOPE, `${item.id} no longer matches its recorded hash. Fix: read the site again instead of editing the tree`, { code: "FEATURE_TREE_CHANGED" });
      capabilities.set(item.id, item.text);
    }
  }
  for (const relation of tree.relations) {
    if (!targets.has(relation.to) || capabilities.get(relation.from) !== relation.quote ||
        typeof relation.quote !== "string" || sha256(relation.quote) !== relation.sha256)
      fail(SCOPE, "relationship no longer matches the recorded feature. Fix: read the site again", { code: "FEATURE_TREE_CHANGED" });
  }
  return tree;
}

// Drafts NAME.json and NAME.freeze.json for one node. Claims are the site's own words; the events are a
// placeholder and every rule carries draft: true, which the matcher reports as unreviewed.
function draftRules(tree, id) {
  validateTree(tree);
  const rows = [];
  for (const product of tree.products) {
    for (const item of product.summary) rows.push({ product, title: product.title, owner: product.id, item });
    for (const section of product.sections) for (const item of section.capabilities) rows.push({ product, title: section.title, owner: section.id, item });
  }
  const owners = new Set([id]);
  for (const product of tree.products) {
    for (const section of product.sections) if (owners.has(section.parent)) owners.add(section.id);
  }
  const picked = rows.filter(({ product, owner, item }) => id === product.id || owners.has(owner) || id === item.id);
  if (!picked.length) {
    const near = tree.products.flatMap((product) => [product.id, ...product.sections.map((section) => section.id)]).filter((candidate) => candidate.includes(String(id).split("/").at(-1))).slice(0, 8);
    fail(SCOPE, `no node ${id} with readable capabilities${near.length ? `; close ids: ${near.join(", ")}` : ""}. Fix: copy an id from ${FILES.outline}`, { code: "FEATURE_NODE_UNKNOWN" });
  }
  const source = picked[0].product.url;
  for (const url of [tree.entry, source]) if (new URL(url).protocol !== "https:") fail(SCOPE, `a rule map needs an official HTTPS source, not ${url}`, { code: "FEATURE_SOURCE_INSECURE" });
  const scope = "Unreviewed draft. State the eligibility, availability and data this claim applies to.";
  const events = [{ kind: "unreviewed-draft" }];
  const documented = picked.map(({ title, item }, index) => ({ id: `R${index + 1}`, draft: true, basis: "documented", source, section: title, claim: item.text, scope, terms: termsFor(title, item.text), events }));
  const chosen = new Set(picked.map(({ item }) => item.id));
  const names = new Map(tree.products.flatMap((product) => [product, ...product.sections]).map((node) => [node.id, node.title]));
  const linked = tree.relations.filter((relation) => chosen.has(relation.from)).map((relation, index) => {
    const from = picked.find(({ item }) => item.id === relation.from);
    return { id: `L${index + 1}`, draft: true, basis: "hypothesis", source, section: from.title, claim: `${from.title} leads to ${names.get(relation.to)} with the same object. The site only says: ${relation.quote}`.slice(0, 2000), scope, terms: termsFor(names.get(relation.to), relation.quote), events };
  });
  const rules = [...documented, ...linked];
  if (rules.length > MAX_RULES) fail(SCOPE, `${id} yields ${rules.length} rules, more than the ${MAX_RULES} a map may hold. Fix: choose one of its sections`, { code: "FEATURE_NODE_TOO_WIDE" });
  const freeze = {
    entry: tree.entry,
    unit: id,
    source,
    rules: documented.map((rule) => rule.claim),
    evidence: picked.map(({ owner, item }, index) => ({ rule: documented[index].id, node: item.id, section: owner, sha256: item.sha256, readAt: tree.readAt })),
    relations: tree.relations.filter(relation => chosen.has(relation.from)).map((relation, index) => ({
      rule: linked[index].id, from: relation.from, to: relation.to, sha256: relation.sha256
    })),
    limitations: ["Read from public pages without signing in.", "Drafted by reference features and not reviewed."],
  };
  const freezeText = `${JSON.stringify(freeze, null, 2)}\n`;
  return { freezeText, map: { entry: tree.entry, unit: id, freeze: sha256(freezeText), rules }, documented: documented.length, hypotheses: linked.length };
}

module.exports = { FILES, SCHEMA, buildTree, cleanUrl, counts, draftRules, parseHtml, readPage, renderOutline, selectPages, productChildren };
