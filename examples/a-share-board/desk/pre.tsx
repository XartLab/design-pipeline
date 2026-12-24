// 盘前：昨晚外面怎样、今天看哪几个题材、竞价真不真、昨天涨停的今天开得怎样、公告好坏、今天几点有事。
import { useMemo, useState, type CSSProperties } from 'react'
import {
  Ban, Bell, CalendarClock, ChartLine, CircleDollarSign, FileText, FileWarning, Fuel, Gavel, Globe, HandCoins, Handshake, History, Landmark, Lock, Megaphone, Newspaper, Play, ScissorsLineDashed, ShieldAlert, ShieldCheck, Sparkles, Sun, TrendingUp, TriangleAlert, Cable, Coins, Cpu, type LucideIcon,
} from 'lucide-react'
import { AuctionBarCell, AuctionTierFilter, StreakBadge, auctionTierCounts, auctionTierOf } from '../src/cn/index.ts'
import { DistributionBars, ThemeHeatMatrix } from '../src/quant/index.ts'
import { MetricCard } from '../src/quotes/index.ts'
import { DataGrid } from '../src/blocks/index.ts'
import * as D from './data.ts'
import type { Stock } from './data.ts'
import { MATRIX_LABELS } from './labels.ts'
import { StockCloud, Candles, DayLine, NameCell, None, Num, Table, ThemeIcon, Tile, nameCol, pc, tone, useDesk, useOnly, type Col } from './parts.tsx'

const rnd = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v) }
const line = (seed: number, to: number, n = 40) => { let v = 0; const a = Array.from({ length: n }, (_, i) => (v += (rnd(seed * 97 + i) - 0.5) * Math.max(0.3, Math.abs(to)) * 0.5)); const e = a.at(-1)!; return a.map((x, i) => x + (to - e) * (i / (n - 1))) }

// ---- 外盘 ----
type World = { id: string; name: string; icon: LucideIcon; g: string; last: string; v: number; at: string }
const WORLD: World[] = ([
  ['纳指', ChartLine, '美股', '23,418', 0.84, '05:00'], ['标普 500', ChartLine, '美股', '6,902', 0.41, '05:00'], ['道指', ChartLine, '美股', '48,233', 0.12, '05:00'], ['费城半导体', Cpu, '美股', '7,184', 1.75, '05:00'], ['中概股', TrendingUp, '美股', '7,960', 1.32, '05:00'],
  ['A50 期货', Play, '期货', '15,204', 0.36, '09:15'], ['纳指期货', Play, '期货', '25,960', 0.18, '09:15'], ['恒科期货', Play, '期货', '5,812', 0.52, '09:15'],
  ['日经', Sun, '亚洲', '50,120', -0.4, '09:14'], ['韩国', Sun, '亚洲', '4,071', 0.66, '09:14'], ['恒生', Landmark, '亚洲', '25,902', 0.21, '昨收'],
  ['黄金', Coins, '商品', '4,310', -1.1, '09:14'], ['原油', Fuel, '商品', '62.4', 0.6, '09:14'], ['铜', Cable, '商品', '11,820', 1.1, '09:14'], ['美元', CircleDollarSign, '外汇', '98.7', 0.05, '09:14'], ['离岸人民币', CircleDollarSign, '外汇', '7.031', -0.08, '09:14'],
] as const).map(([name, icon, g, last, v, at]) => ({ id: name, name, icon, g, last, v, at }))
const worldCols: (import('../src/blocks/index.ts').GridColumn<World>)[] = [
  { id: 'n', type: 'custom', value: (r) => r.name, text: (r) => r.name, render: (r) => <span className="nm"><i><r.icon size={13} strokeWidth={1.6} /></i>{r.name}</span> },
  { id: 's', type: 'spark', value: (r) => line(r.name.length * 7 + r.last.length + r.v * 10, r.v) },
  { id: 'l', type: 'number', value: (r) => r.last, text: (r) => r.last },
  { id: 'v', type: 'change', value: (r) => r.v, heat: { domain: [-2, 2] } },
  { id: 't', type: 'text', value: (r) => r.at },
]
const worldLayout = [['n', '', 96], ['s', '走势', 62], ['l', '最新', 58], ['v', '涨跌', 58], ['t', '几点', 46]].map(([id, label, width]) => ({ id: id as string, label: label as string, width: width as number, visible: true, align: (id === 'n' || id === 's' ? 'start' : 'end') as 'start' | 'end' }))
const World = () => <div className="worldb"><DataGrid columns={worldCols} layout={worldLayout} rows={WORLD} rowId={(r) => r.id} label="外盘" density="compact" stretch ruled={false} interactive={false} collapseColumns={false} locale="zh-CN" /><div className="moodm">{MOOD.map(([n, v, u, note, d]) => <div key={n}><small>{n}</small><b>{v}<small>{u}</small></b><span>{note}<Num v={d}>{pc(d, 1)}</Num></span></div>)}</div></div>

