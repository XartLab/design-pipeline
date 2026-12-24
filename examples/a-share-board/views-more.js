// 第二批看法。能落到个股的，用同一批方块；落不到个股的（走势、外盘、资讯），方块退到托盘里等着。
const pick = (n) => Math.floor(rnd() * n);
const HM = 612; // 托盘上沿
const list = (c, s, x, y, col = P.ink, size = 12, w = 400, al = "left") => txt(c, s, x, y, rgb(col), size, w, al);
const signed = (v, d = 2) => (v > 0 ? "+" : "") + v.toFixed(d) + "%";
const onlyTray = () => { const m = new Map(); tray(flat, m); return m; };

// 一格一类：标题在上，方块在下，放不下就写还有几只
function cells(defs, cols, rowH, top = 0) {
  const m = new Map(), cw = WS / cols, per = Math.floor((cw - 12) / 59), rows = Math.floor((rowH - 34) / 33);
  defs.forEach((d, i) => {
    d.x = (i % cols) * cw; d.y = top + Math.floor(i / cols) * rowH; d.w = cw - 14; d.more = Math.max(0, d.list.length - per * rows);
    d.list.slice(0, per * rows).forEach((s, k) => m.set(s, R(d.x + (k % per) * 59, d.y + 30 + Math.floor(k / per) * 33, 57, 31)));
  });
  tray(flat.filter((s) => !m.has(s)), m);
  return m;
}
function cellHeads(c, defs) {
  for (const d of defs) {
    list(c, d.n, d.x, d.y + 18, d.c || P.ink, 13, 600);
    head(c, (d.note || d.list.length + " 只") + (d.more ? `，还有 ${d.more} 只` : ""), d.x + d.w, d.y + 18, "right");
    hline(c, d.y + 25, d.x, d.x + d.w, 0.3);
  }
}
// 每只只归到第一个符合的类
const sortInto = (defs, f) => { const used = new Set(); return defs.map(([n, test, c]) => ({ n, c: c && P[c], list: flat.filter((s) => !used.has(s) && test(s, f) && used.add(s)) })); };

// ---- 补充数据（编的） ----
flat.forEach((s, i) => { s.k = i; s.cap = 30 + rnd() * 900; s.turn = 1.5 + rnd() * 17; s.hi = fin(s) > 2.4 && rnd() > 0.35; });
const tag = (n) => (s) => ((s.k * 7919 + n * 10473) % 97) / 97 < 0.15;
const POOLS = {
  盘中: { 涨幅榜: () => true, 跌幅榜: (s, f) => chg(s, f) < 0, "5 分钟涨得快": (s, f) => speed(s, f) > 0.2, "5 分钟跌得快": (s, f) => speed(s, f) < -0.2, 成交额: () => true, 强势股: (s, f) => chg(s, f) > 5, 趋势拉升: (s, f) => chg(s, f) > 2 && speed(s, f) > 0, 冲刺涨停: (s, f) => chg(s, f) > 6 && !isUp(s, f) && !isBrk(s, f), 弱转强: (s, f) => s.au < 0 && chg(s, f) > 0, 超跌反弹: (s, f) => tag(1)(s) && chg(s, f) > 0, 大幅回撤: (s, f) => s.au - chg(s, f) > 1.5, 换手高: (s) => s.turn > 12 },
  涨停跌停: { 涨停: isUp, 连板: (s, f) => isUp(s, f) && s.e.b > 1, 一字板: (s, f) => isUp(s, f) && s.e.m === 0, 封得牢: (s, f) => isUp(s, f) && s.e.q > 3, 炸板: isBrk, 打板亏钱: (s, f) => isBrk(s, f) && f - s.e.m > 3, 昨日涨停: (s) => s.y > 0, 逼近跌停: (s, f) => chg(s, f) < -2.8 },
  谁在买: { 主力流入: (s, f) => flow(s, f) > 0.8, 机构席位: tag(3), 机构调研: tag(4), 基金重仓: tag(5), 社保重仓: tag(6), 外资重仓: tag(7), 高管增持: tag(9), 龙虎榜: (s) => s.seat !== undefined, 大宗交易: tag(10) },
  公司: { 低估值: tag(11), 高股息: tag(12), 高成长: tag(13), 业绩预增: tag(14), 行业龙头: tag(15), 回购: tag(16), 股权激励: tag(17), 定增: tag(18), 次新股: tag(19), 可转债正股: tag(20), 热点概念: (s) => s.t < 4 },
};
const poolTest = (n) => Object.values(POOLS).find((g) => n in g)[n];
const poolSort = { 跌幅榜: (s, f) => -chg(s, f), "5 分钟涨得快": speed, "5 分钟跌得快": (s, f) => -speed(s, f), 成交额: (s) => s.v, 主力流入: flow, 换手高: (s) => s.turn, 逼近跌停: (s, f) => -chg(s, f), 大幅回撤: (s, f) => s.au - chg(s, f) };
const poolList = (f) => flat.filter((s) => poolTest(pool)(s, f)).sort((a, b) => { const k = poolSort[pool] || chg; return k(b, f) - k(a, f); });

