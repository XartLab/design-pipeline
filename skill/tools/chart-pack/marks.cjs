"use strict";

// What every chart of the pack is made of: its words, its number formats, its scales and its labels.

const WORDS = {
  zh: {
    days: (v) => `${v.name}，${v.change === null ? "" : `比这段时间的平均${v.change >= 0 ? "高" : "低"} ${pct(Math.abs(v.change))}，`}在 ${v.count} 个里排第 ${v.rank}`,
    rungs: (v) => `${v.count} 项里有 ${v.over} 项达到 ${v.line}，合计占 ${pct(v.share)}`,
    hundred: (v) => `${v.name}，约占 ${v.ticks} / 100 格，排第 ${v.rank}`,
    interval: (v) => `${v.count} 项里有 ${v.clear} 项的区间不含 ${v.line}：${v.above} 项更高，${v.below} 项更低`,
    spread: (v) => `${v.count} 条记录里有 ${v.over} 条达到 ${v.line}`,
    pairs: (v) => `${v.name}：${v.one} ${v.a}，${v.two} ${v.b}`,
    evidence: (v) => `${v.low} 到 ${v.high} 之间有 ${v.count} 条，共 ${v.all} 条`,
    picks: (v) => `${v.name}，在 ${v.count} 个里排第 ${v.rank}${v.note ? `。${v.note}` : ""}`,
    multiples: (v) => `${v.when}，${v.name}领先${v.gap === null ? "" : `，比第二名${v.second}多 ${v.gap}`}`,
    funnel: (v) => `从“${v.from}”到“${v.to}”少了 ${v.gone}${v.worst ? "，是掉得最多的一步" : ""}`,
    bridge: (v) => (v.change === null ? `起点：${v.name}` : `${v.name}之后，这一步 ${v.change}`),
    bridgeEnd: (v) => `和${v.from}比，${v.change}`,
    calendar: (v) => `${v.name}，${v.week}，在 ${v.count} 天里排第 ${v.rank}`,
    forecast: (v) => `每月 ${v.by}，${v.months} 个月后到 ${v.goal}${v.soon && v.late ? (v.soon === v.late ? "" : `；快慢之间是 ${v.soon} 到 ${v.late}`) : v.soon ? `；快则 ${v.soon}，慢则图内到不了` : ""}`,
    forecastNever: (v) => `每月 ${v.by}，${v.months} 个月后是 ${v.value}`,
    links: (v) => `${v.name}和 ${v.count} 方有往来，最多的是${v.most}，${v.value}`,
    matrix: (v) => (v.count ? `${v.when}，${v.count} 行平均。最高 ${v.best.name} ${v.show(v.best.value)}，最低 ${v.worst.name} ${v.show(v.worst.value)}` : `${v.when}，还没有数据`),
    clock: (v) => `${v.name}，${v.times === null ? "" : `是平均的 ${v.times} 倍，`}在 ${v.count} 个里排第 ${v.rank}`,
    paths: (v) => (v.shared ? `${v.name}和别的路共用 ${v.shared} 步：${v.met.join("、")}` : `${v.name}没有和别的路重合的一步`),
    tokens: (v) => `有 ${v.over} 个词达到 ${v.line}，最强的是“${v.best}”，${v.value}`,
    key: { paths: "一种颜色 = 一条路，灰框 = 几条路都经过", tokens: "底色越深权重越高。点一个词，以它为线", funnel: "高度 = 还在的人，亮出来的缺口 = 这一步走掉的", bridge: "虚线 = 上一步停在哪里", calendar: "越醒目越多，空格 = 没有记录", forecast: (by) => `拖动曲线改增速。带子 = 增速快慢各 ${by} 个百分点`, links: "线越粗往来越多，圆越大合计越多", matrix: "越醒目越高，留白 = 还没到", clock: (most) => `外圈 = ${most}，十二点方向开始`, days: "数字 = 几处高点", daysStep: "一根细线 = 一格时间", daysWeekend: "空心 = 周末", daysRange: "竖线 = 最低到最高", rungs: "一格", hundred: "一格 = 1%", hundredOff: "四舍五入后按余数补足 100 格", interval: "横线 = 区间，实心 = 不含参考线", spread: "一个点 = 一条记录，竖线 = 中位数", multiples: "各图共用一个纵轴", pairs: "右侧 = 两者之差", evidence: "柱高 = 条数，框里的例子按大小均匀取", picks: "点一行，上面跟着换" },
    control: { paths: "选一条路", tokens: "门槛", funnel: "选一步", bridge: "选一步", calendar: "选一天", forecast: "每月增速", dial: "份额", links: "选一方", matrix: "选一列", clock: "选一格", days: "时间", rungs: "门槛", hundred: "份额", interval: "参考线", spread: "门槛", multiples: "时间", pairs: "选一行", evidence: "圈住的一段", picks: "选一行" },
    other: "对方", reached: "走到最后", started: "开始", ended: "最后", after: "现在", added: "一共加", taken: "一共减", net: "净变化", total: "合计", streak: "最长连续", busiest: "平时最忙", goal: "目标", never: "还到不了", now: "现在", usual: "过去常见", pace: "现在假设", highest: "最高", lowest: "最低", cells: "格数",
    week: ["周一", "周二", "周三", "周四", "周五", "周六", "周日"], month: (n) => `${n}月`, days_: (n) => `${n} 天`, touch: "点图上任意一处",
    drag: "拖动图或滑块", table: (n) => `展开 ${n} 行`, read: "读法", data: "数据", stop: "。", sample: "示例数据", source: "来源", name: "名称", value: "数值", low: "下限", high: "上限", when: "时间", mean: "平均", points: "个百分点",
  },
  en: {
    days: (v) => `${v.name}, ${v.change === null ? "" : `${pct(Math.abs(v.change))} ${v.change >= 0 ? "above" : "below"} the mean of the period, `}rank ${v.rank} of ${v.count}`,
    rungs: (v) => `${v.over} of ${v.count} reach ${v.line} and hold ${pct(v.share)} of the total`,
    hundred: (v) => `${v.name}, about ${v.ticks} of 100 ticks, rank ${v.rank}`,
    interval: (v) => `${v.clear} of ${v.count} intervals exclude ${v.line}: ${v.above} above, ${v.below} below`,
    spread: (v) => `${v.over} of ${v.count} records reach ${v.line}`,
    pairs: (v) => `${v.name}: ${v.one} ${v.a}, ${v.two} ${v.b}`,
    evidence: (v) => `${v.count} of ${v.all} records lie between ${v.low} and ${v.high}`,
    picks: (v) => `${v.name}, rank ${v.rank} of ${v.count}${v.note ? `. ${v.note}` : ""}`,
    multiples: (v) => `${v.when}: ${v.name} leads${v.gap === null ? "" : `, ${v.gap} ahead of ${v.second}`}`,
    funnel: (v) => `${v.gone} lost from ${v.from} to ${v.to}${v.worst ? ", the largest loss" : ""}`,
    bridge: (v) => (v.change === null ? `Start: ${v.name}` : `after ${v.name}, ${v.change}`),
    bridgeEnd: (v) => `${v.change} since ${v.from}`,
    calendar: (v) => `${v.name}, ${v.week}, rank ${v.rank} of ${v.count} days`,
    forecast: (v) => `${v.by} a month reaches ${v.goal} in ${v.months} months${v.soon && v.late ? (v.soon === v.late ? "" : `; between ${v.soon} and ${v.late}`) : v.soon ? `; ${v.soon} at best, beyond the chart at worst` : ""}`,
    forecastNever: (v) => `${v.by} a month gives ${v.value} in ${v.months} months`,
    links: (v) => `${v.name} deals with ${v.count} others, most with ${v.most}, ${v.value}`,
    matrix: (v) => (v.count ? `${v.when}, mean of ${v.count} rows. Highest ${v.best.name} ${v.show(v.best.value)}, lowest ${v.worst.name} ${v.show(v.worst.value)}` : `${v.when}, no data yet`),
    clock: (v) => `${v.name}, ${v.times === null ? "" : `${v.times} times the mean, `}rank ${v.rank} of ${v.count}`,
    paths: (v) => (v.shared ? `${v.name} shares ${v.shared} steps with the others: ${v.met.join(", ")}` : `${v.name} shares no step with the others`),
    tokens: (v) => `${v.over} words reach ${v.line}, the strongest is “${v.best}”, ${v.value}`,
    key: { paths: "one colour = one path, grey box = several paths pass through", tokens: "stronger ground = more weight. Pick a word to set the line", funnel: "height = still here, the lit gap = lost in this step", bridge: "dotted line = where the step before ended", calendar: "stronger = more, empty = no record", forecast: (by) => `drag the curve to change growth. Band = ${by} points faster or slower`, links: "thicker line = more between the two, larger dot = larger total", matrix: "stronger = higher, blank = not there yet", clock: (most) => `outer ring = ${most}, starts at twelve`, days: "numbers = the main peaks", daysStep: "one hairline = one step of time", daysWeekend: "hollow = weekend", daysRange: "stem = low to high", rungs: "one rung", hundred: "one tick = 1%", hundredOff: "rounded, the remainders fill 100 ticks", interval: "line = interval, solid = excludes the reference", spread: "one dot = one record, bar = median", multiples: "one shared vertical scale", pairs: "right = the difference", evidence: "height = records; the examples are spread evenly over the window", picks: "pick a row and the figure above changes" },
    control: { paths: "Path", tokens: "Threshold", funnel: "Step", bridge: "Step", calendar: "Day", forecast: "Growth a month", dial: "Share", links: "Member", matrix: "Column", clock: "Slot", days: "Time", rungs: "Threshold", hundred: "Share", interval: "Reference", spread: "Threshold", multiples: "Time", pairs: "Row", evidence: "Window", picks: "Row" },
    other: "With", reached: "Reach the end", started: "Start", ended: "End", after: "Now", added: "Added", taken: "Taken", net: "Net", total: "Total", streak: "Longest run", busiest: "Busiest day", goal: "Goal", never: "Not yet", now: "Now", usual: "Usual growth", pace: "Assumed", highest: "Highest", lowest: "Lowest", cells: "Cells",
    week: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], month: (n) => ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][n - 1], days_: (n) => `${n} days`, touch: "Pick anywhere on the chart",
    drag: "Drag the chart or the slider", table: (n) => `Show ${n} rows`, read: "Key", data: "Data", stop: ". ", sample: "Sample data", source: "Source", name: "Name", value: "Value", low: "Low", high: "High", when: "Time", mean: "mean", points: "points",
  },
};

