// 三张工作台用的数，全部是编的。股票、题材、日线跟看板的 data.js、market.js、history.js 是同一份；
// 9:52 以前的涨跌直接取看板的，之后接着编到收盘。随机数用自己的种子，不动看板的。
type Ev = { m: number; t: number; b: number; x?: 1; n: string }
type Bars = { o: number[]; h: number[]; l: number[]; c: number[]; v: number[] }
export type Raw = { n: string; t: number; v: number; e?: Ev; y: number; au: number; fl: number; db: number; hot: number; px: number; j: number; bars: Bars; w: number }
declare const T: [string, number, number, number, number][]
declare const flat: Raw[]
declare const chg: (s: Raw, m: number) => number
declare const DATE: string[]
declare const EXD: number[][]
declare const THD: number[][]
declare const prev: number[]
declare const S: { t: number[]; u: number[] }[]
declare const fall: number[]
declare const idx: [string, number[]][]
declare const flow: (s: Raw, f: number) => number

const lcg = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
const r = lcg(20261224)
const gauss = () => Math.sqrt(-2 * Math.log(r())) * Math.cos(6.28318 * r())
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
export const sum = <A,>(a: readonly A[], f: (x: A, i: number) => number) => a.reduce((n, x, i) => n + f(x, i), 0)

/** 一天 241 个分钟点：0 是 09:30，120 是 11:30，121 是 13:01，240 是 15:00。 */
export const LEN = 241
export const clock = (k: number) => {
  const m = k <= 120 ? 570 + k : 780 + (k - 120)
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}
export const CLOCKS = Array.from({ length: LEN }, (_, k) => clock(k))
export const OPEN = 22 // 看板停在 9:52

export type Theme = { i: number; name: string }
export const THEMES: Theme[] = T.map((t, i) => ({ i, name: t[0] }))
export const DAYN = DATE.length
/** 「12-23」这种写法；最后一格是昨天，今天另算。 */
export const DAY = DATE.map((d) => { const [, m, k] = d.match(/(\d+) 月 (\d+) 日/)!; return `${m!.padStart(2, '0')}-${k!.padStart(2, '0')}` })
export const TODAY = '12-24'

export type Candle = { open: number; high: number; low: number; close: number; volume: number; time: string }
export type Stock = {
  code: string; name: string; t: number; theme: string; raw: Raw
  boards: number // 今天封住算几板
  y: number // 昨天几板，0 是昨天没涨停
  path: Float64Array // 每分钟涨跌幅
  seals: { at: number; to: number }[] // 封住的时段，左闭右开
  down?: number // 几点跌停
  day: number // 全天成交（亿）
  open: number; auAmt: number; auPrev: number; auScore: number; auPts: { time: string; price: number; volume: number }[]; prevClose: number
  bid: number // 9:25 没成交的买单（亿）
  reason: string; tag: string
  candles: Candle[]
  flow: number; grow: number // 全天主力净额（亿），是 9:52 的几倍
  hot: number
}

