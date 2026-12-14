"use strict";

const assert = require("node:assert/strict");
const path = require("node:path");
const { test } = require("node:test");
const { pathToFileURL } = require("node:url");
const { resolveBrowser } = require("../skill/scripts/browser-locate.cjs");
const { commands } = require("../skill/commands/commands.json");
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
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => {
    if (/^https?:/.test(request.url())) errors.push("unexpected network request " + request.url());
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
  const links = (selector) => page.$$eval(selector, (anchors) => anchors.map((a) => a.hash.slice("#frontend/".length)));
  const all = new Set();
  for (const first of await links(".ab-groups a")) {
    await go(page, first);
    for (const id of await links(".ab-cases a")) {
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
  assert.equal(all.size, 18);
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
    for (const demo of demos) {
      assert.ok(!seen.has(demo), demo);
      seen.add(demo);
    }
  }
  assert.equal(seen.size, 18);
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
  await page.waitForSelector("[data-sort]");
  await page.click(".ab-request a");
  await page.waitForSelector('[data-topic="table-sort"]');
  assert.equal(page.url(), guide + "#commands/components");
  await page.click("#openpal");
  await page.type("#q", "/focus-return");
  await page.keyboard.press("Enter");
  await page.waitForSelector('[data-topic="focus-return"]');
  assert.equal(page.url(), guide + "#commands/touch");
});
