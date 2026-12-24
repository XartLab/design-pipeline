// 第四批：公式选股、策略回测、早报、交割单、期指持仓、历史牛股。左边一栏是真的按钮和输入框。
const FORMULA = {
  趋势: { "站上 20 日线": "CROSS(C,MA(C,20))", 均线多头: "MA(C,5)>MA(C,10) AND MA(C,10)>MA(C,20) AND MA(C,20)>MA(C,60)", "60 日新高": "C>REF(HHV(H,60),1)", "MACD 金叉": "DIF:=EMA(C,12)-EMA(C,26);CROSS(DIF,EMA(DIF,9))" },
  低吸: { "回踩 10 日线": "L<=MA(C,10) AND C>MA(C,10) AND MA(C,10)>REF(MA(C,10),5)", "RSI 超卖回升": "D:=C-REF(C,1);R:=SMA(MAX(D,0),6,1)/SMA(ABS(D),6,1)*100;CROSS(R,20)", "KDJ 金叉": "RSV:=(C-LLV(L,9))/(HHV(H,9)-LLV(L,9))*100;K:=SMA(RSV,3,1);CROSS(K,SMA(K,3,1)) AND K<50", 缩量回调: "C<REF(C,1) AND V<MA(V,5)*0.8 AND C>MA(C,20)" },
  突破: { 放量突破: "C>REF(HHV(H,20),1) AND V>MA(V,5)*1.5", 窄幅后突破: "REF(STD(C,20)/MA(C,20),1)<0.03 AND C>REF(HHV(H,20),1)", 双底突破: "ABS(LLV(L,10)/REF(LLV(L,20),10)-1)<0.03 AND C>REF(HHV(H,10),1)" },
  涨停: { 首板: "Z:=C>=REF(C,1)*1.095;Z AND COUNT(Z,10)=1", 两连板: "Z:=C>=REF(C,1)*1.095;Z AND REF(Z,1)", 断板反包: "Z:=C>=REF(C,1)*1.095;REF(Z,2) AND NOT REF(Z,1) AND C>REF(H,1)", 涨停后不破: "Z:=C>=REF(C,1)*1.095;REF(Z,3) AND LLV(L,3)>=REF(C,3)*0.98" },
  加一道: { 量翻倍: "V>REF(V,1)*2", 收阳线: "C>O", 没涨太多: "C/REF(C,20)<1.25" },
};
const LINES = Object.assign({}, ...Object.values(FORMULA));
const SELLS = { 拿一天: { hold: 1 }, 拿五天: { hold: 5 }, 拿十天: { hold: 10 }, "跌破 10 日线": { sell: "C<MA(C,10)" }, "亏 5% 就卖": { stop: 0.05 }, "亏 8% 就卖": { stop: 0.08 } };
const RULE = { text: LINES.放量突破, day: LASTD - 20, sells: new Set(["拿五天", "亏 5% 就卖"]), slots: 5, sig: null, err: "" };
const FROM = 60, TO = LASTD - 5; // 最后几天的连板是照今天的盘面硬凑的，不拿来回测

