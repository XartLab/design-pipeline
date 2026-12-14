"use strict";

const assert = require("node:assert/strict");
const path = require("node:path");
const { test } = require("node:test");
const { pathToFileURL } = require("node:url");
const { renderGuide } = require("../scripts/build-commands.cjs");
const { resolveBrowser } = require("../skill/scripts/browser-locate.cjs");
const { routes } = require("../skill/commands/command-routes.json");
const copy = require("../docs/skills/practice.zh.json");
const exercises = Object.values(routes).flatMap(route => route.practices || []);
const guide = pathToFileURL(path.resolve(__dirname, "../docs/skills/index.html")).href;

test("guide generation keeps data inside the script and rejects missing or obsolete translations", () => {
  const template = '<script type="application/json" id="practice-data">[]</script>';
  const row = ['Title', 'Read </script><b> and $& literally', 'Check'];
  const catalog = { touch: { practices: [{ id: "focus-return" }] } };
  const html = renderGuide(template, catalog, { "focus-return": row });
  assert.equal(html.split("</script>").length, 2);
  assert.equal(JSON.parse(html.slice(html.indexOf(">") + 1, html.lastIndexOf("<")))[0].action, row[1]);
  assert.throws(() => renderGuide(template, catalog, {}), /focus-return/);
  assert.throws(() => renderGuide(template, {}, { stale: row }), /stale/);
  assert.throws(() => renderGuide(template + template, {}, {}), /practice-data/);
});

test("offline guide finds each practice, respects composition and restores keyboard focus", async t => {
  let executablePath;
  try { executablePath = resolveBrowser(); }
  catch (error) {
    if (error.code === "TOOL_MISSING") return t.skip(error.message);
    throw error;
  }
  const puppeteer = require(process.env.DESIGN_PIPELINE_PUPPETEER_MODULE || "puppeteer-core");
  const args = process.getuid?.() === 0 ? ["--no-sandbox"] : [];
  const browser = await puppeteer.launch({ executablePath, args, headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.setViewport({ width: 390, height: 844 });
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await page.goto(guide);
  await page.click('.stats a[href="#practice"]');
  await page.waitForSelector(".case");
  for (const key of ["public", "inferred", "local", "all"]) {
    await page.click(`[data-basis="${key}"]`);
    const targets = await page.$$eval(".case", links => links.map(a => a.hash));
    assert.deepEqual(targets, exercises.filter(x => key === "all" || x.basis === key).map(x => "#practice/" + x.id));
  }
  await page.click("[data-search]");
  const failures = await page.evaluate(rows => {
    const input = document.querySelector("#q"), misses = [];
    for (const [term, title] of rows) {
      input.value = term;
      input.dispatchEvent(new Event("input"));
      const active = document.getElementById(input.getAttribute("aria-activedescendant"));
      if (active?.querySelector("b").textContent !== title) misses.push(term);
    }
    return misses;
  }, exercises.flatMap(({id, example}) => [id, example].map(term => [term, copy[id][0]])));
  assert.deepEqual(failures, []);
  const search = value => page.$eval("#q", (q, value) => {
    q.value = value;
    q.dispatchEvent(new Event("input"));
  }, value);
  await search("动效");
  await page.keyboard.press("ArrowDown");
  const active = () => page.$eval("#q", q => q.getAttribute("aria-activedescendant"));
  assert.equal(await active(), "result-1");
  await page.$eval("#q", input => {
    const key = (key, detail) => input.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, ...detail }));
    key("Enter", { isComposing: true });
    key("Enter", { keyCode: 229 });
    input.dispatchEvent(new CompositionEvent("compositionstart"));
    key("ArrowUp");
    key("Enter");
    input.dispatchEvent(new CompositionEvent("compositionend"));
  });
  assert.equal(await active(), "result-1");
  assert.equal(await page.$eval("#pal", p => p.open), true);
  assert.equal(page.url(), guide + "#practice");
  await search("zzz-no-such-entry");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  assert.equal(await active(), null);
  assert.equal(await page.$eval("#pal", p => p.open), true);
  await page.keyboard.press("Escape");
  assert.equal(await page.evaluate(() => document.activeElement.matches("[data-search]")), true);

  await page.keyboard.down("Control");
  await page.keyboard.press("k");
  await page.keyboard.up("Control");
  await search("输入法");
  assert.equal(await page.$eval("#res .sel .origin", el => {
    const bounds = el.getBoundingClientRect(), q = document.querySelector("#q").getBoundingClientRect();
    return bounds.top >= q.bottom && bounds.right <= innerWidth;
  }), true, "source label stays inside the results, clear of the query");
  await page.keyboard.press("Enter");
  await page.waitForSelector(".example");
  assert.equal(page.url(), guide + "#practice/ime-commit");
  assert.equal(await page.$eval(".example [data-copy]", b => b.dataset.copy), exercises.find(p => p.id === "ime-commit").example);
  assert.equal(await page.evaluate(() => document.activeElement.tagName), "H1");
  await page.setViewport({ width: 1280, height: 820 });
  await page.click("#openpal");
  await search("component-design");
  await page.click("#res .sel");
  await page.waitForSelector('.source a[href="https://aiforui.dev/"]');
  assert.equal(page.url(), guide + "#practice/component-design");
  assert.deepEqual(await page.$$eval(".example p", nodes => nodes.map(n => n.textContent)), copy["component-design"].slice(1));
  await page.reload();
  assert.equal(await page.$eval("h1", h => h.textContent), copy["component-design"][0]);
  assert.deepEqual(errors, []);
});