// 昨晚美股哪类涨，对应 A 股哪个题材，今天开没开起来
const US: [string, LucideIcon, number, number][] = [['芯片', Cpu, 1.8, 5], ['数据中心散热', Sparkles, 3.1, 1], ['人形机器人', Megaphone, 2.4, 0], ['减肥药', HandCoins, 1.2, 2], ['空中出租车', Play, 1.6, 3], ['固态电池', TrendingUp, 0.9, 6], ['金矿', Coins, -2.6, 4], ['手机链', ChartLine, -0.8, 7], ['电网', Cable, 0.7, 14], ['券商', Landmark, 0.5, 11]]
function UsMap() {
  const { theme, setTheme } = useDesk()
  return (
    <div className="usmap">
      <div className="uh"><span>昨晚美股</span><span /><span>今天 A 股开盘</span></div>
      {US.map(([n, I, v, t]) => { const o = D.thOpen[t]!, same = v * o > 0; return (
        <button type="button" key={n} aria-pressed={theme === t} onClick={() => setTheme(theme === t ? null : t)}>
          <span className="nm"><i><I size={14} strokeWidth={1.6} /></i>{n}</span><Num v={v}>{pc(v, 1)}</Num>
          <svg width="26" height="12" data-same={same} aria-label={same ? '跟上了' : '没跟'}><path d="M1 6H24M19 2l5 4-5 4" /></svg>
          <span className="nm"><i><ThemeIcon t={t} size={14} /></i>{D.THEMES[t]!.name}</span><Num v={o}>{pc(o, 1)}</Num>
        </button>) })}
    </div>
  )
}
const MOOD: [string, number, string, string, number][] = [['恐慌指数', 15.8, '', '越低越稳', -4.2], ['美股贪婪', 64, '', '偏贪', 3], ['十年美债', 4.12, '%', '利率', -0.5], ['金油比', 69, '倍', '避险', -1.7], ['加密情绪', 58, '', '中性', 5], ['北向昨天', 42, '亿', '净买', 12]]
const Mood = () => <div className="mood">{MOOD.map(([n, v, u, note, d], i) => <MetricCard key={n} label={n} value={String(v)} unit={u} changePct={d} series={line(i + 40, d, 30)} sparkLabel={`${n}近 30 天`} trendTone="direction" note={note} />)}</div>