const SMALL = 13; // px; the size of every label in the drawing
const ROW = 34;
const esc = (text) => String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const r1 = (n) => Math.round(n * 100) / 100;
// Nearly all is not all: 299 of 300 reads 99.6%, not 100%.
const pct = (share) => `${share >= 0.995 && share < 1 ? (Math.floor(share * 1000) / 10).toFixed(1) : (share * 100).toFixed(share > 0 && share < 0.1 ? 1 : 0)}%`;
const sum = (items) => items.reduce((total, item) => total + item, 0);
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const shown = (n, least, most) => n.toLocaleString("en-US", { minimumFractionDigits: least, maximumFractionDigits: most }).replace("-", "−");
// A number the chart works out (a mean, a share): as short as it can be.
const number = (n) => shown(n, 0, Math.abs(n) >= 100 ? 0 : Math.abs(n) >= 1 ? 1 : 3);
// A number that decides what is counted (a threshold, an edge, a tick): never rounded to another one.
const plain = (n) => shown(Number(n.toPrecision(10)), 0, 20);
// A number from the data: every one with the decimals of the most precise, so a column lines up.
const placesOf = (values) => {
  const largest = Math.max(...values.map(Math.abs));
  const most = largest > 0 && largest < 0.01 ? Math.min(20, 3 - Math.floor(Math.log10(largest))) : 4;
  return Math.min(most, Math.max(...values.map((n) => (plain(n).split(".")[1] || "").length)));
};
const exactly = (values) => { const places = placesOf(values); return (n) => shown(n, places, places); };
// The width a label needs at SMALL px, never less: a CJK character is one em, a capital up to 0.95 em.
const textWidth = (text, size = SMALL) => [...String(text)].reduce((width, c) => width + (c.codePointAt(0) > 0x2e7f || /[MW@%—…]/.test(c) ? 1 : /[\p{Lu}mw&]/u.test(c) ? 0.8 : 0.62) * size, 0);
// A sum of steps without its floating-point tail: −0.3 + 100 × 0.003 is 0.
const tidy = (n, by) => Number(n.toFixed(clamp(6 - Math.floor(Math.log10(by)), 0, 100))) + 0;
// A round step that cuts the span into at most `most` parts.
function step(span, most) {
  const raw = span / most;
  const power = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 5, 10].map((n) => n * power).find((n) => n >= raw * (1 - 1e-9));
}
const text = (x, y, value, { at = "start", tone = "soft", bold = false, extra = "" } = {}) => `<text x="${r1(x)}" y="${r1(y)}" text-anchor="${at}" class="${tone}${bold ? " bold" : ""}${extra && ` ${extra}`}">${esc(value)}</text>`;
// What a filled shape is made of. A look names one weave; its patterns fill every mark with class bar.
const wobble = (n) => [0.5, -0.4, 0.3, -0.6, 0.4, -0.2][n % 6];
const WEAVES = {
  cells: { size: [7, 9], mark: (tone) => `<rect x="1" y="1" width="4.5" height="6.5" rx="1" class="${tone}"/>` },
  threads: { size: [5, 8], mark: (tone) => `<rect x="1.5" width="1.6" height="8" class="${tone}"/>` },
  hatch: { size: [4.5, 9], turn: 38, mark: (tone) => `<rect width="4.5" height="9" class="${tone}" fill-opacity="0.12"/><rect x="1.2" width="1.7" height="9" class="${tone}"/>` },
  // A printed grid on a sheet of coloured paper: no two lines press equally hard.
  grid: { size: [48, 48], mark: (tone) => `<rect width="48" height="48" class="${tone}"/>${[0, 1, 2, 3].map((n) => { const p = 6 + n * 12; const press = [0.62, 0.8, 0.5, 0.7][n]; return `<path d="M0 ${p}C12 ${p + wobble(n)} 30 ${p + wobble(n + 1)} 48 ${p}M${p} 0C${p + wobble(n + 2)} 14 ${p + wobble(n + 3)} 32 ${p} 48" class="press" stroke-width="${[0.8, 1.1, 0.7, 0.95][n]}" stroke-opacity="${press}" stroke-dasharray="${[31, 23, 41, 19][n]} ${[0.8, 1.2, 0.6, 1][n]}"/>`; }).join("")}` },
};
function defsOf(spec) {
  const weave = WEAVES[spec.weave];
  const tones = ["ink", "pale", "faint", "accent", ...Array.from({ length: spec.hues || 0 }, (_, n) => `c${n}`)];
  const patterns = weave ? tones.map((tone) => `<pattern id="cp-${spec.theme}-${tone}" patternUnits="userSpaceOnUse" width="${weave.size[0]}" height="${weave.size[1]}"${weave.turn ? ` patternTransform="rotate(${weave.turn})"` : ""}>${weave.mark(tone)}</pattern>`).join("") : "";
  const rough = spec.rough ? `<filter id="cp-${spec.theme}-rough" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="3" seed="4"/><feDisplacementMap in="SourceGraphic" scale="1.8" xChannelSelector="R" yChannelSelector="G" result="cut"/>${spec.hues ? '<feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="9"/><feColorMatrix values="0 0 0 0 0.1 0 0 0 0 0.08 0 0 0 0 0.05 0.9 0 0 0 -0.36"/><feComposite in2="cut" operator="in" result="grain"/><feMerge><feMergeNode in="cut"/><feMergeNode in="grain"/></feMerge>' : ""}</filter>` : "";
  return patterns || rough ? `<defs class="cp-defs">${patterns}${rough}</defs>` : "";
}
const line = (x1, y1, x2, y2, tone) => `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}" class="${tone}"/>`;
const scaleOf = (d0, d1, p0, p1) => { const map = (value) => p0 + ((value - d0) / (d1 - d0 || 1)) * (p1 - p0); map.back = (px) => d0 + ((px - p0) / (p1 - p0 || 1)) * (d1 - d0); return map; };
function ticksOf(low, high, most) {
  const by = step(high - low || 1, most);
  const ticks = [];
  for (let n = Math.ceil(low / by - 1e-9); n * by <= high + by * 1e-9; n += 1) ticks.push(Number((n * by).toPrecision(12)));
  return ticks;
}
// The plain range of a chart whose marks are positions, widened to round numbers.
function rangeOf(values, most = 4) {
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const by = step(high - low || Math.abs(high) || 1, most);
  const ends = [Math.floor(low / by) * by, Math.ceil(high / by) * by];
  return (ends[0] < ends[1] ? ends : [low === 0 ? 0 : ends[0] - by, ends[1] + by]).map((end) => tidy(end, by)); // one value still needs a scale
}
const isWeekend = (x) => /^\d{4}-\d{2}-\d{2}$/.test(x) && [0, 6].includes(new Date(`${x}T00:00:00Z`).getUTCDay());
// Labels for a time axis: always the first and the last, and between them as many as keep clear of each
// other. Dates within one year name the year once.
function timeLabels(names, x, y) {
  const last = names.length - 1;
  const oneYear = names.every((name) => /^\d{4}-\d{2}-\d{2}$/.test(name) && name.slice(0, 4) === names[0].slice(0, 4));
  const short = names.map((name, at) => (oneYear && at ? name.slice(5) : name));
  const wide = Math.max(...short.slice(1).map((name) => textWidth(name)));
  const every = Math.max(1, Math.ceil((wide + 28) / (x(1) - x(0))));
  const clear = (at) => at % every === 0 && x(at) - wide / 2 - 16 > x(0) + textWidth(short[0]) && x(at) + wide / 2 + 16 < x(last) - wide;
  return short.map((name, at) => (at === 0 || at === last || clear(at) ? text(x(at), y, name, { at: at === 0 ? "start" : at === last ? "end" : "middle" }) : "")).join("");
}

// What exactly fits stays whole: widths are sums of fractions, so they are compared with a little slack.
const cut = (value, width) => { if (textWidth(value) <= width + 0.01) return value; let out = [...value]; while (out.length > 1 && textWidth(`${out.join("")}…`) > width) out = out.slice(0, -1); return `${out.join("")}…`; };
const signed = (n, exact) => `${n > 0 ? "+" : ""}${exact(n)}`;
const median = (values) => { const sorted = [...values].sort((a, b) => a - b); const half = sorted.length >> 1; return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2; };

module.exports = { WORDS, defsOf, SMALL, ROW, esc, r1, pct, sum, clamp, tidy, number, placesOf, exactly, textWidth, step, plain, text, line, scaleOf, ticksOf, rangeOf, isWeekend, timeLabels, cut, signed, median };