// ---- 每个题材一句催化、几种涨停原因 ----
export const NEWS: Record<string, { text: string; source: string; time: string; why: string[]; kind: 'meet' | 'order' | 'policy' | 'abroad' | 'price' | 'result' }> = {
  机器人: { text: '开发者大会 10:00 开场', source: '示例财经', time: '07:40', why: ['大会参展', '减速器订单', '新机型送样'], kind: 'meet' },
  液冷: { text: '数据中心招标量翻倍', source: '示例证券报', time: '08:05', why: ['中标大单', '扩产', '海外客户'], kind: 'order' },
  创新药: { text: '一款新药授权出海', source: '公司公告', time: '昨 20:12', why: ['授权出海', '临床数据', '进医保'], kind: 'abroad' },
  低空经济: { text: '三个城市发补贴细则', source: '示例日报', time: '08:20', why: ['补贴细则', '拿到试飞证', '无人机订单'], kind: 'policy' },
  黄金: { text: '隔夜金价跌 1.1%', source: '示例财经', time: '06:10', why: ['金矿注入', '一季报预增'], kind: 'price' },
  半导体: { text: '费城半导体涨 1.8%', source: '示例财经', time: '05:30', why: ['设备交付', '涨价函', '回购'], kind: 'abroad' },
  固态电池: { text: '头部厂商公布量产线', source: '示例证券报', time: '昨 21:30', why: ['量产线', '材料送样', '定点'], kind: 'order' },
  消费电子: { text: '新机备货少于去年', source: '示例财经', time: '08:15', why: ['折叠屏铰链', '新品发布'], kind: 'result' },
  军工: { text: '年底集中交付', source: '示例日报', time: '07:55', why: ['合同落地', '重组预案'], kind: 'order' },
  煤炭: { text: '港口库存又上升', source: '示例财经', time: '08:00', why: ['高分红'], kind: 'price' },
  银行: { text: '存款利率再下调', source: '示例日报', time: '昨 18:40', why: ['高分红'], kind: 'policy' },
  证券: { text: '昨天成交超过 1.6 万亿', source: '示例证券报', time: '昨 17:20', why: ['并购'], kind: 'result' },
  汽车: { text: '12 月销量预告偏好', source: '示例财经', time: '08:10', why: ['新车订单'], kind: 'result' },
  白酒: { text: '批发价继续走低', source: '示例财经', time: '07:30', why: ['回购'], kind: 'price' },
  电力: { text: '寒潮带来用电高峰', source: '示例日报', time: '07:20', why: ['电价上调'], kind: 'policy' },
  地产: { text: '新房成交还在降', source: '示例财经', time: '昨 19:05', why: ['资产重组'], kind: 'result' },
}

const walk = (n: number, sd: number) => { const a = new Float64Array(n); for (let i = 1; i < n; i++) a[i] = a[i - 1]! + gauss() * sd; return a }
/** 走到 to 的桥：两头固定，中间随机。 */
const bridge = (n: number, from: number, to: number, sd: number) => { const w = walk(n, sd), e = w[n - 1]!; return w.map((v, i) => from + (to - from) * (i / (n - 1)) + v - e * (i / (n - 1))) }

// 午后的风向：9:52 以后每个题材还要再走多少
const LATER = [0.9, -0.6, 1.5, 1.8, -0.4, 0.8, -0.7, 0.5, 1.1, -0.6, 0.3, 1.3, -0.2, -0.5, 0.9, -0.3]
const thLate = T.map((_, t) => bridge(LEN - OPEN, 0, LATER[t]!, 0.045))
const usedEv = flat.filter((s) => s.e)
// 9:52 以后新封住的 27 只：挑还没涨停、题材在走强的
const lateSeal = new Map<Raw, number>()
{
  const pool = flat.filter((s) => !s.e).map((s) => ({ s, k: LATER[s.t]! + chg(s, OPEN) * 0.1 + r() * 3.4 })).sort((a, b) => b.k - a.k).filter((q, i, a) => a.slice(0, i).filter((p) => p.s.t === q.s.t).length < 2 + (LATER[q.s.t]! > 0 ? 1 : 0)).slice(0, 27)
  pool.forEach(({ s }, i) => lateSeal.set(s, Math.round(26 + (i * 7.9 + r() * 6) % 206)))
}
const lateDown = new Map<Raw, number>()
{
  const weak = flat.filter((s) => !s.e && !lateSeal.has(s) && LATER[s.t]! < 0.4).sort((a, b) => chg(a, OPEN) - chg(b, OPEN)).slice(0, 5)
  weak.forEach((s, i) => lateDown.set(s, 58 + i * 37))
}

