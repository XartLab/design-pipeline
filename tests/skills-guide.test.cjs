"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const { pathToFileURL } = require("node:url");
const { resolveBrowser } = require("../skill/scripts/browser-locate.cjs");
const { commands } = require("../skill/commands/commands.json");
const { source, skills: originals } = require("../skill/vendor/emil-skills/manifest.json");
const { readSection } = require("../skill/scripts/guide-core.cjs");
const { loadCommandCatalog, routeCommand } = require("../skill/scripts/job-route-core.cjs");
const guide = pathToFileURL(path.resolve(__dirname, "../docs/skills/index.html")).href;

async function openGuide(t, width = 1280) {
  let executablePath;
  try {
    executablePath = resolveBrowser();
  } catch (error) {
    if (error.code === "TOOL_MISSING") return t.skip(error.message);
    throw error;
  }
  const puppeteer = require(process.env.DESIGN_PIPELINE_PUPPETEER_MODULE || "puppeteer-core");
  const args = process.getuid?.() === 0 ? ["--no-sandbox"] : [];
  const browser = await puppeteer.launch({ executablePath, args, headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage();
  // The machine's own animation setting must not decide the result.
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "no-preference" }]);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  // Files kept only on this machine (*.local.*) stay out, so the run matches a fresh checkout.
  await page.setRequestInterception(true);
  page.on("request", (request) => {
    if (/^https?:/.test(request.url())) errors.push("unexpected network request " + request.url());
    if (/\.local[./]/.test(request.url())) request.abort();
    else request.continue();
  });
  t.after(() => assert.deepEqual(errors, []));
  await page.setViewport({ width, height: 844 });
  await page.goto(guide);
  return page;
}

async function go(page, id) {
  await page.evaluate((id) => {
    location.hash = "#frontend/" + id;
  }, id);
  await page.waitForSelector(`[data-example="${id}"]`);
}

const readings = (page) => page.$$eval(".ab-reading", (nodes) => nodes.map((n) => n.textContent));
const trigger = (page) => page.click(".ab-trigger");

test("frontend examples link to built commands and show paired UI at phone and desktop widths", async (t) => {
  const page = await openGuide(t, 390);
  if (!page) return;
  const built = new Set(commands.filter((c) => c.status !== "planned").map((c) => "/design-pipeline:" + c.name));
  const catalog = loadCommandCatalog();
  const skills = await page.$$eval(".skill-rows a", links => links.map(a => a.hash));
  assert.equal(new Set(skills).size, built.size);
  const all = new Set();
  const sources = new Set();
  for (const hash of skills) {
    await page.evaluate(h => { location.hash = h; }, hash);
    await page.waitForFunction(h => document.querySelector("#side [aria-current]")?.hash === h, {}, hash);
    assert.ok(await page.$(".why p"), hash);
    assert.ok(await page.$(".skill-when p"), hash);
    const original = originals.find(s => hash === "#skills/" + s.name);
    const hrefs = await page.$$eval(".sources a", links => links.map(link => link.href));
    if (original) {
      const [file, section] = hrefs[0].split("#");
      assert.equal(file, source.repository + "/blob/" + source.revision + "/skills/" + original.name + "/SKILL.md");
      assert.ok(readSection(undefined, { reference: "emil/" + original.name, section }).markdown);
      sources.add(original.name);
    } else {
      assert.equal(hrefs.some(url => url.includes("emilkowalski/skills")), false);
    }
    for (const link of hrefs.filter(url => url.includes("/skill/references/"))) {
      const [, reference, section] = link.match(/references\/(.+)\.md#(.+)$/);
      assert.ok(readSection(undefined, { reference, section }).markdown);
    }
    const demos = await page.$$eval(".cm-demos a", links => links.map(a => a.hash.slice("#frontend/".length)));
    if (!demos.length) assert.equal(await page.$$eval(".cm-pair p", nodes => nodes.length), 2, hash);
    for (const id of demos) {
      assert.ok(!all.has(id), id);
      all.add(id);
      await go(page, id);
      const [invoke, request] = await page.$eval(".ab-request", (el) => [
        el.querySelector("code").textContent,
        el.querySelector("button").dataset.copy,
      ]);
      assert.ok(built.has(invoke), invoke);
      assert.ok(request.startsWith(invoke + " "), request);
      const title = await page.$eval("#ab-title", (el) => el.textContent);
      const direct = routeCommand({ catalog, query: request });
      assert.equal(direct.invoke, invoke, request);
      assert.ok(commands.find((command) => command.name === direct.command).edit, id);
      assert.ok(direct.practice?.action && direct.practice?.check, id);
      if (direct.practice.basis === "public") {
        const anchor = await page.$eval(".sources a", link => link.hash.slice(1));
        assert.equal(direct.practice.action, "designer-pipeline skill --reference emil/" + direct.practice.id + " --section " + anchor);
      }
      for (const query of [title, request.slice(invoke.length).trim()]) {
        const routed = routeCommand({ catalog, query });
        assert.equal(routed.invoke, invoke, query);
        assert.equal(routed.practice?.id, direct.practice.id, query);
      }
      assert.equal(await page.$$eval(".ab-stage", (stages) => stages.filter((s) => s.childElementCount).length), 2, id);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, id);
      assert.equal(
        await page.$$eval(".ab-half", (halves) =>
          halves.every((half) => {
            const rect = (selector) => half.querySelector(selector).getBoundingClientRect();
            const preview = rect(".ab-stage > :first-child");
            return preview.top >= rect(".ab-label").bottom && preview.bottom <= rect(".ab-caption").top;
          })
        ),
        true,
        `${id} must leave its labels and captions clear`
      );
    }
  }
  assert.equal(all.size, 29);
  assert.equal(sources.size, originals.length);
  await page.setViewport({ width: 1280, height: 820 });
  await page.click("#theme");
  await go(page, "market");
  await page.click('[data-level="4"]');
  assert.deepEqual(await page.$$eval(".ab-order input", (nodes) => nodes.map((n) => n.value)), ["", "99.98"]);
  await go(page, "sort");
  const volume = () => page.$$eval(".ab-table tbody tr:first-child button", (nodes) => nodes.map((n) => n.textContent));
  assert.deepEqual(await volume(), ["ETH", "BTC"]);
  await trigger(page);
  assert.deepEqual(await volume(), ["ETH", "SOL"]);
  for (const id of ["live-values", "loading", "decimal-alignment"]) {
    await go(page, id);
    const [a, b] = await readings(page);
    assert.match(a, /[1-9].* px$/, id);
    assert.match(b, / 0 px$/, id);
  }
  await go(page, "interrupt");
  await page.click(".ab-slow");
  await page.click(".ab-pause");
  assert.equal(await page.$eval(".ab-pause", (b) => b.textContent), "继续");
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await page.waitForFunction(() => document.querySelector(".ab-trigger").hidden);
  assert.equal(await page.$$eval(".ab-sheet", (nodes) => nodes.every((n) => n.getAnimations().length === 0)), true);
});

