// 选股公式和回测。只算数，不碰画面；tests/a-share-board-formula.test.cjs 在 Node 里直接测它。
const FX = (() => {
  // ---- 公式：通达信那种写法，一行一个条件 ----
  const lex = (src) => {
    const out = [], re = /\s+|(\d+\.?\d*|\.\d+)|([A-Za-z_\u4e00-\u9fa5][\w\u4e00-\u9fa5]*)|(:=|>=|<=|<>|!=|&&|\|\||[-+*/<>=(),;])/gy;
    let m, at = 0;
    while (at < src.length) { re.lastIndex = at; m = re.exec(src); if (!m) throw Error(`看不懂“${src[at]}”`); at = re.lastIndex; if (m[1]) out.push({ n: +m[1] }); else if (m[2]) out.push({ id: m[2].toUpperCase() }); else if (m[3]) out.push({ op: { "&&": "AND", "||": "OR", "!=": "<>" }[m[3]] || m[3] }); }
    return out.map((t) => (["AND", "OR", "NOT"].includes(t.id) ? { op: t.id } : t));
  };
  const LEVEL = [["OR"], ["AND"], [">", "<", ">=", "<=", "=", "<>"], ["+", "-"], ["*", "/"]];
  const parse = (src) => {
    const t = lex(src); let i = 0;
    const eat = (op) => t[i]?.op === op && ++i;
    const level = (k) => { if (k === LEVEL.length) return unary(); if (k === 2 && t[i]?.op === "NOT" && t[i + 1]?.op !== "(" && ++i) return { fn: "NOT", args: [level(2)] }; let a = level(k + 1); while (LEVEL[k].includes(t[i]?.op)) { const op = t[i++].op; a = { op, a, b: level(k + 1) }; } return a; };
    const unary = () => { if (eat("-")) return { op: "-", a: { n: 0 }, b: unary() }; return atom(); };
    const atom = () => {
      const q = t[i++];
      if (!q) throw Error("公式没写完");
      if ("n" in q) return q;
      if (q.op === "NOT" && eat("(")) { const a = level(0); if (!eat(")")) throw Error("少一个右括号"); return { fn: "NOT", args: [a] }; }
      if (q.op === "(") { const a = level(0); if (!eat(")")) throw Error("少一个右括号"); return a; }
      if (!q.id) throw Error(`“${q.op}”前面少了东西`);
      if (!eat("(")) return q;
      const args = []; if (!eat(")")) { do args.push(level(0)); while (eat(",")); if (!eat(")")) throw Error("少一个右括号"); }
      return { fn: q.id, args };
    };
    const sets = []; let last = null;
    while (i < t.length) { if (eat(";")) continue; if (t[i].id && t[i + 1]?.op === ":=") { const id = t[i].id; i += 2; sets.push([id, level(0)]); } else { if (last) throw Error("一行只能写一个条件"); last = level(0); } if (i < t.length && !eat(";")) throw Error("这里连不起来，是不是少了 AND"); }
    if (!last) throw Error("只有中间变量，还少一个条件");
    return { sets, last };
  };

  const lift = (v, n) => (typeof v === "number" ? new Float64Array(n).fill(v) : v);
  const roll = (x, n, fn) => x.map((_, i) => (i < n - 1 ? NaN : fn(i - n + 1, i)));
  const sumOf = (x, a, b) => { let s = 0; for (let i = a; i <= b; i++) s += x[i]; return s; };
  const smooth = (x, k) => { let p = NaN; return x.map((v) => (p = Number.isNaN(p) ? v : p + (v - p) * k)); };
  const no = Number.isNaN; // 历史不够时是 NaN，表示不知道；不知道的条件取反还是不知道
  // 每项：参数个数、哪几个参数必须是正整数、算法
  const FN = {
    MA: [2, [1], (x, n) => roll(x, n, (a, b) => sumOf(x, a, b) / n)],
    EMA: [2, [1], (x, n) => smooth(x, 2 / (n + 1))],
    SMA: [3, [1, 2], (x, n, m) => smooth(x, m / n)],
    SUM: [2, [1], (x, n) => roll(x, n, (a, b) => sumOf(x, a, b))],
    STD: [2, [1], (x, n) => roll(x, n, (a, b) => { const u = sumOf(x, a, b) / n; let s = 0; for (let i = a; i <= b; i++) s += (x[i] - u) ** 2; return Math.sqrt(s / Math.max(1, n - 1)); })],
    HHV: [2, [1], (x, n) => roll(x, n, (a, b) => { let m = -Infinity; for (let i = a; i <= b; i++) m = Math.max(m, x[i]); return m; })],
    LLV: [2, [1], (x, n) => roll(x, n, (a, b) => { let m = Infinity; for (let i = a; i <= b; i++) m = Math.min(m, x[i]); return m; })],
    REF: [2, [1], (x, n) => x.map((_, i) => (i < n ? NaN : x[i - n]))],
    COUNT: [2, [1], (x, n) => roll(x, n, (a, b) => { let k = 0; for (let i = a; i <= b; i++) { if (no(x[i])) return NaN; k += x[i] ? 1 : 0; } return k; })],
    EVERY: [2, [1], (x, n) => roll(x, n, (a, b) => { let r = 1; for (let i = a; i <= b; i++) { if (no(x[i])) r = NaN; else if (!x[i]) return 0; } return r; })],
    EXIST: [2, [1], (x, n) => roll(x, n, (a, b) => { let r = 0; for (let i = a; i <= b; i++) { if (no(x[i])) r = NaN; else if (x[i]) return 1; } return r; })],
    CROSS: [2, [], (x, y) => x.map((v, i) => (!i || [x[i - 1], y[i - 1], v, y[i]].some(no) ? NaN : +(x[i - 1] <= y[i - 1] && v > y[i])))],
    IF: [3, [], (q, x, y) => q.map((v, i) => (no(v) ? NaN : v ? x[i] : y[i]))],
    MAX: [2, [], (x, y) => x.map((v, i) => Math.max(v, y[i]))],
    MIN: [2, [], (x, y) => x.map((v, i) => Math.min(v, y[i]))],
    ABS: [1, [], (x) => x.map(Math.abs)],
    NOT: [1, [], (x) => x.map((v) => (no(v) ? NaN : v ? 0 : 1))],
  };
  const cmp = (f) => (a, b) => (no(a) || no(b) ? NaN : +f(a, b));
  const OP = { "+": (a, b) => a + b, "-": (a, b) => a - b, "*": (a, b) => a * b, "/": (a, b) => a / b, ">": cmp((a, b) => a > b), "<": cmp((a, b) => a < b), ">=": cmp((a, b) => a >= b), "<=": cmp((a, b) => a <= b), "=": cmp((a, b) => a === b), "<>": cmp((a, b) => a !== b), AND: (a, b) => (a === 0 || b === 0 ? 0 : no(a) || no(b) ? NaN : 1), OR: (a, b) => ((a && !no(a)) || (b && !no(b)) ? 1 : no(a) || no(b) ? NaN : 0) };
  const PRICE = { C: "c", CLOSE: "c", O: "o", OPEN: "o", H: "h", HIGH: "h", L: "l", LOW: "l", V: "v", VOL: "v" };
  const check = (e, vars) => {
    if ("n" in e) return;
    if (e.id) { if (!PRICE[e.id] && !vars.has(e.id)) throw Error(`不认识“${e.id}”`); return; }
    if (e.fn) {
      const f = FN[e.fn]; if (!f) throw Error(`没有“${e.fn}”这个函数`);
      if (e.args.length !== f[0]) throw Error(`${e.fn} 要 ${f[0]} 个参数`);
      f[1].forEach((k) => { const a = e.args[k]; const lo = e.fn === "REF" ? 0 : 1; if (!Number.isInteger(a.n) || a.n < lo || a.n > 250) throw Error(`${e.fn} 的天数要写 ${lo} 到 250 的整数`); });
      e.args.forEach((a) => check(a, vars)); return;
    }
    check(e.a, vars); check(e.b, vars);
  };
  const compile = (src) => {
    const { sets, last } = parse(src), vars = new Set();
    for (const [id, e] of sets) { if (PRICE[id] || FN[id]) throw Error(`“${id}”是固定的名字，换一个`); check(e, vars); vars.add(id); }
    check(last, vars);
    return (bars) => {
      const n = bars.c.length, env = {};
      const run = (e) => {
        if ("n" in e) return lift(e.n, n);
        if (e.id) return env[e.id] || bars[PRICE[e.id]];
        if (e.fn) return FN[e.fn][2](...e.args.map((a, k) => (FN[e.fn][1].includes(k) ? a.n : run(a))));
        const a = run(e.a), b = run(e.b), f = OP[e.op]; return a.map((v, i) => f(v, b[i]));
      };
      for (const [id, e] of sets) env[id] = run(e);
      return run(last);
    };
  };

  // ---- 回测：收盘出信号，第二天开盘成交 ----
  // 买不进：开盘就涨停；卖不掉：开盘就跌停，顺延到下一天。涨跌停一律按 10%。
  // 笔数、胜率、平均都把还没卖的按最后一天收盘价算进去，不然只设止损时永远是 0%。佣金最低 5 元，印花税只收卖出。
  const backtest = ({ list, buy, sell, from, to, cash = 1e6, slots = 5, hold = Infinity, stop = Infinity, fee = 0.00025, tax = 0.0005 }) => {
    const start = cash, pos = new Map(), trades = [], equity = [], pick = (d) => buy.map((s, k) => k).filter((k) => buy[k][d] && !pos.has(k)).sort((a, b) => list[b].c[d] * list[b].v[d] - list[a].c[d] * list[a].v[d]); let want = from ? pick(from - 1) : [], missed = 0, worth = cash;
    const cost = (v) => Math.max(5, v * fee);
    for (let d = from; d <= to; d++) {
      for (const [k, p] of pos) {
        if (!p.out) continue;
        const b = list[k]; if (b.o[d] <= b.c[d - 1] * 0.9005) continue;
        const v = p.n * b.o[d], got = v - cost(v) - v * tax; cash += got; pos.delete(k);
        trades.push({ k, in: p.in, out: d, buy: p.px, sell: b.o[d], n: p.n, gain: got - p.paid, pct: (got / p.paid - 1) * 100, days: d - p.in });
      }
      for (const k of want) {
        if (pos.size >= slots) break;
        const b = list[k]; if (b.o[d] >= b.c[d - 1] * 1.0995) { missed++; continue; }
        let n = Math.floor(Math.min(cash, worth / slots) / b.o[d] / 100) * 100;
        while (n > 0 && n * b.o[d] + cost(n * b.o[d]) > cash) n -= 100;
        if (n <= 0) continue;
        const v = n * b.o[d], paid = v + cost(v); cash -= paid; pos.set(k, { n, px: b.o[d], in: d, paid });
      }
      worth = cash; for (const [k, p] of pos) worth += p.n * list[k].c[d];
      equity.push(worth);
      for (const [k, p] of pos) if (!p.out) p.out = !!sell[k]?.[d] || d - p.in + 1 >= hold || list[k].c[d] <= p.px * (1 - stop);
      want = pick(d);
    }
    let top = start, dd = 0; for (const v of equity) { top = Math.max(top, v); dd = Math.max(dd, 1 - v / top); }
    const open = [...pos].map(([k, p]) => { const g = p.n * list[k].c[to] - p.paid; return { k, in: p.in, gain: g, pct: (g / p.paid) * 100, days: to - p.in }; }), every = [...trades, ...open];
    const win = every.filter((t) => t.gain > 0), lose = every.filter((t) => t.gain <= 0), mean = (a, f) => (a.length ? a.reduce((s, t) => s + f(t), 0) / a.length : 0);
    const hold0 = Array.from({ length: to - from + 1 }, (_, i) => mean(list, (b) => b.c[from + i] / b.o[from]) * start);
    return { equity, bench: hold0, trades, missed, open, count: every.length, ret: (worth / start - 1) * 100, base: (hold0.at(-1) / start - 1) * 100, dd: dd * 100, win: every.length ? (win.length / every.length) * 100 : 0, up: mean(win, (t) => t.pct), down: mean(lose, (t) => t.pct), days: mean(every, (t) => t.days) };
  };
  return { compile, backtest };
})();
if (typeof module !== "undefined") module.exports = FX;