// ---- 今天看什么：图标、催化、竞价里钱去了多少、两只最强的日 K ----
const KIND: Record<string, LucideIcon> = { meet: Megaphone, order: FileText, policy: Landmark, abroad: Globe, price: Coins, result: ChartLine }
const auSum = (t: number) => D.sum(D.inTheme[t]!, (s) => s.auAmt)
const RANKED = D.THEMES.map((t) => ({ t: t.i, open: D.thOpen[t.i]!, amt: auSum(t.i), prev: D.sum(D.inTheme[t.i]!, (s) => s.auPrev), top: [...D.inTheme[t.i]!].sort((a, b) => b.auScore - a.auScore) })).sort((a, b) => b.open * Math.sqrt(b.amt) - a.open * Math.sqrt(a.amt))
function Look({ big }: { big: boolean }) {
  const { theme, setTheme, setStock } = useDesk(), mx = Math.max(...RANKED.map((r) => r.amt))
  return (
    <div className="look">
      {RANKED.slice(0, big ? 16 : 8).map((r) => { const q = D.NEWS[D.THEMES[r.t]!.name]!, K = KIND[q.kind]!, lim = D.inTheme[r.t]!.filter((s) => s.open > 9).length; return (
        <article key={r.t} data-on={theme === r.t || undefined} data-dim={(theme !== null && theme !== r.t) || undefined}>
          <button type="button" className="lh" onClick={() => setTheme(theme === r.t ? null : r.t)} aria-pressed={theme === r.t}><i data-tone={tone(r.open)}><ThemeIcon t={r.t} size={30} /></i><b>{D.THEMES[r.t]!.name}</b><Num v={r.open}>{pc(r.open, 1)}</Num></button>
          <p><K size={12} strokeWidth={1.6} /><span>{q.text}</span>{lim ? <b>涨停 {lim}</b> : null}</p>
          <div className="lbr"><div className="lb" title={`竞价 ${r.amt.toFixed(1)} 亿，昨天 ${r.prev.toFixed(1)} 亿`}><i style={{ width: `${(r.amt / mx) * 100}%` }} /><s style={{ left: `${Math.min(100, (r.prev / mx) * 100)}%` }} /></div>
          <em>{r.amt.toFixed(1)} 亿</em></div>
          <div className="lk">{r.top.slice(0, 2).map((s) => <button type="button" key={s.code} onClick={() => setStock(s)}><span>{s.name}<Num v={s.open}>{pc(s.open, 1)}</Num></span><Candles data={s.candles.slice(-30)} /></button>)}</div>
        </article>) })}
    </div>
  )
}
function AuctionMap() {
  const only = useOnly()
  const items = useMemo(() => only(D.STOCKS).map((s) => ({ s, size: [s.auAmt], val: [s.open, (s.auAmt / s.auPrev - 1) * 100] })), [only])
  return <StockCloud label="竞价云图" items={items} sizeBy={['竞价成交']} colorBy={[{ name: '高开' }, { name: '比昨天多', step: 180, digits: 0 }]} />
}
const lastDays = D.PAST.slice(-16)
export const themeRows = (days: D.Past[], today?: number[]) => {
  const all = [...days.map((p) => p.byTheme), ...(today ? [today] : [])]
  return D.THEMES.map((t) => ({ id: `t${t.i}`, name: t.name, cells: all.map((c) => ({ count: c[t.i]!, rank: c.filter((v) => v > c[t.i]!).length + 1 })) })).sort((a, b) => D.sum(b.cells, (c, i) => c.count * (i + 1)) - D.sum(a.cells, (c, i) => c.count * (i + 1)))
}
function YesterdayThemes() {
  const { setTheme } = useDesk(), rows = useMemo(() => themeRows(lastDays), [])
  return <ThemeHeatMatrix dates={lastDays.map((p) => p.day)} rows={rows} labels={MATRIX_LABELS} onSelect={(r) => setTheme(Number(r.id.slice(1)))} />
}