const memo = new Map();
const signal = (line) => { if (!memo.has(line)) { const f = FX.compile(line); memo.set(line, BARS.map((b) => f(b))); } return memo.get(line); };
const splitLines = (t) => t.split("\n").map((q) => q.trim()).filter(Boolean);
function solve() {
  const a = splitLines(RULE.text);
  try { if (!a.length) throw Error("先点一条，或者自己写一条"); const g = a.map(signal); RULE.sig = BARS.map((b, k) => b.c.map((_, d) => (g.every((q) => q[k][d]) ? 1 : 0))); RULE.err = ""; RULE.sum = null; RULE.test = null; } catch (e) { RULE.err = e.message; }
}
solve();
for (let d = LASTD - 20; d > FROM; d--) if (BARS.filter((_, i) => RULE.sig[i][d]).length >= 6) { RULE.day = d; break; }
const hits = (d) => flat.filter((s, i) => RULE.sig[i][d]).sort((a, b) => b.bars.c[d] * b.bars.v[d] - a.bars.c[d] * a.bars.v[d]);
// 这条公式过去 9 个月出现过的所有时候：第二天开盘买，拿到第五天收盘。开盘就涨停的买不进，不算。和随便挑一天比
function record() {
  if (RULE.sum) return RULE.sum;
  let n = 0, up = 0, tot = 0, n0 = 0, up0 = 0;
  flat.forEach((s, i) => { for (let d = FROM; d <= LASTD - 5; d++) { const o = s.bars.o[d + 1]; if (o >= s.bars.c[d] * 1.0995) continue; const g = (s.bars.c[d + 5] / o - 1) * 100; n0++; if (g > 0) up0++; if (RULE.sig[i][d]) { n++; tot += g; if (g > 0) up++; } } });
  return (RULE.sum = { n, up: n ? (up / n) * 100 : 0, avg: n ? tot / n : 0, up0: (up0 / n0) * 100 });
}
function test() {
  if (RULE.test) return RULE.test;
  const o = { hold: Infinity, stop: Infinity }, exits = [];
  for (const n of RULE.sells) { const q = SELLS[n]; if (q.hold) o.hold = Math.min(o.hold, q.hold); if (q.stop) o.stop = Math.min(o.stop, q.stop); if (q.sell) exits.push(signal(q.sell)); }
  return (RULE.test = FX.backtest({ list: BARS, buy: RULE.sig, sell: BARS.map((b, k) => b.c.map((_, d) => exits.some((e) => e[k][d]))), from: FROM + 1, to: TO, slots: RULE.slots, ...o }));
}

// 小 K 线：从第 a 天到第 b 天；now 之后的画淡，marks 是要点出来的日子
function kline(c, s, a, b, x, y, w, h, now = b, marks = []) {
  a = Math.max(0, a); b = Math.min(LASTD, b); const q = s.bars; let lo = Infinity, hi = 0; for (let d = a; d <= b; d++) { lo = Math.min(lo, q.l[d]); hi = Math.max(hi, q.h[d]); }
  const step = w / (b - a + 1), yy = (v) => y + h - ((v - lo) / (hi - lo || 1)) * h, xx = (d) => x + (d - a + 0.5) * step;
  for (let d = a; d <= b; d++) { c.save(); if (d > now) c.globalAlpha *= 0.45; c.fillStyle = rgb(q.c[d] >= q.o[d] ? P.up : P.dn); const t = yy(Math.max(q.o[d], q.c[d])); c.fillRect(xx(d) - 0.5, yy(q.h[d]), 1, Math.max(1, yy(q.l[d]) - yy(q.h[d]))); c.fillRect(xx(d) - step * 0.36, t, step * 0.72, Math.max(1, yy(Math.min(q.o[d], q.c[d])) - t)); c.restore(); }
  for (const [d, col, v, up] of marks) { const my = clamp(yy(v), y, y + h); c.fillStyle = rgb(col); c.strokeStyle = rgb(P.panel); c.lineWidth = 1.5; c.beginPath(); c.arc(xx(d), my, 4, 0, 7); c.fill(); c.stroke(); if (up) txt(c, up, xx(d), my + (up === "买" ? 15 : -7), rgb(col), 11, 600, "center"); }
  return xx;
}
const rowsAt = (a, m, x, y0, step, h = 27, w = 40) => a.forEach((s, i) => m.set(s, R(x, y0 + i * step, w, h, { row: 1 })));
const rest = (m) => { tray(flat.filter((s) => !m.has(s)), m); return m; };

// ---- 交割单：每个席位一套固定打法，照着打法在日线上真走一遍 ----
const STYLE = [["游资甲", "只追涨停，第二天就走", LINES.首板, { hold: 1 }], ["游资乙", "跌回均线才买，拿几天", LINES["回踩 10 日线"], { hold: 5, stop: 0.05 }], ["游资丙", "创新高才买，破线才走", LINES["60 日新高"], { sell: "C<MA(C,10)" }], ["游资丁", "专做断板反包", LINES.断板反包, { hold: 3, stop: 0.05 }]].map(([n, how, buy, { sell, ...o }]) => { const z = sell && signal(sell); return { n, how, r: FX.backtest({ list: BARS, buy: signal(buy), sell: BARS.map((b, k) => b.c.map((_, d) => !!z?.[k][d])), from: FROM + 1, to: TO, slots: 5, ...o }) }; });
let desk = STYLE[0].n;
const slip = () => STYLE.find((q) => q.n === desk);