const make = (s: Raw, i: number): Stock => {
  const path = new Float64Array(LEN), seals: Stock['seals'] = []
  for (let k = 0; k <= OPEN; k++) path[k] = chg(s, k)
  const from = path[OPEN]!, rest = LEN - OPEN
  let down: number | undefined
  if (s.e && !s.e.x) { // 9:52 以前封住的：一部分后来开过板
    const at = s.e.m, roll = r(), strong = s.e.b > 2 || at < 4
    if (strong ? roll < 0.12 : roll < 0.38) {
      const open = Math.round(34 + r() * 150), back = r() < 0.55 ? open + Math.round(4 + r() * 22) : 0
      seals.push({ at, to: open }); if (back) seals.push({ at: back, to: LEN })
      const end = back ? 10 : 4 + r() * 4.5, dip = back ? 7.4 + r() * 1.6 : 0, w = walk(LEN, 0.12)
      for (let k = OPEN; k < LEN; k++) path[k] = k < open || (back && k >= back) ? 10 : back ? dip + Math.abs(w[k]! - w[open]!) * 0.5 : Math.min(9.9, 9.6 + (end - 9.6) * Math.sqrt((k - open) / (LEN - open)) + (w[k]! - w[open]!) * 0.5)
    } else { seals.push({ at, to: LEN }); for (let k = OPEN; k < LEN; k++) path[k] = 10 }
  } else if (s.e) { // 炸过板的：有几只后来又封回去
    const at = s.e.m, back = r() < 0.45 ? Math.round(30 + r() * 120) : 0; seals.push({ at, to: at + 1 }); if (back) seals.push({ at: back, to: LEN })
    const b = bridge(rest, from, back ? 9.4 : from + thLate[s.t]![rest - 1]! * 0.8 - 1, 0.1); for (let k = OPEN; k < LEN; k++) path[k] = back && k >= back ? 10 : Math.min(9.8, b[k - OPEN]!)
  } else if (lateSeal.has(s)) {
    const at = lateSeal.get(s)!, b = bridge(at - OPEN + 1, from, 9.2, 0.14), open = r() < 0.24 ? Math.min(236, at + 6 + Math.round(r() * 40)) : 0
    seals.push({ at, to: open || LEN }); const w = walk(LEN, 0.1)
    for (let k = OPEN; k < LEN; k++) path[k] = k < at ? Math.min(9.7, b[k - OPEN]!) : !open || k < open ? 10 : Math.min(9.8, 8.9 - (k - open) * 0.02 + (w[k]! - w[open]!) * 0.6)
  } else if (lateDown.has(s)) {
    down = lateDown.get(s)!; const b = bridge(down - OPEN + 1, from, -9.4, 0.12); for (let k = OPEN; k < LEN; k++) path[k] = k < down ? Math.max(-9.8, b[k - OPEN]!) : -10
  } else {
    const b = bridge(rest, 0, gauss() * 1.1, 0.09); for (let k = OPEN; k < LEN; k++) path[k] = clamp(from * (1 - 0.6 * Math.sqrt((k - OPEN) / rest)) + thLate[s.t]![k - OPEN]! + b[k - OPEN]!, -9.7, 9.7)
  }
  const name = s.n, theme = T[s.t]![0], prevClose = s.px, day = s.v * (3.2 + r() * 2.1)
  // 竞价：开得越高、昨天板越高，成交越大
  const open = s.au, auAmt = s.v * (0.03 + Math.max(0, open) * 0.012 + s.y * 0.02) * (0.7 + r() * 0.7), auPrev = auAmt / clamp(0.55 + Math.max(0, open) * 0.22 + gauss() * 0.35, 0.3, 4)
  const start = open + (r() < 0.35 ? 3 + r() * 5 : gauss() * 1.4), auPts = Array.from({ length: 11 }, (_, j) => { const q = j < 5 ? start + (open - start) * (j / 9) + gauss() * 0.5 : open + (start - open) * ((10 - j) / 16) + (j < 10 ? gauss() * 0.22 : 0); return { time: `09:${15 + j}`, price: Math.round(prevClose * (1 + clamp(q, -10, 10) / 100) * 100) / 100, volume: Math.round(1000 * (j + 1) ** 1.5 * (0.6 + auAmt)) } })
  const ratio = auAmt / auPrev, bid = open > 9 ? auAmt * (1 + r() * 3) : Math.max(0, open) * auAmt * 0.12
  const auScore = Math.round(clamp(30 + open * 4.2 + (ratio - 1) * 11 + s.y * 6 + Math.min(12, bid * 5), 2, 99))
  const why = NEWS[theme]!.why, b = s.bars, n = b.c.length, grow = 2.1 + r()
  return {
    code: `A${String(101 + i)}`, name, t: s.t, theme, raw: s, boards: s.y ? s.y + 1 : 1, y: s.y, path, seals, down, day, open, auAmt, auPrev, auScore, auPts, prevClose, bid,
    reason: why[i % why.length]!, tag: why[(i + 1) % why.length]!, grow, flow: s.fl * grow, hot: s.hot,
    candles: Array.from({ length: 60 }, (_, j) => { const d = n - 60 + j; return { open: b.o[d]!, high: b.h[d]!, low: b.l[d]!, close: b.c[d]!, volume: b.v[d]!, time: DAY[d]! } }),
  }
}
export const STOCKS: Stock[] = flat.map(make)