test("the home page finds a symptom or skill and waits for input composition", async t => {
  const page = await openGuide(t);
  if (!page) return;
  await page.focus("#problem");
  const find = query => page.$eval("#problem", (field, query) => {
    field.value = query;
    field.dispatchEvent(new Event("input"));
    return document.querySelector("#matches a")?.hash;
  }, query);
  for (const [symptom, hash] of [
    ["工具栏上的提示有点慢", "#skills/emil-design-eng"],
    ["the tooltips on our toolbar feel sluggish, can you fix them?", "#skills/emil-design-eng"],
    ["加载动画", "#skills/choreograph"],
    ["输入法", "#skills/forms"],
    ["/design-pipeline:craft", "#skills/emil-design-eng"],
    ["<img src=x>", undefined],
  ]) assert.equal(await find(symptom), hash, symptom);
  await page.keyboard.press("Escape");
  assert.equal(await page.$$eval("#matches a", links => links.length), 4);
  await page.keyboard.press("ArrowDown");
  assert.equal(await page.evaluate(() => document.activeElement.hash), "#skills/emil-design-eng");
  await page.keyboard.press("ArrowUp");
  await page.$eval("#problem", input => input.dispatchEvent(new CompositionEvent("compositionstart")));
  await find("实时行情");
  await page.keyboard.press("Enter");
  assert.equal(page.url(), guide);
  await page.$eval("#problem", input => input.dispatchEvent(new CompositionEvent("compositionend")));
  await page.keyboard.press("Enter");
  await page.waitForSelector('[data-example="live-prices"]');
});

test("a press keeps its target, commits only on activation and can be cancelled", async t => {
  const page = await openGuide(t);
  if (!page) return;
  await go(page, "press");
  const target = ".after .press-save";
  const box = () => page.$eval(target, button => button.getBoundingClientRect().toJSON());
  await page.hover(target);
  const initial = await box();
  await page.mouse.down();
  assert.deepEqual(await readings(page), ["已保存 0 次", "已按下"]);
  assert.deepEqual(await box(), initial);
  await page.mouse.move(10, 10);
  await page.mouse.up();
  assert.deepEqual(await readings(page), ["已保存 0 次", "已保存 0 次"]);
  await page.focus(target);
  await page.keyboard.down("Space");
  assert.deepEqual(await readings(page), ["已保存 0 次", "已按下"]);
  await page.keyboard.up("Space");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.querySelector(".after .ab-reading").textContent === "已保存 1 次");
  assert.deepEqual(await readings(page), ["已保存 1 次", "已保存 1 次"]);
});

test("an expanding transfer keeps one readable layer and reverses from the live size", async t => {
  const page = await openGuide(t);
  if (!page) return;
  await go(page, "upload");
  const sample = time => page.$eval(".study-time", (el, time) => {
    el.value = time;
    el.dispatchEvent(new Event("input"));
    return Array.from(document.querySelectorAll(".transfer"), button =>
      [button.clientWidth, ...Array.from(button.children, child => Number(getComputedStyle(child).opacity))]);
  }, time);
  const [a, b] = await sample(750);
  assert.equal(a[0], b[0]);
  assert.ok(a[1] > 0 && a[2] > 0 && b[1] === 0 && b[2] > 0);
  const width = await page.$eval(".after .transfer", button => {
    button.click();
    return button.clientWidth;
  });
  assert.equal(width, b[0]);
  await page.waitForFunction(() => document.querySelector(".ab-pause").textContent === "继续");
  assert.deepEqual(await readings(page), ["上传中", "上传中"]);
  await page.click(".before .transfer");
  await page.waitForFunction(() => document.querySelector(".ab-pause").textContent === "继续");
  assert.deepEqual(await readings(page), ["上传详情", "上传详情"]);
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await page.waitForFunction(() => document.querySelector(".ab-trigger").hidden);
  await page.click(".after .transfer");
  assert.deepEqual(await readings(page), ["上传中", "上传中"]);
});

test("toolbar intent survives a short gap, resets on exit and respects keyboard dismissal", async t => {
  const page = await openGuide(t);
  if (!page) return;
  await page.click('.quick-choices a[href="#skills/emil-design-eng"]');
  await page.waitForSelector('[data-example="tooltip"]');
  const target = i => '.after .hint-tools button[data-index="' + i + '"]';
  const hints = () => page.$$eval(".hint-tools", rows => rows.map(row =>
    row.querySelector('[role="tooltip"]:not([hidden])')?.textContent || ""));
  const sweep = (...indices) => page.evaluate(indices => {
    for (const i of indices) document.querySelectorAll(".after .hint-tools button")[i].dispatchEvent(new PointerEvent("pointerenter"));
  }, indices);
  await sweep(0, 1);
  assert.deepEqual(await hints(), ["", ""]);
  await page.waitForFunction(() => document.querySelectorAll('[role="tooltip"]:not([hidden])').length === 2);
  assert.deepEqual(await hints(), ["斜体", "斜体"]);
  await sweep(2);
  assert.deepEqual(await hints(), ["", "下划线"]);
  await page.$eval(".after .hint-tools", n => n.dispatchEvent(new PointerEvent("pointerleave")));
  await sweep(3);
  assert.deepEqual(await hints(), ["", ""]);
  await page.keyboard.press("Escape");
  await page.focus(target(2));
  assert.deepEqual(await hints(), ["下划线", "下划线"]);
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => document.activeElement?.getAttribute("aria-describedby") === null);
  await page.keyboard.press("Tab");
  assert.deepEqual(await hints(), ["删除线", "删除线"]);
  await page.keyboard.press("Enter");
  assert.equal(await page.$$eval('.hint-tools [aria-pressed="true"]', els => els.length), 2);
  await page.keyboard.press("Escape");
  assert.deepEqual(await hints(), ["", ""]);
  await page.click(".ab-trigger");
  await page.hover(target(0));
  await page.waitForFunction(() => document.querySelector('.after [role="tooltip"]:not([hidden])')?.textContent === "加粗");
  await page.hover(target(1));
  assert.deepEqual(await hints(), ["", "斜体"]);
  await page.hover("h1");
  assert.deepEqual(await hints(), ["", ""]);
});