// ---- 期指：前 20 名会员的多单减空单，万手 ----
const FUT = [["IF 沪深 300", -3.1], ["IH 上证 50", -1.4], ["IC 中证 500", -4.6], ["IM 中证 1000", -6.2]].map(([n, v]) => { const net = walk(60, v, 0.34, -0.004); return { n, net, who: "ABCDEFGHIJ".split("").map((q, i) => ({ n: "会员 " + q, l: Math.round((rnd() - 0.45) * 2600 * (1 - i * 0.06)), s: Math.round((rnd() - 0.42) * 2900 * (1 - i * 0.06)) })) }; });
FUT.forEach((q) => { const d = sum(q.who, (w) => w.l - w.s); q.more = d; q.net[59] = q.net[58] + d / 10000; });

// ---- 牛股：每只股票在 n 天里涨得最多的那一段 ----
let span = 20;
const runs = new Map();
const best = (n) => { if (!runs.has(n)) runs.set(n, flat.map((s) => { let from = 20, g = -99; for (let d = 20; d + n <= LASTD; d++) { const v = gain(s, d, d + n); if (v > g) { g = v; from = d; } } const vol = s.bars.v[from + 1] / (sum(s.bars.v.slice(from - 4, from + 1), (v) => v) / 5), pre = gain(s, from - 20, from), mates = stocks[s.t].filter((q) => q !== s && gain(q, from, from + n) > 15).length; return { s, g, from, vol, pre, mates }; }).sort((a, b) => b.g - a.g).slice(0, 12)); return runs.get(n); };

// ---- 早报：开盘前写好的判断，盘中自己对答案 ----
const CALLS = [["机器人", "大会今天开幕，昨天涨停的还多", "示例日历 07:30"], ["液冷", "标准今天发布，招标量翻倍", "示例快讯 07:42"], ["创新药", "明天医保谈判出结果，可能提前动", "示例日历 07:30"], ["黄金", "金价一周涨了不少", "示例外盘 06:10"], ["消费电子", "新品预售临近", "示例研报 昨天"]];
const callNow = (t, f) => { const v = thChg(t, f), all = sum(flat, (s) => chg(s, f) * s.v) / sum(flat, (s) => s.v); return { v, all, ok: v > all && v > 0 }; };

