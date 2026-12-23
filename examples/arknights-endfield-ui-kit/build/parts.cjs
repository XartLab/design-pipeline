"use strict";

// Markup for every component, shared by the pages and the previews. Text is escaped here. Latin display
// lettering and drawn numerals are set at build time as SVG outlines (no font needed where they are shown):
//   tactical(text)  condensed chamfered capitals from the template bank's lettering.cjs
//   num(text)       geometric bold numerals from the bank's inter-extrabold face (SIL OFL 1.1)
const D = require("./data.cjs");
const lettering = require("../../../skill/tools/template-bank/lettering.cjs");
const faces = require("../../../skill/tools/template-bank/faces.cjs");

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function svgRun(run, h, label, cls) {
  const w = Math.ceil(run.width + 1);
  return `<svg class="bz-glyphs ${cls}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}" data-chk data-cap="${h}" focusable="false">${run.svg}</svg>`;
}
// Condensed chamfered capitals (titles, codes in display, the // mark).
const tactical = (text, h, { label, cls, ...opts } = {}) => svgRun(lettering.setText(text, 0, 0, h, { width: 0.46, stroke: 0.15, chamfer: 0.12, fill: "currentColor", ...opts }), h, label ?? text, cls || "bz-tactical");
// Geometric bold numerals for key readouts.
const num = (text, h, { label, cls } = {}) => svgRun(faces.set("inter-extrabold", text, 0, 0, h, { fill: "currentColor" }), h, label ?? text, cls || "bz-num");
const mark = (h = 12) => tactical("//", h, { label: "", cls: "bz-slashes" }).replace('role="img" aria-label=""', 'aria-hidden="true"');

// ---- shell ------------------------------------------------------------------------------------
// The placeholder mark: a relay mast over a ground line, drawn from bars (no letter shapes).
const MARK = '<svg class="bz-mark" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><rect x="14" y="3" width="4" height="22"/><rect x="7" y="9" width="18" height="3"/><rect x="9" y="16" width="14" height="3"/><rect x="3" y="27" width="26" height="3"/></svg>';

function brand() {
  return `<a class="bz-brand" href="index.html">${MARK}<span class="bz-brand__text"><span class="bz-brand__zh">${esc(D.ORG.site)}</span><span class="bz-brand__en code">${esc(D.ORG.siteEn)}</span></span></a>`;
}

function navRail(current, { items = D.NAV, id = "nav" } = {}) {
  return `<nav class="bz-nav" aria-label="页面" id="${id}"><ul class="bz-nav__list">${items.map((n) => `<li><a class="bz-nav__item" href="${esc(n.href)}"${n.id === current ? ' aria-current="page"' : ""}><span class="bz-nav__code code">${esc(n.code)}</span><span class="bz-nav__zh">${esc(n.zh)}</span></a></li>`).join("")}</ul></nav>`;
}

function pageTitle({ section, zh, meta = "", heading = true } = {}) {
  const h = heading ? "h1" : "p";
  return `<header class="bz-title"><p class="bz-title__page head-section">${mark(12)}<span>${esc(section)}</span></p><${h} class="bz-title__h title-page"><span class="bz-title__br" aria-hidden="true">[</span>${esc(zh)}<span class="bz-title__br" aria-hidden="true">]</span></${h}>${meta ? `<div class="bz-title__meta">${meta}</div>` : ""}</header>`;
}

function sectionHead(zh, { extra = "", id = "", tag = "h2" } = {}) {
  return `<${tag} class="bz-shead head-section"${id ? ` id="${id}"` : ""}>${mark(11)}<span>${esc(zh)}</span>${extra ? `<span class="bz-shead__extra">${esc(extra)}</span>` : ""}</${tag}>`;
}

const lamp = (state) => `<span class="bz-lamp bz-lamp--${state}" aria-hidden="true"></span>`;
function status(state, { note = "" } = {}) {
  const s = D.STATE[state];
  return `<span class="bz-status bz-status--${state} label">${lamp(state)}<span class="bz-status__word">${esc(s.zh)}</span>${note ? `<span class="bz-status__note"> · ${esc(note)}</span>` : ""}</span>`;
}

const tag = (text, { kind = "" } = {}) => `<span class="bz-tag${kind ? ` bz-tag--${kind}` : ""} label">${esc(text)}</span>`;

function readout(r, { big = true } = {}) {
  return `<div class="bz-readout"><dt class="bz-readout__label label">${esc(r.zh)}<span class="bz-readout__en code">${esc(r.en)}</span></dt><dd class="bz-readout__value">${big ? num(r.value, 28) : `<span class="readout">${esc(r.value)}</span>`}<span class="bz-readout__unit label">${esc(r.unit)}</span>${r.delta ? `<span class="bz-readout__delta label${r.tone ? ` is-${r.tone}` : ""}">${esc(r.delta)}</span>` : ""}</dd></div>`;
}
const readouts = (list = D.READOUTS) => `<dl class="bz-readouts">${list.map((r) => readout(r)).join("")}</dl>`;