test("paired geometry uses one seekable clock with a clean static endpoint and no stale playback", async t => {
  const page = await openGuide(t);
  if (!page) return;
  await page.click('.quick-choices a[href="#skills/choreograph"]');
  await page.waitForSelector('[data-example="geometry"]');
  const seek = time => page.$eval(".study-time", (track, time) => {
    track.value = time;
    track.dispatchEvent(new Event("input"));
  }, time);
  const lines = () => page.$$eval(".drawing-line", nodes => nodes.map(n => Number(n.style.strokeDashoffset)));
  const picture = () => page.$$eval(".geometry-study svg", nodes => nodes.map(n => Array.from(n.querySelectorAll(".drawing-line"), p => p.getAttribute("d"))));
  const [before, after] = await picture();
  assert.deepEqual(before, after);
  await seek(450);
  const motion = await lines();
  assert.equal(new Set(motion.slice(0,3)).size, 1);
  assert.ok(motion[3] < motion[4] && motion[4] < motion[5]);
  assert.equal(await page.$eval(".ab-pause", node => node.textContent), "继续");
  await page.click(".ab-slow");
  assert.deepEqual(await lines(), motion);
  await seek(1550);
  assert.deepEqual(await lines(), Array(6).fill(0));
  await page.click(".ab-trigger");
  await page.waitForFunction(() => +document.querySelector(".study-time").value > 0);
  await page.click(".ab-pause");
  assert.equal(await page.$eval(".ab-pause", node => node.textContent), "继续");
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await page.waitForFunction(() => document.querySelector(".ab-trigger").hidden);
  assert.deepEqual(await lines(), Array(6).fill(0));
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "no-preference" }]);
  await page.waitForFunction(() => !document.querySelector(".ab-trigger").hidden);
  await page.evaluate(() => { window.oldGuideTrack = document.querySelector(".study-time"); });
  await go(page, "live-prices");
  const snapshot = () => page.$$eval(".tick-table", nodes => nodes.map(n => n.textContent));
  const last = await page.evaluate(() => window.oldGuideTrack.value);
  const initial = await snapshot();
  await trigger(page);
  const updated = await snapshot();
  assert.equal(initial[0], initial[1]);
  assert.equal(updated[0], updated[1]);
  assert.notEqual(updated[0], initial[0]);
  assert.equal(await page.evaluate(() => window.oldGuideTrack.value), last);
});

test("paired actions distinguish composition, duplicate submits and out-of-order results", async (t) => {
  const page = await openGuide(t);
  if (!page) return;
  await go(page, "ime-commit");
  const drafts = () => page.$$eval(".ab-stage input", (nodes) => nodes.map((n) => n.value));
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
  assert.equal(await page.$eval(".after [data-name]", (n) => n.scrollWidth <= n.clientWidth && n.title.endsWith(".csv")), true);
  await go(page, "keyboard-occlusion");
  assert.deepEqual(await readings(page), ["保存被遮挡", "保存可见"]);
  await trigger(page);
  assert.deepEqual(await readings(page), ["保存可见", "保存可见"]);
});

test("guide search respects composition, navigation, active results and keyboard focus", async (t) => {
  const page = await openGuide(t);
  if (!page) return;
  await page.click("#openpal");
  const search = (value) =>
    page.$eval(
      "#q",
      (q, value) => {
        q.value = value;
        q.dispatchEvent(new Event("input"));
      },
      value
    );
  await search("动效");
  await page.keyboard.press("ArrowDown");
  const active = () => page.$eval("#q", (q) => q.getAttribute("aria-activedescendant"));
  assert.equal(await active(), "result-1");
  await page.$eval("#q", (input) => {
    const key = (key, detail) => input.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, ...detail }));
    key("Enter", { isComposing: true });
    key("Enter", { keyCode: 229 });
    input.dispatchEvent(new CompositionEvent("compositionstart"));
    key("ArrowUp");
    key("Enter");
    input.dispatchEvent(new CompositionEvent("compositionend"));
  });
  assert.equal(await active(), "result-1");
  assert.equal(await page.$eval("#pal", (p) => p.open), true);
  assert.equal(page.url(), guide);
  await search("zzz-no-such-entry");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  assert.equal(await active(), null);
  assert.equal(await page.$eval("#pal", (p) => p.open), true);
  await page.keyboard.press("Escape");
  assert.equal(await page.evaluate(() => document.activeElement.id), "openpal");
  await page.keyboard.down("Control");
  await page.keyboard.press("k");
  await page.keyboard.up("Control");
  await search("输入法");
  assert.equal(
    await page.$eval("#res .sel .origin", (el) => {
      const bounds = el.getBoundingClientRect(),
        q = document.querySelector("#q").getBoundingClientRect();
      return bounds.top >= q.bottom && bounds.right <= innerWidth;
    }),
    true,
    "source label stays clear of the query"
  );
  await page.keyboard.press("Enter");
  await page.waitForSelector('[data-example="ime-commit"]');
  assert.equal(page.url(), guide + "#frontend/ime-commit");
  assert.equal(await page.evaluate(() => document.activeElement.tagName), "H1");
  await page.click("#openpal");
  await search("小数点");
  await page.click("#res .sel");
  await page.waitForSelector('[data-example="decimal-alignment"]');
  await page.reload();
  assert.equal(await page.$eval(".ab-card", (card) => card.dataset.example), "decimal-alignment");
});

test("copy falls back to a selected command including both installation lines", async (t) => {
  const page = await openGuide(t);
  if (!page) return;
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true }));
  for (const selector of [".ab-install", ".ab-request button"]) {
    if (selector === ".ab-request button") await go(page, "tooltip");
    await page.click(selector);
    await page.waitForSelector("#manual-copy[open]");
    const selected = await page.$eval("#copy-text", (el) => el.value.slice(el.selectionStart, el.selectionEnd));
    assert.equal(selected, await page.$eval(selector, (el) => el.dataset.copy));
    if (selector === ".ab-install") assert.equal(selected.split("\n").length, 2);
    await page.keyboard.press("Escape");
    assert.equal(await page.evaluate((selector) => document.activeElement.matches(selector), selector), true);
  }
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (value) => {
          window.copied = value;
        },
      },
    })
  );
  await page.click(".ab-request button");
  assert.equal(await page.evaluate(() => window.copied), await page.$eval(".ab-request button", (el) => el.dataset.copy));
  assert.equal(await page.$eval("#manual-copy", (dialog) => dialog.open), false);
});