V.push(
{ n: "公式选股", own: (s) => [gain(s, RULE.day - 1, RULE.day), ""],
  say() { if (RULE.err) return [RULE.err, "左边改好后，这里会接着算"]; const a = hits(RULE.day), left = LASTD - RULE.day, r = record(), k = Math.min(5, left), g = k ? a.map((s) => gain(s, RULE.day, RULE.day + k)) : []; return [`${DATE[RULE.day]}收盘，${a.length} 只符合${a.length && k ? `；${k} 天后 ${g.filter((v) => v > 0).length} 只涨，平均 ${signed(sum(g, (v) => v) / g.length, 1)}` : ""}`, r.n ? `9 个月里第二天开盘买得进的有 ${r.n.toLocaleString("en-US")} 次，拿 5 天赚的占 ${r.up.toFixed(0)}%；随便挑一天是 ${r.up0.toFixed(0)}%` : "9 个月里一次能买进的都没有"]; },
  lay() { const m = new Map(); if (!RULE.err) rowsAt(hits(RULE.day).slice(0, 14), m, 310, 32, 41); return rest(m); },
  draw(c) {
    if (RULE.err) return; const d = RULE.day, a = hits(d);
    [["前 60 天，竖线后面是后来的走势", 372, "left"], ["当天", 806, "right"], ["5 天后", 896, "right"], ["20 天后", 1000, "right"]].forEach(([n, x, al]) => head(c, n, x, 20, al));
    a.slice(0, 14).forEach((s) => { const y = s.p.y.x, al = clamp(s.row.x, 0, 1); if (al < 0.05) return; c.save(); c.globalAlpha *= al; const xx = kline(c, s, d - 59, d + 20, 372, y - 2, 380, 32, d); vline(c, xx(d) + 2.4, y - 5, y + 32, 0.6); [[gain(s, d - 1, d), 806], [d + 5 <= LASTD ? gain(s, d, d + 5) : null, 896], [d + 20 <= LASTD ? gain(s, d, d + 20) : null, 1000]].forEach(([v, x]) => (v === null ? list(c, "还没到", x, y + 19, P.ink3, 12, 400, "right") : list(c, signed(v, 1), x, y + 19, v >= 0 ? P.up : P.dn, 13, 600, "right"))); c.restore(); });
    if (!a.length) list(c, "这一天没有符合的。拖左边的日期换一天看看", 620, 200, P.ink3, 14, 400, "center"); else if (a.length > 14) head(c, `还有 ${a.length - 14} 只`, 310, 606);
  } },
{ n: "策略回测", own(s) { const g = this.by?.get(s); return g === undefined ? null : [g > 0 ? 3.2 : -2.6, (g > 0 ? "+" : "") + (g / 1e4).toFixed(1) + " 万"]; },
  say() { if (RULE.err) return [RULE.err, "左边改好后，这里会接着算"]; if (!RULE.sells.size) return ["还没说什么时候卖", "左边至少选一个卖出条件"]; const r = test(); return [r.count ? `9 个月${r.ret >= 0 ? "赚" : "亏"} ${Math.abs(r.ret).toFixed(1)}%，${r.ret >= r.base ? "比" : "不如"}一直拿着不动${r.ret >= r.base ? "多赚" : "，少赚"} ${Math.abs(r.ret - r.base).toFixed(1)}%，中间从高点最多掉下来 ${r.dd.toFixed(1)}%` : "9 个月里一笔都没成交", r.count < 30 ? `只有 ${r.count} 笔，太少，靠不住` : "收盘看信号，第二天开盘买卖；已扣佣金和印花税"]; },
  lay() { const m = new Map(); if (RULE.err || !RULE.sells.size) return rest(m); const by = new Map(); for (const t of test().trades) by.set(t.k, (by.get(t.k) || 0) + t.gain); this.by = new Map([...by].map(([k, g]) => [flat[k], g])); const a = [...this.by].sort((p, q) => Math.abs(q[1]) - Math.abs(p[1])), big = Math.max(1, sum(a, (q) => Math.max(0, q[1])), sum(a, (q) => Math.max(0, -q[1]))); let x = [300, 300]; for (const [s, g] of a) { const i = g > 0 ? 0 : 1, w = Math.max(2, (Math.abs(g) / big) * 700); m.set(s, R(x[i], 424 + i * 46, w, 36)); x[i] += w; } return rest(m); },
  draw(c) {
    if (RULE.err || !RULE.sells.size) return; const r = test(), n = r.equity.length, p = grow("策略回测"), all = [...r.equity, ...r.bench], lo = Math.min(...all), hi = Math.max(...all), x = (i) => 240 + (i / (n - 1)) * 690, y = (v) => 290 - ((v - lo) / (hi - lo)) * 250, show = (n - 1) * p;
    head(c, "100 万本金", 240, 16); hline(c, y(1e6), 240, 930, 0.5); c.setLineDash([3, 3]); curve(c, r.bench, show, x, y); c.strokeStyle = rgb(P.ink3); c.lineWidth = 1.5; c.stroke(); c.setLineDash([]);
    const col = r.ret >= 0 ? P.up : P.dn; curve(c, r.equity, show, x, y); c.strokeStyle = rgb(col); c.lineWidth = 2.5; c.stroke(); c.fillStyle = rgb(col); c.beginPath(); c.arc(x(show), y(at0(r.equity, show)), 4.5, 0, 7); c.fill();
    if (p > 0.96) { let a = y(r.equity.at(-1)), b = y(r.bench.at(-1)); if (Math.abs(a - b) < 16) b = a + (b >= a ? 16 : -16); list(c, "这条策略", 940, a + 4, col, 12, 600); list(c, "拿着不动", 940, b + 4, P.ink3, 12); }
    head(c, DATE[FROM + 1], 240, 312); head(c, DATE[TO], 930, 312, "right");
    [["买过", r.count + " 笔"], ["还没卖", r.open.length + " 笔"], ["赢的", r.win.toFixed(0) + "%"], ["赢时平均", signed(r.up, 1)], ["亏时平均", signed(r.down, 1)], ["平均拿", r.days.toFixed(1) + " 天"], ["涨停没买进", r.missed + " 次"]].forEach(([k, v], i) => { head(c, k, 240 + i * 112, 344); list(c, v, 240 + i * 112, 370, P.ink, 18, 600); });
    head(c, "钱是在谁身上赚的、亏的", 240, 410); list(c, "赚", 262, 447, P.up, 13, 600); list(c, "亏", 262, 493, P.dn, 13, 600);
    head(c, "最近几笔", 240, 540); r.trades.slice(-6).reverse().forEach((t, i) => { const bx = 240 + (i % 2) * 390, by = 562 + Math.floor(i / 2) * 20; list(c, flat[t.k].n, bx, by, P.ink, 12, 600); list(c, `${DATE[t.in]}买，拿 ${t.days} 天`, bx + 84, by, P.ink2, 12); list(c, signed(t.pct, 1), bx + 340, by, t.gain > 0 ? P.up : P.dn, 12, 600, "right"); });
  } },
{ n: "历史牛股", own: (s) => { const q = best(span).find((q) => q.s === s); return q ? [4, ""] : null; },
  say: () => { const a = best(span), v = a.filter((q) => q.vol > 1.3).length, m = a.filter((q) => q.mates > 1).length; return [`${span} 天里最猛的是${a[0].s.n}，涨了 ${a[0].g.toFixed(0)}%；前 12 只里 ${m} 只是整个题材一起涨`, `起涨那天放量的有 ${v} 只。竖线是起涨前一天，看它之前长什么样`]; },
  lay() { const m = new Map(); best(span).forEach((q, i) => m.set(q.s, R(236 + (i % 3) * 262, Math.floor(i / 3) * 152 + 4, 78, 26))); return rest(m); },
  draw(c) { const p = grow("历史牛股"); best(span).forEach((q, i) => { const x = 236 + (i % 3) * 262, y = Math.floor(i / 3) * 152, end = q.from + span; list(c, "+" + q.g.toFixed(0) + "%", x + 246, y + 23, P.up, 15, 600, "right"); const xx = kline(c, q.s, q.from - 20, q.from - 20 + Math.round((span + 30) * p), x, y + 38, 246 * Math.max(0.05, p), 74, end); if (p > 0.95) vline(c, xx(q.from) + 2, y + 34, y + 114, 0.7); head(c, `${DATE[q.from + 1]}起，${q.mates ? `同题材 ${q.mates} 只一起` : "只有它自己"}，量 ${q.vol.toFixed(1)} 倍`, x, y + 130); }); } },
{ n: "交割单", own(s) { const t = this.a?.find((t) => flat[t.k] === s); return t ? [t.pct, ""] : null; },
  say() { const q = slip(), r = q.r; return [`${q.n}${q.how}：${r.count} 笔赢 ${r.win.toFixed(0)}%，赢时 ${signed(r.up, 1)}，亏时 ${signed(r.down, 1)}`, `平均拿 ${r.days.toFixed(1)} 天，9 个月${r.ret >= 0 ? "赚" : "亏"} ${Math.abs(r.ret).toFixed(1)}%。点图上的买卖点对照看`]; },
  lay() { const m = new Map(), seen = new Set(); this.a = [...slip().r.trades].reverse().filter((t) => !seen.has(t.k) && seen.add(t.k)).slice(0, 11); rowsAt(this.a.map((t) => flat[t.k]), m, 310, 40, 52, 32); return rest(m); },
  draw(c) { [["买卖前后", 372, "left"], ["买入", 700, "right"], ["卖出", 790, "right"], ["拿了", 880, "right"], ["赚亏", 1000, "right"]].forEach(([n, x, al]) => head(c, n, x, 20, al)); (this.a || []).forEach((t) => { const s = flat[t.k], y = s.p.y.x, al = clamp(s.row.x, 0, 1); if (al < 0.05) return; c.save(); c.globalAlpha *= al; kline(c, s, t.in - 22, t.out + 12, 372, y - 4, 250, 40, t.out, [[t.in, P.ink, t.buy], [t.out, t.gain > 0 ? P.up : P.dn, t.sell]]); list(c, t.buy.toFixed(2), 700, y + 15, P.ink, 12, 500, "right"); head(c, DATE[t.in], 700, y + 31, "right"); list(c, t.sell.toFixed(2), 790, y + 15, P.ink, 12, 500, "right"); head(c, DATE[t.out], 790, y + 31, "right"); list(c, t.days + " 天", 880, y + 20, P.ink2, 12, 400, "right"); list(c, signed(t.pct, 1), 1000, y + 20, t.gain > 0 ? P.up : P.dn, 14, 600, "right"); c.restore(); }); } },
{ n: "期指持仓", lay: onlyTray,
  say: () => { const down = FUT.filter((q) => q.more < 0), net = sum(FUT, (q) => q.net[59]), d = sum(FUT, (q) => q.more); return [`大户还是空单多 ${Math.abs(net).toFixed(1)} 万手，昨天又${d < 0 ? "加了" : "减了"} ${Math.abs(d).toLocaleString("en-US")} 手空单`, `4 个合约里 ${down.length} 个在加空。每天收盘后才公布，线往下是更看空`]; },
  draw(c) { const p = grow("期指持仓"); FUT.forEach((q, i) => { const x = i * 256, W = 236, lo = Math.min(...q.net), hi = Math.max(...q.net), y = (v) => 190 - ((v - lo) / (hi - lo)) * 110, xx = (k) => x + (k / 59) * W, col = q.more < 0 ? P.dn : P.up; list(c, q.n, x, 18, P.ink, 13, 600); list(c, (q.more < 0 ? "加空 " : "减空 ") + Math.abs(q.more).toLocaleString("en-US") + " 手", x + W, 18, col, 13, 600, "right"); head(c, `净空 ${Math.abs(q.net[59]).toFixed(1)} 万手，近 60 天`, x, 42); curve(c, q.net, 59 * p, xx, y); c.strokeStyle = rgb(col); c.lineWidth = 2; c.stroke(); c.fillStyle = rgb(P.ink); c.beginPath(); c.arc(xx(59 * p), y(at0(q.net, 59 * p)), 4, 0, 7); c.fill(); hline(c, 222, x, x + W, 0.3); head(c, "昨天谁动了", x, 240); head(c, "加空", x + 100, 240); head(c, "加多", x + W, 240, "right"); vline(c, x + 164, 250, 592, 0.4); q.who.forEach((w, k) => { const yy = 252 + k * 34, d = w.l - w.s, b = Math.min(58, (Math.abs(d) / 5000) * 90) * clamp(p * 2 - k / 11, 0, 1); list(c, w.n, x, yy + 20, P.ink, 12); c.fillStyle = rgb(d >= 0 ? P.up : P.dn); rr(c, d >= 0 ? x + 165 : x + 163 - b, yy + 6, b, 20, P.tr); c.fill(); }); }); } },
{ n: "早报", cont: true,
  say: (f) => { const k = CALLS.filter((q) => callNow(T.findIndex((t) => t[0] === q[0]), f).ok).length; return [f < 0.5 ? `今天看 ${CALLS.length} 个方向：${CALLS.map((q) => q[0]).join("、")}` : `早报看好 ${CALLS.length} 个方向，到现在说中 ${k} 个`, `开盘前写的判断，涨得比这批股票的平均（${signed(callNow(0, f).all, 1)}）多才算说中`]; },
  lay(f) { const m = new Map(); CALLS.forEach((q, i) => stocks[T.findIndex((t) => t[0] === q[0])].slice().sort((a, b) => chg(b, f) - chg(a, f)).slice(0, 10).forEach((s, k) => m.set(s, R(372 + k * 59, i * 118 + 66, 57, 31)))); return rest(m); },
  draw(c, f) {
    const y0 = flat.filter((s) => s.y), last = sum(flat, (s) => gain(s, LASTD - 1, LASTD)) / flat.length;
    const block = (n, y, rows) => { list(c, n, 0, y, P.ink, 13, 600); hline(c, y + 9, 0, 330, 0.3); rows.forEach(([a, b, col], i) => { list(c, a, 0, y + 32 + i * 26, P.ink2, 12); list(c, b, 330, y + 32 + i * 26, col || P.ink, 12, 600, "right"); }); };
    block("昨晚外面", 18, [["纳斯达克", "+0.84%", P.up], ["恒生科技期货", "+0.52%", P.up], ["黄金", "-1.10%", P.dn], ["美元对人民币", "几乎没动"]]);
    block("昨天留下的", 172, [["涨停的", `${y0.length} 只`], ["最高", Math.max(...y0.map((s) => s.y)) + " 连板"], ["图上这批平均", signed(last, 1), last >= 0 ? P.up : P.dn]]);
    block("要当心", 300, [["液冷乙", "股东打算减持 1%", P.am], ["固态电池丁", "异常波动公告", P.am], ["黄金", "夜盘尾盘掉下来了", P.am]]);
    block("今天的时间点", 428, [["10:00", "机器人大会开幕"], ["14:00", "液冷标准发布会"], ["15:30", "期指持仓公布"]]);
    CALLS.forEach((q, i) => { const t = T.findIndex((z) => z[0] === q[0]), y = i * 118, { v, ok } = callNow(t, f), early = f < 0.5; list(c, q[0], 372, y + 20, P.ink, 15, 600); list(c, q[1], 372, y + 42, P.ink2, 12); head(c, "来源：" + q[2], 960, y + 42, "right"); list(c, early ? "等开盘" : (ok ? "说中了 " : "没说中 ") + signed(v, 1), 960, y + 20, early ? P.ink3 : ok ? P.up : P.dn, 14, 600, "right"); if (i) hline(c, y - 4, 372, 960, 0.2); });
  } },
);