const SEAT = ["机构专用", "北向资金", "游资甲", "游资乙", "游资丙", "游资丁", "量化席位", "散户大本营"].map((n) => ({ n, list: [] }));
// 上不上榜和今天的涨跌无关
[...flat].sort((a, b) => Math.sin(a.k * 53.3) - Math.sin(b.k * 53.3)).slice(0, 56).forEach((s, i) => { s.seat = (i * 5 + (s.k % 3)) % 8; });
const DESK = Array.from({ length: 14 }, (_, i) => ({ n: `营业部 ${"ABCDEFGHIJKLMN"[i]}`, times: 34 - i * 2 + pick(3), sum: 46 - i * 2.7 + rnd() * 3, win: 38 + rnd() * 30, ret: -1.8 + rnd() * 6 }));

// 近 10 天题材名次；最后一天跟着今天的盘面走
const PASTRANK = (() => { let o = T.map((_, i) => i); const days = []; for (let d = 0; d < 9; d++) { o = [...o].map((t, i) => [t, i + (rnd() - 0.5) * 6]).sort((a, b) => a[1] - b[1]).map((q) => q[0]); days.push([...o]); } return days; })();
const PLAN = [["今天", "世界机器人大会开幕", "机器人"], ["今天", "液冷标准发布", "液冷"], ["明天", "医保谈判结果", "创新药"], ["明天", "11 月用电量", "电力"], ["周一", "低空航线试运行", "低空经济"], ["周一", "金价夜盘大涨后首日", "黄金"], ["周二", "芯片大厂财报", "半导体"], ["周三", "固态电池装车发布会", "固态电池"], ["周四", "手机新品预售", "消费电子"], ["周四", "煤炭长协价公布", "煤炭"], ["下周五", "央行季度例会", "银行"], ["下周五", "车企月度销量", "汽车"]];
const BOARDDAY = Array.from({ length: 30 }, (_, d) => [0, 1, 2, 3, 4].map((b) => Math.max(0, Math.round((26 + 12 * Math.sin(d * 0.5)) / 2.6 ** b + (rnd() - 0.5) * 4))));
const HIGHDAY = Array.from({ length: 60 }, (_, i) => Math.round(60 + 45 * Math.sin(i * 0.13) + rnd() * 26));

// 走势：今天的线随时间长出来，虚线是平时
const LINE = [];
const usual = (a, w) => Array.from({ length: X + 1 }, (_, i) => a(Math.min(i, 26)) + (rnd() - 0.5) * w);
const line = (n, t, u, show, bad) => LINE.push({ n, t, u, show, bad });
line("上涨家数", S[1].t.map((v) => v * 53.69), S[1].u.map((v) => v * 53.69), (v) => Math.round(v) + " 家");
line("下跌家数", S[1].t.map((v) => (96.2 - v) * 53.69), S[1].u.map((v) => (96.2 - v) * 53.69), (v) => Math.round(v) + " 家", true);
line("涨停", S[0].t, S[0].u, (v) => Math.round(v) + " 家");
line("跌停", fall, usual(() => 8, 0.6), (v) => Math.round(v) + " 家", true);
line("炸板率", Array.from({ length: N }, (_, m) => { const a = upto(seals, m).length, b = upto(brk, m).length; return (b / (a + b)) * 100; }), usual(() => 26, 2), (v) => v.toFixed(0) + "%", true);
line("昨涨停今天赚多少", prev, usual((i) => 0.4 + i * 0.02, 0.3), (v) => signed(v, 1));
line("创新高的", mk(6, 71, N, 0.7, 4), usual((i) => 8 + i * 1.7, 2), (v) => Math.round(v) + " 家");
line("创新低的", mk(4, 12, N, 0.9, 2), usual((i) => 5 + i * 0.9, 1), (v) => Math.round(v) + " 家", true);
[["沪市成交", 0.43], ["深市成交", 0.55], ["创业板成交", 0.24], ["科创板成交", 0.09]].forEach(([n, k]) => line(n, S[2].t.map((v, i) => v * k * (1 + Math.sin(i * 0.4 + k * 9) * 0.03)), S[2].u.map((v) => v * k), (v) => Math.round(v).toLocaleString("en-US") + " 亿"));