test("order book, sortable table and retry exercise real caller state", async (t) => {
  const page = await openGuide(t);
  if (!page) return;
  const value = (selector) => page.$eval(selector, (el) => el.value);
  const text = (selector) => page.$eval(selector, (el) => el.textContent);
  await go(page, "market");
  await page.type(".before .ab-order input", "99.92");
  await page.focus('[data-level="1"]');
  await page.keyboard.press("Enter");
  assert.equal(await value(".after .ab-order input"), "100.02");
  await page.$eval(".after .ab-order input", (field) => field.select());
  await page.keyboard.type("98.25");
  assert.equal(await page.$('[data-level][aria-pressed="true"]'), null);
  await page.click("#theme");
  assert.equal(await value(".after .ab-order input"), "98.25");
  await page.click('[data-level="5"]');
  assert.equal(await value(".before .ab-order input"), "99.92");
  assert.equal(await value(".after .ab-order input"), "99.97");

  await go(page, "sort");
  const rows = () => page.$$eval(".after tbody tr", (nodes) => nodes.map((n) => Array.from(n.cells, (c) => c.textContent)));
  await page.click(".after tbody tr:first-child button");
  await page.focus("[data-sort]");
  await page.keyboard.press("Enter");
  assert.deepEqual(await rows(), [
    ["SOL", "142", "91"],
    ["ETH", "3,210", "126"],
    ["BTC", "67,430", "348"],
  ]);
  assert.equal(await text('.after tbody button[aria-pressed="true"]'), "BTC");
  assert.equal(await text(".before .ab-current"), "已选 BTC");
  await page.click("[data-sort]");
  assert.deepEqual(
    (await rows()).map((row) => row[0]),
    ["ETH", "BTC", "SOL"]
  );
  assert.equal(await page.$eval("[aria-sort]", (el) => el.getAttribute("aria-sort")), "none");
  await page.click(".after tbody tr:last-child button");
  await page.click("[data-sort]");
  assert.equal(await text(".after .ab-current"), "已选 SOL");

  await go(page, "retry");
  const refresh = async () => {
    await page.click(".after .ab-filter button");
    await page.waitForSelector('.after .ab-filter button[aria-disabled="false"]');
  };
  await page.select(".after select", "SOL");
  assert.ok((await text(".after .ab-results")).includes("91"));
  await refresh();
  assert.equal(await value(".after select"), "SOL");
  assert.ok((await text(".after .ab-results")).includes("92"));
  await refresh();
  assert.equal(await value(".before select"), "");
  assert.equal(await value(".after select"), "SOL");
  assert.match(await text(".after .ab-alert"), /上次结果/);
  await refresh();
  assert.ok((await text(".after .ab-results")).includes("93"));
  await page.select(".after select", "XRP");
  assert.match(await text(".after .ab-results"), /没有匹配/);
  await page.select(".after select", "");
  assert.equal(await page.$$eval(".after .ab-results .ab-row", (rows) => rows.length), 4);
});

