#!/usr/bin/env node
"use strict";

// Regenerates the kit's generated files from build/*.cjs and design-system/tokens.json:
//   templates/{index,console,tasks,dossier}.html, templates/tokens.css, design-system/components/*/preview.html.
// Hand-written files (bundle.css, pages.css, kit.js, every README) are never touched.
//   node examples/arknights-endfield-ui-kit/build/build.cjs           write
//   node examples/arknights-endfield-ui-kit/build/build.cjs --check   exit 1 when a file is stale

const fs = require("node:fs");
const path = require("node:path");
const { compileTokensCss } = require("../../../skill/scripts/design-system-package-core.cjs");
const P = require("./parts.cjs");
const pages = require("./pages.cjs");
const D = require("./data.cjs");

const KIT = path.resolve(__dirname, "..");

function preview(group, height, title, sections) {
  const body = sections.map(([label, html]) => `<section class="bz-demo"><p class="bz-demo__label code">${P.esc(label)}</p>\n${html}\n</section>`).join("\n");
  return `<!-- @dsCard group="${group}" height=${height} -->
<!doctype html>
<html lang="zh-CN">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${P.esc(title)}</title>
<style>
  .bz-demo { padding: var(--space-6); border-bottom: 1px solid var(--rule); }
  .bz-demo__label { margin: 0 0 var(--space-4); color: var(--ink-dim); }
  .bz-demo__row { display: flex; flex-wrap: wrap; gap: var(--space-4); align-items: center; }
</style></head>
<body class="bz-page">
${body}
</body>
</html>
`;
}
const row = (...items) => `<div class="bz-demo__row">${items.join("")}</div>`;
const box = (width, html) => `<div style="width: ${width}px; max-width: 100%">${html}</div>`;