// ---- 竞价挂在涨停上的：9:20 以前能撤，撤了的价格就掉回去 ----
export type Hang = { s: Stock; from: number; gone: number | null; amt: number } // 第几分钟挂上、第几分钟撤（null 是一直在）、挂了多少亿
export const HANG: Hang[] = (() => {
  const q = lcg(9150), lim = (s: Stock) => Math.round(s.prevClose * 110) / 100, real = STOCKS.filter((s) => s.open > 9)
  const fake = STOCKS.filter((s) => s.open <= 9).map((s) => ({ s, w: q() * 3 + Math.max(0, s.open) * 0.5 })).sort((a, b) => b.w - a.w).slice(0, 30).map((x) => x.s)
  const out: Hang[] = [...real.map((s, i) => ({ s, from: i === 2 ? 7 : 0, gone: null, amt: s.bid })), ...fake.map((s, i) => ({ s, from: 0, gone: i < 5 ? 1 : i < 9 ? 2 : i < 17 ? 3 : i < 23 ? 4 : 5, amt: s.auAmt * (0.8 + q() * 5) }))]
  for (const { s, from, gone } of out) s.auPts.forEach((p, j) => {
    const end = s.prevClose * (1 + s.open / 100), up = gone === null ? j >= from : j < gone
    if (up) p.price = gone === null && j === 10 ? Math.round(end * 100) / 100 : lim(s)
    else if (gone !== null) p.price = Math.round((end + (lim(s) - end) * 0.45 * 0.5 ** (j - gone)) * 100) / 100
    else p.price = Math.min(p.price, Math.round(s.prevClose * 108.5) / 100)
  })
  return out
})()
if (usedEv.length !== 50) throw Error('事件只数变了')
export const BY = new Map(STOCKS.flatMap((s) => [[s.code, s], [s.name, s]] as [string, Stock][]))
export const inTheme = THEMES.map((t) => STOCKS.filter((s) => s.t === t.i))

