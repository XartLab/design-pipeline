"use strict";

// The chart pack: what each chart answers, what a spec may say, and the page, kit and control it gives.

const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const pack = path.join(__dirname, "..", "skill", "tools", "chart-pack");
const { CHARTS, draw, hundredths } = require(path.join(pack, "draw.cjs"));
const { THEMES, ground, prepare, problems } = require(path.join(pack, "figure.cjs"));
const { gallery, kit, page, probe, render } = require(path.join(pack, "chart-pack.cjs"));
const { validateProbeFile } = require("../skill/scripts/interaction-core.cjs");
const { resolvePuppeteer } = require("../skill/scripts/film-capture-core.cjs");
const { resolveBrowser } = require("../skill/scripts/browser-locate.cjs");

const example = (type) => JSON.parse(fs.readFileSync(path.join(pack, "examples", `${type}.json`), "utf8"));
const TYPES = Object.keys(CHARTS);
function tmp(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "chart-pack-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test("every chart has an example that draws at every width, look and end of its control", () => {
  assert.deepEqual(fs.readdirSync(path.join(pack, "examples")).sort(), TYPES.map((type) => `${type}.json`).sort());
  for (const type of TYPES) for (const theme of Object.keys(THEMES)) for (const width of [300, 620, 1040]) {
    const spec = prepare({ ...example(type), theme });
    const { control } = draw(spec, { width });
    for (const at of [control.min, control.value, control.max]) {
      const out = draw(spec, { width, at });
      const all = JSON.stringify([out.svg, out.answer, out.facts || [], out.key, out.control]);
      assert.doesNotMatch(all, /NaN|undefined|Infinity|null/, `${type} ${theme} ${width} at ${at}`);
      assert.ok(out.control.value >= control.min && out.control.value <= control.max);
      for (const [x, y] of [[0, 0], [width, out.height], [width / 2, out.height / 2]]) assert.ok(Number.isFinite(control.from(x, y)), `${type} answers a pointer at ${x},${y}`);
    }
  }
});

test("the answer is worked out from the data", () => {
  const ask = (type, spec, at) => draw(prepare({ type, title: "t", sample: true, ...spec }), { width: 900, at }).answer;
  const list = (...rows) => rows.map(([name, value]) => ({ name, value }));
  assert.equal(ask("funnel", { data: list(["a", 100], ["b", 90], ["c", 45]) }).value, "−50%", "starts on the largest loss");
  assert.equal(ask("bridge", { data: list(["start", 100], ["in", 30], ["out", -50]) }).value, "80");
  assert.equal(ask("bridge", { data: list(["start", 100], ["in", 30], ["out", -50]) }, 1).value, "130");
  const months = [100, 110, 121, 133.1].map((y, n) => ({ x: `2026-1${n - 1}`, y }));
  months[0].x = "2026-09";
  assert.equal(ask("forecast", { goal: 200, data: months }, 10).value, "2027-05", "133.1 at 10% passes 200 in the fifth month");
  assert.equal(ask("forecast", { goal: 200, data: months }, 0).value, "还到不了");
  const two = ask("pairs", { unit: "%", series: ["a", "b"], data: [{ name: "x", a: 94.1, b: 84.5 }] });
  assert.deepEqual([two.value, two.unit], ["+9.6", "个百分点"], "two percentages differ by points");
  assert.equal(ask("clock", { data: list(["0", 10], ["6", 40], ["12", 10]) }).text, "6，是平均的 2 倍，在 3 个里排第 1");
  assert.equal(ask("matrix", { times: ["a", "b"], data: [{ name: "x", values: [10, 20] }, { name: "y", values: [30, null] }] }, 1).value, "20", "a missing cell is not a zero");
  assert.equal(ask("links", { data: [{ from: "a", to: "b", value: 3 }, { from: "b", to: "c", value: 2 }] }).value, "5");
  assert.equal(ask("paths", { data: [{ name: "a", steps: ["1", "m", "x"] }, { name: "b", steps: ["2", "m", "y"] }] }).value, "1 / 3");
  assert.equal(ask("tokens", { data: [0.9, 0.1, 0.5, 0.2].map((value, n) => ({ text: `${n}`, value })) }, 0.5).value, "2 / 4");
  for (const parts of [[1, 1, 1], [997, 2, 1], [33.3, 33.3, 33.4]]) assert.equal(hundredths(parts.map((value) => ({ value }))).ticks.reduce((a, b) => a + b), 100);
});