const PREVIEWS = {
  NavRail: () => preview("Shell", 520, "Nav rail", [["current item bleeds to the left edge and ends in a tip; hover (forced) on K-04", box(300, P.navRail("console", { id: "nav-demo" }).replace('<a class="bz-nav__item" href="tasks.html">', '<a class="bz-nav__item is-hover" href="tasks.html">').replace('class="bz-nav"', 'class="bz-nav" style="margin-top: 0"'))]]),
  PageTitle: () => preview("Shell", 260, "Page title", [["// section, [ title ], meta row; right-aligned to the 0.94W line", `<div style="display: grid">${P.pageTitle({ section: "自动化运行 · 一屏总览", zh: "运行中心", heading: false, meta: `${P.status("run")}<span class="bz-clock label">${P.num(D.SHIFT.now, 16, { label: D.SHIFT.now })}</span>${P.tag("演示", { kind: "outline" })}` }).replace('class="bz-title"', 'class="bz-title" style="padding: 0"')}</div>`]]),
  SectionHead: () => preview("Content", 200, "Section head", [["the // mark, the name, an optional note on the right", box(640, `${P.sectionHead("运输机组 · 5 组", { extra: "行底细线是负载", tag: "p" })}<div style="height: var(--space-5)"></div>${P.sectionHead("参数", { tag: "p" })}`)]]),
  Readout: () => preview("Data", 300, "Readout", [["label with English caption, drawn numeral, unit, change line", box(900, P.readouts())], ["a value that just changed: one 300ms underlay (static frame)", row(`<span class="readout is-changed" style="padding: 0 var(--space-1)">312.4</span>`)]]),
  StatGrid: () => preview("Data", 160, "Stat grid", [["four counts under a rule; the alert count in alert", box(640, P.statGrid())]]),
  KeyValue: () => preview("Data", 340, "Key-value table", [["labels muted, values right-aligned, hairlines", box(420, P.keyValue(D.DOSSIER.specs))]]),
  StatusLamp: () => preview("Data", 240, "Status lamp", [["lamp + fixed word, never colour alone", row(...["run", "pause", "alert", "idle", "off"].map((s) => P.status(s)))], ["with a note", row(P.status("alert", { note: "牵引电机温度 118 °C" }), P.status("idle", { note: "18:00 接班" }))]]),
  Tag: () => preview("Data", 160, "Tag", [["filled (accent: a current or actionable marker) and outline", row(P.tag("限时"), P.tag("演示", { kind: "outline" }), P.tag("运输机组", { kind: "outline" }))]]),
  TaskRow: () => preview("Data", 520, "Task row", [["code, name and state, trace over the shift, value, load bar on the row's bottom edge; the over-limit row selected", box(820, P.taskRows())]]),
  Terrain: () => preview("Data", 260, "Terrain", [["the shift's throughput as a filled trace in a recessed well; the future stays empty", box(640, P.terrain())]]),
  Legend: () => preview("Data", 120, "Legend", [["lamps of the states in use", P.legend(["run", "pause", "alert", "idle", "off"])]]),
  TerminalLog: () => preview("Data", 380, "Terminal log", [["time, three-letter source, sentence; ERR in alert, SYS in caution", box(820, P.log(D.EVENTS, { id: "log-demo" }))]]),
  SourceLine: () => preview("Data", 200, "Source line and event line", [["the latest event on the left line; the source with a stale marker", box(1100, `<div class="bz-statusbar">${P.eventLine()}${P.sourceLine()}</div>`)], ["fresh source", P.sourceLine({ stale: null })]]),
  Slogan: () => preview("Content", 140, "Slogan", [["wide-tracked caps, marked data-deco and hidden from assistive tech", box(1100, P.slogan())]]),
  Buttons: () => preview("Controls", 320, "Buttons", [["accent capsule: rest, hover, pressed, focus, disabled, loading", row(P.button("全部领取"), P.button("悬停", { cls: "is-hover" }), P.button("按下", { cls: "is-active" }), P.button("焦点", { cls: "is-focus" }), P.button("不可用", { attrs: "disabled" }), P.button("提交中", { attrs: 'aria-busy="true"' }))], ["ghost and small; icon button", row(P.button("前往", { kind: "ghost" }), P.button("悬停", { kind: "ghost", cls: "is-hover" }), P.button("领取", { size: "sm" }), P.button("未解锁", { kind: "ghost", size: "sm", attrs: "disabled" }), '<button class="bz-iconbtn" type="button" aria-label="关闭"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18"/></svg></button>')]]),
  Tabs: () => preview("Controls", 260, "Tabs", [["selected bar wipes in from the left; hover (forced) on 履历; a disabled tab", box(640, P.tabs([["说明", `<p class="body">${P.esc(D.DOSSIER.about)}</p>`], ["履历", ""], ["维护", "", true]], { id: "tabs-demo" }).replace('id="tabs-demo-t1"', 'id="tabs-demo-t1" data-x').replace('class="bz-tab label" role="tab" type="button" id="tabs-demo-t1" data-x', 'class="bz-tab label is-hover" role="tab" type="button" id="tabs-demo-t1"'))]]),
  Dialog: () => preview("Overlays", 520, "Dialog", [["takeover confirmation: alert top edge, [ title ], key values, ghost and capsule actions", `<div style="position: relative; min-height: 440px">${P.dialog({ id: "dlg-demo", staticOpen: true }).replace('class="bz-dialog"', 'class="bz-dialog" style="position: static; margin: 0"')}</div>`]]),
  Toast: () => preview("Overlays", 300, "Toast", [["alert, caution and info", box(400, `<ul class="bz-toasts bz-toasts--static">${P.toast()}${P.toast({ kind: "caution", title: "遥测链路 B 延迟", text: "1.8 s，接近阈值 2 s", time: "14:26:40" })}${P.toast({ kind: "info", title: "H-01 卸载完成", text: "412 t 入三号料仓", time: "14:21:40" })}</ul>`)]]),
  ArtSlot: () => preview("Content", 420, "Art slot", [["hatched frame, task id and size, dashed safe area; no figure is drawn", row(box(240, P.slot({ task: "unit-h03", zh: "H-03 机组侧视设定图", size: "1600×1200", safe: "6% 8%", ratio: "4 / 3" })), box(420, P.slot({ task: "scene-relay-yard", zh: "中继站料场夜景", size: "2400×1500", safe: "4% 6%", ratio: "16 / 10" })))]]),
  MissionRow: () => preview("Data", 380, "Mission row", [["claimable, in progress, locked: drawn progress, bar, action", box(820, `<ol class="bz-missions">${D.MISSIONS.map(P.missionRow).join("")}</ol>`)]]),
};