test("composition, form retries and stale query failures use the same controls as direct input", async (t) => {
  const page = await openGuide(t);
  if (!page) return;
  await go(page, "ime-commit");
  const after = ".after input";
  const value = () => page.$eval(after, (field) => field.value);
  await page.$eval(after, (field) => {
    field.value = "深圳";
    field.dispatchEvent(new CompositionEvent("compositionstart"));
    field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    field.dispatchEvent(new CompositionEvent("compositionend"));
    field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", keyCode: 229 }));
  });
  assert.equal(await value(), "深圳");
  await page.focus(after);
  await page.keyboard.press("Enter");
  assert.equal(await value(), "");
  assert.equal(await page.$eval(".after .ab-sent", (n) => n.textContent), "深圳");

  await go(page, "submit-once");
  const idle = () => page.waitForSelector('.after form[aria-busy="false"]');
  await idle();
  await page.$eval(after, (field) => field.select());
  await page.keyboard.type("ETH 100");
  await page.click(".ab-secondary");
  await page.focus(after);
  await page.keyboard.press("Enter");
  await page.click(".after form button");
  assert.deepEqual(await readings(page), ["发起 2 次", "发起 1 次"]);
  await idle();
  assert.equal(await value(), "ETH 100");
  assert.match(await page.$eval(".after .ab-alert", (n) => n.textContent), /保留/);
  await page.focus(after);
  await page.keyboard.press("Enter");
  await idle();
  assert.equal((await readings(page))[1], "发起 2 次");
  assert.match(await page.$eval(".after .ab-alert", (n) => n.textContent), /已保存 · ETH 100/);

  await go(page, "latest-result");
  await page.click(".ab-secondary");
  await page.waitForFunction(() => document.querySelector(".before .ab-list").textContent.includes("未能更新"));
  assert.deepEqual(await readings(page), ["请求失败", "深圳的结果"]);
  await page.$eval(after, (field) => {
    for (const q of ["上海", ""]) {
      field.value = q;
      field.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });
  await page.waitForFunction(() => document.querySelector(".before .ab-list").textContent.includes("上海"));
  assert.equal((await readings(page))[1], "已清空");
  assert.equal(await value(), "");
  await page.type(after, "constructor");
  await page.waitForFunction(() => document.querySelector(".after .ab-list").textContent.includes("没有匹配"));
});

test("direct target, file, menu, interrupted drawer and upload actions keep their results", async (t) => {
  const page = await openGuide(t);
  if (!page) return;
  const text = (selector) => page.$eval(selector, (n) => n.textContent);
  await go(page, "live-values");
  await page.click(".after .ab-cta");
  await trigger(page);
  assert.equal(await text(".after .ab-cta"), "取消");
  await go(page, "loading");
  await trigger(page);
  assert.equal(await page.$eval(".after .ab-cta", (b) => b.disabled), true);
  await page.waitForSelector(".after .ab-cta:enabled");
  await page.click(".after .ab-cta");
  assert.equal(await text(".after .ab-cta"), "已确认");
  await go(page, "long-content");
  const [file, data] = await page.$eval(".after a[download]", (a) => [a.download, decodeURIComponent(a.href.split(",")[1])]);
  assert.ok(file.endsWith(".csv") && file.length > 32);
  assert.deepEqual(data.split("\r\n"), ["symbol,price,volume", "ETH,3210,126", "BTC,67430,348", "SOL,142,91"]);
  await go(page, "popup-origin");
  await page.focus(".after .ab-popup button");
  await page.keyboard.press("Escape");
  assert.equal(await page.evaluate(() => document.activeElement.matches(".after [data-toggle]")), true);
  await page.keyboard.press("Enter");
  assert.equal(await page.evaluate(() => document.activeElement.matches(".after .ab-popup button")), true);
  await page.click(".after .ab-popup button:nth-child(2)");
  assert.equal((await readings(page))[1], "仅看收藏");
  await go(page, "interrupt");
  await page.click(".ab-slow");
  await trigger(page);
  await page.waitForFunction(() => document.querySelector(".after .ab-sheet").getAnimations()[0]?.currentTime > 55);
  await page.click(".ab-pause");
  await page.click(".after [data-toggle]");
  const [a, b] = await readings(page);
  assert.match(a, /跳变 [1-9]/);
  assert.equal(b, "跳变 0 px");
  await page.click(".after [data-toggle]");
  await page.waitForFunction(() => !document.querySelector(".after .ab-sheet").getAnimations().length);
  assert.equal(await page.$eval(".after [data-toggle]", (el) => el.getAttribute("aria-expanded")), "true");
  assert.equal(await page.$eval(".after .ab-sheet", (el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).m42), 0);
  await go(page, "stagger");
  await page.click(".after .ab-line");
  assert.equal((await readings(page))[1], "已选 1 项");
  await go(page, "neighbor-targets");
  const hits = await page.$$eval(".ab-tap", (nodes) =>
    nodes.map((node) => {
      const r = node.getBoundingClientRect();
      return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.dataset.delta || "miss";
    })
  );
  assert.deepEqual(hits, ["miss", "1"]);
  await page.click(".after [data-delta='1']");
  assert.equal(await text(".after .ab-bar small"), "4 项");
  await go(page, "keyboard-occlusion");
  await page.type(".after input", "A");
  await trigger(page);
  assert.equal(await page.$eval(".after input", (f) => f.value), "陈雨A");
  await page.click(".after .ab-cta");
  assert.equal(await text(".after .ab-cta"), "已保存");
  await go(page, "toast");
  await page.click(".ab-secondary");
  await page.waitForFunction(() => document.querySelector(".after .ab-toasts").textContent === "上传失败");
  await trigger(page);
  await page.waitForFunction(() => document.querySelector(".after .ab-toasts").textContent === "上传完成");
  assert.deepEqual(await readings(page), ["3 条通知", "1 条通知"]);
  await go(page, "latest-result");
  await go(page, "market");
  assert.equal(await page.$(".ab-list"), null);
});

test("swipe uses distance, release velocity and cancellation, with keyboard undo", async (t) => {
  const page = await openGuide(t);
  if (!page) return;
  await go(page, "swipe");
  const card = ".after .ab-swipe button";
  const ready = async (a, b) =>
    page.waitForFunction(
      (a, b) => {
        const cards = Array.from(document.querySelectorAll(".ab-swipe button"));
        return cards.length === 2 && cards.every((c, i) => !c.getAnimations().length && c.dataset.state === (i ? b : a));
      },
      { timeout: 4300 },
      a,
      b
    );
  await trigger(page);
  await ready("ready", "archived");
  await page.click(card);
  await ready("ready", "ready");
  const [x, y, width] = await page.$eval(card, (el) => {
    const rect = el.getBoundingClientRect();
    return [rect.left + 28, rect.top + 32, rect.width];
  });
  await page.$eval(card, (el) =>
    el.addEventListener("pointerdown", (e) => {
      window.testDragPointer = e.pointerId;
    })
  );
  const drag = async (distance) => {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + distance, y, { steps: 3 });
  };
  await drag(64);
  const offsets = await page.$$eval(".ab-swipe button", (cards) =>
    cards.map((c) => new DOMMatrixReadOnly(getComputedStyle(c).transform).m41)
  );
  assert.ok(
    offsets.every((value) => Math.abs(value - 64) < 1),
    String(offsets)
  );
  // A short drag held still before release has no remaining momentum.
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 140)));
  await page.mouse.up();
  await ready("ready", "ready");
  await drag(width * 0.6);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  assert.deepEqual(await readings(page), ["待处理", "待处理"]);
  await drag(width * 0.6);
  await page.$eval(card, (el) => el.dispatchEvent(new PointerEvent("pointercancel", { pointerId: window.testDragPointer })));
  await page.mouse.up();
  await ready("ready", "ready");
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await drag(width * 0.55);
  await page.mouse.up();
  await ready("archived", "archived");
  await page.focus(card);
  await page.keyboard.press("Enter");
  await ready("ready", "ready");
  await page.keyboard.press("Space");
  await ready("archived", "archived");
  await page.click(".ab-secondary");
  await ready("ready", "ready");

  // Inject real pointer input on Chromium's clock so the velocity checks are independent of runner speed.
  const cdp = await page.createCDPSession();
  for (const [ms, expected] of [
    [55, "archived"],
    [0, "ready"],
  ]) {
    const start = await page.evaluate(() => (performance.timeOrigin + performance.now() - 120) / 1000);
    for (const [type, dx, elapsed] of [
      ["mousePressed", 0, 0],
      ["mouseMoved", 65, ms],
      ["mouseReleased", 65, ms],
    ]) {
      await cdp.send("Input.dispatchMouseEvent", {
        type,
        x: x + dx,
        y,
        button: "left",
        buttons: type === "mouseReleased" ? 0 : 1,
        clickCount: type === "mouseMoved" ? 0 : 1,
        timestamp: start + elapsed / 1000,
      });
    }
    await ready("ready", expected);
    await page.click(".ab-secondary");
  }
});

test("the selection tracks keys immediately and keeps the same result without motion", async (t) => {
  const page = await openGuide(t);
  if (!page) return;
  await go(page, "key-repeat");
  const list = ".after [role=listbox]";
  const selection = () =>
    page.$$eval(".ab-keys-list", (lists) =>
      lists.map((el) => {
        const active = document.getElementById(el.getAttribute("aria-activedescendant"));
        return active?.getAttribute("aria-selected") === "true" ? active.firstElementChild.textContent : null;
      })
    );
  await page.focus(list);
  await page.keyboard.press("ArrowDown");
  assert.deepEqual(await selection(), ["BTC", "BTC"]);
  const [a, b] = await readings(page);
  assert.match(a, /[1-9]\d* px$/);
  assert.match(b, / 0 px$/);
  await page.keyboard.press("End");
  await page.keyboard.press("ArrowUp");
  assert.deepEqual(await selection(), ["SOL", "SOL"]);
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  // The page answers the setting's change event, which comes with a later frame: replaying before it
  // lets that answer overwrite the last reading.
  await page.waitForFunction(() => [...document.querySelectorAll(".ab-reading")].every((node) => node.textContent === "选中 SOL"));
  await trigger(page);
  await page.waitForFunction(() => document.querySelector(".after [aria-selected=true] span")?.textContent === "AVAX");
  assert.deepEqual(await selection(), ["AVAX", "AVAX"]);
  assert.ok((await readings(page)).every((value) => value.endsWith(" 0 px")));
  await page.click(".before [role=option]");
  assert.deepEqual(await selection(), ["ETH", "ETH"]);
});