// ---- 左边一栏 ----
const again = (v) => { sel = null; if (v !== undefined && !calm) { const o = O[IV(v)]; o.set(0.05); o.to(1, undefined, 0.9); } place(); lines(); wake(); };
function chips(e, groups, on, click) {
  e.innerHTML = Object.entries(groups).map(([g, a]) => `<h3>${g}</h3><div>${a.map((n) => `<button>${n}</button>`).join("")}</div>`).join("");
  const paint = () => e.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", on(b.textContent)));
  e.addEventListener("click", (q) => { if (q.target.tagName === "BUTTON") { click(q.target.textContent); paint(); } }); paint(); return paint;
}
function buildPanels() {
  const view = () => V[view_()].n, view_ = () => window.__view(), has = (n) => splitLines(RULE.text).includes(LINES[n]), box = $("#fxtext"), msg = $("#fxmsg"), day = $("#fxday input");
  let wait = 0;
  const use = (t) => { RULE.text = t; solve(); msg.textContent = RULE.err || "一行一个条件，全都符合才算"; msg.classList.toggle("dn", !!RULE.err); again(view()); };
  const paint = chips($("#fxlist"), Object.fromEntries(Object.entries(FORMULA).map(([g, a]) => [g, Object.keys(a)])), has, (n) => { const a = splitLines(RULE.text), l = LINES[n]; box.value = (a.includes(l) ? a.filter((q) => q !== l) : [...a, l]).join("\n"); use(box.value); });
  box.value = RULE.text; box.oninput = () => { clearTimeout(wait); wait = setTimeout(() => { use(box.value); paint(); }, 250); }; use(RULE.text);
  day.min = FROM; day.max = LASTD; day.value = RULE.day; day.oninput = () => { RULE.day = +day.value; $("#fxday b").textContent = DATE[RULE.day]; day.setAttribute("aria-valuetext", DATE[RULE.day]); again(); }; $("#fxday b").textContent = DATE[RULE.day];
  chips($("#btset"), { "什么时候卖（先到先卖）": Object.keys(SELLS), 最多同时拿几只: ["3 只", "5 只", "10 只"] }, (n) => RULE.sells.has(n) || n === RULE.slots + " 只", (n) => { if (SELLS[n]) { const h = SELLS[n].hold; if (RULE.sells.has(n)) RULE.sells.delete(n); else { if (h) for (const q of [...RULE.sells]) if (SELLS[q].hold) RULE.sells.delete(q); if (SELLS[n].stop) for (const q of [...RULE.sells]) if (SELLS[q].stop) RULE.sells.delete(q); RULE.sells.add(n); } } else RULE.slots = parseInt(n); RULE.test = null; again("策略回测"); });
  chips($("#desks"), { 看谁的: STYLE.map((q) => q.n) }, (n) => n === desk, (n) => { desk = n; again(); });
  chips($("#spans"), { 多少天里涨最多: ["10 天", "20 天", "60 天"] }, (n) => n === span + " 天", (n) => { span = parseInt(n); again("历史牛股"); });
}
