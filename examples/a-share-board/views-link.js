// 第四批：板块联动、事件、席位题材、期货热度、搜一下、公司底细。每张都有能拖或能点的东西。
// tap(x, y, s) 接住图上的点击，返回 true 就不再打开股票卡片；hot(x, y) 说这里能不能点；key(±1) 接住上下键。
const tidx = (n) => T.findIndex((t) => t[0] === n);
const allChg = (f) => { let a = 0, b = 0; for (const s of flat) { a += chg(s, f) * s.v; b += s.v; } return a / b; };
const MIN = Array.from({ length: N }, (_, m) => m);
const THM = T.map((_, t) => MIN.map((m) => thChg(t, m))), ALLM = MIN.map(allChg); // 每分钟的题材涨幅和全场涨幅
const over = (t, a, b) => THM[t][b] - THM[t][a] - (ALLM[b] - ALLM[a]); // 从 a 到 b，这个题材比全场多涨多少
const wrap = (c, s, x, y, n, step, col, size = 13) => { const a = s.match(new RegExp(`.{1,${n}}`, "gu")) || []; a.forEach((q, i) => list(c, q, x, y + i * step, col, size)); return y + a.length * step; };

// ---- 板块联动：带头的板块大涨以后，谁跟着强，隔几天 ----
const THD = T.map((_, t) => Array.from({ length: DAYS }, (_, d) => (d ? sum(stocks[t], (s) => (s.bars.c[d] / s.bars.c[d - 1] - 1) * 100 * s.v) / sum(stocks[t], (s) => s.v) : 0)));
const EXD = (() => { const m = Array.from({ length: DAYS }, (_, d) => sum(THD, (a) => a[d]) / T.length); return THD.map((a) => a.map((v, d) => v - m[d])); })();
const usually = EXD.map((a) => { const b = a.slice(FROM); return b.filter((v) => v > 0).length / b.length; });
const LNK = { a: 0, b: null, l: 1, y: T.map((_, i) => new Sp(30 + i * 36, { r: 0.36 })), memo: new Map() };
// 带头的那天比大盘多涨 x 以上；隔 l 天，t 比大盘强的有几成
const follow = (a, t, l, x) => { let n = 0, k = 0; for (let d = FROM; d + l < DAYS; d++) if (EXD[a][d] >= x) { n++; if (EXD[t][d + l] > 0) k++; } return [n, n ? k / n : null]; };
const linkTable = (x) => { const key = LNK.a + "|" + x.toFixed(2); if (!LNK.memo.has(key)) LNK.memo.set(key, T.map((_, t) => (t === LNK.a ? null : [0, 1, 2, 3].map((l) => { const [n, r] = follow(LNK.a, t, l, x), b = usually[t]; return { t, l, n, r, up: r === null ? 0 : r - b, z: n < 10 ? 0 : (r - b) / Math.sqrt((b * (1 - b)) / n) }; })))); return LNK.memo.get(key); };
const linkX = () => LINKNOBS.板块联动.at;
const linkBest = () => { const a = linkTable(linkX()).flat().filter(Boolean); if (LNK.b !== null && LNK.b !== LNK.a) return a.find((q) => q.t === LNK.b && q.l === LNK.l); return a.reduce((p, q) => (q.z > p.z ? q : p)); };
const SURE = 2.6; // 一共看 60 个格子，门槛定高一点，不然总有几个是碰巧
const linkOrder = () => { const m = linkTable(linkX()); return T.map((_, t) => t).sort((p, q) => (q === LNK.a) - (p === LNK.a) || Math.max(...(m[q] || []).map((z) => z.z), -9) - Math.max(...(m[p] || []).map((z) => z.z), -9)); };
const later = (l) => (l ? `隔 ${l} 天` : "当天");
const BX = (m) => 92 + (m / 22) * 500, LX4 = (l) => 676 + l * 98;
const HOTM = THM.map((_, t) => MIN.map((m) => m > 0 && over(t, Math.max(0, m - 3), m) > 0.12));
flat.forEach((s) => { s.cross = MIN.find((m) => chg(s, m) > 3) ?? null; });

// ---- 事件：消息出来以后，题材真的动了吗 ----
// 写了时间的几条，出来以后动不动全看行情；没写的放在题材真动起来之前，这样有灵的也有不灵的
const EVT = [["机器人", "大会现场放出新机型", 1], ["液冷", "招标量比上月翻倍", 1], ["低空经济", "两部门发文支持", 1, 9], ["创新药", "出海签下大单", 1], ["半导体", "设备国产订单增加", 1], ["固态电池", "装车时间提前", 1, 5], ["黄金", "夜盘冲高回落", 0], ["消费电子", "新品预售比去年少", 0, 7]]
  .map(([n, s, good, when]) => { const t = tidx(n); let m = when ?? 1; if (when === undefined) for (let q = 1; q <= 13; q++) if (good ? over(t, q, q + 6) > over(t, m, m + 6) : over(t, q, q + 6) < over(t, m, m + 6)) m = q; return { t, s, m, good }; }).sort((a, b) => a.m - b.m);
const evtMove = (e, k, f) => (e.m + k <= f ? over(e.t, e.m, e.m + k) : null), EK = (k) => 330 + (k + 4) * 20;
const evtWent = (e, v) => (e.good ? v > 0.2 : v < -0.2);

