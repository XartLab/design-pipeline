// Read the browser's native trade export. No ledger service or database fallback.
import { createHash } from "node:crypto";
import { parseCsv } from "../../../skill/tools/template-bank/distill.cjs";

const timeout = 8000;
const columns = ["order_id", "exec_id", "qty", "liquidity", "instrument"];

export function parseJournal(csv, count) {
  const body = csv.replace(/^\uFEFF?# katana-ledger v1 trades\r?\n/, "");
  if (body === csv || !Number.isSafeInteger(count) || count < 1) throw Error("unexpected export");
  const fields = body.split(/\r?\n/,1)[0].split(",");
  if (new Set(fields).size !== fields.length || columns.some(key => !fields.includes(key)))
    throw Error("missing or ambiguous export columns");
  // Keep IDs and decimals as strings. Undo the exporter's formula guard only.
  const raw = value => value.replace(/^'(?=[=+@\t\r-])/, "");
  const rows = parseCsv(body).map(row => ({
    localOrderId:raw(row.order_id), receipt:raw(row.exec_id), qty:row.qty,
    role:row.liquidity, entity:raw(row.instrument),
  }));
  if (rows.length !== count || rows.some(row => !row.localOrderId || !row.receipt || !row.entity ||
      !/^[0-9]+(?:\.[0-9]+)?$/.test(row.qty) || !["maker","taker"].includes(row.role)))
    throw Error("incomplete export");
  return rows;
}

export async function readJournal({page,helpers}) {
  const visible = {};
  let reason = "journal unavailable", download;
  try {
    const origin = new URL(page.url());
    if (origin.protocol !== "http:" || origin.hostname !== "127.0.0.1" || !helpers?.addPanel)
      return {reason:"requires the isolated UI rig",visible};
    const panel = page.getByRole("region",{name:/^交易日志/});
    if (!await panel.isVisible()) await helpers.addPanel(page,"交易日志");
    if (!await panel.isVisible()) {
      // Menu clicks normally select the embedded account tab (open-menu-panel.ts).
      // As in e2e/journeys/okx-books.spec.ts, drag from the catalog to open the
      // standalone panel. Only that panel exposes the trade export.
      // The chart region is named after the selected instrument (journeys/app.ts).
      const chart = page.locator(".kc-panel",{has:page.locator(".kc-chart-plot")}).first();
      const target = await chart.boundingBox({timeout});
      if (!target) throw Error("missing panel drop target");
      await page.getByRole("button",{name:"新建",exact:true}).click({timeout});
      await page.getByRole("menuitem",{name:/^新面板/}).hover({timeout});
      const item = page.getByRole("menuitem",{name:"交易日志",exact:true});
      await item.hover({timeout});
      if (await item.getAttribute("data-catalog-drag") === null) throw Error("not draggable");
      await page.mouse.down();
      try { await page.mouse.move(target.x + target.width/2,target.y + target.height/2,{steps:20}); }
      finally { await page.mouse.up(); }
      await helpers.waitForNewMenuClosed(page);
    }
    await panel.waitFor({state:"visible", timeout});
    reason = "journal filters unavailable";
    const pop = page.getByRole("dialog",{name:"筛选",exact:true});
    const compact = panel.getByRole("button",{name:/^筛选/});
    await compact.or(panel.getByRole("group",{name:"过滤",exact:true})).first().waitFor({state:"visible",timeout});
    const collapsed = await compact.isVisible();
    if (collapsed) await compact.click({timeout});
    const filters = (collapsed ? pop : panel).getByRole("group",{name:"过滤",exact:true});
    for (const [name,target] of [["时段","全部"],["账户","全部账户"],["来源","全部来源"],["品种","全部品种"],
      ["剧本","全部剧本"],["成交精度","两种都算"]]) {
      const field = filters.getByRole("combobox",{name,exact:true});
      if (name === "成交精度" && !await field.isVisible()) continue;
      visible[name] = (await field.innerText({timeout})).trim();
      if (visible[name] !== target) {
        await field.click({timeout});
        await page.getByRole("option",{name:target,exact:true}).click({timeout});
        visible[name] = (await field.innerText({timeout})).trim();
        if (visible[name] !== target) throw Error("filter mismatch");
      }
    }
    if (collapsed) {
      await page.keyboard.press("Escape");
      await pop.waitFor({state:"hidden",timeout});
    }
    reason = "trade export unavailable";
    const tool = panel.getByRole("button",{name:"导出成交 CSV",exact:true});
    if (await tool.isVisible()) await tool.click({timeout});
    else {
      await panel.getByRole("button",{name:"更多工具",exact:true}).click({timeout});
      await page.getByRole("menu",{name:"更多工具"}).getByRole("menuitem",{name:/^导出成交 CSV/}).click({timeout});
    }
    const dialog = page.getByRole("dialog",{name:"导出成交 CSV",exact:true});
    visible.count = Number(await dialog.locator("strong").innerText({timeout}));
    if (!visible.count) return {visible, reason:"no visible trades"};
    reason = "trade download unavailable";
    [download] = await Promise.all([
      page.waitForEvent("download",{timeout}),
      dialog.getByRole("button",{name:"下载",exact:true}).click({timeout}),
    ]);
    if (!download.url().startsWith("blob:" + origin.origin + "/")) throw Error("unexpected export URL");
    const chunks = [];
    let bytes = 0;
    for await (const chunk of await download.createReadStream()) {
      bytes += chunk.length;
      if (bytes > 4_000_000) throw Error("oversize export");
      chunks.push(chunk);
    }
    const content = Buffer.concat(chunks);
    const csv = content.toString("utf8");
    reason = "trade CSV lacks complete rows or identity";
    visible.fields = columns.filter(name => csv.split(/\r?\n/,2)[1]?.split(",").includes(name));
    const rows = parseJournal(csv,visible.count);
    return {rows,visible,sha256:createHash("sha256").update(content).digest("hex")};
  } catch {
    return {reason,visible};
  } finally {
    await download?.delete();
  }
}
