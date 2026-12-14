"use strict";

const assert = require("node:assert/strict");
const path = require("node:path");
const { test } = require("node:test");
const { pathToFileURL } = require("node:url");
const { resolveBrowser } = require("../skill/scripts/browser-locate.cjs");
const { commands } = require("../skill/commands/commands.json");
const { loadCommandCatalog, routeCommand } = require("../skill/scripts/job-route-core.cjs");
const guide = pathToFileURL(path.resolve(__dirname, "../docs/skills/index.html")).href;

async function openGuide(t) {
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
  page.on("request", request => {
    if (/^https?:/.test(request.url())) errors.push("unexpected network request " + request.url());
  });
  t.after(() => assert.deepEqual(errors, []));
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(guide);
  return page;
}

async function go(page, id) {
  await page.evaluate(id => { location.hash = "#frontend/" + id; }, id);
  await page.waitForSelector(`[data-example="${id}"]`);
}

const readings = page => page.$$eval(".ab-reading", nodes => nodes.map(n => n.textContent));
const trigger = page => page.click(".ab-trigger");

test("frontend examples link to built commands and show paired UI at phone and desktop widths", async t => {
  const page = await openGuide(t);
  if (!page) return;
  const built = new Set(commands.filter(c => c.status !== "planned").map(c => "/design-pipeline:" + c.name));
  const catalog = loadCommandCatalog();
  const links = selector => page.$$eval(selector, anchors => anchors.map(a => a.hash.slice("#frontend/".length)));
  const all = new Set();
  for (const first of await links(".ab-groups a")) {
    await go(page, first);
    for (const id of await links(".ab-cases a")) {
      assert.ok(!all.has(id), id);
      all.add(id);
      await go(page, id);
      const [invoke, request] = await page.$eval(".ab-request", el => [el.querySelector("code").textContent, el.querySelector("button").dataset.copy]);
      assert.ok(built.has(invoke), invoke);
      assert.ok(request.startsWith(invoke + " "), request);
      const title = await page.$eval("#ab-title", el => el.textContent);
      const direct = routeCommand({ catalog, query: request });
      assert.equal(direct.invoke, invoke, request);
      assert.ok(direct.practice?.action && direct.practice?.check, id);
      for (const query of [title, request.slice(invoke.length).trim()]) {
        const routed = routeCommand({ catalog, query });
        assert.equal(routed.invoke, invoke, query);
        assert.equal(routed.practice?.id, direct.practice.id, query);
      }
      assert.equal(await page.$$eval(".ab-stage", stages => stages.filter(s => s.childElementCount).length), 2, id);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, id);
      assert.equal(await page.$$eval(".ab-half", halves => halves.every(half => {
        const rect = selector => half.querySelector(selector).getBoundingClientRect();
        const preview = rect(".ab-stage > :first-child");
        return preview.top >= rect(".ab-label").bottom && preview.bottom <= rect(".ab-caption").top;
      })), true, `${id} must leave its labels and captions clear`);
    }
  }
  assert.equal(all.size, 18);
  await page.setViewport({ width: 1280, height: 820 });
  await page.click("#theme");
  await go(page, "market");
  await page.click('[data-level="4"]');
  assert.deepEqual(await page.$$eval(".ab-order b", nodes => nodes.map(n => n.textContent)), ["手动填写", "99.98"]);
  await go(page, "sort");
  const volume = () => page.$$eval(".ab-row:nth-child(3) span:first-child", nodes => nodes.map(n => n.textContent));
  assert.deepEqual(await volume(), ["ETH", "BTC"]);
  await trigger(page);
  assert.deepEqual(await volume(), ["ETH", "SOL"]);
  for (const id of ["live-values", "loading", "decimal-alignment"]) {
    await go(page, id);
    const [a,b] = await readings(page);
    assert.match(a, /[1-9].* px$/, id);
    assert.match(b, / 0 px$/, id);
  }
  await go(page, "interrupt");
  await page.click(".ab-slow");
  await page.click(".ab-pause");
  assert.equal(await page.$eval(".ab-pause", b => b.textContent), "继续");
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await page.waitForFunction(() => document.querySelector(".ab-trigger").hidden);
  assert.equal(await page.$$eval(".ab-sheet", nodes => nodes.every(n => n.getAnimations().length === 0)), true);
});

