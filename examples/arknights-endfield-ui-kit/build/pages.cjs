"use strict";

// Page templates: the run center (console), the task panel (tasks), the unit dossier (dossier) and the gallery.
const P = require("./parts.cjs");
const D = require("./data.cjs");

const HUES = 'data-hue-brand="#dcf23a" data-hue-alert="#ff6a5f" data-hue-timed="#f0b43c" data-hue-counter="#6fcf8e"';

function page(id, title, body, { cls = "" } = {}) {
  return `<!doctype html>
<html lang="zh-CN" ${HUES}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${P.esc(title)} · ${P.esc(D.ORG.product)}</title>
<link rel="stylesheet" href="tokens.css">
<link rel="stylesheet" href="../design-system/components/bundle.css">
<link rel="stylesheet" href="pages.css">
<script src="kit.js" defer></script>
</head>
<body class="bz-page bz-page--${id} ${cls}">
<a class="bz-skip" href="#main" data-bleed>跳到正文</a>
${body}
</body>
</html>
`;
}

function shell(current, main, { title, side = "" }) {
  return `<div class="bz-shell">
<aside class="bz-shell__side">${P.brand()}${side || P.navRail(current)}</aside>
${title}
<main class="bz-shell__main" id="main" tabindex="-1">
${main}
</main>
<div class="bz-shell__foot">${P.footer()}</div>
</div>`;
}

function consolePage() {
  const title = P.pageTitle({ section: "自动化运行 · 一屏总览", zh: "运行中心", meta: `${P.status("run").replace("运行", "已连接")}<span class="bz-clock label">${P.esc(D.SHIFT.date)} ${P.num(D.SHIFT.now, 16, { label: D.SHIFT.now })}</span>${P.tag("演示", { kind: "outline" })}` });
  const main = `<section class="bz-panel bz-panel--market" aria-labelledby="sec-flow">
  ${P.sectionHead("本班吞吐 · 06:00 起", { id: "sec-flow" })}
  ${P.readouts()}
  ${P.terrain()}
  ${P.statGrid()}
</section>
<section class="bz-panel bz-panel--units" aria-labelledby="sec-units">
  ${P.sectionHead("运输机组 · 5 组", { id: "sec-units", extra: "行底细线是负载" })}
  ${P.taskRows()}
  <div class="bz-panel__foot">${P.legend()}<button class="bz-btn bz-btn--primary bz-btn--sm" type="button" data-open="takeover"><span class="bz-btn__label">接管 H-03</span></button></div>
</section>
<section class="bz-panel bz-panel--log">${P.log()}</section>
<div class="bz-statusbar">${P.eventLine()}${P.sourceLine()}</div>
${P.dialog({ id: "takeover" })}
<ul class="bz-toasts" aria-live="polite"></ul>`;
  return page("console", "运行中心", shell("console", main, { title }));
}

function tasksPage() {
  const title = P.pageTitle({ section: "委托", zh: D.TASK_PAGE.zh, meta: `<a class="bz-link label" href="#rules">${P.esc(D.TASK_PAGE.help)}</a><span class="bz-clock label">${P.esc(D.TASK_PAGE.timer)}</span>${P.tag(D.TASK_PAGE.tag)}` });
  const main = `<div class="bz-scene">${P.slot({ task: "scene-relay-yard", zh: "中继站料场夜景", size: "2400×1500", safe: "4% 6%", ratio: "16 / 10", cls: "bz-slot--scene" })}</div>
<section class="bz-panel bz-panel--missions" aria-labelledby="sec-missions">
  ${P.sectionHead("本周 · 3 项", { id: "sec-missions" })}
  <p class="bz-intro body">${P.esc(D.TASK_PAGE.intro)}</p>
  <ol class="bz-missions">${D.MISSIONS.map(P.missionRow).join("")}</ol>
  <div class="bz-panel__foot"><span class="label bz-muted" id="rules">完成 1 / 3 · 全部完成后可一键领取</span>${P.button("全部领取", { attrs: 'disabled aria-describedby="rules"' })}</div>
</section>`;
  return page("tasks", D.TASK_PAGE.zh, shell("tasks", main, { title, side: P.taskNav() }));
}

function dossierPage() {
  const d = D.DOSSIER;
  const title = P.pageTitle({ section: "机组档案", zh: `${d.code} 档案`, meta: `${P.status(d.status)}${P.tag(d.category, { kind: "outline" })}` });
  const main = `<section class="bz-dossier" aria-labelledby="dossier-h">
  <div class="bz-dossier__id">
    <p class="bz-dossier__code">${P.tactical(d.code, 56, { label: d.code })}</p>
    <h2 class="bz-dossier__name title-dossier" id="dossier-h">${P.esc(d.zh)}</h2>
    <p class="bz-dossier__en code">${P.esc(d.en)}</p>
    <p class="bz-dossier__bar label"><span>${P.esc(d.category)}</span><span>${P.esc(d.code)}</span><span>${P.esc(D.STATE[d.status].zh)}</span></p>
  </div>
  <div class="bz-dossier__figure">${P.slot({ task: "unit-h03", zh: "H-03 机组侧视设定图", size: "1600×1200", safe: "6% 8%", ratio: "4 / 3" })}</div>
  <div class="bz-dossier__specs">${P.sectionHead("参数", { tag: "h3" })}${P.keyValue(d.specs)}</div>
  <div class="bz-dossier__more">${P.tabs([
    ["说明", `<p class="body">${P.esc(d.about)}</p>`],
    ["履历", `<ol class="bz-log__list">${d.history.map(([t, x]) => `<li class="bz-log__line"><time class="code">${P.esc(t)}</time><span class="body">${P.esc(x)}</span></li>`).join("")}</ol>`],
    ["维护", "", true],
  ], { id: "dtabs", label: "档案分页" })}</div>
</section>
<div class="bz-statusbar">${P.sourceLine({ stale: null, text: "来源 / 机务档案 · 演示数据" })}</div>`;
  return page("dossier", `${d.code} 档案`, shell("dossier", main, { title }));
}

function gallery(components) {
  const title = P.pageTitle({ section: "组件库与模板", zh: "一览", meta: P.tag("演示", { kind: "outline" }) });
  const main = `<section class="bz-panel" aria-labelledby="g-pages">${P.sectionHead("页面模板", { id: "g-pages" })}<ul class="bz-glist">${[["console.html", "运行中心", "左线、出血导航、读数、机组行、日志"], ["tasks.html", "委托面板", "左导航、右对齐标题、任务行、胶囊按钮"], ["dossier.html", "机组档案", "身份 / 设定图 / 参数 三段"]].map(([h, zh, x]) => `<li><a class="bz-glist__item" href="${h}"><span class="body-strong">${zh}</span><span class="label bz-muted">${x}</span></a></li>`).join("")}</ul></section>
<section class="bz-panel" aria-labelledby="g-comp">${P.sectionHead(`组件 · ${components.length} 个`, { id: "g-comp" })}<ul class="bz-glist bz-glist--grid">${components.map((c) => `<li><a class="bz-glist__item" href="../design-system/components/${c}/preview.html"><span class="code">${c}</span></a></li>`).join("")}</ul></section>`;
  return page("index", "一览", shell("overview", main, { title }));
}

module.exports = { console: consolePage, tasks: tasksPage, dossier: dossierPage, gallery };