// ---- 某一分钟的样子 ----
export const at = (s: Stock, k: number) => s.path[k]!
export type Status = 'sealed' | 'resealed' | 'broken' | 'limitDown' | null
export const status = (s: Stock, k: number): Status => {
  if (s.down !== undefined && k >= s.down) return 'limitDown'
  const past = s.seals.filter((q) => q.at <= k); if (!past.length) return null
  return k < past.at(-1)!.to ? (past.length > 1 ? 'resealed' : 'sealed') : 'broken'
}
export const isUp = (s: Stock, k: number) => { const q = status(s, k); return q === 'sealed' || q === 'resealed' }
export const first = (s: Stock) => s.seals[0]?.at
export const last = (s: Stock, k: number) => s.seals.filter((q) => q.at <= k).at(-1)?.at
export const opens = (s: Stock, k: number) => s.seals.filter((q) => q.to <= k).length
/** 封单会变薄：有的越封越薄，要开板的在开板前十几分钟薄得最快。 */
const thin = (s: Stock, k: number) => {
  const q = s.seals.filter((x) => x.at <= k).at(-1)!, f = (s.raw.w * 97.3) % 1, fade = f > 0.74 ? 0.42 + (f - 0.74) * 1.5 : f * 0.2, run = (k - q.at) / Math.max(30, 240 - q.at)
  const near = q.to < LEN ? clamp(1 - (q.to - k) / 14, 0, 1) : 0; return (1 - fade * run ** 1.4) * (1 - near * 0.82)
}
/** 封单（元）：封得早、板高、没开过的大。 */
export const sealAmt = (s: Stock, k: number) => (isUp(s, k) ? thin(s, k) * (0.35 + s.boards * 0.38 + (240 - last(s, k)!) / 260) * Math.sqrt(s.day) * 0.42 / (1 + opens(s, k)) * (1 + 0.08 * Math.sin(k / 17 + s.raw.w * 9)) * 1e8 : 0)
// 成交：9:52 以前取看板的分钟数，之后接着编；今天和昨天的节奏不一样，所以预测会变
const TOT = 18650, late = (k: number, mid: number, am: number, pm: number) => (k <= 120 ? mid * ((k - OPEN) / 98) ** am : mid + (1 - mid) * ((k - 120) / 120) ** pm)
export const YTOTAL = 16800e8
export const total = (k: number) => (k <= OPEN ? S[2]!.t[k]! : S[2]!.t[OPEN]! + (TOT - S[2]!.t[OPEN]!) * late(k, 0.52, 0.93, 1.12)) * 1e8
export const totalY = (k: number) => (k <= OPEN ? S[2]!.u[k]! : S[2]!.u[OPEN]! + (YTOTAL / 1e8 - S[2]!.u[OPEN]!) * late(k, 0.55, 0.86, 1.03)) * 1e8
export const forecast = (k: number) => (total(k) / totalY(k)) * YTOTAL
const share = (k: number) => total(k) / 1e8 / TOT, afterOpen = (k: number) => (share(k) - share(OPEN)) / (1 - share(OPEN))
export const amount = (s: Stock, k: number) => (k <= OPEN ? (s.raw.v * share(k)) / share(OPEN) : s.raw.v + (s.day - s.raw.v) * afterOpen(k)) * 1e8
export const turnoverRate = (s: Stock, k: number) => (2 + s.raw.w * 6) * share(k)
export const speed = (s: Stock, k: number) => at(s, k) - at(s, Math.max(0, k - 5))
export const heat = (s: Stock, k: number) => clamp(s.hot + at(s, k) * 1.6 + (isUp(s, k) ? 16 : 0) + 7 * Math.sin(k / 23 + s.raw.w * 5), 1, 160)
export const flowOf = (s: Stock, k: number) => (k <= OPEN ? flow(s.raw, k) : s.raw.fl * (1 + (s.grow - 1) * afterOpen(k)) * (1 + 0.22 * Math.sin(OPEN * 0.45 + s.raw.j + (k - OPEN) / 19))) * 1e8
/** 看得出的板数：封住了才算今天的，没封住是 0；盘前只知道昨天的。 */
export const boardsAt = (s: Stock, k: number, pre = false) => (pre ? s.y : isUp(s, k) ? s.boards : 0)

export const thPath = THEMES.map((t) => { const a = inTheme[t.i]!, w = sum(a, (s) => s.raw.v); return Float64Array.from({ length: LEN }, (_, k) => sum(a, (s) => s.path[k]! * s.raw.v) / w) })
export const mkPath = Float64Array.from({ length: LEN }, (_, k) => sum(STOCKS, (s) => s.path[k]! * s.raw.v) / sum(STOCKS, (s) => s.raw.v))
/** 9:25 开在哪：盘前、盘后都用这一个，权重跟分时的一样。 */
export const thOpen = THEMES.map((t) => sum(inTheme[t.i]!, (s) => s.open * s.raw.v) / sum(inTheme[t.i]!, (s) => s.raw.v))
export const INDEX = idx.slice(0, 5).map(([name, a], i) => ({ name, open: a[0]!, path: mkPath.map((v, k) => (k <= OPEN ? a[k]! : a[OPEN]! + (v - mkPath[OPEN]!) * a[OPEN]! * 0.5 + 0.12 * Math.sin(((k - OPEN) / 21) * (1 + i * 0.13)))) }))
const wob = THEMES.map(() => bridge(LEN - OPEN, 0, 0, 0.5))
export const thFlow = THEMES.map((t) => Float64Array.from({ length: LEN }, (_, k) => sum(inTheme[t.i]!, (s) => flowOf(s, k)) + (k <= OPEN ? 0 : wob[t.i]![k - OPEN]!) * 1e8))
export const thUps = (t: number, k: number) => inTheme[t]!.filter((s) => isUp(s, k))
export const thTop = (t: number, k: number) => Math.max(0, ...thUps(t, k).map((s) => s.boards))