test("paired actions distinguish composition, duplicate submits and out-of-order results", async t => {
  const page = await openGuide(t);
  if (!page) return;
  await go(page, "ime-commit");
  const drafts = () => page.$$eval(".ab-stage input", nodes => nodes.map(n => n.value));
  assert.deepEqual(await drafts(), ["", "上海"]);
  assert.deepEqual(await readings(page), ["已发送 1 条", "已发送 0 条"]);
  await trigger(page);
  assert.deepEqual(await drafts(), ["", ""]);
  assert.deepEqual(await readings(page), ["已发送 1 条", "已发送 1 条"]);
  await go(page, "submit-once");
  await trigger(page);
  assert.deepEqual(await readings(page), ["发起 2 次", "发起 1 次"]);
  await go(page, "latest-result");
  await trigger(page);
  await page.waitForFunction(() => document.querySelector(".before .ab-list").textContent.includes("上海"));
  assert.deepEqual(await readings(page), ["上海的结果", "深圳的结果"]);
  await go(page, "long-content");
  assert.deepEqual(await readings(page), ["下载被遮挡", "下载可见"]);
  assert.equal(await page.$eval(".after [data-name]", n => n.scrollWidth <= n.clientWidth && n.title.endsWith(".csv")), true);
  await go(page, "keyboard-occlusion");
  assert.deepEqual(await readings(page), ["保存被遮挡", "保存可见"]);
  await trigger(page);
  assert.deepEqual(await readings(page), ["保存可见", "保存可见"]);
});

test("guide search respects composition, navigation, active results and keyboard focus", async t => {
  const page = await openGuide(t);
  if (!page) return;
  await page.click("#openpal");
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
  assert.equal(page.url(), guide);
  await search("zzz-no-such-entry");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  assert.equal(await active(), null);
  assert.equal(await page.$eval("#pal", p => p.open), true);
  await page.keyboard.press("Escape");
  assert.equal(await page.evaluate(() => document.activeElement.id), "openpal");
  await page.keyboard.down("Control");
  await page.keyboard.press("k");
  await page.keyboard.up("Control");
  await search("输入法");
  assert.equal(await page.$eval("#res .sel .origin", el => {
    const bounds = el.getBoundingClientRect(), q = document.querySelector("#q").getBoundingClientRect();
    return bounds.top >= q.bottom && bounds.right <= innerWidth;
  }), true, "source label stays clear of the query");
  await page.keyboard.press("Enter");
  await page.waitForSelector('[data-example="ime-commit"]');
  assert.equal(page.url(), guide + "#frontend/ime-commit");
  assert.equal(await page.evaluate(() => document.activeElement.tagName), "H1");
  await page.click("#openpal");
  await search("小数点");
  await page.click("#res .sel");
  await page.waitForSelector('[data-example="decimal-alignment"]');
  await page.reload();
  assert.equal(await page.$eval(".ab-card", card => card.dataset.example), "decimal-alignment");
});

test("copy falls back to a selected command including both installation lines", async t => {
  const page = await openGuide(t);
  if (!page) return;
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true }));
  for (const selector of [".ab-install", ".ab-request button"]) {
    await page.click(selector);
    await page.waitForSelector("#manual-copy[open]");
    const selected = await page.$eval("#copy-text", el => el.value.slice(el.selectionStart, el.selectionEnd));
    assert.equal(selected, await page.$eval(selector, el => el.dataset.copy));
    if (selector === ".ab-install") assert.equal(selected.split("\n").length, 2);
    await page.keyboard.press("Escape");
    assert.equal(await page.evaluate(selector => document.activeElement.matches(selector), selector), true);
  }
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", {
    value: { writeText: async value => { window.copied = value; } }
  }));
  await page.click(".ab-request button");
  assert.equal(await page.evaluate(() => window.copied), await page.$eval(".ab-request button", el => el.dataset.copy));
  assert.equal(await page.$eval("#manual-copy", dialog => dialog.open), false);
});
