"use strict";
// Run only with the companion loopback runner and its synthetic feeds.
// Directly read the native order book table. Never substitute the adjacent depth panel,
// the last price, a mid or an empty level for the top nonempty price on each side.
const { createHash } = require("node:crypto");
const digest = (value) => createHash("sha256").update(value).digest("hex");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
module.exports = async ({ page, feeds, restart, data, runCommand, origin, openApp }) => {
  assert(feeds?.updateOkx && feeds?.updateBinance);
  const local = (url) => assert(["127.0.0.1", "localhost"].includes(new URL(url).hostname));
  local(origin);
  local(feeds.okx.url);
  local(feeds.okx.wsUrl);
  for (const url of JSON.stringify(feeds.binance.endpoints).match(/(?:wss?|https?):[^"]+/g) || []) local(url);
  let round = 0;
  const instrumentRef = "BTCUSDT.BINANCE";
  const report = {
    synthetic: true,
    provenance: {
      caseSha256: digest(fs.readFileSync(__filename)),
      providerSha256: digest(fs.readFileSync(path.join(__dirname, "fake-feeds.mjs"))),
      panel: "orderBook",
      product: "spot",
      base: "BTC",
      quote: "USDT",
      priceUnit: "USDT/BTC",
      amountUnit: "BTC",
    },
    steps: [],
    errors: [],
    externalRequests: [],
    httpErrors: [],
  };
  const record = (label, evidence) => {
    // Freeze the provider's current inputs independently of the rendered outputs.
    const raw = feeds.snapshot();
    const input = Object.entries(raw).map(([venue, book]) => ({
      venue,
      instrument: "BTCUSDT",
      product: "spot",
      unit: "USDT/BTC",
      bid: Math.max(...book.bids.filter(([, q]) => Number(q) > 0).map(([p]) => Number(p))),
      ask: Math.min(...book.asks.filter(([, q]) => Number(q) > 0).map(([p]) => Number(p))),
      book,
    }));
    const inputSha256 = digest(JSON.stringify(input));
    // Before selection the primary is the planned venue, afterwards the restored panel identifies it.
    const primaryVenue = (evidence.state?.symbol ?? instrumentRef).split(".").at(-1);
    assert(input.some((x) => x.venue === primaryVenue));
    report.steps.push({ label, input, inputSha256, evidence: { ...evidence, round, primaryVenue } });
    if (evidence.actual) {
      const selected = input.filter(
        (item) => item.venue === primaryVenue || item.venue === evidence.state.extraVenues,
      );
      assert.equal(selected.length, evidence.state.extraVenues ? 2 : 1);
      const expected = [
        Math.max(...selected.map((item) => item.bid)),
        Math.min(...selected.map((item) => item.ask)),
      ];
      assert.deepEqual(
        evidence.actual,
        expected,
        "visible best prices disagree with the selected upstream snapshots",
      );
      const sizes = ["bids", "asks"].map((side, i) =>
        selected
          .flatMap((item) => item.book[side])
          .filter(([p]) => Number(p) === expected[i])
          .reduce((sum, [, q]) => sum + Number(q), 0),
      );
      assert.deepEqual(evidence.topSize, sizes, "visible top sizes disagree with the selected upstream snapshots");
    }
  };
  const settings = () => page.getByRole("button", { name: "订单簿设置", exact: true });
  const table = () => page.getByRole("table", { name: "订单簿", exact: true });
  const dock = () => page.locator("aside.kc-dock");
  const layout = () => dock().getByRole("tabpanel", { name: "布局", exact: true });
  const close = async () => {
    await dock().getByRole("button", { name: "完成", exact: true }).click();
    await dock().waitFor({ state: "hidden" });
  };
  const shot = async (name) => page.screenshot({ path: path.join(data, "bbo-" + name + ".png"), timeout: 9000 });
  const watch = () => {
    page.setDefaultTimeout(18000);
    page.on("pageerror", (err) => report.errors.push(err.message.slice(0, 150)));
    page.on("request", (req) => {
      const u = new URL(req.url());
      if (["http:", "https:"].includes(u.protocol) && !["127.0.0.1", "localhost"].includes(u.hostname))
        report.externalRequests.push(u.hostname);
    });
    page.on("response", (response) => {
      if (response.status() >= 400) report.httpErrors.push([response.status(), new URL(response.url()).pathname]);
    });
  };
  const sample = () => page.evaluate(() => Object.keys(localStorage)
    .filter(key => !/token|password|secret|credential/i.test(key))
    .map(key => ({store:"localStorage",key,value:localStorage.getItem(key)})));
  const info = () => ({
    binance: feeds.binance
      .sockets("spot")
      .flatMap((s) => Array.from(s.streams))
      .filter((x) => x.includes("depth")),
    okx: feeds.okx.subscriptions.filter((x) => x.channel === "books" && x.instId === "BTC-USDT"),
    binanceSnapshots: feeds.binance.count("spot", "/api/v3/depth"),
    privateLogins: feeds.okx.logins(),
  });
  async function saved(venue) {
    await page.waitForFunction((venue) => {
      const a = JSON.parse(localStorage.getItem("katana.console.workspace.v1") ?? "{}");
      return a.workspaces?.some((w) =>
        w.layout.panes.some((p) =>
          p.widgets.some(
            (t) =>
              t.kind === "orderBook" &&
              t.symbol === "BTCUSDT.BINANCE" &&
              (t.config.settings.extraVenues ?? "") === venue,
          ),
        ),
      );
    }, venue);
    const books = await page.evaluate(() => {
      const a = JSON.parse(localStorage.getItem("katana.console.workspace.v1"));
      return a.workspaces
        .find((w) => w.id === a.activeWorkspaceId)
        .layout.panes.flatMap((p) =>
          p.widgets
            .filter((w) => w.kind === "orderBook")
            .map((w) => ({
              id: w.id,
              selected: p.widgets[p.activeWidgetIndex]?.id === w.id,
              symbol: w.symbol,
              extraVenues: w.config.settings.extraVenues ?? "",
              grouping: w.config.settings.grouping ?? 0,
            })),
        );
    });
    assert.equal(books.length, 1);
    assert(books[0].selected);
    assert.equal(books[0].symbol, instrumentRef);
    assert.equal(books[0].extraVenues, venue);
    return books[0];
  }
  async function verify(bid, ask, combined, label, bidSize) {
    await table().waitFor({ timeout: 25000 });
    await page.waitForFunction(
      ([bid, ask]) => {
        const prices = (side) =>
          [
            ...document.querySelectorAll(
              '.kc-ob-grid .kc-ob-side[data-side="' + side + '"] .kc-ob-row:not([data-empty]) [data-col=price]',
            ),
          ].map((c) => Number(c.innerText));
        return Math.max(...prices("bid")) === bid && Math.min(...prices("ask")) === ask;
      },
      [bid, ask],
      { timeout: 18000 },
    );
    if (bidSize !== undefined) {
      await page.waitForFunction(
        (bidSize) =>
          Number(
            document.querySelector(
              '.kc-ob-grid .kc-ob-side[data-side="bid"] .kc-ob-row:not([data-empty]) [data-col=size]',
            )?.innerText,
          ) === bidSize,
        bidSize,
      );
    }
    const [bids, asks] = await table().evaluate((node) =>
      ["bid", "ask"].map((side) =>
        [...node.querySelectorAll('.kc-ob-side[data-side="' + side + '"] .kc-ob-row:not([data-empty])')].map(
          (row) => ["price", "size"].map((c) => Number(row.querySelector('[data-col="' + c + '"]').innerText)),
        ),
      ),
    );
    const actual = [bids.at(0)[0], asks.at(-1)[0]];
    assert.deepEqual(actual, [bid, ask]);
    assert.equal(await page.locator(".kc-book-sources").count(), combined ? 1 : 0);
    let sources = "";
    if (combined) {
      sources = await page.locator(".kc-book-sources").innerText();
      assert.match(sources, /聚合 · 只读/);
      assert.match(sources, /BINANCE · 盘口 实时/);
      assert.match(sources, /OKX · 盘口 实时/);
      assert(
        feeds.okx.subscriptions.some(
          (x) => x.channel === "books" && x.op === "subscribe" && x.instId === "BTC-USDT",
        ),
      );
      assert(info().binance.length > 0);
    }
    const state = await saved(combined ? "OKX" : "");
    record(label, {
      actual,
      unit: "USDT per BTC",
      topSize: [bids.at(0)[1], asks.at(-1)[1]],
      sources,
      state,
      wire: info(),
    });
    return state;
  }
  async function choose(on) {
    await settings().click();
    const primary = layout().getByRole("checkbox", { name: /BINANCE.*当前交易所/ });
    const secondary = layout().getByRole("checkbox", { name: /^OKX.*BTCUSDT[.]OKX/ });
    await primary.waitFor();
    assert(await primary.isDisabled());
    assert(await primary.isChecked());
    await secondary.waitFor();
    assert.equal(await secondary.isChecked(), !on);
    await secondary.click();
    assert.equal(await secondary.isChecked(), on);
    if (on) {
      await layout()
        .getByText(/聚合盘口仅供观察/)
        .waitFor();
      await shot("two-venues");
    }
    await close();
  }
  async function addVenue(label) {
    await page.getByRole("button", { name: /个连接/ }).click();
    await page.getByRole("button", { name: "管理连接…" }).click();
    const dialog = page.getByRole("dialog", { name: "连接管理" });
    await dialog
      .getByRole("navigation", { name: "连接分类" })
      .getByRole("button", { name: "连接", exact: true })
      .click();
    const existing = dialog.getByRole("listitem", { name: label, exact: true });
    if (!(await existing.isVisible())) {
      await dialog.getByRole("button", { name: "添加", exact: true }).click();
      await dialog.getByRole("button", { name: label, exact: true }).click();
      await existing.waitFor();
    }
    record("local public data source", { label });
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
  }
  try {
    watch();
    await addVenue("币安 公开行情");
    await addVenue("OKX 公开行情");
    await runCommand(page, "订单簿");
    await settings().waitFor();
    const bookPanel = page.locator(".kc-panel").filter({ has: settings() }).last();
    await bookPanel
      .getByRole("button", { name: /^品种：|^选择品种$/ })
      .first()
      .click();
    const search = page.getByRole("dialog", { name: "品种搜索" });
    await search.getByRole("textbox", { name: "搜索品种" }).fill("BTCUSDT");
    await search.locator('button[title="切换到 ' + instrumentRef + '"]').click();
    await search.waitFor({ state: "hidden" });
    await table().waitFor({ timeout: 21000 });
    const grouping = page.locator(".kc-book-tools").getByRole("button", { name: /^价位合并/ });
    await grouping.click();
    await page.getByRole("menuitemcheckbox", { name: "0.01", exact: true }).click();
    await page.getByRole("menuitemcheckbox", { name: "0.01", exact: true }).waitFor({ state: "hidden" });
    await verify(101, 106, false, "single venue");
    const initial = await sample();
    await choose(true);
    const primary = await verify(101, 104, true, "two venues, ask improved by secondary only");
    const edited = await sample();
    await shot("combined");
    feeds.updateOkx(102, 105);
    await verify(102, 105, true, "replaced secondary bid and ask");
    await shot("updated");
    let release;
    const previous = info();
    try {
      const repeated = await restart(async () => {
        feeds.updateOkx(98, 103);
        release = feeds.holdDepth();
      });
      page = repeated.page;
      round = 1;
      watch();
      assert.equal(typeof release, "function");
      const banner = page.locator(".kc-book-sources");
      await banner.getByText(/OKX · 盘口 实时/).waitFor({ timeout: 9000 });
      await page.locator(".kc-book-panel").getByText("正在等订单簿", { exact: true }).waitFor({ timeout: 3000 });
      const wire = info();
      assert(
        wire.okx.filter((x) => x.op === "subscribe").length >
          previous.okx.filter((x) => x.op === "subscribe").length,
      );
      assert.equal(await table().count(), 0);
      const waitingState = await saved("OKX");
      assert.deepEqual(primary, waitingState);
      const sourceStatus = await banner.innerText();
      assert.match(sourceStatus, /BINANCE · 盘口 (?:等待|已连)/);
      record("restart while first venue snapshot withheld", {
        sourceStatus,
        bookTables: await table().count(),
        state: waitingState,
        wire,
      });
      await shot("waiting");
    } finally {
      release?.();
    }
    const restored = await verify(101, 103, true, "browser and service restarted, fresh quotes from both sources");
    assert(info().binanceSnapshots > previous.binanceSnapshots);
    assert.deepEqual(primary, restored);
    const reopened = await sample();
    await shot("restored");
    feeds.updateBinance(100, 106);
    await verify(100, 103, true, "only the primary bid changed after restart");
    feeds.updateBinance(101, 106);
    await verify(101, 103, true, "primary bid reversed after restart");
    feeds.updateOkx(99, 104);
    await verify(101, 104, true, "secondary reversed after restart");
    // Change one side at one venue at a time. Each quoted side must react to
    // either venue when it is best, and stay fixed while only the opposite side moves.
    feeds.updateBinance(101, 103);
    await verify(101, 103, true, "only primary ask improves");
    feeds.updateBinance(101, 106);
    await verify(101, 104, true, "secondary ask takes precedence again");
    feeds.updateOkx(102, 104);
    await verify(102, 104, true, "only secondary bid improves");
    feeds.updateOkx(102, 103);
    await verify(102, 103, true, "only secondary ask improves");
    feeds.updateOkx(102, 104);
    await verify(102, 104, true, "only secondary ask reversed");
    feeds.updateOkx(101, 104);
    await verify(101, 104, true, "same bid price at both venues, sizes combined", 10);
    feeds.updateOkx(99, 104);
    await verify(101, 104, true, "same top prices after only secondary bid withdraws", 3);
    await choose(false);
    await verify(101, 106, false, "secondary removed after restart");
    await shot("single");
    const {retainedFields} = require("../../../skill/scripts/interaction/storage.cjs");
    report.preference = retainedFields(initial, edited, reopened, await sample());
    assert.equal(report.preference.incomplete, false);
    assert.equal(report.preference.found.length, 1, JSON.stringify(report.preference));
    // Test the unique candidate independently of the UI action. Only restore
    // previously observed values under this widget in the disposable profile.
    const {key, field} = report.preference.found[0];
    const parts = field.slice(1).split("/").map(x => x.replaceAll("~1", "/").replaceAll("~0", "~"));
    const selected = parts.reduce((item,k) => item[k], JSON.parse(edited.find(x => x.key === key).value));
    assert.equal(selected, primary.extraVenues);
    const blank = origin + "/__dp_preference_control";
    await page.route(blank, route => route.fulfill({contentType:"text/html",body:"<!DOCTYPE html>"}));
    for (const [from, to] of [["", selected], [selected, ""]]) {
      await page.goto(blank);
      const changed = await page.evaluate(({key,parts,id,from,to}) => {
        const doc = JSON.parse(localStorage.getItem(key));
        let node = doc, inWidget = false;
        for (const step of parts.slice(0,-1)) {
          if (!node || !Object.hasOwn(node,step)) return false;
          node = node[step];
          if (node?.id === id) inWidget = true;
        }
        const leaf = parts.at(-1);
        if (!inWidget || (node[leaf] ?? "") !== from) return false;
        node[leaf] = to;
        localStorage.setItem(key,JSON.stringify(doc));
        return true;
      }, {key,parts,id:primary.id,from,to});
      assert(changed, "unrelated widget or preference drift");
      await openApp(page, "/", {firstScreen:true});
      await verify(101, to ? 104 : 106, Boolean(to), to ? "only discovered field restored" : "only discovered field reverted");
    }
    report.preference.intervention = "restored-and-reverted";
    assert.deepEqual(report.errors, []);
    assert.deepEqual(report.externalRequests, []);
    assert.equal(feeds.okx.logins(), 0);
    assert.deepEqual(
      report.httpErrors.filter(([code, url]) => code !== 404 || url !== "/watch/cn/rules"),
      [],
    );
    assert.equal(new Set(report.steps.map((x) => x.evidence.state?.id).filter(Boolean)).size, 1);
    report.passed = true;
    return report;
  } catch (err) {
    report.wireOnFailure = info();
    if (!page.isClosed()) {
      await shot("error").catch(() => {});
    }
    report.error = err.message.slice(0, 380);
    throw err;
  } finally {
    fs.writeFileSync(path.join(data, "bbo-dual.json"), JSON.stringify(report, null, 2));
  }
};
