"use strict";

// `reference features` (OpenSpec change reference-feature-tree) reads a product site into a feature tree and
// drafts rules from it. The site is synthetic and served from this process on 127.0.0.1; it copies the shape
// that misled earlier drafts: a rail on every page that links every product to every other one.

const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { execFile, spawnSync } = require("node:child_process");
const core = require("../skill/scripts/feature-tree-core.cjs");
const { compare, discover } = require("../skill/scripts/interaction/semantic.cjs");

const repoRoot = path.resolve(__dirname, "..");
const cli = path.join(repoRoot, "skill/scripts/designer-pipeline.cjs");
const capture = path.join(repoRoot, "skill/scripts/capture-interaction.cjs");
const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), "feature-tree-"));

const NAMES = { "order-desk": "Order Desk", "cost-review": "Cost Review", "fund-ledger": "Fund Ledger", "stock-count": "Stock Count" };
const nav = `<nav>${Object.entries(NAMES).map(([id, name]) => `<a href="/products/${id}">${name}</a>`).join("")}<a href="/careers">Careers</a><a href="/products/private">Private</a><a href="/products/app">App</a><a href="/products/gone">Gone</a></nav>`;
const rail = `<section><h2>Other Products</h2>${Object.entries(NAMES).map(([id, name]) => `<div><h3>${name}</h3><p>Read how ${name} helps a team every day.</p><a href="/products/${id}">Read more</a></div>`).join("")}</section>`;
const page = (id, body) => `<!doctype html><html><head><title>${NAMES[id]} | Example</title><script>var fake = "<h2>Not a heading</h2>";</script></head><body>${nav}<main><h1>One place for ${NAMES[id]}</h1>${body}${rail}<section><h2>Client Success Stories</h2><p>It changed the way our whole team works.</p></section></main><footer><h2>Legal</h2><p>All rights are reserved by the example company.</p></footer></body></html>`;
const PAGES = {
  "/": `<!doctype html><html><head><title>Example</title></head><body>${nav}<main><h1>Everything for a warehouse</h1><p>${"Run every order from one screen. ".repeat(10)}</p></main></body></html>`,
  "/products/order-desk": page("order-desk", `<section><h2>Benefits</h2><h2>Spend less time on orders</h2><p>Teams finish the daily orders sooner than before.</p></section>
    <section><h2>Key Features</h2><h2>Split orders*</h2><ul><li>Split one order into child orders and follow each one.</li><li>After a fill, open it in <a href="/products/cost-review">Cost Review</a> to see its fees.</li></ul>
    <h2>Pause &amp; resume</h2><p>Pause a running order and resume it later.<p>Every pause keeps the filled quantity.</p><h2>Batch cancel</h2></section><p>*Available in some regions only, ask the sales team.</p>`),
  "/products/cost-review": page("cost-review", "<h2>Cost by venue</h2><p>Compare the cost of each venue and each hour.</p><p>Costs post to the Fund Ledger at the end of each day.</p>"),
  "/products/fund-ledger": page("fund-ledger", "<h2>Daily close</h2><p>Close the books once every balance has been matched.</p>"),
  "/products/stock-count": page("stock-count", "<h2>Cycle counts</h2><p>Count one aisle at a time without closing the floor.</p>"),
  "/products/app": "<!doctype html><html><head><title>App</title></head><body><div id=root></div></body></html>",
  "/careers": page("order-desk", "<h2>Open roles</h2><p>Join the team that builds the order desk.</p>"),
};