const quote = (names) => names.map((n) => ({ n, t: mk((rnd() - 0.5) * 0.8, (rnd() - 0.45) * 3.4, N, 0.9, 0.3) }));
const WORLD = [["全球指数", ["恒生指数", "恒生科技", "日经 225", "韩国综指", "德国 DAX", "英国富时"]], ["期货主连", ["沪深 300", "中证 1000", "螺纹钢", "碳酸锂", "焦煤", "豆粕"]], ["商品", ["黄金", "白银", "原油", "铜", "铝", "天然气"]], ["外汇", ["美元指数", "美元对人民币", "欧元对美元", "日元", "英镑", "港元"]], ["热门美股", ["美股 A", "美股 B", "美股 C", "美股 D", "美股 E", "美股 F"]], ["热门港股", ["港股 A", "港股 B", "港股 C", "港股 D", "港股 E", "港股 F"]], ["ETF", ["机器人 ETF", "半导体 ETF", "证券 ETF", "黄金 ETF", "红利 ETF", "纳指 ETF"]], ["可转债", ["转债 A", "转债 B", "转债 C", "转债 D", "转债 E", "转债 F"]]].map(([n, a]) => ({ n, a: quote(a) }));
const IPO = [["新股 A", "申购价 18.60 元"], ["新股 B", "申购价 42.35 元"], ["新债 A", "申购价 100 元"]];
const VALUE = [["A 股", ["上证", "深成", "创业板"]], ["港股", ["恒生", "恒生科技", "国企"]], ["美股", ["道琼斯", "纳斯达克", "标普 500"]]].flatMap(([g, a]) => a.map((n) => { let v = 40 + rnd() * 25; return { g, n, t: Array.from({ length: 120 }, () => (v = clamp(v + (rnd() - 0.48) * 6, 6, 96))) }; }));

const say4 = { 快讯: ["液冷招标量比上月翻倍", "机器人大会放出新机型", "两部门发文支持低空经济", "黄金夜盘冲高回落", "消费电子预售比去年少", "创新药出海签下大单", "半导体设备国产订单增加", "煤炭港口库存上升", "固态电池装车时间提前", "券商获准新业务"], 公告: ["机器人甲：签下大额合同", "液冷乙：股东拟减持 1%", "军工甲：中标项目", "创新药丙：新药获批", "半导体丁：回购进展", "证券 A：业绩快报", "固态电池甲：扩产", "煤炭 C：分红方案"], 研报: ["液冷：需求比预期来得早", "机器人：看好关节和丝杠", "创新药：出海是主线", "消费电子：等新品", "银行：息差见底", "半导体：设备先行"], 问答: ["机器人辛：有没有量产时间？", "液冷甲：产能利用率多少？", "低空经济甲：航线何时批？", "固态电池丁：样品送了谁？", "军工乙：订单排到何时？", "汽车 D：海外卖得怎样？"] };
// 事件看法要看消息出来以后的反应，这几条的时间直接写定，所有看法用同一个时间
const WHEN = { 创新药出海签下大单: 2, 机器人大会放出新机型: 3, 液冷招标量比上月翻倍: 4, 固态电池装车时间提前: 5, 半导体设备国产订单增加: 6, 消费电子预售比去年少: 7, 黄金夜盘冲高回落: 8, 两部门发文支持低空经济: 9 };
const NEWS = Object.entries(say4).map(([n, a]) => ({ n, a: a.map((s, i) => { const m = Math.max(0, Math.round(22 - (i * 23) / a.length - rnd() * 1.6)); return { s, m: WHEN[s] ?? m }; }).sort((x, y) => x.m - y.m) }));

const three = (fn, f, len) => { const m = new Map(), a = [...flat].sort((x, y) => fn(y, f) - fn(x, f)).slice(0, 48), top = fn(a[0], f); a.forEach((s, i) => m.set(s, R(Math.floor(i / 16) * 342 + 118, (i % 16) * 37 + 6, Math.max(4, (fn(s, f) / top) * len), 25, { row: 1 }))); tray(flat.filter((s) => !m.has(s)), m); return m; };
const curve = (c, a, n, x, y) => { c.beginPath(); for (let i = 0; i <= Math.floor(n); i++) c.lineTo(x(i), y(a[i])); if (n > Math.floor(n)) c.lineTo(x(n), y(at0(a, n))); };