test("inset geometry, reversible copy, dialog controls and drawer filters work in place", async (t) => {
  const page = await openGuide(t);
  if (!page) return;
  await go(page, "nested-radius");
  await page.focus(".after input[type=range]");
  for (const key of ["Home", "End", "ArrowLeft"]) {
    await page.keyboard.press(key);
    const values = await page.$$eval(".ab-frame", (panels) =>
      panels.map((el) => {
        const outer = getComputedStyle(el);
        const inner = getComputedStyle(el.firstElementChild);
        return [outer.borderTopLeftRadius, outer.paddingLeft, inner.borderTopLeftRadius].map((v) => parseFloat(v));
      })
    );
    assert.equal(values[0][1], values[1][1]);
    assert.equal(values[0][2], values[0][0]);
    assert.equal(values[1][2] + values[1][1], values[1][0]);
  }
  await go(page, "confirm-copy");
  const labels = () => page.$$eval(".ab-confirm .ab-cta", (els) => els.map((el) => el.textContent));
  assert.deepEqual(await labels(), ["确定", "移除 ETH"]);
  await page.click(".after .ab-confirm .ab-cta");
  assert.deepEqual(await readings(page), ["自选 2 项", "自选 2 项"]);
  assert.deepEqual(await labels(), ["撤销", "撤销"]);
  await page.keyboard.press("Enter");
  assert.deepEqual(await readings(page), ["自选 3 项", "自选 3 项"]);
  await trigger(page);
  assert.deepEqual(await labels(), ["确定", "移除 BTC"]);
  await page.click(".before .ab-confirm .ab-small");
  assert.deepEqual(await readings(page), ["自选 3 项", "自选 3 项"]);
  await go(page, "dialog-motion");
  assert.deepEqual(await readings(page), ["原速 480 ms", "原速 190 ms"]);
  await page.focus(".after .ab-popup button");
  await page.keyboard.press("Escape");
  assert.equal(await page.evaluate(() => document.activeElement.matches(".after [data-toggle]")), true);
  await page.keyboard.press("Enter");
  assert.equal(await page.evaluate(() => document.activeElement.matches(".after [role=dialog] button")), true);
  await page.keyboard.press("Enter");
  assert.equal(await page.$$eval(".ab-popup", (dialogs) => dialogs.every((el) => el.hidden)), true);
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await go(page, "interrupt");
  await page.click('.after [data-filter="已收藏"]');
  await page.keyboard.press("Escape");
  assert.equal(await page.$$eval(".ab-sheet", (sheets) => sheets.every((el) => el.inert)), true);
  await page.keyboard.press("Enter");
  assert.deepEqual(await page.$$eval(".ab-sheet [aria-pressed=true]", (nodes) => nodes.map((n) => n.textContent)), [
    "已收藏",
    "已收藏",
  ]);
});

test("the home is a catalog and a skill page leads with its position and command", async (t) => {
  const page = await openGuide(t, 390);
  if (!page) return;
  const built = commands.filter((c) => c.status !== "planned").map((c) => "/design-pipeline:" + c.name);
  const home = await page.evaluate(() => ({
    count: document.querySelector(".guide-count").textContent,
    install: document.querySelector(".install pre").textContent,
    copied: document.querySelector(".ab-install").dataset.copy,
    cards: Array.from(document.querySelectorAll(".skill-rows code"), (code) => code.textContent),
    lefts: Array.from(document.querySelectorAll(".skill-rows a"), (a) => a.getBoundingClientRect().left).slice(0, 2),
    usage: Array.from(document.querySelectorAll(".usage button"), (button) => button.dataset.copy),
    questions: document.querySelectorAll(".faq details").length,
    overflow: document.documentElement.scrollWidth > innerWidth,
  }));
  assert.equal(home.count, built.length + " 个技能");
  assert.equal(home.install, home.copied);
  assert.deepEqual([...home.cards].sort(), [...built].sort());
  assert.equal(home.lefts[0], home.lefts[1]);
  assert.equal(home.overflow, false);
  const [described, named] = home.usage;
  const routed = routeCommand({ catalog: loadCommandCatalog(), query: named });
  assert.equal(named, routed.invoke + " " + described);
  assert.equal(home.questions, 5);
  await page.click(".faq summary");
  assert.equal(await page.$eval(".faq details", (details) => details.open), true);
  await page.click(".guide-home .pager a:last-child");
  await page.waitForSelector(".capability");
  const order = await page.evaluate(() => {
    const parts = [".cm-back", ".guide-count", "h1", ".skill-intro .cm-action", ".skill-effect", ".skill-when", ".requests", ".capability .skill-rows", ".sources", ".capability .pager"];
    const nodes = parts.map((selector) => document.querySelector(selector));
    return {
      missing: parts.filter((_, i) => !nodes[i]),
      ordered: nodes.every((node, i) => !i || nodes[i - 1].compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING),
      position: document.querySelector(".guide-count").textContent,
      columns: new Set(Array.from(document.querySelectorAll(".capability > *"), (node) => node.getBoundingClientRect().left)).size,
    };
  });
  assert.deepEqual(order.missing, []);
  assert.ok(order.ordered);
  assert.match(order.position, new RegExp("^技能 1 / " + built.length + " · "));
  assert.equal(order.columns, 1);
  await page.setViewport({ width: 1280, height: 844 });
  assert.equal(await page.$eval(".capability", (el) => new Set(Array.from(el.children, (node) => node.getBoundingClientRect().left)).size), 1);
  await page.click(".cm-back");
  await page.waitForSelector(".guide-home");
  const lefts = await page.$$eval(".skill-rows a", (links) => links.slice(0, 2).map((a) => a.getBoundingClientRect().left));
  assert.ok(lefts[1] > lefts[0]);
});