let server;
let origin;
const asked = [];
test.before(async () => {
  server = http.createServer((request, response) => {
    asked.push(request.url);
    if (request.url === "/robots.txt") return response.end("User-agent: other\nDisallow: /\n\nUser-agent: *\nDisallow: /products/private\nDisallow: */trackback\n");
    if (request.url === "/sitemap.xml") return response.end(`<urlset><url><loc>${origin}/products/stock-count/</loc></url><url><loc>${origin}/blog/post</loc></url></urlset>`);
    if (request.url === "/challenge") { response.writeHead(403, { "content-type": "text/html" }); return response.end("<title>Just a moment...</title><div class=\"cf-chl-widget\"></div>"); }
    const body = PAGES[request.url];
    response.writeHead(body ? 200 : 404, { "content-type": "text/html; charset=utf-8" });
    return response.end(body || "missing");
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  origin = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => new Promise((done) => server.close(done)));

const run = (args) => new Promise((done) => {
  execFile(process.execPath, [cli, "reference", "features", ...args, "--json"], { cwd: repoRoot, encoding: "utf8", windowsHide: true }, (error, stdout) => done({ status: error ? error.code : 0, output: JSON.parse(stdout) }));
});
const all = (tree) => tree.products.flatMap((product) => [...product.summary, ...product.sections.flatMap((section) => section.capabilities)]);

test("a site becomes products, sections and capabilities with their source, without the rail", async () => {
  const root = temp();
  const { status, output } = await run(["--root", root, "--url", `${origin}/`, "--output", "out"]);
  assert.equal(status, 0, JSON.stringify(output));
  const tree = JSON.parse(fs.readFileSync(path.join(root, "out/feature-tree.json"), "utf8"));
  assert.deepEqual(tree.products.map((product) => product.id).sort(), Object.keys(NAMES).map((id) => `products/${id}`).sort());
  const desk = tree.products.find((product) => product.id === "products/order-desk");
  assert.deepEqual(desk.sections.map(({ title, group }) => [title, group]), [["Spend less time on orders", "Benefits"], ["Split orders", "Key Features"], ["Pause & resume", "Key Features"]]);
  const pause = desk.sections.find((section) => section.id === "products/order-desk/pause-and-resume");
  assert.equal(pause.url, `${origin}/products/order-desk`);
  assert.deepEqual(pause.capabilities.map((item) => item.text), ["Pause a running order and resume it later.", "Every pause keeps the filled quantity."]);
  assert.ok(all(tree).every((item) => /^[a-f0-9]{64}$/.test(item.sha256)));
  // A function that is only named, with no text of its own, is kept.
  assert.ok(desk.summary.some((item) => item.text === "Batch cancel"));
  assert.doesNotMatch(all(tree).map((item) => item.text).join("\n"), /helps a team|whole team works|rights are reserved|Available in some regions|Not a heading/);

  // Two sentences connect products. The rail links all four pages to each other and adds nothing.
  assert.deepEqual(tree.relations.map(({ from, to, via, level }) => [from, to, via, level]), [
    ["products/order-desk/split-orders/2", "products/cost-review", "link", "documented"],
    ["products/cost-review/cost-by-venue/2", "products/fund-ledger", "mention", "documented"],
  ]);
  assert.ok(tree.ignored.repeatedLinks >= 12);

  assert.deepEqual(tree.unread.map(({ url, reason }) => [url.replace(origin, ""), reason]), [["/products/app", "needs-browser"], ["/products/gone", "http-404"], ["/products/private", "robots"]]);
  assert.deepEqual(tree.skipped.map((item) => item.url), [`${origin}/careers`]);
  assert.ok(!asked.includes("/products/private") && !asked.includes("/careers") && !asked.includes("/blog/post"));
  const outline = fs.readFileSync(path.join(root, "out/feature-tree.md"), "utf8");
  assert.match(outline, /Unknown, not absent/);
  assert.match(outline, /→ `products\/cost-review` \(link\)/);

  const again = await run(["--root", root, "--url", `${origin}/`, "--output", "out"]);
  assert.equal(again.output.error.code, "OUTPUT_EXISTS");
});

test("the page limit, a challenge page and bad options are reported", async () => {
  const root = temp();
  const limited = await run(["--root", root, "--url", `${origin}/`, "--output", "few", "--limit", "2"]);
  assert.equal(limited.output.counts.products, 2);
  assert.ok(limited.output.unread.filter((item) => item.reason === "limit").length >= 4);
  assert.equal((await run(["--root", root, "--url", `${origin}/challenge`, "--output", "blocked"])).output.error.code, "REFERENCE_BLOCKED");
  assert.equal((await run(["--root", root, "--url", `${origin}/gone`, "--output", "blocked"])).output.error.code, "REFERENCE_HTTP_STATUS");
  assert.equal((await run(["--root", root, "--url", `${origin}/products/app`, "--output", "blocked"])).output.error.code, "REFERENCE_EMPTY");
  const scoped = await run(["--root", root, "--url", `${origin}/`, "--output", "scoped", "--scope", "products/cost-review"]);
  assert.equal(scoped.output.counts.products, 1);
  // A prefix that matches nothing must not fall back to the entry page.
  assert.equal((await run(["--root", root, "--url", `${origin}/`, "--output", "blocked", "--scope", "C:/Program Files/Git/products"])).output.error.code, "REFERENCE_EMPTY");
  assert.equal((await run(["--root", root, "--output", "blocked"])).output.error.code, "OPTION_CONFLICT");
  assert.equal((await run(["--root", root, "--url", origin, "--id", "x", "--output", "blocked"])).output.error.code, "OPTION_CONFLICT");
  assert.ok(!fs.existsSync(path.join(root, "blocked")));
});

const SITE = "https://reference.example";
function httpsTree() {
  const selected = Object.entries(NAMES).map(([id, title]) => ({ url: `${SITE}/products/${id}`, title }));
  const pages = selected.map(({ url }) => core.readPage(PAGES[new URL(url).pathname], url));
  return core.buildTree({ entry: `${SITE}/`, readAt: "2026-12-30", pages, selected });
}

test("a node becomes a frozen draft the matcher reads but never passes", () => {
  const root = temp();
  fs.writeFileSync(path.join(root, "tree.json"), JSON.stringify(httpsTree()));
  const result = spawnSync(process.execPath, [cli, "reference", "features", "--root", root, "--input", "tree.json", "--id", "products/order-desk/split-orders", "--output", "maps", "--json"], { cwd: repoRoot, encoding: "utf8" });
  const output = JSON.parse(result.stdout);
  assert.equal(result.status, 0, result.stdout);
  assert.deepEqual([output.status, output.documented, output.hypotheses], ["draft", 2, 1]);
  const file = path.join(root, "maps/order-desk-split-orders.json");
  const map = JSON.parse(fs.readFileSync(file, "utf8"));
  // What the site says is documented; that two functions work together is still a guess.
  assert.deepEqual(map.rules.map((rule) => [rule.id, rule.basis, rule.draft]), [["R1", "documented", true], ["R2", "documented", true], ["L1", "hypothesis", true]]);
  assert.equal(map.rules[0].claim, "Split one order into child orders and follow each one.");

  const project = path.join(root, "project");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, "split.js"), "function splitOrders() {}\n");
  const index = discover(project, file);
  assert.equal(index.rows[0].code[0].file, "split.js");
  // Even a trace that emits the placeholder event cannot turn a draft into an observation.
  const traces = [{ file: "a.test.js", passed: 1, checks: ["case"], traces: [{ check: "case", events: [{ kind: "unreviewed-draft" }] }] }];
  assert.deepEqual(compare(index, traces).rows.map((row) => row.status), ["unreviewed", "unreviewed", "unreviewed"]);
  const adapter = path.join(root, "adapter.cjs");
  fs.writeFileSync(adapter, "throw new Error('must not load');\n");
  const observed = spawnSync(process.execPath, [capture, "--map", file, "--isolate", project, "--adapter", adapter], { encoding: "utf8" });
  assert.equal(observed.status, 1);
  assert.match(observed.stderr, /unreviewed drafts/);

  fs.appendFileSync(path.join(root, "maps/order-desk-split-orders.freeze.json"), " ");
  assert.throws(() => discover(project, file), /frozen source or claims changed/);
});

test("drafting refuses an edited tree, an unknown node and an insecure source", () => {
  const tree = httpsTree();
  assert.throws(() => core.draftRules(tree, "products/order-desk/nothing"), { code: "FEATURE_NODE_UNKNOWN" });
  assert.throws(() => core.draftRules({ ...tree, entry: "http://reference.example/" }, "products/fund-ledger"), { code: "FEATURE_SOURCE_INSECURE" });
  tree.products[0].sections[0].capabilities[0].text = "Something the site never said about orders.";
  assert.throws(() => core.draftRules(tree, "products/fund-ledger"), { code: "FEATURE_TREE_CHANGED" });
  assert.throws(() => core.draftRules({ schema: "other" }, "x"), { code: "FEATURE_TREE_INVALID" });
});

test("a label covers deeper headings, or its siblings inside the same section", () => {
  const url = `${SITE}/products/a`;
  const html = "<main><h1>A</h1><h2>Benefits</h2><h4>Risk limits</h4><p>Stop an order before it breaks a limit.</p><h2>Trusted by</h2><h4>Some client</h4><p>They have used it for many years now.</p><h2>Order staging</h2><p>Stage an order before it goes to market.</p></main>";
  const tree = core.buildTree({ entry: `${SITE}/`, readAt: "2026-12-30", pages: [core.readPage(html, url)], selected: [{ url, title: "A" }] });
  assert.deepEqual(tree.products[0].sections.map(({ title, group }) => [title, group]), [["Risk limits", "Benefits"], ["Order staging", null]]);
});