// ---- 竞价 ----
const TIERS = [{ key: 's', label: '很强', min: 80 }, { key: 'a', label: '强', min: 65 }, { key: 'b', label: '还行', min: 48 }, { key: 'c', label: '一般', min: 30 }, { key: 'd', label: '弱', min: 0 }]
type AR = { s: Stock }
const AMAX = Math.max(...D.STOCKS.map((s) => Math.max(s.auAmt, s.auPrev))) * 0.75e8
const aCols: Col<AR>[] = [
  { id: 'name', label: '名称', w: 126, type: 'custom', value: (r) => r.s.name, text: (r) => r.s.name, sort: (r) => r.s.name, render: (r) => <span className="nm"><i title={r.s.theme}><ThemeIcon t={r.s.t} size={13} /></i>{r.s.name}{r.s.y ? <StreakBadge streak={r.s.y} /> : null}</span> },
  { id: 'step', label: '竞价', w: 56, type: 'auctionStep', value: (r) => ({ points: r.s.auPts, prevClose: r.s.prevClose }) },
  { id: 'open', label: '高开', w: 52, type: 'change', value: (r) => r.s.open, format: { digits: 1 }, heat: { domain: [-10, 10] } },
  { id: 'amt', label: '成交/昨天', w: 98, type: 'custom', value: (r) => r.s.auAmt, text: (r) => r.s.auAmt.toFixed(2), sort: (r) => r.s.auAmt, render: (r) => <AuctionBarCell amount={r.s.auAmt * 1e8} previous={r.s.auPrev * 1e8} max={AMAX} time="09:25" /> },
  { id: 'bid', label: '没买到', w: 54, type: 'number', end: true, value: (r) => r.s.bid, text: (r) => (r.s.bid > 0.05 ? `${r.s.bid.toFixed(1)} 亿` : '—'), sort: (r) => r.s.bid },
  { id: 'score', label: '强度', w: 54, type: 'bar', value: (r) => r.s.auScore, format: { barMax: 100, digits: 0 } },
]
function Auction() {
  const [tier, setTier] = useState<string[]>([]), { theme } = useDesk()
  const base = D.STOCKS.filter((s) => theme === null || s.t === theme), { counts } = auctionTierCounts(base, TIERS, (s) => auctionTierOf(s.auScore, TIERS))
  const rows = useMemo(() => D.STOCKS.filter((s) => !tier.length || tier.includes(auctionTierOf(s.auScore, TIERS)!)).map((s) => ({ s })), [tier])
  return <div className="stackf"><div className="bar"><AuctionTierFilter tiers={TIERS} counts={counts} value={tier} onValueChange={setTier} /></div><Table cols={aCols} rows={rows} label="竞价强度" sort={{ id: 'score', desc: true } as never} /></div>
}
/** 9:20 以前能撤单，挂在涨停的不算数；之后还在的才是真的。 */
const limAt = Array.from({ length: 11 }, (_, j) => D.STOCKS.filter((s) => s.auPts[j]!.price / s.prevClose > 1.09).length + (j < 5 ? Math.round((5 - j) * 4.2) + 3 : 0))
function Left() {
  const mx = Math.max(...limAt), { setStock } = useDesk(), only = useOnly(), real = D.STOCKS.filter((s) => s.auPts[10]!.price / s.prevClose > 1.09).sort((a, b) => b.bid - a.bid)
  const bins = [[-99, -7], [-7, -5], [-5, -3], [-3, -1], [-1, 0], [0, 1], [1, 3], [3, 5], [5, 7], [7, 9.5], [9.5, 99]] as const, mean = D.sum(D.STOCKS, (s) => s.open) / D.STOCKS.length
  const cdf = (x: number) => 1 / (1 + Math.exp(-(x - mean * 0.5) / 0.92))
  return (
    <div className="left2">
      <div className="limbars">{limAt.map((n, j) => <div key={j} data-real={j >= 5 || undefined}><b>{n}</b><i style={{ height: `${(n / mx) * 74}%` }} /><span>{`9:${15 + j}`}</span></div>)}<em><Lock size={12} />9:20 起撤不了</em></div>
      <div className="realr">{only(real).map((s) => <button type="button" key={s.code} onClick={() => setStock(s)}><NameCell s={s} /><small>{s.bid.toFixed(1)} 亿排队</small></button>)}</div>
      <DistributionBars bins={bins.map(([a, b], i) => ({ key: String(i), label: D.BINS[i]!, count: Math.round(D.ALL * (cdf(Math.min(b, 10.5)) - cdf(Math.max(a, -10.5)))) + (i === 10 ? real.length : 0), tone: i < 5 ? 'down' : i === 5 ? 'muted' : 'up' }))} label="开盘涨跌分布" />
    </div>
  )
}