test("what is counted is what the answer says", () => {
  const ask = (type, spec, at) => draw(prepare({ type, title: "t", sample: true, lang: "en", ...spec }), { width: 900, at });
  const list = (...values) => values.map((value, n) => ({ name: `n${n}`, value }));
  const some = (value, ...rest) => JSON.stringify(value).match(/"text":"([^"]*)"/)[1] && rest.every((word) => JSON.stringify(value).includes(word));
  const rungs = ask("rungs", { at: 2.45, data: list(9, 2.47, 1) }).answer;
  assert.deepEqual([rungs.value, some(rungs, "2.45")], ["2 / 3", true]);
  const spread = ask("spread", { data: [{ name: "a", values: [1, 4.2, 4.24, 4.3, 5] }, { name: "b", values: [1, 4.24, 5] }] });
  const line = Number(spread.answer.text.match(/\d+\.\d+/)[0]);
  assert.ok(spread.answer.text.includes(String([1, 4.2, 4.24, 4.3, 5, 1, 4.24, 5].filter((value) => value >= line).length)), spread.answer.text);
  assert.equal(ask("spread", { at: 1, data: [{ name: "a", values: [0, ...Array(299).fill(1)] }] }).answer.value, "99.6%");
  const interval = ask("interval", { reference: 2.5, data: [{ name: "a", value: 5, low: 2.55, high: 12 }, { name: "b", value: 15, low: 10, high: 29 }] }).answer;
  assert.deepEqual([interval.value, some(interval, "2.5")], ["2 / 2", true]);
  const across = { data: [{ name: "a", values: [-0.25, -0.1, 0, 0.1, 0.28] }] };
  assert.equal(ask("spread", across).answer.text, "3 of 5 records reach 0");
  const pair = { data: [{ name: "a", value: -0.1, low: -0.25, high: -0.02 }, { name: "b", value: 0.1, low: 0, high: 0.28 }] };
  for (const at of [0, 1e-17, -5.551115123125783e-17]) assert.equal(ask("interval", pair, at).answer.value, "1 / 2");
  for (let n = 0; n < 200; n += 1) assert.doesNotMatch(ask("spread", across, -0.3 + n * 0.003).answer.text, /\.\d{5}/);
  const records = Array.from({ length: 21 }, (_, n) => ({ text: `r${n}`, value: 100 + n / 2 }));
  const [, count, low, high] = ask("evidence", { data: records }).answer.text.match(/^(\d+) of 21 records lie between ([\d.]+) and ([\d.]+)$/).map(Number);
  assert.equal(records.filter(({ value }) => value >= low && value < high).length, count);
  const ticks = [...ask("days", { data: [3.05, 3.1, 3.15, 3.08].map((y, n) => ({ x: `d${n}`, y })) }).svg.matchAll(/text-anchor="end"[^>]*>([\d.]+)</g)].map((match) => match[1]);
  assert.equal(new Set(ticks).size, ticks.length, ticks.join());
  for (const [type, data] of [["spread", [{ name: "a", values: [4, 4, 4] }]], ["spread", [{ name: "a", values: [0, 0, 0] }, { name: "b", values: [0, 0, 0] }]], ["interval", [{ name: "a", value: 0, low: 0, high: 0 }, { name: "b", value: 0, low: 0, high: 0 }]], ["evidence", Array.from({ length: 8 }, (_, n) => ({ text: `r${n}`, value: 5 }))]]) {
    const spec = { type, title: "t", sample: true, data };
    if (!problems(spec).length) assert.doesNotMatch(JSON.stringify(draw(prepare(spec), { width: 600 })), /NaN|undefined|Infinity/, type);
  }
  assert.match(problems({ type: "calendar", title: "t", sample: true, data: [{ x: "2026-02-28", y: 1 }, { x: "2026-02-30", y: 2 }, ...Array.from({ length: 30 }, (_, n) => ({ x: `2026-03-${String(n + 1).padStart(2, "0")}`, y: 1 }))] }).join(), /data\[1\]\.x must be a date/);
  for (const type of ["paths", "calendar", "forecast", "funnel"]) assert.ok(problems({ ...example(type), data: [null, ...example(type).data.slice(1)] }).length, type);
});