V.push(
{ n: "走势", lay: onlyTray, say: (f) => { const bad = LINE.filter((l) => at0(l.t, f) >= at0(l.u, f) === !!l.bad); return [`${LINE.length} 项里 ${LINE.length - bad.length} 项比平时好${bad.length ? "，差的是" + bad.slice(0, 3).map((l) => l.n).join("、") + (bad.length > 3 ? "等" : "") : ""}`, "实线今天，虚线平时；红色是好事，绿色是坏事"]; },
  draw(c, f) {
    LINE.forEach((l, i) => {
      const x0 = (i % 4) * 256, y0 = Math.floor(i / 4) * 202, W = 236, all = [...l.t, ...l.u], lo = Math.min(...all), hi = Math.max(...all), x = (k) => x0 + (k / X) * W, y = (v) => y0 + 168 - ((v - lo) / (hi - lo)) * 104, v = at0(l.t, f), d = v - at0(l.u, f), good = d >= 0 !== !!l.bad, col = good ? P.up : P.dn;
      head(c, l.n, x0, y0 + 18); list(c, l.show(v), x0, y0 + 42, P.ink, 18, 600); list(c, (d >= 0 ? "比平时高" : "比平时低"), x0 + W, y0 + 40, col, 12, 500, "right");
      c.strokeStyle = rgb(P.ink3); c.lineWidth = 1; c.setLineDash([3, 3]); curve(c, l.u, X, x, y); c.stroke(); c.setLineDash([]);
      curve(c, l.t, f, x, y); c.strokeStyle = rgb(col); c.lineWidth = 2; c.stroke(); c.fillStyle = rgb(P.ink); c.beginPath(); c.arc(x(f), y(v), 3.5, 0, 7); c.fill();
    });
  } },
{ n: "估值", lay: onlyTray, say: () => { const hi = VALUE.filter((q) => q.t.at(-1) > 75).length, lo = VALUE.filter((q) => q.t.at(-1) < 25).length; return [`${VALUE.length} 个指数里 ${hi} 个偏贵，${lo ? lo + " 个便宜" : "没有便宜的"}`, "线是近十年里的贵贱位置：进红区算贵，进绿区算便宜"]; },
  draw(c) {
    const p = clamp(O[IV("估值")].x, 0, 1);
    VALUE.forEach((q, i) => {
      const x0 = (i % 3) * 342, y0 = Math.floor(i / 3) * 202, W = 320, y = (v) => y0 + 178 - (v / 100) * 130, v = q.t.at(-1), col = v > 75 ? P.up : v < 25 ? P.dn : P.ink;
      c.save(); c.globalAlpha *= 0.16; c.fillStyle = rgb(P.up); c.fillRect(x0, y(100), W, y(75) - y(100)); c.fillStyle = rgb(P.dn); c.fillRect(x0, y(25), W, y(0) - y(25)); c.restore();
      list(c, q.n, x0, y0 + 18, P.ink, 13, 600); head(c, q.g, x0 + 76, y0 + 18); list(c, `比过去 ${Math.round(v)}% 的时候贵`, x0 + W, y0 + 18, col, 12, 600, "right");
      const n = Math.max(1, Math.round(119 * p)); c.beginPath(); for (let k = 0; k <= n; k++) c.lineTo(x0 + (k / 119) * W, y(q.t[k])); c.strokeStyle = rgb(P.ink); c.lineWidth = 1.75; c.stroke(); c.fillStyle = rgb(col); c.beginPath(); c.arc(x0 + (n / 119) * W, y(q.t[n]), 4.5, 0, 7); c.fill();
    });
  } },
{ n: "怎么封的", say: (f) => { const a = flat.filter((s) => isUp(s, f)), k = a.filter((s) => s.e.m <= 2).length; return [`${a.length} 只涨停里，${k} 只开盘 3 分钟内就封住`, "越早封住越强；正在冲的随时会挪进涨停"]; },
  lay(f) { this.d = sortInto([["一字板", (s) => isUp(s, f) && s.e.m === 0, "up"], ["开盘就封", (s) => isUp(s, f) && s.e.m <= 2, "up"], ["换手封住", (s) => isUp(s, f) && s.e.m <= 12, "up"], ["后来才封", (s) => isUp(s, f), "up"], ["正在冲", (s) => s.e && f < s.e.m && chg(s, f) > 4.5], ["炸板", (s) => isBrk(s, f), "am"]], f); return cells(this.d, 3, 300); }, draw(c) { cellHeads(c, this.d || []); } },
{ n: "连板历史", lay: onlyTray, say: (f) => [`今天首板 ${M[im].se.filter((e) => e.b === 1).length} 只，2 板以上 ${M[im].se.filter((e) => e.b > 1).length} 只`, "一列一天，越亮越多；最右一列是今天，跟着时间变"],
  draw(c, f) {
    const p = clamp(O[IV("连板历史")].x, 0, 1) * 34, now = [1, 2, 3, 4, 5].map((b) => M[im].se.filter((e) => e.b === b).length);
    ["首板", "2 连板", "3 连板", "4 连板", "5 板以上"].forEach((n, b) => {
      list(c, n, 0, 60 + (4 - b) * 104, P.ink, 13, 600);
      for (let d = 0; d < 30; d++) { const q = d === 29 ? now[b] : BOARDDAY[d][b], k = clamp(q / [42, 14, 6, 3, 2][b], 0, 1), a = clamp(p - d, 0, 1), x = 70 + d * 31.4, y = 6 + (4 - b) * 104; if (!a) continue; c.save(); c.globalAlpha *= a; c.fillStyle = rgb(mixc(P.t0, P.lim, k)); rr(c, x, y, 28, 96, P.tr); c.fill(); if (q) txt(c, q, x + 14, y + 53, rgb(k > 0.75 ? P.limInk : P.tInk), 12, d === 29 ? 700 : 400, "center"); if (d === 29) { c.strokeStyle = rgb(P.ink); c.lineWidth = 2; c.stroke(); } c.restore(); }
    });
    head(c, "30 天前", 70, 546); head(c, "今天", 1010, 546, "right");
  } },
{ n: "轮动", lay: onlyTray, say: (f) => [`今天领头的是${T[V[IV("题材")].ord(Math.floor(f + 1e-4))[0]][0]}`, "一条线跟着一个题材，看它这 10 天是爬上来还是掉下去。鼠标指着看单条"],
  draw(c, f) {
    const today = T.map((_, t) => lane[t].x / 39), p = clamp(O[IV("轮动")].x, 0, 1) * 9.99, x = (d) => 40 + d * 100, y = (r) => 16 + r * 37;
    V[IV("题材")].ord(Math.floor(f + 1e-4)).forEach((t, r) => { if (lane[t].t !== r * 39) lane[t].to(r * 39); });
    const lead = new Set(V[IV("题材")].ord(Math.floor(f + 1e-4)).slice(0, 3));
    T.forEach((q, t) => {
      const on = hov === null ? lead.has(t) : t === hov, rank = (d) => (d === 9 ? today[t] : PASTRANK[d].indexOf(t));
      c.save(); c.globalAlpha *= on ? 1 : hov === null ? 0.34 : 0.14; c.strokeStyle = rgb(on ? P.lim : P.ink3); c.lineWidth = on ? 3 : 1.5; c.beginPath(); c.moveTo(x(0), y(rank(0)));
      for (let d = 1; d <= Math.min(9, p); d++) c.bezierCurveTo(x(d - 0.5), y(rank(d - 1)), x(d - 0.5), y(rank(d)), x(d), y(rank(d))); c.stroke();
      for (let d = 0; d <= Math.min(9, p); d++) { c.fillStyle = rgb(on ? P.lim : P.ink3); c.beginPath(); c.arc(x(d), y(rank(d)), on ? 5 : 3, 0, 7); c.fill(); }
      if (p > 9) list(c, q[0], x(9) + 12, y(rank(9)) + 4, on ? P.lim : P.ink, 12, on ? 700 : 500); c.restore();
    });
    head(c, "9 天前", 40, 598, "center"); head(c, "昨天", 840, 598, "center"); head(c, "今天", 940, 598, "center");
  } },
{ n: "日历", lay: onlyTray, say: () => { const n = (d) => PLAN.filter((p) => p[0] === d).map((p) => p[2]).join("、"); return [`今天看${n("今天")}，明天看${n("明天")}`, "接下来哪天有事，会影响哪个题材"]; },
  draw(c, f) {
    const p = clamp(O[IV("日历")].x, 0, 1); let last = null;
    PLAN.forEach(([d, s, t], i) => { const y = 14 + i * 49, a = clamp(p * 6 - i * 0.4, 0, 1), th = T.findIndex((q) => q[0] === t), v = stocks[th].reduce((q, z) => q + chg(z, f) * z.v, 0) / T[th][1]; c.save(); c.globalAlpha *= a * dimS[th].x; if (d !== last) list(c, d, 0, y + 22, P.ink, 15, 600); last = d; c.fillStyle = rgb(P.lim); c.beginPath(); c.arc(92, y + 17, 4, 0, 7); c.fill(); vline(c, 92, y + 24, y + 58, 0.3); list(c, s, 116, y + 22, P.ink, 14); list(c, t, 720, y + 22, P.ink2, 13, 600); list(c, "今天 " + signed(v, 1), 1012, y + 22, v >= 0 ? P.up : P.dn, 13, 600, "right"); c.restore(); });
  } },
{ n: "题材资金", cont: true, say: (f) => { const o = T.map((_, i) => i).sort((a, b) => thFlow(b, f) - thFlow(a, f)); return [f < 0.5 ? "刚开盘，还看不出来" : `钱最想进${T[o[0]][0]}，最想离开${T[o.at(-1)][0]}`, "每一截是一只股票，看是一两只撑着，还是大家都在进"]; },
  lay(f) { const m = new Map(), k = 11, ord = T.map((_, i) => i).sort((a, b) => thFlow(b, f) - thFlow(a, f)); ord.forEach((t, r) => { if (lane[t].t !== r * 39) lane[t].to(r * 39); let a = 520, b = 440; [...stocks[t]].sort((x, y) => Math.abs(flow(y, f)) - Math.abs(flow(x, f))).forEach((s) => { const v = flow(s, f), w = Math.max(2, Math.abs(v) * k); if (v >= 0) { m.set(s, R(a, r * 39 + 5, w, 28)); a += w; } else { b -= w; m.set(s, R(b, r * 39 + 5, w, 28)); } }); }); return m; },
  draw(c, f) { T.forEach((t, i) => { const v = thFlow(i, f), y = lane[i].x + 23; c.save(); c.globalAlpha *= dimS[i].x; list(c, t[0], 480, y, P.ink, 13, 600, "center"); list(c, yi(v), WS - 4, y, v >= 0 ? P.up : P.dn, 13, 600, "right"); c.restore(); }); } },
{ n: "成交额", say: (f) => [`成交最大的是${[...flat].sort((a, b) => b.v - a.v)[0].n}`, "钱都堆在谁身上"], val: (s, f) => ((s.v * at0(S[2].t, clamp(f, 0, LAST))) / 4386).toFixed(0) + " 亿", lay: (f) => three((s) => s.v, f, 150), draw(c) { for (let i = 0; i < 48; i++) head(c, i + 1, Math.floor(i / 16) * 342 + 24, (i % 16) * 37 + 23, "right"); } },
{ n: "竞价异动", say(f) { this.lay(f); const n = (c) => this.d.filter((d) => d.c === P[c]).reduce((a, d) => a + d.list.length, 0); return [`开盘前，${n("up")} 只偏强，${n("dn")} 只偏弱，${n("am")} 只高开没人跟`, "红标题偏强，绿标题偏弱；每只只归到最像的一类"]; },
  lay(f) { this.d = sortInto([["竞价就涨停", (s) => s.au > 8.8, "up"], ["昨天弱今天强", (s) => s.y && s.au > 3, "up"], ["大幅高开", (s) => s.au > 5, "up"], ["高开有人抢", (s) => s.au > 2.6 && s.fl > 0, "up"], ["高开没人跟", (s) => s.au > 2.6, "am"], ["昨涨停今低开", (s) => s.y && s.au < 0.5, "dn"], ["低开有人接", (s) => s.au < -0.8 && s.fl > 0, "up"], ["大幅低开", (s) => s.au < -1.8, "dn"], ["低开没人管", (s) => s.au < -0.8, "dn"]], f); return cells(this.d, 3, 200); }, draw(c) { cellHeads(c, this.d || []); } },
{ n: "股票池", cont: true, say: (f) => [`${pool}，${poolList(f).length} 只`, "左边换条件，符合的方块自己飞进来排队"], val: (s, f) => (isUp(s, f) ? "涨停" : signed(chg(s, f), 1)),
  lay(f) { const m = new Map(); poolList(f).slice(0, 15).forEach((s, i) => m.set(s, R(326, 34 + i * 38, 62, 27, { row: 1 }))); tray(flat.filter((s) => !m.has(s)), m); return m; },
  draw(c, f) { [["题材", 480], ["5 分钟", 590], ["换手", 670], ["成交", 760], ["资金", 860], ["市值", 960]].forEach(([n, x]) => head(c, n, x, 20, n === "题材" ? "left" : "right")); const a = poolList(f); a.slice(0, 15).forEach((s) => { const y = s.p.y.x + 18, sp = speed(s, f), fl = flow(s, f); c.save(); c.globalAlpha *= clamp(s.row.x, 0, 1); head(c, T[s.t][0], 480, y); list(c, signed(sp, 1), 590, y, sp >= 0 ? P.up : P.dn, 12, 500, "right"); list(c, (s.turn * (0.3 + f / 32)).toFixed(1) + "%", 670, y, P.ink2, 12, 400, "right"); list(c, ((s.v * at0(S[2].t, f)) / 4386).toFixed(0) + " 亿", 760, y, P.ink2, 12, 400, "right"); list(c, yi(fl), 860, y, fl >= 0 ? P.up : P.dn, 12, 500, "right"); list(c, s.cap.toFixed(0) + " 亿", 960, y, P.ink2, 12, 400, "right"); c.restore(); }); if (!a.length) list(c, "这一刻还没有符合的", 560, 220, P.ink3, 14, 400, "center"); else if (a.length > 15) head(c, `还有 ${a.length - 15} 只`, 326, 606); } },
{ n: "新高", say(f) { this.lay(f); const d = this.d, n = d.reduce((a, q) => a + q.list.length, 0); return [n ? `${n} 只创百日新高，${d[0].n}最多，占 ${d[0].list.length} 只` : "还没有创百日新高的", "按题材分开，看新高是集中在一处还是到处开花"]; },
  lay(f) { const h = flat.filter((s) => s.hi && chg(s, f) > 1.2); this.d = T.map((t, i) => ({ n: t[0], list: h.filter((s) => s.t === i) })).filter((d) => d.list.length).sort((a, b) => b.list.length - a.list.length).slice(0, 12); return cells(this.d, 4, 142, 176); },
  draw(c) { cellHeads(c, this.d || []); const p = clamp(O[IV("新高")].x, 0, 1); head(c, "近 60 天，每天多少家创新高", 0, 14); HIGHDAY.forEach((v, i) => { const h = v * 0.95 * clamp(p * 3 - i / 30, 0, 1); c.fillStyle = rgb(i === 59 ? P.lim : mixc(P.panel, P.lim, 0.5)); rr(c, i * 17, 156 - h, 13, h, 2); c.fill(); }); } },
{ n: "席位", cont: true, say: () => { const v = SEAT.map((q, i) => [q.n, flat.reduce((a, s) => a + (s.seat === i ? s.db : 0), 0)]).sort((a, b) => b[1] - a[1]); return [`昨天买得最多的是${v[0][0]}，净买 ${v[0][1].toFixed(1)} 亿`, "一格一个席位；每只只归到出手最重的那个"]; },
  lay(f) { SEAT.forEach((q, i) => { q.list = flat.filter((s) => s.seat === i).sort((a, b) => b.db - a.db); const v = q.list.reduce((a, s) => a + s.db, 0); q.note = (v >= 0 ? "净买 " : "净卖 ") + Math.abs(v).toFixed(1) + " 亿"; }); return cells(SEAT, 4, 300); }, draw(c) { cellHeads(c, SEAT); } },
{ n: "营业部", lay: onlyTray, say: () => { const b = [...DESK].sort((x, y) => y.win - x.win)[0]; return [`跟着${b.n}买，赢的次数最多：${b.win.toFixed(0)}%`, "长条是跟买的胜率，过了中线才算赚多亏少"]; },
  draw(c) { const p = clamp(O[IV("营业部")].x, 0, 1); [["上榜次数", 210], ["买卖总额", 330], ["跟买胜率", 400], ["平均赚", 1010]].forEach(([n, x]) => head(c, n, x, 16, n === "跟买胜率" ? "left" : "right")); DESK.forEach((d, i) => { const y = 34 + i * 41; list(c, d.n, 0, y + 20, P.ink, 13, 600); list(c, d.times + " 次", 210, y + 20, P.ink2, 13, 400, "right"); list(c, d.sum.toFixed(1) + " 亿", 330, y + 20, P.ink2, 13, 400, "right"); c.fillStyle = rgb(d.win >= 50 ? P.up : P.dn); const w = d.win * 4.6 * clamp(p * 2 - i / 16, 0, 1); rr(c, 400, y + 4, w, 22, P.tr); c.fill(); list(c, d.win.toFixed(0) + "%", 408 + w, y + 20, P.ink, 13, 600); list(c, signed(d.ret, 1), 1010, y + 20, d.ret >= 0 ? P.up : P.dn, 13, 600, "right"); hline(c, y + 36, 0, WS, 0.12); }); vline(c, 630, 26, 606, 0.7); } },
{ n: "全球", lay: onlyTray, say: (f) => { const a = WORLD.flatMap((g) => g.a), k = a.filter((q) => at0(q.t, f) > 0).length; return [`外面${k > a.length * 0.6 ? "偏强" : k < a.length * 0.4 ? "偏弱" : "涨跌各半"}，${a.length} 个品种里 ${k} 个在涨`, "指数、期货、商品、外汇、港美股、ETF、可转债、打新"]; },
  draw(c, f) { WORLD.forEach((g, i) => { const x = (i % 3) * 342, y = Math.floor(i / 3) * 204; list(c, g.n, x, y + 18, P.ink, 13, 600); hline(c, y + 26, x, x + 320, 0.3); g.a.forEach((q, k) => { const yy = y + 34 + k * 27, v = at0(q.t, f), col = v >= 0 ? P.up : P.dn, w = Math.min(70, Math.abs(v) * 26); list(c, q.n, x, yy + 16, P.ink2, 12); c.fillStyle = rgb(col); rr(c, v >= 0 ? x + 185 : x + 185 - w, yy + 7, w, 10, 2); c.fill(); list(c, signed(v), x + 320, yy + 16, col, 12, 600, "right"); }); }); const x = 684, y = 408; list(c, "今日打新", x, y + 18, P.ink, 13, 600); hline(c, y + 26, x, x + 320, 0.3); IPO.forEach(([n, p], k) => { list(c, n, x, y + 50 + k * 27, P.ink2, 12); list(c, p, x + 320, y + 50 + k * 27, P.ink, 12, 600, "right"); }); } },
{ n: "资讯", lay: onlyTray, say: (f) => { const a = NEWS.flatMap((g) => g.a.filter((q) => q.m <= f)), k = T.map((t) => [t[0], a.filter((q) => q.s.includes(t[0])).length]).sort((x, y) => y[1] - x[1])[0]; return [`开盘到现在 ${a.length} 条，提到最多的是${k[0]}`, "新的从上面顶下来"]; },
  draw(c, f) { NEWS.forEach((g, i) => { const x = i * 256; list(c, g.n, x, 18, P.ink, 13, 600); hline(c, 26, x, x + 238, 0.3); g.a.forEach((q) => { const born = clamp((f - q.m) * 1.6 + (q.m === 0 ? 1 : 0), 0, 1); if (!born) return; const above = g.a.reduce((n, o) => n + (o === q || o.m < q.m || (o.m === q.m && g.a.indexOf(o) < g.a.indexOf(q)) ? 0 : clamp((f - o.m) * 1.6, 0, 1)), 0), y = 36 + above * 56; if (y > 590) return; c.save(); c.globalAlpha *= born; list(c, at(q.m), x, y + 14, P.ink3, 11); list(c, q.s, x, y + 33, P.ink, 13); hline(c, y + 46, x, x + 238, 0.12); c.restore(); }); }); } },
);