function keyValue(rows, { cls = "" } = {}) {
  return `<dl class="bz-kv ${cls}">${rows.map(([k, v]) => `<div class="bz-kv__row"><dt class="label">${esc(k)}</dt><dd class="body">${esc(v)}</dd></div>`).join("")}</dl>`;
}

function statGrid(list = D.STATS) {
  return `<dl class="bz-stats">${list.map((s) => `<div class="bz-stats__cell"><dt class="label">${esc(s.zh)}</dt><dd class="readout${s.tone ? ` is-${s.tone}` : ""}">${esc(s.value)}</dd></div>`).join("")}</dl>`;
}

// A filled series over the shift; the last point is drawn. n is the full shift length so the empty future
// stays empty.
function sparkPath(series, w, h, n, lo, hi) {
  const x = (i) => ((i / (n - 1)) * w).toFixed(1);
  const y = (v) => (h - ((v - lo) / (hi - lo || 1)) * h).toFixed(1);
  return { d: series.map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join(""), lx: x(series.length - 1), ly: y(series.at(-1)) };
}
function terrain(series = D.THROUGHPUT, { w = 560, h = 140, label = "矿石吞吐，本班 06:00 至今" } = {}) {
  const lo = Math.min(...series) * 0.995;
  const hi = Math.max(...series) * 1.005;
  const p = sparkPath(series, w, h, D.SHIFT.points, lo, hi);
  return `<figure class="bz-terrain"><svg class="bz-terrain__plot" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="${esc(label)}"><path class="bz-terrain__area" d="${p.d}L${p.lx},${h}L0,${h}Z"/><path class="bz-terrain__line" d="${p.d}" vector-effect="non-scaling-stroke"/><line class="bz-terrain__now" x1="${p.lx}" x2="${p.lx}" y1="0" y2="${h}" vector-effect="non-scaling-stroke"/></svg><figcaption class="bz-terrain__axis code"><span>${D.SHIFT.start}</span><span>12:00</span><span>${D.SHIFT.end}</span></figcaption></figure>`;
}
function spark(series, w = 120, h = 28) {
  if (!series.length) return `<span class="bz-spark bz-spark--empty label">尚未开始</span>`;
  const p = sparkPath(series, w, h, D.SHIFT.points, Math.min(...series), Math.max(...series));
  return `<svg class="bz-spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false"><path d="${p.d}"/></svg>`;
}

function taskRow(u, { focus = false } = {}) {
  return `<li class="bz-row bz-row--${u.state}${focus ? " is-selected" : ""}"><span class="bz-row__code code">${esc(u.id)}</span><span class="bz-row__main"><span class="bz-row__name body-strong">${esc(u.zh)}</span>${status(u.state, { note: u.note || "" })}</span><span class="bz-row__spark">${spark(u.series)}</span><span class="bz-row__value"><span class="readout">${esc(u.value)}</span><span class="bz-row__unit label">${esc(u.unit)}</span></span><span class="bz-row__cap" role="meter" aria-label="${esc(u.id)} 负载" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${u.load}"><span style="--load: ${u.load}%"></span></span></li>`;
}
const taskRows = (list = D.UNITS) => `<ol class="bz-rows">${list.map((u) => taskRow(u, { focus: u.state === "alert" })).join("")}</ol>`;

function legend(states = ["run", "pause", "alert", "idle"]) {
  return `<ul class="bz-legend label">${states.map((s) => `<li>${lamp(s)}${esc(D.STATE[s].zh)}</li>`).join("")}</ul>`;
}

function log(list = D.EVENTS, { id = "log", title = "运行日志" } = {}) {
  return `<section class="bz-log" aria-labelledby="${id}-h"><h2 class="bz-shead head-section" id="${id}-h">${mark(11)}<span>${esc(title)}</span></h2><ol class="bz-log__list">${list.map((e) => `<li class="bz-log__line bz-log__line--${e.src.toLowerCase()}"><time class="code">${esc(e.t)}</time><span class="bz-log__src code">${esc(e.src)}</span><span class="body">${esc(e.text)}</span></li>`).join("")}</ol></section>`;
}
function eventLine(e = D.EVENTS[0]) {
  return `<p class="bz-event" role="status"><time class="code">${esc(e.t)}</time><span class="body">${esc(e.text)}</span></p>`;
}

function sourceLine({ stale = D.STALE, text = D.SOURCE } = {}) {
  return `<p class="bz-source code">${stale ? `<span class="bz-source__stale">${lamp("caution")}<span>过期 · ${esc(stale.since)} · ${esc(stale.source)}</span></span>` : ""}<span>${esc(text)}</span></p>`;
}

const slogan = (text = D.ORG.slogan) => `<p class="bz-slogan slogan" data-deco aria-hidden="true">${esc(text)}</p>`;

function button(text, { kind = "primary", size = "", attrs = "", cls = "" } = {}) {
  return `<button class="bz-btn bz-btn--${kind}${size ? ` bz-btn--${size}` : ""}${cls ? ` ${cls}` : ""}" type="button" ${attrs}><span class="bz-btn__label">${esc(text)}</span></button>`;
}