// ---- 昨天涨停的今天开得怎样 ----
function YLadder() {
  const { setStock, stock } = useDesk(), only = useOnly(), yest = only(D.yest), lv = [...new Set(yest.map((s) => s.y))].sort((a, b) => b - a)
  const bg = (v: number) => ({ '--m': `${Math.round(Math.min(1, Math.abs(v) / 9) * 78 + 14)}%` }) as CSSProperties
  if (!yest.length) return <None />
  return <div className="ylad">{lv.map((l) => { const a = yest.filter((s) => s.y === l).sort((x, y) => y.open - x.open); return <div key={l}><u>{l}<small>板</small></u><div>{a.map((s) => <button type="button" key={s.code} data-tone={tone(s.open)} style={bg(s.open)} aria-pressed={s === stock} onClick={() => setStock(s)}><ThemeIcon t={s.t} size={15} /><span>{s.name}</span><b>{pc(s.open, 1)}</b></button>)}</div></div> })}</div>
}
const yCols: Col<AR>[] = [
  { id: 'name', label: '名称', w: 104, type: 'custom', value: (r) => r.s.name, text: (r) => r.s.name, sort: (r) => r.s.name, render: (r) => <NameCell s={r.s} badge={false} /> },
  { id: 'y', label: '昨天', w: 54, type: 'streak', value: (r) => r.s.y },
  { id: 'k', label: '近 24 天', w: 84, type: 'spark', value: (r) => r.s.candles.slice(-24).map((c) => c.close) },
  { id: 'open', label: '高开', w: 62, type: 'change', value: (r) => r.s.open, format: { digits: 1 }, heat: { domain: [-10, 10] } },
  { id: 'ratio', label: '量比', w: 50, type: 'number', value: (r) => r.s.auAmt / r.s.auPrev, format: { digits: 1 } },
  { id: 'why', label: '原因', w: 78, type: 'text', value: (r) => r.s.reason },
]

// ---- 公告、提醒、快讯 ----
const CATS: { id: string; name: string; icon: LucideIcon; good: -1 | 0 | 1; say: string[] }[] = [
  { id: 'order', name: '大单', icon: Handshake, good: 1, say: ['中标 6.2 亿', '签 3 年供货', '海外大单'] }, { id: 'buy', name: '回购增持', icon: HandCoins, good: 1, say: ['回购 2 亿', '股东增持 1%'] },
  { id: 'pass', name: '获批', icon: ShieldCheck, good: 1, say: ['新药获批', '拿到试飞证'] }, { id: 'profit', name: '预增', icon: TrendingUp, good: 1, say: ['预增 120%', '预增 65%'] },
  { id: 'back', name: '复牌', icon: Play, good: 0, say: ['重组后复牌'] }, { id: 'sell', name: '减持', icon: ScissorsLineDashed, good: -1, say: ['减持不超 3%', '减持不超 1%', '清仓减持'] },
  { id: 'odd', name: '异常波动', icon: TriangleAlert, good: -1, say: ['三天涨 24%', '五天涨 41%'] }, { id: 'ask', name: '监管', icon: ShieldAlert, good: -1, say: ['收到关注函'] }, { id: 'stop', name: '停牌', icon: Ban, good: 0, say: ['筹划重组'] }, { id: 'bad', name: '预亏', icon: FileWarning, good: -1, say: ['预亏 3 亿'] },
]
const NOTICE = [...D.yest, ...D.STOCKS.filter((_, i) => i % 6 === 2)].slice(0, 34).map((s, i) => { const c = s.y >= 3 ? CATS[6]! : CATS[Math.floor(rnd(i + 3) * CATS.length)]!, m = Math.round(1080 + rnd(i + 90) * 870) % 1440; return { id: i, s, c, say: c.say[i % c.say.length]!, m, ord: m < 600 ? m + 1440 : m } }).sort((a, b) => b.ord - a.ord)
function Notices() {
  const [cat, setCat] = useState<string | null>(null), { setStock, stock, theme } = useDesk()
  return (
    <div className="stackf"><div className="cats">{CATS.map((c) => { const n = NOTICE.filter((q) => q.c === c && (theme === null || q.s.t === theme)).length; return <button type="button" key={c.id} aria-pressed={cat === c.id} data-good={c.good} title={c.name} onClick={() => setCat(cat === c.id ? null : c.id)}><c.icon size={16} strokeWidth={1.5} /><b>{n}</b><span>{c.name}</span></button> })}</div>
      <ul className="feed">{NOTICE.filter((n) => (!cat || n.c.id === cat) && (theme === null || n.s.t === theme)).map((n) => <li key={n.id}><button type="button" aria-pressed={n.s === stock} onClick={() => setStock(n.s)}><i data-good={n.c.good}><n.c.icon size={14} strokeWidth={1.6} /></i><NameCell s={n.s} badge={false} /><span className="say">{n.say}</span><Num v={n.s.open}>{pc(n.s.open, 1)}</Num><time>{`${String(Math.floor(n.m / 60)).padStart(2, '0')}:${String(n.m % 60).padStart(2, '0')}`}</time></button></li>)}</ul></div>
  )
}
function Flash() {
  const { theme, setTheme } = useDesk()
  return <ul className="feed news">{D.THEMES.filter((t) => theme === null || t.i === theme).map((t) => ({ t: t.i, q: D.NEWS[t.name]! })).sort((a, b) => (a.q.time < b.q.time ? 1 : -1)).map(({ t, q }) => { const K = KIND[q.kind]!; return <li key={t}><button type="button" onClick={() => setTheme(theme === t ? null : t)}><i><K size={14} strokeWidth={1.6} /></i><span className="nm"><i><ThemeIcon t={t} size={13} /></i>{D.THEMES[t]!.name}</span><span className="say">{q.text}</span><small>{q.source}</small><time>{q.time}</time></button></li> })}</ul>
}