// ---- 全市场 ----
export const ALL = 5368 // 跟看板一样
const upShare = Float64Array.from({ length: LEN }, (_, k) => (k <= OPEN ? S[1]!.t[k]! : 58.1 + 5.6 * Math.sin((k - OPEN) / 60) - (k - OPEN) * 0.012) / 100)
export const breadth = (k: number) => { const flatN = Math.floor(210 - k * 0.24), up = Math.round(ALL * upShare[k]!); return { rising: up, falling: ALL - flatN - up, flat: flatN } }
/** 全市场主力净额：9:52 以前跟看板的「资金进出」一样，之后加上各题材的变化。 */
const named = (k: number) => sum(STOCKS, (s) => flowOf(s, k))
export const mainNet = (k: number) => (k <= OPEN ? (-14 + 53.2 * (k / 22) ** 0.8) * 1e8 : 39.2e8 + named(k) - named(OPEN))
export const ups = (k: number) => STOCKS.filter((s) => isUp(s, k))
export const broken = (k: number) => STOCKS.filter((s) => status(s, k) === 'broken')
export const downs = (k: number) => STOCKS.filter((s) => status(s, k) === 'limitDown')
/** 全市场跌停：点得出名字的，加上看板里只有数的那几家。 */
export const downN = (k: number) => downs(k).length + Math.round(fall[Math.min(k, OPEN)]!)
export const yest = STOCKS.filter((s) => s.y)
/** 十一档分布：两头就是涨停和跌停的只数，中间按远近分。 */
export const BINS = ['跌停', '−7', '−5', '−3', '−1', '平', '1', '3', '5', '7', '涨停']
export const dist = (k: number) => {
  const { rising, falling, flat: f } = breadth(k), u = ups(k).length, d = downN(k), sh = [0.46, 0.31, 0.145, 0.085]
  const p = sh.map((q) => Math.round((rising - u) * q)), n = sh.map((q) => Math.round((falling - d) * q))
  p[0]! += rising - u - sum(p, (x) => x); n[0]! += falling - d - sum(n, (x) => x)
  return [d, n[3]!, n[2]!, n[1]!, n[0]!, f, p[0]!, p[1]!, p[2]!, p[3]!, u]
}
const EDGE = [[-10, -10], [-9.9, -6], [-6, -4], [-4, -2], [-2, 0], [0, 0], [0, 2], [2, 4], [4, 6], [6, 9.9], [10, 10]] as const
/** 平均和中位涨跌都从上面这张分布里数出来，跟上涨家数对得上。 */
export const middle = (k: number) => {
  const a = dist(k); let left = ALL / 2, median = 0; for (let i = 0; i < 11; i++) { if (left <= a[i]!) { median = EDGE[i]![0] + (EDGE[i]![1] - EDGE[i]![0]) * (left / a[i]!); break } left -= a[i]! }
  return { median, mean: sum(a, (n, i) => (n * (EDGE[i]![0] + EDGE[i]![1])) / 2) / ALL }
}
export const score = (k: number) => { const u = ups(k).length, b = broken(k).length; return Math.round(clamp(upShare[k]! * 60 + (u / Math.max(1, u + b)) * 22 + Math.min(20, u * 0.28) - downN(k) * 1.4 + sum(yest, (s) => at(s, k)) / yest.length, 0, 100)) }