function tabs(items, { id = "tabs", label = "分页" } = {}) {
  return `<div class="bz-tabs" data-tabs><div class="bz-tabs__list" role="tablist" aria-label="${esc(label)}">${items.map(([zh, , disabled], i) => `<button class="bz-tab label" role="tab" type="button" id="${id}-t${i}" aria-controls="${id}-p${i}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}"${disabled ? " disabled" : ""}>${esc(zh)}</button>`).join("")}</div>${items.map(([, panel], i) => `<div class="bz-tabs__panel" role="tabpanel" id="${id}-p${i}" aria-labelledby="${id}-t${i}" tabindex="0"${i ? " hidden" : ""}>${panel}</div>`).join("")}</div>`;
}

function dialog({ id = "dlg", staticOpen = false } = {}) {
  return `<dialog class="bz-dialog" id="${id}" aria-labelledby="${id}-h"${staticOpen ? " open" : ""}><form method="dialog" class="bz-dialog__body"><p class="bz-dialog__kicker head-section">${mark(11)}<span>人工接管</span></p><h2 class="bz-dialog__h title-page" id="${id}-h"><span class="bz-title__br" aria-hidden="true">[</span>H-03 降速至 0<span class="bz-title__br" aria-hidden="true">]</span></h2><p class="body">机组将在当前坡道段停车并锁定刹车，深井装车站的排队机组改走北线。停车后需要人工复位才能重新出发。</p>${keyValue([["当前速度", "40 %"], ["坡道位置", "−212 m"], ["排队机组", "2"]])}<div class="bz-dialog__actions">${button("取消", { kind: "ghost", attrs: 'value="cancel"' }).replace('type="button"', 'type="submit"')}${button("确认停车", { attrs: 'value="ok"' }).replace('type="button"', 'type="submit"')}</div></form></dialog>`;
}

function toast({ kind = "alert", title = "H-03 越限", text = "牵引电机温度 118 °C，已降速至 40 %", time = "14:26:58" } = {}) {
  return `<li class="bz-toast bz-toast--${kind}" role="${kind === "alert" ? "alert" : "status"}">${lamp(kind === "alert" ? "alert" : kind === "caution" ? "caution" : "run")}<div><p class="bz-toast__title body-strong">${esc(title)}</p><p class="bz-toast__text body">${esc(text)}</p><time class="code">${esc(time)}</time></div><button class="bz-iconbtn" type="button" aria-label="关闭"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18"/></svg></button></li>`;
}

// An art slot: hatched frame with task id, size and safe area; never a drawn figure.
function slot({ task, zh, size, safe = "6%", ratio = "3 / 4", cls = "" }) {
  return `<div class="bz-slot ${cls}" role="img" aria-label="${esc(zh)}（美术位 ${esc(task)}）" data-task="${esc(task)}" style="aspect-ratio: ${ratio}; --safe: ${safe}"><span class="bz-slot__safe" aria-hidden="true"></span><span class="bz-slot__meta code" aria-hidden="true">${esc(task)} · ${esc(size)}</span><span class="bz-slot__zh label" aria-hidden="true">${esc(zh)}</span></div>`;
}

function missionRow(m) {
  const pct = Math.round((m.done / m.total) * 100);
  const action = m.state === "claim" ? button("领取", { size: "sm" }) : m.state === "progress" ? button("前往", { kind: "ghost", size: "sm" }) : button("未解锁", { kind: "ghost", size: "sm", attrs: "disabled" });
  return `<li class="bz-mission bz-mission--${m.state}"><span class="bz-mission__code code">${esc(m.id)}</span><div class="bz-mission__main"><p class="bz-mission__name body-strong">${esc(m.zh)}</p><p class="bz-mission__rewards label">奖励 · ${m.rewards.map(esc).join(" · ")}</p></div><span class="bz-mission__prog">${num(`${m.done}/${m.total}`, 20, { label: `进度 ${m.done} / ${m.total}` })}<span class="bz-mission__bar" aria-hidden="true"><span style="--load: ${pct}%"></span></span></span><span class="bz-mission__act">${action}</span></li>`;
}

function taskNav(items = D.TASK_NAV) {
  return `<nav class="bz-nav bz-nav--tasks" aria-label="委托分类"><ul class="bz-nav__list">${items.map((n) => `<li><a class="bz-nav__item" href="#"${n.current ? ' aria-current="page"' : ""}><span class="bz-nav__zh">${esc(n.zh)}</span><span class="bz-nav__count code">${esc(n.count)}</span></a></li>`).join("")}</ul></nav>`;
}

function footer() {
  return `<footer class="bz-footer">${slogan()}<p class="bz-footer__fiction label">${esc(D.ORG.fiction)}</p></footer>`;
}

module.exports = { esc, tactical, num, mark, MARK, brand, navRail, pageTitle, sectionHead, lamp, status, tag, readout, readouts, keyValue, statGrid, terrain, spark, taskRow, taskRows, legend, log, eventLine, sourceLine, slogan, button, tabs, dialog, toast, slot, missionRow, taskNav, footer };