// ---- 今天几点有事 ----
type Do = { m: number; icon: LucideIcon; t: number | null; say: string; hot?: 1 }
export const PLAN: Do[] = [{ m: 570, icon: Play, t: null, say: '开盘' }, { m: 580, icon: Handshake, t: 13, say: '新股申购' }, { m: 600, icon: Megaphone, t: 0, say: '机器人大会', hot: 1 }, { m: 630, icon: FileText, t: 1, say: '液冷招标开标', hot: 1 }, { m: 660, icon: Landmark, t: 10, say: '央行操作' }, { m: 780, icon: Play, t: null, say: '下午开盘' }, { m: 810, icon: Globe, t: 2, say: '新药数据公布', hot: 1 }, { m: 840, icon: Landmark, t: 3, say: '低空细则发布', hot: 1 }, { m: 897, icon: Gavel, t: null, say: '收盘竞价' }, { m: 930, icon: History, t: 11, say: '期指持仓公布' }]
export function DayPlan({ plan = PLAN }: { plan?: Do[] }) {
  const { theme, setTheme } = useDesk()
  return <ol className="plan">{plan.map((p) => <li key={p.m + p.say} data-hot={p.hot} data-dim={(theme !== null && p.t !== theme) || undefined}><time>{`${Math.floor(p.m / 60)}:${String(p.m % 60).padStart(2, '0')}`}</time><i>{p.t === null ? <p.icon size={16} strokeWidth={1.6} /> : <ThemeIcon t={p.t} size={16} />}</i><button type="button" disabled={p.t === null} onClick={() => setTheme(theme === p.t ? null : p.t)}>{p.say}</button></li>)}</ol>
}
const WEEK: [string, [LucideIcon, string, number][]][] = [['四 24', [[Megaphone, '大会', 2], [ScissorsLineDashed, '解禁 3 家', 18], [Handshake, '新股', 1]]], ['五 25', [[ScissorsLineDashed, '解禁 5 家', 64], [HandCoins, '分红', 4], [ChartLine, '公布数据', 1]]], ['一 28', [[ScissorsLineDashed, '解禁 9 家', 142], [Handshake, '新股', 2]]], ['二 29', [[ChartLine, '业绩预告', 6], [ScissorsLineDashed, '解禁 2 家', 7]]], ['三 30', [[Landmark, 'PMI', 1], [HandCoins, '分红', 3]]]]
const Week = () => { const most = Math.max(...WEEK.flatMap(([, a]) => a.map(([I, , v]) => (I === ScissorsLineDashed ? v : 0)))); return <div className="week">{WEEK.map(([d, a]) => { const out = a.find(([I]) => I === ScissorsLineDashed); return <div key={d}><b>{d}</b><ul>{a.filter((q) => q !== out).map(([I, n]) => <li key={n}><I size={15} strokeWidth={1.5} />{n}</li>)}</ul><div className="un">{out ? <><b>{out[2]} 亿</b><i style={{ flexGrow: out[2] / most }} data-most={out[2] === most || undefined} /></> : null}</div><span>{out ? <><ScissorsLineDashed size={13} strokeWidth={1.5} />{out[1]}</> : '没有解禁'}</span></div> })}</div> }