// ---- 往日：上涨家数、题材强弱取看板的 260 天日线；涨停只数是全市场的，按当天题材强弱另编 ----
const lim = (s: Stock, d: number) => { const c = s.raw.bars.c; return d > 0 && c[d]! / c[d - 1]! - 1 > 0.0985 }
export type Past = { d: number; day: string; ups: number; height: number; two: number; promote: number; next: number; score: number; up: number; stage: string; byTheme: number[] }
export const STAGES = [{ id: 'ice', name: '冰点' }, { id: 'warm', name: '回暖' }, { id: 'hot', name: '高潮' }, { id: 'cool', name: '退潮' }] as const
export const PAST: Past[] = (() => {
  const run = STOCKS.map(() => 0), out: Past[] = [], q = lcg(77123)
  for (let d = 1; d < DAYN; d++) {
    const was = [...run]; let n = 0, k = 0, nx = 0
    STOCKS.forEach((s, i) => { const l = lim(s, d); run[i] = l ? run[i]! + 1 : 0; if (was[i]) { n++; if (l) k++; nx += (s.raw.bars.c[d]! / s.raw.bars.c[d - 1]! - 1) * 100 } })
    const u = run.filter((x) => x).length, up = sum(STOCKS, (s) => (s.raw.bars.c[d]! > s.raw.bars.c[d - 1]! ? 1 : 0)) / STOCKS.length
    out.push({ d, day: DAY[d]!, ups: u, height: Math.max(...run), two: run.filter((x) => x > 1).length, promote: n ? k / n : 0, next: n ? nx / n : 0, up, stage: '', score: clamp(14 + up * 46 + u * 1.7 + Math.max(...run) * 3 + (n ? nx / n : 0) * 1.8, 2, 98), byTheme: THEMES.map((t) => Math.max(inTheme[t.i]!.filter((s) => run[STOCKS.indexOf(s)]).length, d === DAYN - 1 ? 0 : Math.round(Math.max(0, 0.9 + THD[t.i]![d]! * 1.7 + q() * 2.4 - 1)))) })
    const p = out.at(-1)!
    p.promote = clamp(0.12 + up * 0.5 + (q() - 0.5) * 0.24, 0.05, 0.7); p.next = (up - 0.42) * 9 + (q() - 0.5) * 2.4
    if (d < DAYN - 1) { p.ups = sum(p.byTheme, (v) => v); p.height = Math.round(clamp(2 + p.ups / 13 + q() * 1.6, 1, 8)); p.two = Math.round(p.ups * (0.12 + q() * 0.12)) }
    p.score = clamp(8 + up * 52 + p.ups * 0.42 + p.height * 3 + p.next * 1.4, 2, 98)
  }
  // 三天平滑以后，看高低和方向定阶段
  const sm = out.map((_, i) => { const a = out.slice(Math.max(0, i - 2), i + 1); return sum(a, (p) => p.score) / a.length })
  out.forEach((p, i) => { const v = sm[i]!, up = v >= sm[Math.max(0, i - 2)]!; p.score = Math.round(v); p.stage = v < 38 ? 'ice' : v > 60 ? 'hot' : up ? 'warm' : 'cool' })
  return out
})()

// ---- 相对大盘的强弱：轮动图和谁带谁都用它 ----
export const EX = EXD
export const TD = THD
/** 第 d 天：x 是近 10 天比大盘多涨多少，y 是这个数比 3 天前多了多少。小数的 d 取两天中间。 */
const thMean = sum(THEMES, (t) => thPath[t.i]![LEN - 1]!) / THEMES.length
/** 今天收盘时每个题材比平均多涨多少。 */
export const EXT = THEMES.map((t) => thPath[t.i]![LEN - 1]! - thMean)
export const DAYS2 = [...DAY, TODAY], LASTD = DAYN
const EX2 = EX.map((a, t) => [...a, EXT[t]!])
const RS = EX2.map((a) => { const o = new Float64Array(DAYN + 1); for (let d = 10; d <= DAYN; d++) o[d] = sum(a.slice(d - 9, d + 1), (v) => v); return o })
const RM = RS.map((a) => { const o = new Float64Array(DAYN + 1); for (let d = 14; d <= DAYN; d++) o[d] = (a[d]! + a[d - 1]!) / 2 - (a[d - 3]! + a[d - 4]!) / 2; return o })
export const rot = (t: number, d: number): [number, number] => { const i = Math.floor(d), f = d - i, j = Math.min(DAYN, i + 1); return [RS[t]![i]! * (1 - f) + RS[t]![j]! * f, RM[t]![i]! * (1 - f) + RM[t]![j]! * f] }