test("the guide exposes every installed command, request and linked demo through the same search", async (t) => {
  const page = await openGuide(t);
  if (!page) return;
  const catalog = loadCommandCatalog();
  const names = commands.filter((command) => command.status !== "planned").map((command) => command.name);
  await page.click(".ab-links a");
  await page.waitForSelector(".cm-list");
  const hrefs = await page.$$eval(".cm-list a", (links) => links.map((a) => a.hash));
  assert.deepEqual([...hrefs].sort(), names.map((name) => "#commands/" + name).sort());
  const seen = new Set();
  for (const hash of hrefs) {
    await page.evaluate((hash) => {
      location.hash = hash;
    }, hash);
    const command = hash.slice("#commands/".length);
    const invoke = "/design-pipeline:" + command;
    await page.waitForFunction(
      (invoke) => document.querySelector(".cm-action code")?.textContent === invoke,
      { timeout: 3900 },
      invoke
    );
    const [tasks, demos, overflow] = await page.evaluate(() => [
      Array.from(document.querySelectorAll("[data-topic]"), (el) => [el.dataset.topic, el.querySelector("button").dataset.copy]),
      Array.from(document.querySelectorAll(".cm-demos a"), (a) => a.hash),
      document.documentElement.scrollWidth > innerWidth,
    ]);
    assert.equal(overflow, false, command);
    assert.deepEqual(
      tasks,
      catalog.routes[command].practices.map((item) => [item.id, invoke + " " + item.example]),
      command
    );
    for (const [id, query] of tasks) {
      const result = routeCommand({ query, catalog });
      assert.equal(result.command, command);
      assert.equal(result.practice.id, id, query);
    }
    if (commands.find((entry) => entry.name === command).edit) assert.ok(demos.length, "missing example for " + invoke);
    for (const demo of demos) {
      assert.ok(!seen.has(demo), demo);
      seen.add(demo);
    }
  }
  assert.equal(seen.size, 29);
  await page.click("#openpal");
  const lookups = names.flatMap((name) => {
    const invoke = "/design-pipeline:" + name;
    const topics = catalog.routes[name].practices.map((item) => "/" + item.id);
    return [name, invoke, ...topics].map((query) => [query, invoke]);
  });
  const missed = await page.$eval(
    "#q",
    (input, cases) =>
      cases.filter(([query, invoke]) => {
        input.value = query;
        input.dispatchEvent(new Event("input"));
        return document.querySelector("#res .sel small")?.textContent !== invoke;
      }),
    lookups
  );
  assert.deepEqual(missed, []);
  await page.keyboard.press("Escape");
  await page.click("#openpal");
  await page.type("#q", "/design-pipeline:components");
  await page.keyboard.press("Enter");
  await page.waitForSelector('[data-topic="table-sort"]');
  assert.equal(page.url(), guide + "#commands/components");
  await page.click('.cm-demos a[href="#frontend/sort"]');
  await page.waitForFunction(() => location.hash === "#frontend/sort" && document.querySelector("[data-sort]"));
  await page.click(".ab-request a");
  await page.waitForSelector('[data-topic="table-sort"]');
  assert.equal(page.url(), guide + "#commands/components");
  await page.click("#openpal");
  await page.type("#q", "/focus-return");
  await page.keyboard.press("Enter");
  await page.waitForSelector('[data-topic="focus-return"]');
  assert.equal(page.url(), guide + "#commands/touch");
});

test("every Vibe Design Tip has a page with its comparison, its prompt and a request that routes to it", async (t) => {
  const page = await openGuide(t);
  if (!page) return;
  const catalog = loadCommandCatalog();
  const companions = Object.values(catalog.routes).flatMap((route) => route.practices.filter((item) => item.basis === "companion"));
  await page.evaluate(() => { location.hash = "#tips"; });
  await page.waitForSelector(".tip-grid");
  const links = await page.$$eval(".tip-grid a", (nodes) => nodes.map((a) => a.hash.slice("#frontend/".length)));
  assert.deepEqual([...links].sort(), companions.map((item) => item.id.slice("kubai-".length)).sort());
  assert.equal(await page.$$eval(".tip-grid em", (nodes) => nodes.length), 0, "a tip has no comparison yet");
  // The index is laid out like a skill page and filters by category in place.
  assert.deepEqual(
    await page.evaluate(() => [".skill-intro .crumb a", ".skill-layout > .skill-content .tip-filter", ".skill-notes .cm-action [data-copy]", ".skill-notes section:nth-of-type(2) a[href^='#skills/']", ".skill-notes .sources a"].filter((selector) => !document.querySelector(selector))),
    [], "the tips index is missing parts of the skill page template");
  const groups = await page.$$eval("[data-category]", (sections) => sections.map((section) => [section.dataset.category, section.querySelectorAll(".tip-grid a").length]));
  assert.equal(await page.$$eval(".tip-filter button", (buttons) => buttons.length), groups.length + 1);
  for (const [key, count] of groups) {
    await page.click(`.tip-filter [data-filter="${key}"]`);
    assert.deepEqual(await page.evaluate(() => [[...document.querySelectorAll("[data-category]:not([hidden])")].map((section) => section.dataset.category).join(), document.querySelectorAll("[data-category]:not([hidden]) .tip-grid a").length, document.querySelector(".tip-filter [aria-pressed=true]").dataset.filter]), [key, count, key]);
  }
  await page.click('.tip-filter [data-filter="all"]');
  assert.equal(await page.$$eval("[data-category]:not([hidden]) .tip-grid a", (nodes) => nodes.length), links.length);
  for (const id of links) {
    await go(page, id);
    const practice = companions.find((item) => item.id === "kubai-" + id);
    const [invoke, request, title, outline] = await page.evaluate(() => [
      document.querySelector(".ab-request code").textContent,
      document.querySelector(".ab-request button").dataset.copy,
      document.querySelector("#ab-title").textContent,
      document.querySelectorAll(".tip-outline li, .tip-prompt-text").length,
    ]);
    assert.ok(outline, id + " shows neither its prompt nor its headings");
    // A tip page is laid out like a skill page: the same sections and the same notes column.
    const [template, skill] = await page.evaluate(() => [
      [".skill-layout > .skill-content > .skill-when p", ".skill-effect > #frontend", ".tip-prompt details:not([open])", ".requests .cm-action [data-copy]", ".skill-notes .cm-action code", ".skill-notes .sources a"].filter((selector) => !document.querySelector(selector)),
      document.querySelector(".skill-notes section:nth-of-type(2) a")?.hash,
    ]);
    assert.deepEqual(template, [], id + " is missing parts of the skill page template");
    assert.match(skill, /^#skills\//, id + " does not link the skill that owns its command");
    for (const query of [request, title, request.slice(invoke.length).trim()]) {
      const routed = routeCommand({ catalog, query });
      assert.equal(routed.invoke, invoke, query);
      assert.equal(routed.practice?.id, practice.id, query);
    }
    assert.equal(await page.$$eval(".ab-stage", (stages) => stages.filter((s) => s.childElementCount).length), 2, id);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, id);
    assert.equal(
      await page.$$eval(".ab-half", (halves) =>
        halves.every((half) => {
          const rect = (selector) => half.querySelector(selector).getBoundingClientRect();
          const preview = rect(".ab-stage > :first-child");
          return preview.top >= rect(".ab-label").bottom && preview.bottom <= rect(".ab-caption").top;
        })
      ),
      true,
      `${id} must leave its labels and captions clear`
    );
  }
});