export function PreDesk({ big, onBig }: { big: string | null; onBig: (a: string | null) => void }) {
  const only = useOnly(), { theme } = useDesk(), yest = only(D.yest), note = NOTICE.filter((n) => theme === null || n.s.t === theme), good = note.filter((n) => n.c.good > 0).length, bad = note.filter((n) => n.c.good < 0).length
  const upN = WORLD.filter((w) => w.v > 0).length, yUp = yest.filter((s) => s.open > 0).length, p = { big, onBig }, lead = RANKED[0]!
  return (
    <div className="desk pre">
      <Tile {...p} area="look" icon={Sparkles} tabs={[
        { id: 'l', name: '今天看什么', answer: <><ThemeIcon t={lead.t} />{D.THEMES[lead.t]!.name}开得最强</>, body: (b) => <Look big={b} /> },
        { id: 'm', name: '竞价云图', answer: `竞价成交 ${D.sum(only(D.STOCKS), (s) => s.auAmt).toFixed(0)} 亿`, body: () => <AuctionMap /> },
        { id: 'y', name: '前几天的题材', answer: '数字是涨停只数', body: () => <YesterdayThemes /> }]} />
      <Tile {...p} area="auct" icon={Gavel} tabs={[
        { id: 'a', name: '竞价强度', answer: `${only(D.STOCKS).filter((s) => s.auScore >= 80).length} 只很强`, body: () => <Auction /> },
        { id: 'l', name: '涨停还剩几只', answer: `全市场 ${limAt[0]} 只剩 ${limAt[10]} 只`, body: () => <Left /> }]} />
      <Tile {...p} area="world" icon={Globe} tabs={[
        { id: 'w', name: '外盘', answer: `${upN} 涨 ${WORLD.length - upN} 跌`, body: () => <World /> },
        { id: 'u', name: '美股带谁', answer: '箭头亮了是跟上了', body: () => <UsMap /> },
        { id: 'm', name: '情绪', body: () => <Mood /> }]} />
      <Tile {...p} area="note" icon={Bell} tabs={[
        { id: 'n', name: '公告提醒', answer: `${good} 好 ${bad} 坏`, body: () => <Notices /> },
        { id: 'f', name: '快讯', answer: <Newspaper size={13} />, body: () => <Flash /> }]} />
      <Tile {...p} area="yest" icon={History} tabs={[
        { id: 'l', name: '昨天涨停的', answer: `${yUp}/${yest.length} 高开`, body: () => <YLadder /> },
        { id: 't', name: '列表', answer: yest.length ? `平均高开 ${pc(D.sum(yest, (s) => s.open) / yest.length, 1)}` : '', body: () => <Table cols={yCols} rows={D.yest.map((s) => ({ s }))} label="昨天涨停今天开盘" sort={{ id: 'y', desc: true } as never} /> }]} />
      <Tile {...p} area="plan" icon={CalendarClock} tabs={[
        { id: 'd', name: '今天几点', answer: `${PLAN.filter((q) => q.hot).length} 件要盯`, body: () => <DayPlan /> },
        { id: 'w', name: '这周', answer: '解禁最多在周一', body: () => <Week /> }]} />
    </div>
  )
}
void DayLine; void nameCol