/** 第 d 天比平均多涨多少，LASTD 是今天。 */
export const exAt = (t: number, d: number) => EX2[t]![d]!
const FROM = 20
const usual = EX.map((a) => { const b = a.slice(FROM); return b.filter((v) => v > 0).length / b.length })
export type Pair = { a: number; b: number; lag: number; n: number; hit: number; rate: number; usual: number; z: number; t: number }
const cor = new Map<string, number>()
/** 不管涨多涨少，a 今天强不强跟 b 隔 lag 天强不强合不合拍：相关系数乘以根号天数。 */
export const link = (a: number, b: number, lag: number) => {
  const key = `${a}-${b}-${lag}`, had = cor.get(key); if (had !== undefined) return had
  let n = 0, sx = 0, sy = 0, xx = 0, yy = 0, xy = 0; for (let d = FROM; d + lag < DAYN; d++) { const x = EX[a]![d]!, y = EX[b]![d + lag]!; n++; sx += x; sy += y; xx += x * x; yy += y * y; xy += x * y }
  const v = ((xy / n - (sx * sy) / n / n) / Math.sqrt((xx / n - (sx / n) ** 2) * (yy / n - (sy / n) ** 2))) * Math.sqrt(n); cor.set(key, v); return v
}
/** 带头的 a 比大盘多涨 x 以上的那些天，隔 lag 天 b 比大盘强的有几成。 */
export const pair = (a: number, b: number, lag: number, x: number): Pair => {
  let n = 0, hit = 0; for (let d = FROM; d + lag < DAYN; d++) if (EX[a]![d]! >= x) { n++; if (EX[b]![d + lag]! > 0) hit++ }
  const u = usual[b]!, rate = n ? hit / n : 0; return { a, b, lag, n, hit, rate, usual: u, t: link(a, b, lag), z: n < 10 ? 0 : (rate - u) / Math.sqrt((u * (1 - u)) / n) }
}
/** 带头的 a 大涨以后，隔 lag 天 b 比大盘多涨多少，一次一个数。 */
export const after = (a: number, b: number, lag: number, x: number) => { const o: number[] = []; for (let d = FROM; d + lag < DAYN; d++) if (EX[a]![d]! >= x) o.push(EX[b]![d + lag]!); return o }
/** 一共看 16×15×4 格。全是碰巧时，几乎不会有一格超过 4；2.9 以上的只算像。 */
export const SURE = 4, MAYBE = 2.9
export const eventsOf = (a: number, x: number) => { const o: number[] = []; for (let d = FROM; d + 5 < DAYN; d++) if (EX[a]![d]! >= x) o.push(d); return o }

export const NOW_FLOW = (k: number) => THEMES.map((t) => ({ t: t.i, v: thFlow[t.i]![k]! })).sort((a, b) => b.v - a.v)
export const PREV = prev

/** 今天的一条，跟往日同一算法的格式，供盘后的汇总表接在最后。 */
export const TODAYP = (() => { const k = LEN - 1, u = ups(k); return { d: DAYN, day: TODAY, ups: u.length, height: Math.max(...u.map((s) => s.boards)), two: u.filter((s) => s.boards > 1).length, promote: u.filter((s) => s.boards > 1).length / yest.length, next: sum(yest, (s) => at(s, k)) / yest.length, score: score(k), up: breadth(k).rising / ALL, stage: score(k) > 60 ? 'hot' : score(k) < 38 ? 'ice' : 'warm', byTheme: THEMES.map((t) => thUps(t.i, k).length) } as Past })()

/** 昨天的家数，盘中和盘后都从这里取。 */
export const YDAY = (() => { const p = PAST.at(-1)!, rising = Math.round(ALL * p.up), flat = 195; return { rising, flat, falling: ALL - flat - rising } })()
