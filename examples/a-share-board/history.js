// 每只股票昨天为止 260 个交易日的日线（编的）。用自己的随机数，不影响别处的数据。
const DAYS = 260, LASTD = DAYS - 1;
const DATE = (() => { // 从 2026-12-23 往回数交易日，跳过周末和长假
  const off = (d) => { const m = d.getMonth() + 1, k = d.getDate(); return d.getDay() % 6 === 0 || (m === 10 && k < 9) || (m === 1 && k < 3) || (m === 2 && k > 14 && k < 24) || (m === 5 && k < 6); }, a = [];
  for (const d = new Date(2026, 11, 23); a.length < DAYS; d.setDate(d.getDate() - 1)) if (!off(d)) a.unshift(`${d.getFullYear() === 2026 ? "" : "去年 "}${d.getMonth() + 1} 月 ${d.getDate()} 日`);
  return a;
})();
{
  const r = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(20261223), g = () => Math.sqrt(-2 * Math.log(r())) * Math.cos(6.28318 * r());
  const market = Array.from({ length: DAYS }, (_, d) => -0.1 + 0.2 * Math.sin(d / 23) + g() * 0.8);
  // 每个题材一年热两三回，每回先涨一段再退
  const theme = T.map(() => { const a = Array.from({ length: DAYS }, () => g() * 0.6); for (let k = 0; k < 3; k++) { const from = Math.floor(r() * 230) + 5, len = 8 + Math.floor(r() * 16), up = 0.4 + r() * 0.8; for (let i = 0; i < len * 2 && from + i < DAYS; i++) a[from + i] += i < len ? up : -up * 0.75; } return a; });
  // 有几对题材一前一后：前面的涨了，过一两天轮到后面的。[带头的, 跟着的, 隔几天, 多强]
  const raw = theme.map((a) => [...a]); [["机器人", "半导体", 1, 0.85], ["机器人", "低空经济", 2, 0.7], ["液冷", "电力", 1, 0.8], ["黄金", "煤炭", 1, 0.75], ["证券", "银行", 0, 0.9], ["创新药", "消费电子", 2, 0.6]].forEach(([a, b, lag, k]) => { const i = T.findIndex((t) => t[0] === a), j = T.findIndex((t) => t[0] === b); for (let d = lag; d < DAYS; d++) theme[j][d] += k * raw[i][d - lag]; });
  // 涨停后大约五只里有一只第二天接着封，多半开盘就封死，想买也买不进；用位置算，不动上面的随机数
  const luck = (k, d, n) => { const v = Math.sin(k * 127.1 + d * 311.7 + n * 74.7) * 43758.5453; return v - Math.floor(v); };
  flat.forEach((s, k0) => {
    const beta = 0.7 + r() * 0.8, love = 0.6 + r() * 0.9, wild = 1.1 + r() * 1.5, b = { o: [], h: [], l: [], c: [], v: [] }; let p = 10, streak = 0;
    for (let d = 0; d < DAYS; d++) {
      const forced = s.y && d > LASTD - s.y, near = d > LASTD - 5;
      let q = market[d] * beta + theme[s.t][d] * love + g() * wild + (r() < 0.012 ? 7 : 0) + (streak ? 0.8 + g() * 2.5 : 0);
      const again = streak && !near && luck(k0, d, 1) < 0.2; q = forced || again ? 10 : clamp(q, -10, near && !forced ? 8.5 : 10); if (q > 9.2) q = 10;
      const soft = clamp(q * (0.1 + r() * 0.4) + g() * 0.6, -10, 10), o = p * (1 + (Math.abs(q) === 10 && luck(k0, d, 2) < (again ? 0.7 : 0.3) ? q : soft) / 100), c = p * (1 + q / 100), cap = p * 1.1, floor = p * 0.9;
      b.o.push(o); b.c.push(c); b.h.push(q === 10 ? c : Math.min(cap, Math.max(o, c) * (1 + r() * 0.012))); b.l.push(Math.max(floor, Math.min(o, c) * (1 - r() * 0.012)));
      b.v.push((0.6 + r() * 0.5 + Math.abs(q) * 0.34) * 1e4); streak = q === 10 ? streak + 1 : 0; p = c;
    }
    const k = (6 + r() * 70) / p; for (const x of "ohlc") b[x] = b[x].map((v) => Math.round(v * k * 100) / 100);
    s.bars = b; s.px = b.c[LASTD]; s.days = Array.from({ length: 40 }, (_, i) => { const d = DAYS - 40 + i; return [b.o[d], b.c[d], b.h[d], b.l[d]]; });
  });
}
const BARS = flat.map((s) => s.bars);
const gain = (s, a, b) => (s.bars.c[b] / s.bars.c[a] - 1) * 100;