// 导航按看盘的人在问什么分，不按数据来源分
const NAV = [
  ["今天能做吗", ["云图", "涨跌分布", "走势", "估值", "全球", "现货涨价", "半年对比", "早报"]],
  ["哪个题材强", ["题材", "板块联动", "事件", "轮动", "日历", "新高"]],
  ["还能接力吗", ["连板", "昨涨停", "接力分时", "连板历史"]],
  ["封得牢吗", ["几点涨停", "怎么封的", "为什么涨", "亏大钱"]],
  ["钱去哪了", ["资金榜", "资金对涨幅", "题材资金", "资金历史", "成交额", "期货热度"]],
  ["谁在买", ["席位", "席位题材", "席位战绩", "营业部", "交割单", "期指持仓"]],
  ["现在谁在动", ["人气", "涨跌速", "竞价", "竞价过程", "竞价异动", "资讯", "搜一下"]],
  ["挑哪只", ["股票池", "公式选股", "策略回测", "历史牛股", "公司底细", "ETF 和转债"]],
];
let viewSeg, subSeg = [];
const lastIn = NAV.map((g) => g[1][0]);
const openGroup = (i) => setView(V.findIndex((v) => v.n === lastIn[i]));
function nav(i) { const g = NAV.findIndex((q) => q[1].includes(V[i].n)); lastIn[g] = V[i].n; viewSeg.pick(g); subSeg[g].pick(NAV[g][1].indexOf(V[i].n)); $$(".sub").forEach((e, k) => e.classList.toggle("on", k === g)); $$(".side").forEach((e) => e.classList.toggle("on", e.dataset.v.split("|").includes(V[i].n))); }
function buildNav() {
  seg("#view", NAV.map((g) => g[0]), NAV[0][0], (n) => openGroup(NAV.findIndex((g) => g[0] === n))); viewSeg = segs.at(-1);
  NAV.forEach((g, i) => { const e = document.createElement("div"); e.className = "sg sub" + (i ? "" : " on"); e.id = "sub" + i; e.setAttribute("role", "radiogroup"); e.setAttribute("aria-label", g[0]); $("#subs").append(e); seg("#sub" + i, g[1], g[1][0], (n) => setView(V.findIndex((v) => v.n === n))); subSeg.push(segs.at(-1)); });
  $("#pools").innerHTML = Object.entries(POOLS).map(([g, a]) => `<h3>${g}</h3><div>${Object.keys(a).map((n) => `<button aria-pressed="${n === pool}">${n}</button>`).join("")}</div>`).join("");
  $("#pools").onclick = (e) => { if (e.target.tagName !== "BUTTON") return; pool = e.target.textContent; $$("#pools button").forEach((b) => b.setAttribute("aria-pressed", b === e.target)); sel = null; place(); lines(); wake(); };
  buildPanels(); buildFind();
}