// ---- 期货热度 ----
const FH = [["碳酸锂", "固态电池", 3.1], ["黄金", "黄金", -1.2], ["螺纹钢", "地产", -1.9], ["焦煤", "煤炭", -2.6], ["铜", "电力", 1.1], ["工业硅", "半导体", 2.2], ["原油", null, 0.6], ["豆粕", null, -0.4], ["铝", "汽车", 0.9], ["生猪", "白酒", 1.7], ["玻璃", "地产", -3.4], ["白银", "黄金", -0.8]]
  .map(([n, t, p], i) => ({ n, t: t && tidx(t), p: mk(p * 0.2, p, N, 0.7, 0.4), v: mk(2, 20 + ((i * 37) % 80), N, 0.8, 4).map((v) => Math.max(0.5, v)), y: new Sp(30 + i * 48, { r: 0.36 }) }));
const heatOf = (w, f) => { const vm = Math.max(...FH.map((q) => at0(q.v, f))), pm = Math.max(0.5, ...FH.map((q) => Math.abs(at0(q.p, f)))); return FH.map((q) => { const a = (1 - w / 100) * (at0(q.v, f) / vm), b = (w / 100) * (Math.abs(at0(q.p, f)) / pm); return { q, a, b, h: a + b }; }).sort((x, y) => y.h - x.h); };

// ---- 搜一下：快讯、公告、研报、问答、涨停原因放在一起搜 ----
const DOCS = [...NEWS.flatMap((g) => g.a.map((q) => ({ k: g.n, s: q.s, m: q.m }))), ...flat.filter((s) => s.e && !s.e.x).map((s) => ({ k: "涨停原因", s: `${s.n}：${WHY[s.why]}`, m: s.e.m, one: s }))].map((d) => ({ ...d, one: d.one || flat.find((s) => d.s.startsWith(s.n)) || null, t: d.one?.t ?? T.findIndex((t) => d.s.includes(t[0])) }));
const WORDS = [["液冷", 98], ["机器人", 91], ["业绩好", 64], ["低空经济", 58], ["减持", 47], ["创新药", 44], ["大订单", 38], ["固态电池", 33], ["黄金", 27], ["涨价", 21]].map(([w, v], i) => ({ w, t: mk(v * (0.3 + ((i * 7) % 10) / 11), v, N, 0.8, 5), y: new Sp(30 + i * 56, { r: 0.36 }) }));
const FIND = { q: "", at: null };
const found = (f) => { const q = FIND.q.trim(); return DOCS.filter((d) => d.m <= f && (!q || d.s.includes(q) || d.k.includes(q))).sort((a, b) => b.m - a.m); };
const PLUS = ["翻倍", "大单", "大额", "支持", "获批", "中标", "扩产", "回购", "增加", "分红", "利好", "新产品", "大订单", "涨价", "业绩", "看好", "主线", "先行", "来得早"], MINUS = ["减持", "下调", "回落", "库存上升"];
const lean = (s) => { const a = PLUS.find((w) => s.includes(w)), b = MINUS.find((w) => s.includes(w)); return b ? [-1, b] : a ? [1, a] : [0, ""]; };
// 解读按规则写：用词偏好还是偏坏，出来以后题材动没动，两样对不对得上
function readDoc(d, f) {
  const [g, w] = lean(d.s), f0 = Math.floor(f + 1e-4), mv = d.t >= 0 && d.m < f0 ? over(d.t, d.m, f0) : null, n = d.t >= 0 ? T[d.t][0] : null;
  return [g ? `“${w}”，字面上${g > 0 ? "是好事" : "是坏事"}` : "字面上看不出好坏", mv === null ? (n ? "刚出来，还看不出反应" : "没有直接对应的题材") : `${n}之后比全场${mv >= 0 ? "多涨" : "少涨"} ${Math.abs(mv).toFixed(1)}%`, mv === null ? "" : g === 0 || Math.abs(mv) < 0.15 ? "市场没怎么理它" : g > 0 === mv > 0 ? "市场也这么看" : g > 0 ? "好消息没人追，小心" : "坏消息没砸下去，有人接"];
}
const fullText = (d) => ({ 公告: `本公司董事会保证公告内容真实、准确、完整。${d.s.split("：")[1] || d.s}。该事项已经董事会审议，对本年度业绩的影响以审计结果为准。提醒投资者注意风险。`, 快讯: `${d.s}。相关部门和企业没有给出更多数字，后续进展以正式发布为准。`, 研报: `${d.s}。报告把需求、价格和库存放在一起看，认为拐点取决于下个季度的订单。`, 问答: `投资者问：${d.s.split("：")[1] || d.s} 公司答：以公告为准，目前生产经营一切正常。`, 涨停原因: `${d.s.split("：")[0]}在 ${at(d.m)} 封住涨停，归在“${d.s.split("：")[1]}”。同题材当时一共有 ${d.t >= 0 ? thUp(d.t, d.m) : 0} 只涨停。` })[d.k];