test("every tip comparison plays by itself under one bar: replay, pause and slow", async (t) => {
  const page = await openGuide(t);
  if (!page) return;
  const wall = () => page.$eval(".ab-half:last-child .tip-wall", (node) => node.dataset.wall);
  const clock = () => page.evaluate(() => GuideTips.clock.performance.now());
  const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
  // The next variant comes with each replay; press until B's reading names the one wanted.
  const until = async (pattern, named) => {
    const reads = (source, yes) => page.waitForFunction((source, yes) => new RegExp(source).test(document.querySelectorAll(".ab-reading")[1].textContent) === yes, { timeout: 8000 }, source, yes);
    for (let n = 0; n < 8 && !pattern.test((await readings(page))[1]); n++) {
      await trigger(page);
      // Some readings name the variant only once the run is under way.
      if (named) await reads(named.source, false).catch(() => {}).then(() => reads(named.source, true));
    }
    assert.match((await readings(page))[1], pattern);
  };

  // The bar is the same on every one: no sliders, no selects, no switch of its own.
  for (const id of await page.evaluate(() => GuideTips.rows.map((row) => row[0]))) {
    await go(page, id);
    assert.deepEqual(await page.$$eval(".ab-controls > :not(.ab-live)", (nodes) => nodes.map((node) => node.tagName + " " + node.textContent)),
      ["BUTTON 重播", "BUTTON 暂停", "BUTTON 0.25× 慢放"], `${id}: a tip comparison's bar is 重播, 暂停, 0.25× 慢放; a parameter belongs in the comparison, not in the bar`);
  }

  await go(page, "liquid-glass");
  assert.equal(await wall(), "0");
  await page.waitForFunction(() => document.querySelector(".ab-half:last-child .tip-wall").dataset.wall === "1", { timeout: 6000 });

  // 暂停 holds the clock, so nothing replays and nothing moves; 重播 starts it again.
  await page.click(".ab-pause");
  assert.equal(await page.$eval(".ab-pause", (button) => button.textContent), "继续");
  const [held, at] = [await wall(), await clock()];
  await sleep(3600);
  assert.equal(await wall(), held, "nothing may move by itself while paused");
  assert.equal(await clock(), at, "the comparison clock must stand still while paused");
  await trigger(page);
  assert.equal(await page.$eval(".ab-pause", (button) => button.textContent), "暂停");
  assert.notEqual(await wall(), held);

  // 0.25× 慢放 runs the clock at a quarter of real time and holds the card's animations to it.
  await go(page, "elastic-entrances");
  await page.click(".ab-slow");
  assert.equal(await page.$eval(".ab-slow", (button) => button.getAttribute("aria-pressed") + " " + button.textContent), "true 1× 正常");
  const ratio = await page.evaluate(async () => {
    const start = [GuideTips.clock.performance.now(), performance.now()];
    await new Promise((done) => setTimeout(done, 800));
    return (GuideTips.clock.performance.now() - start[0]) / (performance.now() - start[1]);
  });
  assert.ok(Math.abs(ratio - 0.25) < 0.02, "clock ratio " + ratio);
  await trigger(page);
  await page.waitForFunction(() => document.querySelector(".ab-card").getAnimations({ subtree: true }).length > 0, { timeout: 4000 });
  await sleep(60);
  assert.deepEqual(await page.$eval(".ab-card", (card) => [...new Set(card.getAnimations({ subtree: true }).map((a) => a.playbackRate))]), [0.25]);

  // A variant is no longer picked from a menu: replays walk through them.
  await go(page, "shockwave-glow");
  await until(/霜$/);
  await page.waitForFunction(() => document.querySelectorAll(".tip-halo")[1].style.background.includes("radial-gradient"));
  assert.equal(await page.$eval(".tip-halo", (halo) => halo.style.background), "");
  await page.click(".ab-pause");
  const frozen = await page.$$eval(".tip-halo", (halos) => halos[1].style.background);
  await sleep(1500);
  assert.equal(await page.$$eval(".tip-halo", (halos) => halos[1].style.background), frozen, "the halo must hold while paused");
  await page.click(".ab-pause");
  await page.waitForFunction(
    () => document.querySelectorAll(".tip-halo")[1].style.background === "" && !document.querySelector(".tip-wave [style*=translate]"),
    { timeout: 5000 }
  );

  await go(page, "streaming-text");
  await until(/^解码/, /，积压/);
  await page.waitForFunction(
    () => {
      const [raw, paced] = [...document.querySelectorAll(".tip-answer")].map((node) => node.textContent);
      return raw.length > 90 && raw === paced && !document.querySelector(".tip-answer [data-s], .tip-answer [class]");
    },
    { timeout: 15000 }
  );
  assert.deepEqual(await readings(page), ["已写完", "已写完"]);
});

test("tip comparisons decide with the tool's own rule functions", async (t) => {
  const page = await openGuide(t);
  const rules = { ...require("../skill/tools/room-model/room-model.cjs"), ...require("../skill/tools/rule-model/rule-model.cjs") };
  assert.deepEqual(await page.evaluate(() => Object.keys(GuideRules).sort()), Object.keys(rules).sort());
  const calls = [["stagger", [2, { kind: "book", intensity: 42, pages: 4 }]], ["neighbourShift", [1, 3, 5, 12]], ["hoverIntent", [{ type: "delay", size: "card" }]],
    ["chooseOverlay", [{ about: "action", reversible: false, scope: "item", anchored: true }]], ["chooseWait", [{ shape: "content", durationMs: 900, layoutKnown: true }]],
    ["placeOverlay", [{ x: 300, y: 380, width: 24, height: 24 }, { width: 160, height: 300 }, { width: 400, height: 420 }, { stickyTop: 40, stickyBottom: 44 }]]];
  for (const [name, args] of calls) assert.deepEqual(await page.evaluate((name, args) => GuideRules[name](...args), name, args), rules[name](...args), name);
  // A rule the tool already has is called, never written out again beside it.
  for (const file of ["tips-material.js", "tips-motion.js", "tips-parts.js", "tips-layout.js"]) {
    const source = fs.readFileSync(path.join(__dirname, "../docs/skills", file), "utf8");
    assert.doesNotMatch(source, /0\.7 \*\* |inTriangle|28 \* \(open/, `${file} writes out a rule that GuideRules has: call GuideRules instead`);
    assert.match(source, /GuideRules\./, `${file} calls no rule function`);
  }
});