test("a word that fits is never shortened", () => {
  const words = "The memory of summer weights Google on Monday a an is fulfil MMORPG 上午 drift, signal; (beta) 3.14 re-entry Wagner quarterly x".split(" ");
  const shownIn = (svg) => [...svg.matchAll(/<div class="tag[^>]*><span>(.*?)<\/span>/g)].map((match) => match[1]);
  for (const width of [390, 768, 1280]) {
    const svg = draw(prepare({ type: "tokens", title: "t", sample: true, data: words.map((text, n) => ({ text, value: n / 10 })) }), { width }).svg;
    assert.deepEqual(shownIn(svg), words);
  }
  for (const word of words) {
    const svg = draw(prepare({ type: "paths", title: "t", sample: true, data: ["a", "b"].map((name) => ({ name, steps: [word, "end"] })) }), { width: 900 }).svg;
    assert.ok(shownIn(svg).includes(word), word);
  }
});

test("a bad spec gets every problem at once, and none draws", () => {
  const found = problems({ type: "funnel", theme: "neon", data: [{ name: "a", value: 1 }, { name: "a", value: 2 }] });
  for (const word of [/theme/, /title/, /source/, /repeats a/, /only narrows/]) assert.ok(found.some((text) => word.test(text)), String(word));
  const bad = (type, change) => problems({ ...example(type), ...change }).join("\n");
  assert.match(bad("forecast", { goal: 1 }), /goal/);
  assert.match(bad("calendar", { data: example("calendar").data.toReversed() }), /in order/);
  assert.match(bad("matrix", { data: [{ name: "a", values: [1] }, { name: "b", values: [2] }] }), /one number for each/);
  assert.match(bad("links", { data: [{ from: "a", to: "a", value: 1 }, { from: "a", to: "b", value: 1 }] }), /different member/);
  assert.match(bad("paths", { data: [{ name: "a", steps: ["1", "2"] }, { name: "b", steps: ["1"] }] }), /steps/);
  assert.match(bad("rungs", { data: [{ name: "a", value: -1 }, { name: "b", value: 2 }] }), /negative/);
  assert.match(bad("dial", { data: Array.from({ length: 9 }, (_, n) => ({ name: `${n}`, value: 1 })) }), /group/);
  assert.throws(() => page({ type: "days" }), /title must be/);
});

test("text keeps 4.5:1 on every look, on the darkest and lightest spot of a paper ground", () => {
  const channels = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  const light = (rgb) => { const [r, g, b] = rgb.map((c) => c / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a, b) => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  for (const [name, look] of Object.entries(THEMES)) for (const ground of [look.ground, look.under]) for (const tone of ["ink", "soft", "accentText"]) {
    const base = channels(ground);
    const spots = look.paper ? [base, base.map((c, n) => c * 0.84 + [77, 64, 43][n] * 0.16)] : [base];
    for (const spot of spots) assert.ok(ratio(channels(look[tone]), spot) >= 4.5, `${name} ${tone} on ${ground}: ${ratio(channels(look[tone]), spot).toFixed(2)}`);
  }
  assert.match(ground("paper"), /^#faf9f5 url\("data:image\/svg/);
});

test("a page is one file, escapes its data and keeps the handoff for the owner", (t) => {
  const dir = tmp(t);
  const spec = { ...example("rungs"), title: 'A </script><img src=x onerror="1"> & B', handoff: { weakest: "SECRET-WEAK", gaveUp: "", unsure: "SECRET-UNSURE" } };
  const out = render(spec, path.join(dir, "a.html"));
  const html = fs.readFileSync(out.html, "utf8");
  assert.doesNotMatch(html, /<img src=x/);
  assert.doesNotMatch(html, /SECRET/);
  assert.doesNotMatch(html.replaceAll("http://www.w3.org/2000/svg", ""), /(?:src|href)="(?!data:)|url\("?https?:|@import/);
  assert.deepEqual(out.missing, ["gaveUp"]);
  assert.match(out.next, /weakest.*missing: gaveUp/);
  assert.deepEqual(out.handoff, { weakest: "SECRET-WEAK", unsure: "SECRET-UNSURE" });
  assert.throws(() => render(spec, path.join(dir, "a.txt")), /\.html/);
  const all = gallery(path.join(dir, "all.html"));
  assert.equal(all.charts, TYPES.length);
});

test("the probe of every chart is one the interaction audit accepts", () => {
  for (const type of TYPES) assert.doesNotThrow(() => validateProbeFile(probe(example(type), `${type}.html`, ["Inter"])), type);
});

test("the pages under docs are the ones the tool writes now", (t) => {
  const dir = tmp(t);
  kit(dir);
  gallery(path.join(dir, "index.html"));
  for (const name of ["chart.html", "CHART-PACK.md", "index.html"]) assert.equal(fs.readFileSync(path.join(__dirname, "..", "docs", "chart-pack", name), "utf8").replaceAll("\r\n", "\n"), fs.readFileSync(path.join(dir, name), "utf8").replaceAll("\r\n", "\n"), `${name}: run npm run chart-pack:docs`);
});

test("the command line says how it is used and names what is wrong", (t) => {
  const run = (...args) => spawnSync(process.execPath, [path.join(pack, "chart-pack.cjs"), ...args], { encoding: "utf8" });
  const file = path.join(tmp(t), "bad.json");
  fs.writeFileSync(file, '{"type":"pie"}');
  assert.match(run().stderr, /Usage/);
  const bad = run("render", "--spec", file, "--out", file.replace(".json", ".html"));
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /type must be one of/);
  assert.equal(fs.existsSync(file.replace(".json", ".html")), false);
});

let tools;
try { tools = { puppeteer: resolvePuppeteer(path.join(__dirname, ".."), process.env.DESIGN_PIPELINE_PUPPETEER_MODULE), chrome: resolveBrowser() }; } catch (error) { if (error.code !== "TOOL_MISSING") throw error; tools = { skip: error.message }; }

test("the kit draws in a page of another project, moves by key and by hand, and leaves nothing behind", { skip: tools.skip || false, timeout: 60000 }, async (t) => {
  const dir = tmp(t);
  const { files } = kit(dir);
  assert.deepEqual(files.map((file) => path.basename(file)), ["chart.html", "chart-pack.js", "CHART-PACK.md", "Inter-var.woff", "EBGaramond-400.woff"]);
  const script = fs.readFileSync(files[1], "utf8");
  const puppeteer = require(process.env.DESIGN_PIPELINE_PUPPETEER_MODULE ? path.resolve(process.env.DESIGN_PIPELINE_PUPPETEER_MODULE) : "puppeteer-core");
  const browser = await puppeteer.launch({ executablePath: tools.chrome, headless: true });
  t.after(() => browser.close());
  const view = await browser.newPage();
  const errors = [];
  const openSpec = async (change) => {
    const html = fs.readFileSync(files[0], "utf8").replace(/(id="spec">)[^]*?(<\/script>)/, (_, a, b) => a + JSON.stringify({ ...example("rungs"), ...change }) + b);
    await view.goto("about:blank");
    await view.setContent(html);
    return view.evaluate(() => document.body.innerText);
  };
  view.on("pageerror", (error) => errors.push(error.message));
  await view.setViewport({ width: 900, height: 900 });
  assert.match(await openSpec({ title: "ONLY-JSON", theme: "cutout" }), /ONLY-JSON/);
  assert.match(await openSpec({ title: "" }), /title must be/);
  const words = ["MMORPG", "COMMUNITY", "WMO WHO", "mammoth", "桥塔"];
  const fits = () => view.evaluate(() => [...document.querySelectorAll(".tag")].filter((tag) => { const inner = tag.firstChild.getBoundingClientRect(); const outer = tag.getBoundingClientRect(); return inner.width > outer.width || inner.height > outer.height; }).map((tag) => tag.textContent));
  await openSpec({ type: "tokens", data: words.map((text, n) => ({ text, value: n / 5 + 0.1 })) });
  assert.deepEqual(await fits(), []);
  const long = ["Authentication", "Configuration", "Recommendation", "Personalization", "Confirmation"];
  const routes = [["CUSTOMER MANAGEMENT COMMITTEE", "WWW MMM WWW"], long, ["Donaudampfschifffahrtsgesellschaft", ...long]];
  for (const width of [1280, 820, 768, 390]) {
    await view.setViewport({ width, height: 900 });
    for (const steps of routes) {
      await openSpec({ type: "paths", data: ["a", "b", "c"].map((name) => ({ name, steps: [...steps.slice(0, -1), `${steps.at(-1)} ${name}`] })) });
      assert.deepEqual(await fits(), [], `${width}`);
    }
    await openSpec({ type: "tokens", data: [...words, ...routes[2], "x".repeat(70)].map((text, n) => ({ text, value: n / 20 + 0.1 })) });
    assert.deepEqual(await fits(), [], `${width}`);
  }
  await view.setViewport({ width: 1280, height: 900 });
  await view.setContent('<div id="a"></div>');
  await view.evaluate(async (text) => { window.pack = await import(URL.createObjectURL(new Blob([text], { type: "text/javascript" }))); }, script);
  const wait = () => view.evaluate(() => new Promise((done) => setTimeout(done, 60)));
  for (const type of TYPES) {
    await view.evaluate((spec) => { window.remove = window.pack.mount(document.getElementById("a"), spec); }, example(type));
    const read = () => view.evaluate(() => [document.querySelector(".cp-answer").textContent, document.querySelector("input").value].join("|"));
    await wait();
    const first = await read();
    await view.focus("#a input");
    await view.keyboard.press("ArrowLeft");
    await view.keyboard.press("ArrowLeft");
    await wait();
    const keyed = await read();
    await view.keyboard.press("ArrowRight");
    await wait();
    const back = await read();
    assert.ok(keyed !== first || back !== keyed, `${type} answers the arrow keys`);
    const box = await view.$eval("#a .cp-plot", (plot) => { const r = plot.getBoundingClientRect(); return { x: r.x, y: r.y + scrollY, width: r.width, height: r.height }; });
    await view.evaluate((y) => scrollTo(0, Math.max(0, y - 100)), box.y);
    const top = box.y - (await view.evaluate(() => scrollY));
    const seen = new Set();
    for (const [x, y] of [[0.12, 0.3], [0.5, 0.55], [0.86, 0.75]]) { await view.mouse.click(box.x + box.width * x, top + Math.min(box.height - 4, box.height * y)); await wait(); seen.add(await read()); }
    assert.ok(seen.size > 1, `${type} answers the pointer`);
    await view.evaluate(() => window.remove());
    assert.equal(await view.$eval("#a", (el) => el.childElementCount), 0);
  }
  assert.deepEqual(errors, []);
});