// ---- 公司底细：市盈率历史、股东、做什么生意 ----
const COM = { s: null };
const comOf = () => (COM.s ||= by(heat, LAST)[0]);
const BIZ = [["主业", "配件", "服务"], ["国内", "海外", "其他"], ["大客户", "经销", "线上"]];
function company(s) {
  if (s.com) return s.com; const r = ((q) => () => (q = (q * 16807) % 2147483647) / 2147483647)(s.k * 7919 + 13), eps = s.px / s.pe, g = s.grow / 100;
  // 每 60 天出一次财报，利润一级一级走到现在
  const pe = s.bars.c.map((p, d) => p / (eps / (1 + g * ((3 - Math.min(3, Math.floor((d - 20) / 60))) / 4))));
  const own = [18 + r() * 34, 4 + r() * 14, 3 + r() * 10], biz = [0.5 + r() * 0.3]; biz.push((1 - biz[0]) * (0.4 + r() * 0.4)); biz.push(1 - biz[0] - biz[1]);
  let h = s.holders * (0.7 + r() * 0.7); const hold = Array.from({ length: 8 }, (_, i) => (i === 7 ? s.holders : (h += (s.holders - h) * 0.25 + (r() - 0.5) * s.holders * 0.12)));
  return (s.com = { pe, own, biz, names: BIZ[s.k % 3], hold, year: 1996 + Math.floor(r() * 27), staff: Math.round(3 + r() * 180) * 100, lo: Math.floor(Math.min(...pe)), hi: Math.ceil(Math.max(...pe)) });
}
const PEY = (v) => { const q = company(comOf()); return 262 - ((v - q.lo) / Math.max(1, q.hi - q.lo)) * 212; };
const PEX = (d) => 220 + ((d - 20) / (DAYS - 21)) * 780;

const LINKNOBS = {
  板块联动: { ask: "它大涨以后，谁会跟着强", label: "那天比大盘多涨", min: 0.2, max: 2.5, step: 0.1, v0: 1, fmt: (x) => x.toFixed(1) + "%", pre: [["0.5%", 0.5], ["1%", 1], ["2%", 2]], few: 10, vs: "和平时比", key: () => { const q = linkBest(); return [LNK.a, q.t, q.l].join(); }, note: "曲线是门槛放在每个位置时，跟着强的比例；横虚线是它平时的比例。不到 10 天的画成点线",
    rate: (x) => { const q = linkBest(); return follow(LNK.a, q.t, q.l, x); }, all: () => usually[linkBest().t], at3: (x) => { const q = linkBest(), [n, r] = follow(LNK.a, q.t, q.l, x); return [["这样的日子", n + " 天"], [later(q.l) + T[q.t][0] + "更强", r === null ? "—" : pct(r)], null]; } },
  事件: { ask: "等几分钟，能看出真假", label: "消息出来后", min: 1, max: 12, step: 1, v0: 5, fmt: (x) => Math.round(x) + " 分钟", pre: [["2 分钟", 2], ["5 分钟", 5], ["10 分钟", 10]], few: 4, vs: "和随便一刻比", line: (k) => [EK(k), 22, 606], note: "曲线是等这么久时，题材按消息方向动了的比例；横虚线是随便挑一刻也会动的比例",
    rate: (x, f) => { const a = EVT.map((e) => [e, evtMove(e, Math.round(x), f)]).filter((q) => q[1] !== null); return [a.length, a.length ? a.filter(([e, v]) => evtWent(e, v)).length / a.length : null]; },
    all: (f, x) => { let n = 0, k = 0; const w = Math.round(x); for (const e of EVT) for (let m = 1; m + w <= f; m++) { n++; if (evtWent(e, over(e.t, m, m + w))) k++; } return n ? k / n : null; },
    at3: (x, f) => { const [n, r] = LINKNOBS.事件.rate(x, f); return [["看得到的", n + " 条"], ["真动了的", r === null ? "—" : pct(r)], null]; } },
  席位题材: { ask: "大席位重仓的，今天真的更强吗", label: "昨天净买至少", min: 1, max: 3.6, step: 0.1, v0: 2, fmt: (x) => x.toFixed(1) + " 亿", pre: [["全看", 1], ["2 亿", 2], ["3 亿", 3]], vs: "和没上榜的比", note: "曲线是停在每个位置的结果，横虚线是没上榜的那些股票", all: (f) => { const a = flat.filter((s) => s.seat === undefined); return a.filter((s) => chg(s, f) > s.au).length / a.length; }, pool: () => flat.filter((s) => s.seat !== undefined && s.fl > 0), only: (s) => s.seat !== undefined && s.fl > 0, keep: (s, x) => s.fl >= x, hit: (s, f) => chg(s, f) > s.au, good: "今天比开盘高" },
  期货热度: { ask: "热在成交，还是热在涨跌", label: "看重涨跌", min: 0, max: 100, step: 5, v0: 40, fmt: (x) => Math.round(x) + "%", pre: [["只看成交", 0], ["一半一半", 50], ["只看涨跌", 100]], few: 0, note: "曲线是第一名领先第二名多少，越高越没争议",
    rate: (x, f) => { const a = heatOf(x, f); return [12, clamp(a[0].h - a[1].h, 0, 1)]; }, all: () => null, at3: (x, f) => { const a = heatOf(x, f), b = heatOf(0, f), d = b.findIndex((q) => q.q === a[0].q); return [["第一名", a[0].q.n], ["领先第二名", pct(a[0].h - a[1].h)], ["只看成交时", d ? "排第 " + (d + 1) : "也是第一", ""]]; } },
  公司底细: { ask: "你愿意付几倍", label: "市盈率不超过", get min() { return company(comOf()).lo; }, get max() { return company(comOf()).hi; }, step: 1, v0: 30, fmt: (x) => Math.round(x) + " 倍", get pre() { const q = [...company(comOf()).pe.slice(20)].sort((a, b) => a - b); return [["偏低", Math.round(q[48])], ["中间", Math.round(q[120])], ["偏高", Math.round(q[192])]]; }, few: 10, vs: "和随便买比", line: (x) => [PEY(x), 220, 1000], axis: "y", key: () => comOf().k, note: "曲线是在这个价以下买、拿 20 天赚钱的比例；横虚线是随便哪天买的比例",
    rate: (x) => { const s = comOf(), q = company(s).pe; let n = 0, k = 0; for (let d = 20; d + 20 < DAYS; d++) if (q[d] <= x) { n++; if (gain(s, d, d + 20) > 0) k++; } return [n, n ? k / n : null]; },
    all: () => { const s = comOf(); let k = 0, n = 0; for (let d = 20; d + 20 < DAYS; d++) { n++; if (gain(s, d, d + 20) > 0) k++; } return k / n; },
    at3: (x) => { const q = company(comOf()).pe.slice(20), r = LINKNOBS.公司底细.rate(x)[1]; return [["比这便宜的日子", pct(q.filter((v) => v <= x).length / q.length)], ["买了拿 20 天赚", r === null ? "—" : pct(r)], null]; } },
};

