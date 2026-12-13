"use strict";

// Demo content: an original fictional institution, 北嶂矿务联合体 · 第七中继站 (BEIZHANG MINING CONSORTIUM ·
// RELAY 07). Every name, code and number here is invented for the kit. Series come from a fixed seed so the
// pages are byte-stable between builds.

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
function walk(seed, n, start, vol, drift = 0) {
  const r = rng(seed);
  const out = [start];
  for (let i = 1; i < n; i += 1) out.push(+(out[i - 1] * (1 + drift + (r() - 0.5) * vol)).toFixed(2));
  return out;
}

const ORG = {
  zh: "北嶂矿务联合体",
  en: "BEIZHANG MINING CONSORTIUM",
  site: "第七中继站",
  siteEn: "RELAY 07",
  product: "中继站运行终端",
  slogan: "BEIZHANG MINING CONSORTIUM · RELAY 07 · FIELD OPERATIONS",
  fiction: "演示内容为虚构机构与数据，不对应任何现实或既有作品。",
};

// Shift clock: a 12-hour shift sampled every 5 minutes (144 points), 101 elapsed.
const SHIFT = { start: "06:00", end: "18:00", now: "14:27:03", nowShort: "14:27", points: 144, elapsed: 101, date: "2041-03-18" };

const NAV = [
  { id: "overview", zh: "总览", code: "K-01", href: "index.html" },
  { id: "haul", zh: "运力", code: "K-02", href: "console.html" },
  { id: "console", zh: "运行中心", code: "K-03", href: "console.html" },
  { id: "tasks", zh: "委托", code: "K-04", href: "tasks.html" },
  { id: "dossier", zh: "机组档案", code: "K-05", href: "dossier.html" },
  { id: "grid", zh: "输电", code: "K-06", href: "console.html" },
  { id: "log", zh: "日志", code: "K-07", href: "console.html" },
];

// The three key readings of the relay.
const READOUTS = [
  { zh: "矿石吞吐", en: "ORE THROUGHPUT", value: "1 284.6", unit: "t/h", delta: "+3.1 %", tone: "up" },
  { zh: "输电负载", en: "GRID LOAD", value: "86.4", unit: "MW", delta: "额定 96 MW", tone: "" },
  { zh: "仓储余量", en: "STORAGE", value: "41.7", unit: "%", delta: "−2.2 % / h", tone: "down" },
];

const THROUGHPUT = walk(70307, SHIFT.elapsed, 1180, 0.022, 0.0009);

const STATS = [
  { zh: "在线机组", value: "11 / 14" },
  { zh: "今日航次", value: "248" },
  { zh: "越限告警", value: "1", tone: "alert" },
  { zh: "备用电源", value: "2 组" },
];

// Haul units: state words are fixed (StatusLamp): 运行 / 暂停 / 越限 / 待命 / 离线.
const UNITS = [
  { id: "H-01", zh: "重载运输机组 · 北线", state: "run", load: 72, value: "312.4", unit: "t/h", series: walk(11, SHIFT.elapsed, 300, 0.03, 0.0004) },
  { id: "H-02", zh: "轻载穿梭机组 · 环线", state: "pause", note: "人工暂停 13:40", load: 18, value: "0.0", unit: "t/h", series: walk(23, 92, 140, 0.03) },
  { id: "H-03", zh: "重载运输机组 · 深井", state: "alert", note: "牵引电机温度 118 °C，超过上限 110 °C，已降速", load: 100, value: "96.8", unit: "t/h", series: walk(37, SHIFT.elapsed, 260, 0.025, -0.0012) },
  { id: "H-04", zh: "矿浆管线泵组", state: "run", load: 41, value: "588.0", unit: "t/h", series: walk(41, SHIFT.elapsed, 560, 0.012, 0.0003) },
  { id: "H-05", zh: "夜班补给机组", state: "idle", note: "18:00 接班", load: 0, value: "—", unit: "", series: [] },
];

const STATE = {
  run: { zh: "运行", en: "RUNNING" },
  pause: { zh: "暂停", en: "PAUSED" },
  alert: { zh: "越限", en: "LIMIT" },
  idle: { zh: "待命", en: "STANDBY" },
  off: { zh: "离线", en: "OFFLINE" },
};

const EVENTS = [
  { t: "14:26:58", src: "ERR", text: "H-03 牵引电机温度 118 °C 越限，已自动降速至 40 %" },
  { t: "14:26:40", src: "SYS", text: "遥测链路 B 延迟 1.8 s，接近阈值 2 s" },
  { t: "14:21:40", src: "OPS", text: "H-01 第 31 航次卸载完成，412 t 入三号料仓" },
  { t: "13:40:03", src: "OPS", text: "H-02 人工暂停：环线道岔检修" },
  { t: "12:05:17", src: "SYS", text: "输电二号回路切回主网" },
];
const STALE = { source: "遥测链路 B", since: "14:26:40" };
const SOURCE = "来源 / 中继站遥测 · 每 5 分钟采样 · 演示数据";

// Tasks page (activity-panel grammar).
const TASK_NAV = [
  { zh: "日常维护", count: "3", current: false },
  { zh: "本周委托", count: "5", current: true },
  { zh: "勘探合同", count: "2", current: false },
  { zh: "补给协议", count: "1", current: false },
  { zh: "安全演练", count: "—", current: false },
];
const TASK_PAGE = {
  zh: "本周维护委托",
  help: "规则",
  timer: "剩余 2 天 14 小时",
  tag: "限时",
  intro: "本周完成三项维护委托，可领取全部奖励；未完成的委托在周期结束后关闭。",
};
const MISSIONS = [
  { id: "M-01", zh: "完成重载机组的牵引电机巡检", done: 3, total: 3, rewards: ["备件箱", "工时券"], state: "claim" },
  { id: "M-02", zh: "清理三号料仓的输送带积料", done: 2, total: 5, rewards: ["工时券"], state: "progress" },
  { id: "M-03", zh: "在夜班开始前校准深井的遥测探头组", done: 0, total: 4, rewards: ["校准仪", "工时券"], state: "locked" },
];

// Dossier page (dossier-portrait grammar).
const DOSSIER = {
  code: "H-03",
  zh: "深井重载运输机组",
  en: "DEEP SHAFT HEAVY HAULER",
  category: "运输机组",
  status: "alert",
  specs: [
    ["编号", "H-03"],
    ["服役", "2036-09"],
    ["额定载重", "420 t"],
    ["牵引电机", "4 × 1.6 MW"],
    ["电机温度上限", "110 °C"],
    ["累计航次", "18 406"],
  ],
  about: "第七中继站最深的一条运输线由它负责：从 −640 m 的深井装车站爬升到地面料仓，单程 42 分钟。机组由四台牵引电机驱动，坡道段需要全部出力。",
  history: [
    ["2041-03-18 14:26", "牵引电机温度越限，自动降速"],
    ["2041-02-02 09:10", "更换二号电机轴承"],
    ["2040-11-21 16:45", "完成第 18 000 航次"],
  ],
};

module.exports = { ORG, SHIFT, NAV, READOUTS, THROUGHPUT, STATS, UNITS, STATE, EVENTS, STALE, SOURCE, TASK_NAV, TASK_PAGE, MISSIONS, DOSSIER };
