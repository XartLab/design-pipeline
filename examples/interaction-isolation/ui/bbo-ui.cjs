"use strict";
// SIM deliberately has no eligible peer. Measure that state and prove that a separate
// display setting survives a browser and service restart, without seeding the replay.
const { createHash } = require("node:crypto");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
module.exports = async ({ page, runCommand, restart, data, feeds }) => {
  assert(!feeds, "run the SIM case without injected feeds");
  const report = {
    synthetic: true,
    provenance: {
      caseSha256: createHash("sha256").update(fs.readFileSync(__filename)).digest("hex"),
      source: "Application SIM datafeed, clock-driven. Raw upstream quotes are not captured.",
    },
    steps: [],
    externalRequests: [],
    errors: [],
    httpErrors: [],
  };
  const mark = (label, evidence) => report.steps.push({ label, evidence });
  const watch = () => {
    assert(["127.0.0.1", "localhost"].includes(new URL(page.url()).hostname));
    page.setDefaultTimeout(18000);
    page.on("pageerror", (err) => report.errors.push(err.message.slice(0, 150)));
    page.on("response", (response) => {
      if (response.status() >= 400) report.httpErrors.push([response.status(), new URL(response.url()).pathname]);
    });
    page.on("request", (req) => {
      const u = new URL(req.url());
      if (["https:", "http:"].includes(u.protocol) && !["127.0.0.1", "localhost"].includes(u.hostname))
        report.externalRequests.push(u.hostname);
    });
  };
  const button = (name) => page.getByRole("button", { name, exact: true });
  const table = () => page.getByRole("table", { name: "订单簿", exact: true });
  const side = (name) =>
    table().locator('.kc-ob-side[data-side="' + name + '"] .kc-ob-row:not([data-empty]) [data-col=price]');
  const layout = () => page.getByRole("tabpanel", { name: "布局", exact: true });
  const dir = () => layout().getByRole("combobox", { name: "盘口方向", exact: true });
  const shot = async (name) => page.screenshot({ path: path.join(data, "bbo-" + name + ".png"), timeout: 9000 });
  async function state() {
    return page.evaluate(() => {
      const archive = JSON.parse(localStorage.getItem("katana.console.workspace.v1") ?? "{}");
      const books =
        archive.workspaces
          ?.find((w) => w.id === archive.activeWorkspaceId)
          ?.layout.panes.flatMap((p) =>
            p.widgets
              .filter((w) => w.kind === "orderBook")
              .map((w) => ({
                id: w.id,
                selected: p.widgets[p.activeWidgetIndex]?.id === w.id,
                symbol: w.symbol,
                mode: w.config.settings.mode ?? null,
                extraVenues: w.config.settings.extraVenues ?? "",
              })),
          ) ?? [];
      return books;
    });
  }
  async function verifyBook(hasAsk) {
    await table().waitFor({ state: "visible", timeout: 20000 });
    await side("bid").first().waitFor();
    await side("ask")
      .first()
      .waitFor({ state: hasAsk ? "visible" : "detached" });
    const visible = await table().evaluate((el) =>
      ["bid", "ask"].map((side) => {
        const prices = [
          ...el.querySelectorAll(
            '.kc-ob-side[data-side="' + side + '"] .kc-ob-row:not([data-empty]) [data-col=price]',
          ),
        ].map((c) => Number(c.innerText));
        return {
          rows: prices.length,
          price: prices.length ? (side === "bid" ? Math.max(...prices) : Math.min(...prices)) : null,
        };
      }),
    );
    assert(Number.isFinite(visible[0].price) && visible[0].price > 0);
    if (hasAsk) assert(visible[1].price > visible[0].price);
    else assert.equal(visible[1].rows, 0);
    assert.equal(await page.locator(".kc-book-sources").count(), 0);
    return visible;
  }
  async function settings(expected) {
    await button("订单簿设置").click();
    await layout().waitFor();
    const notice = layout().getByText("没有已连接且盘口和成交数量可合并的其他交易所", { exact: true });
    await notice.scrollIntoViewIfNeeded();
    const venue = layout().getByRole("checkbox", { name: /SIM.*当前交易所/ });
    await venue.waitFor();
    assert(await venue.isChecked());
    assert(await venue.isDisabled());
    assert.equal(await layout().locator(".kc-book-options [role=checkbox]:enabled").count(), 0);
    assert.equal(await dir().getAttribute("title"), expected);
    return {
      tab: await page.locator("aside.kc-dock").locator("[role=tab][aria-selected=true]").innerText(),
      venue: await layout().locator(".k-ck label").first().innerText(),
      checked: await venue.isChecked(),
      disabled: await venue.isDisabled(),
      availableExtraVenues: await layout().locator(".kc-book-options [role=checkbox]:enabled").count(),
      notice: await notice.innerText(),
      direction: await dir().getAttribute("title"),
    };
  }
  async function change(target) {
    await dir().click();
    await page.getByRole("option", { name: target, exact: true }).click();
    await page.getByRole("option", { name: target, exact: true }).waitFor({ state: "hidden" });
    assert.equal(await dir().getAttribute("title"), target);
    await page.locator("aside.kc-dock").getByRole("button", { name: "完成", exact: true }).click();
    await layout().waitFor({ state: "hidden" });
  }
  async function saved(mode) {
    await page.waitForFunction((mode) => {
      const a = JSON.parse(localStorage.getItem("katana.console.workspace.v1") ?? "{}");
      return a.workspaces?.some((w) =>
        w.layout.panes.some((p) =>
          p.widgets.some((t) => t.kind === "orderBook" && t.config.settings.mode === mode),
        ),
      );
    }, mode);
    const books = await state();
    assert.equal(books.length, 1);
    assert.equal(books[0].mode, mode);
    assert.equal(books[0].extraVenues, "");
    assert.match(books[0].symbol, /\.SIM$/);
    assert(books[0].selected);
    return books[0];
  }
  try {
    watch();
    await button("连接模拟行情").waitFor({ timeout: 24000 });
    assert.equal((await state()).length, 0);
    mark("fresh desk", { orderBooks: 0, connectionButton: "连接模拟行情" });
    await button("连接模拟行情").click();
    await page
      .locator(".kc-panel")
      .filter({ has: page.locator(".kc-chart-plot") })
      .first()
      .getByRole("button", { name: /^品种：/ })
      .first()
      .waitFor({ timeout: 22000 });
    await runCommand(page, "订单簿");
    const both = await verifyBook(true);
    mark("SIM only, both sides", { display: both, stored: await state() });
    await shot("both");
    mark("no eligible other venue", await settings("双边"));
    await shot("eligibility");
    await change("买盘");
    const bids = await verifyBook(false),
      first = await saved("bids");
    mark("changed to bids only", { display: bids, stored: first });
    await shot("before-restart");
    const fresh = await restart();
    page = fresh.page;
    watch();
    const restoredBids = await verifyBook(false),
      persisted = await saved("bids");
    assert.deepEqual(persisted, first);
    mark("after browser and service restart", {
      display: restoredBids,
      stored: persisted,
      settings: await settings("买盘"),
    });
    await shot("restart");
    await change("双边");
    const after = await verifyBook(true);
    mark("reverted to both sides after restart", { display: after, stored: await state() });
    await shot("reverted");
    assert.deepEqual(report.externalRequests, []);
    assert.deepEqual(report.errors, []);
    assert.deepEqual(
      report.httpErrors.filter(([code, url]) => code !== 404 || url !== "/watch/cn/rules"),
      [],
    );
    report.passed = true;
  } catch (error) {
    if (!page.isClosed()) await shot("error").catch(() => {});
    report.error = error.message.slice(0, 250);
    throw error;
  } finally {
    fs.writeFileSync(path.join(data, "bbo-ui.json"), JSON.stringify(report, null, 2));
  }
  return report;
};