V.push(
{ n: "板块联动", cont: true,
  say() { const q = linkBest(), a = T[LNK.a][0]; return [q.z >= SURE || LNK.b !== null ? `${a}大涨，${later(q.l)}${T[q.t][0]}更强的有 ${pct(q.r ?? 0)}，平时是 ${pct(usually[q.t])}` : `${a}大涨以后，没有哪个板块明显跟着`, "点左边换带头的，点右边的圆看那一对。左边是今天谁先动，右边是过去 9 个月"]; },
  lay(f) { const m = new Map(), o = linkOrder(); o.forEach((t, r) => { const y = 30 + r * 36; if (LNK.y[t].t !== y) LNK.y[t].to(y); const seen = {}; stocks[t].forEach((s) => { if (s.cross === null || s.cross > f) return; const k = (seen[s.cross] = (seen[s.cross] || 0) + 1) - 1; if (k < 3) m.set(s, R(BX(s.cross) - 5, y + 18 - k * 9, 9, 9, { c: 1 })); }); }); return rest(m); },
  draw(c, f) {
    const m = linkTable(linkX()), q0 = linkBest(), p = grow("板块联动"), n = Math.floor(f + 1e-4);
    head(c, "今天：圆点是一只股票冲过 3%，横线是这个板块比全场涨得快", 92, 14); [0, 1, 2, 3].forEach((l) => head(c, later(l), LX4(l), 14, "center"));
    c.save(); c.globalAlpha *= 0.09; c.fillStyle = rgb(P.ink); rr(c, 0, LNK.y[LNK.a].x - 3, WS, 34, 6); c.fill(); c.restore();
    T.forEach((t, i) => {
      const y = LNK.y[i].x, lead = i === LNK.a; list(c, t[0], 4, y + 19, lead ? P.ink : P.ink2, 13, lead ? 700 : 500);
      for (let k = 1; k <= n; k++) if (HOTM[i][k]) { const both = HOTM[LNK.a][k]; c.save(); c.globalAlpha *= both ? 1 : 0.3; c.fillStyle = rgb(both ? P.up : P.ink3); c.fillRect(BX(k - 1), y + 28, BX(1) - BX(0) + 0.5, 3); c.restore(); }
      if (lead) return list(c, "带头的", LX4(0), y + 20, P.ink, 12, 600, "center");
      m[i].forEach((q) => { const sure = Math.abs(q.z) >= SURE, on = q0.t === i && q0.l === q.l, x = LX4(q.l) - 18, r = clamp(4 + Math.abs(q.up) * 26, 4, 14) * p; c.save(); c.globalAlpha *= sure || on ? 1 : 0.32; c.fillStyle = rgb(q.up >= 0 ? P.up : P.dn); c.beginPath(); c.arc(x, y + 15, r, 0, 7); c.fill(); if (on) { c.strokeStyle = rgb(P.ink); c.lineWidth = 1.5; c.beginPath(); c.arc(x, y + 15, r + 4, 0, 7); c.stroke(); } list(c, q.r === null ? "—" : pct(q.r), LX4(q.l) + 4, y + 19, P.ink, 12, sure || on ? 600 : 400); c.restore(); });
    });
    vline(c, BX(f), 22, 604, 0.6); vline(c, 626, 22, 604, 0.25);
  },
  hot: (x, y) => y > 26 && y < 606,
  key(d) { LNK.a = (LNK.a + d + T.length) % T.length; LNK.b = null; return true; },
  tap(x, y) { const t = T.findIndex((_, i) => y >= LNK.y[i].t - 3 && y < LNK.y[i].t + 33); if (t < 0) return true; if (x < 626) { LNK.a = t; LNK.b = null; } else if (t !== LNK.a) { const l = clamp(Math.round((x - 676) / 98), 0, 3); if (LNK.b === t && LNK.l === l) LNK.b = null; else { LNK.b = t; LNK.l = l; } } return true; } },

{ n: "事件", cont: true, own(s, f) { const e = this.of?.get(s); if (!e) return null; const v = chg(s, f) - chg(s, e.m); return [v, signed(v, 1)]; },
  say(f) { const a = EVT.map((e) => [e, evtMove(e, LINKNOBS.事件.at, Math.floor(f + 1e-4))]).filter((q) => q[1] !== null).sort((p, q) => Math.abs(q[1]) - Math.abs(p[1])); return [a.length ? `反应最大的是${T[a[0][0].t][0]}：${a[0][0].s}，${Math.round(LINKNOBS.事件.at)} 分钟比全场${a[0][1] >= 0 ? "多涨" : "少涨"} ${Math.abs(a[0][1]).toFixed(1)}%` : "消息刚出来，还看不出反应", "线从消息出来那一刻对齐。右边是跟得最紧的 4 只"]; },
  lay(f) { const m = new Map(); this.of = new Map(); EVT.forEach((e, i) => { if (f < e.m) return; [...stocks[e.t]].sort((a, b) => (e.good ? 1 : -1) * (chg(b, f) - chg(b, e.m) - chg(a, f) + chg(a, e.m))).slice(0, 4).forEach((s, k) => { this.of.set(s, e); m.set(s, R(764 + k * 63, i * 72 + 36, 60, 40)); }); }); return rest(m); },
  draw(c, f) {
    const p = grow("事件"); head(c, "消息出来", EK(0), 14, "center"); head(c, "12 分钟后", EK(12), 14, "center"); vline(c, EK(0), 22, 606, 0.5); head(c, "比全场", 744, 14, "right"); const k = LINKNOBS.事件.x.x;
    EVT.forEach((e, i) => { const y = i * 72 + 56, on = f >= e.m, yy = (v) => y - clamp(v, -1.6, 1.6) * 18; c.save(); c.globalAlpha *= on ? 1 : 0.35; list(c, at(e.m), 0, y - 2, P.ink3, 12); list(c, T[e.t][0], 48, y - 2, P.ink, 13, 600); list(c, e.s, 48, y + 18, P.ink2, 12); hline(c, y, EK(-4), EK(12), 0.15);
      const a = Math.max(0, e.m - 4), b = Math.min(f, e.m + 12) - e.m, g = (q) => { const z = clamp(e.m + q, 0, LAST), lo = Math.floor(z), hi = Math.min(LAST, lo + 1); return L0(over(e.t, e.m, lo), over(e.t, e.m, hi), z - lo); };
      const pathTo = (u, v, col, w) => { if (v <= u) return; c.beginPath(); for (let q = u; q < v; q += 0.5) c.lineTo(EK(q), yy(g(q) * p)); c.lineTo(EK(v), yy(g(v) * p)); c.strokeStyle = rgb(col); c.lineWidth = w; c.stroke(); };
      pathTo(a - e.m, Math.min(0, b), P.ink3, 1.5); if (b > 0) { pathTo(0, Math.min(b, k), g(Math.min(b, k)) >= 0 ? P.up : P.dn, 2.5); c.save(); c.globalAlpha *= 0.4; pathTo(Math.min(b, k), b, P.ink3, 1.5); c.restore(); const q = Math.min(b, k), v = g(q); c.fillStyle = rgb(P.ink); c.beginPath(); c.arc(EK(q), yy(v * p), 4, 0, 7); c.fill(); if (e.m + k <= f + 0.01) list(c, signed(v, 1), 744, y + 5, v >= 0 ? P.up : P.dn, 15, 600, "right"); else head(c, "还没到", 744, y + 5, "right"); }
      c.restore(); if (i) hline(c, y - 36, 0, WS, 0.1); });
  } },

{ n: "席位题材", cont: true, own: (s, f) => [chg(s, f), s.seat === undefined ? "" : s.fl.toFixed(1) + " 亿"],
  rows() { const x = LINKNOBS.席位题材.at; return T.map((t, i) => ({ t: i, a: stocks[i].filter((s) => s.seat !== undefined && s.fl > 0).sort((p, q) => q.fl - p.fl) })).map((r) => ({ ...r, v: sum(r.a, (s) => (s.fl >= x ? s.fl : 0)) })).filter((r) => r.a.length).sort((p, q) => q.v - p.v).slice(0, 12); },
  gap: (r) => Math.min(72, 580 / r.length),
  say() { const r = this.rows(), all = sum(r, (q) => q.v); return [all ? `大席位的钱 ${pct(r[0].v / all)} 压在${T[r[0].t][0]}，净买 ${r[0].v.toFixed(1)} 亿` : "没有净买这么多的", "按题材汇总昨天的龙虎榜。一块是一只，越宽买得越多；颜色是今天涨跌"]; },
  lay() { const m = new Map(), rows = this.rows(), top = Math.max(1, ...rows.map((r) => sum(r.a, (s) => s.fl))); const g = this.gap(rows); rows.forEach((r, i) => { let x = 180; r.a.forEach((s) => { const w = Math.max(6, (s.fl / top) * 740); m.set(s, R(x, i * g + 24, w, g - 8)); x += w; }); }); return rest(m); },
  draw(c) { head(c, "昨天净买", 164, 14, "right"); const p = grow("席位题材"), a = this.rows(), g = this.gap(a); a.forEach((r, i) => { const y = i * g + 25 + g / 2; list(c, T[r.t][0], 0, y, P.ink, 13, 600); list(c, (r.v * p).toFixed(1) + " 亿", 164, y, r.v ? P.up : P.ink3, 14, 600, "right"); }); } },

{ n: "期货热度", cont: true,
  say(f) { const a = heatOf(LINKNOBS.期货热度.at, f)[0].q, v = at0(a.p, f); return [`最热的是${a.n}，${v >= 0 ? "涨" : "跌"} ${Math.abs(v).toFixed(1)}%${a.t !== null ? `，相关的${T[a.t][0]}今天${thChg(a.t, f) >= 0 ? "涨" : "跌"} ${Math.abs(thChg(a.t, f)).toFixed(1)}%` : ""}`, "灰的一段是成交，红绿一段是涨跌。拖右边的滑块，名次当场换"]; },
  lay(f) { const m = new Map(); heatOf(LINKNOBS.期货热度.at, f).forEach(({ q }, i) => { const y = 30 + i * 48; if (q.y.t !== y) q.y.to(y); if (q.t !== null) [...stocks[q.t]].filter((s) => !m.has(s)).sort((a, b) => chg(b, f) - chg(a, f)).slice(0, 3).forEach((s, k) => m.set(s, R(826 + k * 62, y + 2, 59, 34))); }); return rest(m); },
  draw(c, f) { const w = LINKNOBS.期货热度.x.x, p = grow("期货热度"); head(c, "热度", 116, 14); head(c, "涨跌", 640, 14, "right"); head(c, "相关题材", 700, 14); heatOf(w, f).forEach(({ q, a, b }, i) => { const y = q.y.x, v = at0(q.p, f); list(c, i + 1, 22, y + 24, i < 3 ? P.am : P.ink3, i < 3 ? 15 : 12, i < 3 ? 700 : 400, "right"); list(c, q.n, 36, y + 24, P.ink, 13, 600); const wa = a * 430 * p, wb = b * 430 * p; c.fillStyle = rgb(mixc(P.panel, P.ink3, 0.6)); rr(c, 116, y + 8, wa, 24, P.tr); c.fill(); c.fillStyle = rgb(v >= 0 ? P.up : P.dn); rr(c, 116 + wa + (wa > 1 && wb > 1 ? 2 : 0), y + 8, wb, 24, P.tr); c.fill(); list(c, signed(v, 1), 640, y + 24, v >= 0 ? P.up : P.dn, 13, 600, "right"); list(c, q.t === null ? "没有直接相关的" : T[q.t][0], 700, y + 24, q.t === null ? P.ink3 : P.ink2, 12, q.t === null ? 400 : 600); }); } },

{ n: "搜一下", cont: true, own(s, f) { return this.of?.has(s) ? [chg(s, f), signed(chg(s, f), 1)] : null; },
  say(f) { const a = found(f), q = FIND.q.trim(); if (!q) { const w = [...WORDS].sort((x, y) => at0(y.t, f) - at0(x.t, f)); return [`大家搜得最多的是${w[0].w}，其次是${w[1].w}`, "点一个词，或者自己打字。快讯、公告、研报、问答、涨停原因一起搜"]; } const up = a.filter((d) => lean(d.s)[0] > 0).length, dn = a.filter((d) => lean(d.s)[0] < 0).length; return a.length ? [`“${q}”有 ${a.length} 条${up ? `，${up} 条说好` : ""}${dn ? `，${dn} 条说坏` : ""}`, "点一条，右边看全文和它带来的变化"] : [`到现在没有提到“${q}”的`, "换个词，或者点左边大家在搜的"]; },
  pick(f) { const a = found(f); if (!FIND.at || !a.includes(FIND.at)) FIND.at = a[0] || null; return FIND.at; },
  lay(f) { const m = new Map(); this.of = new Set(); if (FIND.q.trim()) { const d = this.pick(f); if (d) { const a = d.one ? [d.one, ...stocks[d.t].filter((s) => s !== d.one)] : d.t >= 0 ? stocks[d.t] : []; a.slice(0, 8).forEach((s, i) => { this.of.add(s); m.set(s, R(640 + (i % 4) * 92, 470 + Math.floor(i / 4) * 52, 88, 46)); }); } } else { const o = [...WORDS].sort((x, y) => at0(y.t, f) - at0(x.t, f)); o.forEach((w, i) => { if (w.y.t !== 30 + i * 56) w.y.to(30 + i * 56); }); } return rest(m); },
  draw(c, f) {
    const p = grow("搜一下");
    if (!FIND.q.trim()) { head(c, "大家在搜，从开盘到现在", 236, 14); const o = [...WORDS].sort((x, y) => at0(y.t, f) - at0(x.t, f)), top = Math.max(...o.map((w) => at0(w.t, f))); o.forEach((w, i) => { const y = w.y.x, v = at0(w.t, f), b = at0(w.t, Math.max(0, f - 5)); list(c, i + 1, 252, y + 26, i < 3 ? P.am : P.ink3, i < 3 ? 15 : 12, i < 3 ? 700 : 400, "right"); list(c, w.w, 268, y + 26, P.ink, 14, 600); c.fillStyle = rgb(mixc(P.panel, P.ink3, i < 3 ? 0.75 : 0.45)); rr(c, 360, y + 9, (v / top) * 500 * p, 26, P.tr); c.fill(); list(c, Math.round(v * 120).toLocaleString("en-US") + " 次", 370 + (v / top) * 500 * p, y + 27, P.ink2, 12); if (f > 5) list(c, v > b * 1.15 ? "在升" : v < b * 0.97 ? "在降" : "", 1012, y + 27, v > b ? P.up : P.dn, 12, 600, "right"); }); return; }
    const a = found(f), d = this.pick(f); a.slice(0, 12).forEach((q, i) => { const y = 6 + i * 50, on = q === d, [g] = lean(q.s); if (on) { c.save(); c.globalAlpha *= 0.09; c.fillStyle = rgb(P.ink); rr(c, 228, y - 2, 386, 46, 6); c.fill(); c.restore(); } c.fillStyle = rgb(g > 0 ? P.up : g < 0 ? P.dn : P.ink3); c.beginPath(); c.arc(240, y + 21, 4, 0, 7); c.fill(); list(c, q.s, 254, y + 17, P.ink, 13, on ? 600 : 400); head(c, `${at(q.m)}　${q.k}`, 254, y + 35); }); if (a.length > 12) head(c, `还有 ${a.length - 12} 条`, 254, 606); if (!d) return;
    list(c, d.s, 640, 24, P.ink, 15, 600); head(c, `${at(d.m)}　${d.k}　示例全文`, 640, 46); const y = wrap(c, fullText(d), 640, 76, 27, 22, P.ink2) + 16; hline(c, y - 10, 640, WS, 0.2); list(c, "怎么看", 640, y + 14, P.ink, 13, 600); head(c, "按规则写的，不是 AI", WS, y + 14, "right"); readDoc(d, f).forEach((s, i) => s && list(c, s, 640, y + 42 + i * 26, i === 2 ? P.am : P.ink, 13, i === 2 ? 600 : 400));
    if (d.t >= 0) { const y0 = y + 128, h = Math.min(90, 440 - y0); if (h > 30) { const v = MIN.map((m) => over(d.t, d.m, m)), lo = Math.min(-0.3, ...v), hi = Math.max(0.3, ...v), X1 = (m) => 640 + (m / 22) * 366, Y = (q) => y0 + h - ((q - lo) / (hi - lo)) * h; hline(c, Y(0), 640, 1006, 0.25); curve(c, v, f, X1, Y); c.strokeStyle = rgb(P.ink3); c.lineWidth = 1.5; c.stroke(); c.save(); c.beginPath(); c.rect(X1(d.m), y0 - 6, 1006 - X1(d.m), h + 12); c.clip(); curve(c, v, f, X1, Y); c.strokeStyle = rgb(at0(v, f) >= 0 ? P.up : P.dn); c.lineWidth = 2.5; c.stroke(); c.restore(); vline(c, X1(d.m), y0 - 4, y0 + h, 0.8); } head(c, `${T[d.t][0]}里的股票`, 640, 462); }
  },
  key(d) { const a = found(clamp(tm.x, 0, LAST)); if (!FIND.q.trim()) { seek(WORDS[0].w); return true; } if (a.length) FIND.at = a[clamp(a.indexOf(FIND.at) + d, 0, Math.min(11, a.length - 1))]; return true; },
  hot: (x, y) => (FIND.q.trim() ? x > 228 && x < 614 && y < 606 : x > 236 && y > 26 && y < 590),
  tap(x, y, s) { const f = clamp(tm.x, 0, LAST); if (s && this.of?.has(s)) return false; if (!FIND.q.trim()) { const w = WORDS.find((w) => y >= w.y.t && y < w.y.t + 50); if (w && x > 236) seek(w.w); return true; } const d = found(f)[Math.floor((y - 4) / 50)]; if (x > 228 && x < 614 && d) FIND.at = d; return true; } },

{ n: "公司底细", cont: true, val: (s, f) => (isUp(s, f) ? "涨停" : signed(chg(s, f), 1)),
  say() { const s = comOf(), q = company(s), now = q.pe.at(-1), r = q.pe.slice(20).filter((v) => v <= now).length / (DAYS - 20); return [`${s.n}现在 ${now.toFixed(0)} 倍，${r > 0.97 ? "是这一年最贵的时候" : r < 0.03 ? "是这一年最便宜的时候" : `比过去 ${pct(r)} 的日子贵`}`, "左边换公司。拖白线：你愿意付几倍，历史上等得到吗"]; },
  who(f) { const a = by(heat, f).slice(0, 13), s = comOf(); return a.includes(s) ? a : [s, ...a.slice(0, 12)]; },
  lay(f) { const m = new Map(), a = this.fix && this.fix.includes(comOf()) ? this.fix : (this.fix = this.who(f)); rowsAt(a, m, 84, 6, 46, 27, 44); return rest(m); },
  draw(c, f) {
    const s = comOf(), q = company(s), p = grow("公司底细"), x = LINKNOBS.公司底细.x.x, end = 20 + (DAYS - 21) * p, y0 = this.fix?.indexOf(s) ?? 0;
    c.save(); c.globalAlpha *= 0.1; c.fillStyle = rgb(P.ink); rr(c, 0, y0 * 46, 200, 39, 6); c.fill(); c.restore();
    list(c, "市盈率", 220, 14, P.ink, 13, 600); head(c, "每次出财报，利润变了，倍数会跳一下", 270, 14); const path = () => { c.beginPath(); for (let d = 20; d <= end; d++) c.lineTo(PEX(d), PEY(q.pe[d])); };
    path(); c.save(); c.globalAlpha *= 0.45; c.strokeStyle = rgb(P.ink3); c.lineWidth = 1.5; c.stroke(); c.restore(); c.save(); c.beginPath(); c.rect(210, PEY(x), 800, 300 - PEY(x)); c.clip(); path(); c.strokeStyle = rgb(P.dn); c.lineWidth = 2.5; c.stroke(); c.restore(); c.fillStyle = rgb(P.ink); c.beginPath(); c.arc(PEX(end), PEY(q.pe[Math.floor(end)]), 4.5, 0, 7); c.fill();
    list(c, q.pe[Math.floor(end)].toFixed(0), PEX(end) - 8, PEY(q.pe[Math.floor(end)]) - 10, P.ink, 13, 600, "right"); head(c, DATE[20], 220, 284); head(c, "昨天", 1000, 284, "right"); hline(c, 300, 220, WS, 0.2);
    const less = q.hold[7] < q.hold[4]; list(c, `股东${less ? "变少了，筹码在集中" : "变多了，筹码在散开"}`, 220, 326, P.ink, 13, 600); const hm = Math.max(...q.hold); q.hold.forEach((h, i) => { const b = (h / hm) * 150 * clamp(p * 2 - i / 9, 0, 1); c.fillStyle = rgb(i === 7 ? P.ink : mixc(P.panel, P.ink3, 0.55)); rr(c, 220 + i * 28, 520 - b, 22, b, P.tr); c.fill(); }); list(c, q.hold[7].toFixed(1) + " 万户", 442, 512 - (q.hold[7] / hm) * 150, P.ink, 12, 600, "right"); head(c, "两年前", 220, 540); head(c, "最近一季", 442, 540, "right");
    list(c, `前三大股东拿着 ${sum(q.own, (v) => v).toFixed(0)}%`, 490, 326, P.ink, 13, 600); ["第一大", "第二大", "第三大"].forEach((n, i) => { const y = 346 + i * 44; list(c, n, 490, y + 14, P.ink2, 12); list(c, q.own[i].toFixed(1) + "%", 724, y + 14, P.ink, 12, 600, "right"); c.fillStyle = rgb(P.grid); rr(c, 490, y + 21, 234, 8, 4); c.fill(); c.fillStyle = rgb(P.ink2); rr(c, 490, y + 21, 234 * (q.own[i] / 60) * p, 8, 4); c.fill(); });
    list(c, `收入 ${pct(q.biz[0])} 靠${q.names[0]}`, 772, 326, P.ink, 13, 600); let bx = 772; q.biz.forEach((v, i) => { const w = v * 236 * p; c.fillStyle = rgb(mixc(P.panel, P.ink, [0.85, 0.5, 0.26][i])); rr(c, bx, 346, Math.max(0, w - 2), 26, P.tr); c.fill(); bx += w; list(c, q.names[i], 772, 396 + i * 24, P.ink2, 12); list(c, pct(v), 1008, 396 + i * 24, P.ink, 12, 600, "right"); });
    [["所属题材", T[s.t][0]], ["市值", s.cap.toFixed(0) + " 亿"], ["利润比去年", signed(s.grow, 0)], ["上市", q.year + " 年"], ["员工", q.staff.toLocaleString("en-US") + " 人"]].forEach(([a, b], i) => { list(c, a, 490 + (i > 2 ? 282 : 0), 504 + (i % 3) * 26, P.ink2, 12); list(c, b, (i > 2 ? 1008 : 724), 504 + (i % 3) * 26, P.ink, 12, 600, "right"); });
  },
  key(d) { const a = this.fix || []; if (a.length) setCompany(a[(a.indexOf(comOf()) + d + a.length) % a.length]); return true; },
  hot: (x) => x < 200, tap(x, y, s) { if (x < 200) { const q = this.fix?.[Math.floor(y / 46)]; if (q) setCompany(q); } else return !s; return true; } },
);
function setCompany(s) { COM.s = s; const k = LINKNOBS.公司底细; k.at = clamp(Math.round(company(s).pe.at(-1)), k.min, k.max); k.x?.to(k.at); }
let seek = () => {};
function buildFind() {
  const e = document.createElement("div"); e.className = "side"; e.dataset.v = "搜一下"; e.innerHTML = '<input id="find" type="search" placeholder="题材、股票、减持、大单…" aria-label="搜消息和涨停原因" autocomplete="off"><div id="hotw"></div>'; $("#s1").append(e);
  const box = $("#find"), go2 = () => { place(); lines(); wake(); }; const paint = chips($("#hotw"), { 大家在搜: WORDS.map((w) => w.w) }, (n) => n === FIND.q, (n) => seek(n === FIND.q ? "" : n));
  seek = (q) => { FIND.q = q; FIND.at = null; box.value = q; paint(); go2(); }; box.oninput = () => { FIND.q = box.value; FIND.at = null; paint(); go2(); };
}