// Cover: name and tagline bottom-left; right of x = 480 the accent block of the current nav item with its tip,
// a ground panel with hairline rows, and a short alert bar. Pattern: hairline rows (the row rhythm).
function cover() {
  return `<!-- @dsCard height=288 -->
<!doctype html>
<html lang="zh-CN">
<head><meta charset="utf-8"><title>Relay Terminal</title>
<style>
  .cv { position: relative; width: 960px; height: 288px; background: var(--ground); color: var(--ink); font-family: var(--font-sans); overflow: hidden; }
  .cv-text { position: absolute; left: 56px; bottom: 40px; width: 400px; }
  .cv-name { margin: 0; font-size: 40px; line-height: 1.1; font-weight: 700; letter-spacing: 0.04em; }
  .cv-tag { margin: 12px 0 0; color: var(--ink-muted); font-size: 14px; line-height: 20px; }
  .cv-art { position: absolute; left: 500px; top: 24px; }
  .cv-accent { fill: var(--accent); }
  .cv-panel { fill: var(--panel); }
  .cv-deep { fill: var(--panel-deep); }
  .cv-rule { fill: var(--rule-strong); }
  .cv-alert { fill: var(--alert); }
  .cv-ink { fill: var(--ink); }
</style></head>
<body style="margin: 0">
<!-- Derivation: blocks from tokens — accent (the current nav block, 300x48 = nav-w x nav-item, ending in a
     12px tip), panel (a 400x168 content panel), panel-deep (a 360x56 terrain well inside it), alert (a 2px x
     40px selected-row bar and a 120x2 load bar), ink (a 6px lamp). Pattern: hairline rows at row-h / 2 rhythm,
     1px rule-strong, because the system reads as rows under a section head. Radii: radius-none; radius-pill
     only on the lamp. -->
<div class="cv">
  <div class="cv-text"><h1 class="cv-name">中继站运行终端</h1><p class="cv-tag">Relay Terminal: one left line, a fluorescent current block, rows of state on a neutral ground.</p></div>
  <svg class="cv-art" width="440" height="240" viewBox="0 0 440 240" aria-hidden="true">
    <rect class="cv-accent" x="0" y="0" width="300" height="48"/><polygon class="cv-accent" points="300,0 312,24 300,48"/>
    <rect class="cv-panel" x="40" y="64" width="400" height="168"/>
    <rect class="cv-deep" x="60" y="80" width="360" height="56"/>
    <rect class="cv-rule" x="60" y="160" width="360" height="1"/><rect class="cv-rule" x="60" y="196" width="360" height="1"/><rect class="cv-rule" x="60" y="231" width="360" height="1"/>
    <rect class="cv-alert" x="48" y="168" width="2" height="24"/><rect class="cv-alert" x="60" y="194" width="120" height="2"/>
    <circle class="cv-ink" cx="72" cy="180" r="3"/>
  </svg>
</div>
</body>
</html>
`;
}

function outputs() {
  const files = new Map();
  const tokens = JSON.parse(fs.readFileSync(path.join(KIT, "design-system", "tokens.json"), "utf8"));
  files.set("templates/tokens.css", compileTokensCss(tokens));
  files.set("templates/console.html", pages.console());
  files.set("templates/tasks.html", pages.tasks());
  files.set("templates/dossier.html", pages.dossier());
  files.set("templates/index.html", pages.gallery(Object.keys(PREVIEWS)));
  for (const [comp, fn] of Object.entries(PREVIEWS)) files.set(`design-system/components/${comp}/preview.html`, fn());
  files.set("design-system/components/Cover/preview.html", cover());
  return files;
}

function main() {
  const check = process.argv.includes("--check");
  const stale = [];
  for (const [rel, content] of outputs()) {
    const file = path.join(KIT, rel);
    const current = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
    if (current === content) continue;
    if (check) { stale.push(rel); continue; }
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  }
  if (check && stale.length) {
    console.error(`stale generated files (run node ${path.relative(process.cwd(), __filename)}): ${stale.join(", ")}`);
    process.exit(1);
  }
}

if (require.main === module) main();
module.exports = { outputs, PREVIEWS };
