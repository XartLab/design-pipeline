#!/usr/bin/env node
// Copies each Vibe Design Tip's own demo page from vibedesign.tips to this machine, so the guide can
// show the original above our comparison.
//   docs/skills/tip-demos.local/      the demo pages and the files they load (git-ignored)
//   docs/skills/tip-demos.local.js    which tips have one, and its stage size (git-ignored)
// The upstream has no licence, so none of it is committed. Run it again to refresh.
//   node scripts/fetch-tip-demos.cjs [tip ...]     e.g. 011-easing-curves; all numbered tips by default
"use strict";
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const vm = require("node:vm");

const site = "https://vibedesign.tips/";
const out = path.resolve(__dirname, "../docs/skills");
const root = path.join(out, "tip-demos.local");
const sandbox = {};
vm.runInNewContext(fs.readFileSync(path.join(out, "tips.generated.js"), "utf8") + ";this.TipIndex = TipIndex;", sandbox);
const wanted = process.argv.slice(2);
const tips = sandbox.TipIndex.filter((tip) => tip.number && (!wanted.length || wanted.includes(tip.tip))).map((tip) => tip.tip);
if (!tips.length) {
  console.error("No tip matches " + wanted.join(" "));
  process.exit(1);
}

const asset = /\.(?:js|mjs|css|json|png|jpe?g|webp|avif|svg|gif|ico|mp4|webm|mov|mp3|wav|ogg|woff2?|ttf|otf|wasm|glsl|frag|vert|txt|bin|ktx2|glb|gltf|hdr)$/i;
const text = /\.(?:html|js|mjs|css|svg|json)$/i;
const done = new Map(); // site path -> true when saved, false when the site does not have it
let bytes = 0;

// A site path stays inside the site; anything else is skipped.
function resolve(ref, base) {
  if (!ref || /^(?:data|blob|mailto|javascript|about):|^#/.test(ref)) return null;
  let url;
  try { url = new URL(ref, site + base); } catch { return null; }
  if (url.origin + "/" !== site) return null;
  let file;
  try { file = decodeURIComponent(url.pathname.slice(1)); } catch { return null; }
  return file && !file.includes("..") ? file : null;
}
const local = (file) => path.join(root, /\/demo$/.test(file) ? file + ".html" : file);

async function save(file) {
  if (done.has(file)) return done.get(file);
  done.set(file, false);
  const response = await fetch(site + file.split("/").map(encodeURIComponent).join("/"), { headers: { "user-agent": "tip-demo-mirror" } });
  if (!response.ok) return false;
  const body = Buffer.from(await response.arrayBuffer());
  const page = /\/demo$/.test(file);
  if (!page && /^text\/html/.test(response.headers.get("content-type") || "")) return false; // the site's own not-found page
  fs.mkdirSync(path.dirname(local(file)), { recursive: true });
  fs.writeFileSync(local(file), body);
  bytes += body.length;
  done.set(file, true);
  if (page || text.test(file)) await follow(file, body.toString("utf8"), page);
  return true;
}

// Every file a page, stylesheet or script names. A script's paths are tried from the page that runs it
// and from the script itself, since a module import and an element's src resolve differently.
async function follow(file, source, page) {
  const refs = new Set();
  const take = (pattern, bases) => {
    for (const match of source.matchAll(pattern)) for (const base of bases) refs.add(resolve(match[1].trim(), base));
  };
  if (page || /\.(?:html|svg)$/i.test(file)) take(/(?:src|href|poster|data-src)\s*=\s*["']([^"']+)["']/g, [file]);
  if (page || /\.(?:css|html|svg)$/i.test(file)) {
    take(/url\(\s*["']?([^"')]+)["']?\s*\)/g, [file]);
    take(/@import\s+["']([^"']+)["']/g, [file]);
  }
  if (page || /\.m?js$/i.test(file)) {
    const pages = tips.filter((tip) => file.startsWith(tip + "/")).map((tip) => tip + "/demo");
    take(/["'`]([^"'`\s]+)["'`]/g, [file, ...pages]);
  }
  for (const ref of refs) if (ref && asset.test(ref)) await save(ref);
}

// Paths built at run time do not show up in the source: open each saved page and fetch what it asks for.
async function settle() {
  let puppeteer, executablePath;
  try {
    puppeteer = require(process.env.DESIGN_PIPELINE_PUPPETEER_MODULE || "puppeteer-core");
    executablePath = require("../skill/scripts/browser-locate.cjs").resolveBrowser();
  } catch (error) {
    console.error("No browser to check the pages with (" + error.message + "); files named only at run time may be missing.");
    return;
  }
  const types = { html: "text/html", js: "text/javascript", mjs: "text/javascript", css: "text/css", svg: "image/svg+xml", json: "application/json", woff2: "font/woff2", webp: "image/webp", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", mp4: "video/mp4", wasm: "application/wasm" };
  const missing = new Set();
  const server = http.createServer((request, response) => {
    const file = decodeURIComponent(new URL(request.url, "http://x").pathname.slice(1));
    const target = path.join(root, file);
    if (!target.startsWith(root) || !fs.existsSync(target) || fs.statSync(target).isDirectory()) {
      missing.add(file.replace(/\/demo\.html$/, "/demo"));
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { "content-type": types[path.extname(target).slice(1).toLowerCase()] || "application/octet-stream" });
    fs.createReadStream(target).pipe(response);
  });
  await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
  const browser = await puppeteer.launch({ executablePath, headless: true, args: process.getuid?.() === 0 ? ["--no-sandbox"] : [] });
  try {
    for (let round = 0; round < 3; round++) {
      missing.clear();
      for (const tip of tips.filter((tip) => done.get(tip + "/demo"))) {
        const page = await browser.newPage();
        await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "no-preference" }]);
        await page.setViewport({ width: 540, height: 720 });
        await page.goto(`http://127.0.0.1:${server.address().port}/${tip}/demo.html?fit=fill`, { waitUntil: "networkidle2", timeout: 30000 }).catch(() => {});
        await new Promise((wait) => setTimeout(wait, 2500));
        await page.close();
      }
      let found = 0;
      for (const file of [...missing]) if (!done.has(file) && (await save(file))) found++;
      if (!found) break;
    }
  } finally {
    await browser.close();
    server.close();
  }
}

(async () => {
  for (const tip of tips) {
    if (!(await save(tip + "/demo"))) console.error("no demo page for " + tip);
  }
  await settle();
  const index = {};
  for (const tip of sandbox.TipIndex) {
    const file = path.join(root, tip.tip, "demo.html");
    if (!tip.number || !fs.existsSync(file)) continue;
    const size = /data-size="(\d+)x(\d+)"/.exec(fs.readFileSync(file, "utf8"));
    index[tip.tip] = { src: `./tip-demos.local/${tip.tip}/demo.html?fit=fill`, ratio: size ? `${size[1]} / ${size[2]}` : "3 / 4" };
  }
  fs.writeFileSync(path.join(out, "tip-demos.local.js"), `window.TipDemos = ${JSON.stringify(index, null, 1)};\ndispatchEvent(new Event("tip-demos"));\n`);
  const saved = [...done.values()].filter(Boolean).length;
  console.log(`${Object.keys(index).length} demos, ${saved} files, ${(bytes / 1048576).toFixed(1)} MB in docs/skills/tip-demos.local`);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
