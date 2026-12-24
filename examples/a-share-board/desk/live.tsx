// 盘中：钱在往哪走、哪个题材在涨停、梯队断没断、几点封的、谁刚动、哪些在亏钱、量够不够。
import { useMemo, useState } from 'react'
import { Activity, ArrowLeftRight, ChartColumn, Flame, Layers, Timer, TrendingDown, TriangleAlert, Trophy } from 'lucide-react'
import { DataGrid, ReasonGroupList, type GridColumn } from '../src/blocks/index.ts'
import { FlowRace, IntradaySeries, LimitUpSealChart, LimitUpTimeline, LimitUpWaterfall, MarketPulse, MoveFeed, SentimentGauge, ThemeCards, TurnoverForecast, type MoveItem } from '../src/cn/index.ts'
import { HorizonChart, LimitLadder, MarketHeatmap } from '../src/quant/index.ts'
import * as D from './data.ts'
import type { Stock } from './data.ts'
import { HEAT_LABELS, LADDER_LABELS, REASON_LABELS, VIEW_LABELS } from './labels.ts'
import { DayLine, Fit, NameCell, None, Num, Table, ThemeIcon, Tile, pc, useDesk, useOnly, yi, type Col } from './parts.tsx'

const clk = (k: number | undefined) => (k === undefined ? undefined : D.clock(k))
const every = (k: number, step: number) => { const a: number[] = []; for (let i = 0; i <= k; i += step) a.push(i); if (a.at(-1) !== k) a.push(k); return a }

export function PulseStrip({ k }: { k: number }) {
  const u = D.ups(k), b = D.broken(k), d = D.dist(k), q = D.breadth(k), yv = D.yest.map((s) => D.at(s, k)), s0 = Math.max(0, k - 30), mid = D.middle(k)
  return (
    <div className="strip live">
      <MarketPulse
        counts={{ ...q, limitUp: u.length, limitDown: D.downN(k) }}
        previous={{ ...D.YDAY, limitUp: Math.round(19 * Math.min(1, (k + 30) / 130)), limitDown: 5 }}
        readings={{ nonStLimitUp: u.length, broken: b.length, highestBoard: Math.max(0, ...u.map((s) => s.boards)), limitUpAmount: D.sum(u, (s) => D.amount(s, k)), sealEstimate: D.sum(u, (s) => D.sealAmt(s, k)), yesterdayLimitUp: D.yest.length, yesterdayLimitDown: 5, yesterdayBroken: 8, turnover: D.total(k), turnoverForecast: k > 5 ? D.forecast(k) : null, mainNetInflow: D.mainNet(k), avgChange: mid.mean, medianChange: mid.median }}
        basis={` · 昨天涨停的今天平均 ${pc(D.sum(yv, (v) => v) / yv.length, 1)}`}
        distribution={{ bins: d.map((count, i) => ({ key: D.BINS[i]!, label: D.BINS[i]!, count, tone: i < 5 ? 'down' : i === 5 ? 'muted' : 'up' })) }} distHeight="fill"
      />
      <SentimentGauge framed={false} score={D.score(k)} history={every(k, 12).map((i) => ({ label: D.clock(i), score: D.score(i) }))} readouts={[{ id: 'a', label: '封住', value: `${Math.round((u.length / Math.max(1, u.length + b.length)) * 100)}%`, tone: 'up' }, { id: 'b', label: '30 分钟变化', value: String(D.score(k) - D.score(s0)), tone: D.score(k) >= D.score(s0) ? 'up' : 'down' }]} />
    </div>
  )
}

function Race({ k, big, h }: { k: number; big: boolean; h: number }) {
  const { theme } = useDesk(), idx = every(k, 3)
  const rank = D.NOW_FLOW(k), pick = big ? rank : [...rank.slice(0, 5), ...rank.slice(-4)], show = theme === null || pick.some((r) => r.t === theme) ? pick : [...pick, rank.find((r) => r.t === theme)!]
  return <FlowRace series={show.map((r) => ({ key: String(r.t), name: D.THEMES[r.t]!.name, points: idx.map((i) => ({ time: D.CLOCKS[i]!, value: D.thFlow[r.t]![i]! })) }))} limit={show.length} height={h - 26} />
}
/** 每个题材一条：颜色越深，比大盘越强。看颜色从哪条挪到哪条。 */
function Waves({ k, big }: { k: number; big: boolean }) {
  const rows = useMemo(() => { const n = Math.floor(k / 3) + 1; return D.THEMES.map((t) => ({ key: String(t.i), label: t.name, values: Array.from({ length: n }, (_, i) => D.thPath[t.i]![i * 3]! - D.mkPath[i * 3]!) })).sort((a, b) => b.values.at(-1)! - a.values.at(-1)!) }, [k])
  return <HorizonChart rows={rows} label="每个题材比大盘强多少" formatValue={(v) => pc(v, 1)} formatX={(i) => D.clock(Math.min(240, i * 3))} bands={3} scale="shared" rowHeight={big ? 34 : 13} tooltipMode="nearest" tableXHead="时间" actionLabels={VIEW_LABELS} tableLabel="每个题材比大盘强多少" />
}
type Rk = { t: number; rank: number; mv: number; st: number; ser: number[]; ups: number; chg: number; flow: number }
const rkCols: GridColumn<Rk>[] = [
  { id: 'rank', type: 'custom', value: (r) => r.rank, text: (r) => String(r.rank), sort: (r) => r.rank, render: (r) => <span className="rk"><b>{r.rank}</b><small data-tone={r.mv > 0 ? 'up' : r.mv < 0 ? 'down' : 'flat'}>{r.mv ? `${r.mv > 0 ? '▲' : '▼'}${Math.abs(r.mv)}` : ''}</small></span> },
  { id: 'name', type: 'custom', value: (r) => D.THEMES[r.t]!.name, text: (r) => D.THEMES[r.t]!.name, render: (r) => <span className="nm"><i><ThemeIcon t={r.t} size={13} /></i>{D.THEMES[r.t]!.name}</span> },
  { id: 'ser', type: 'spark', value: (r) => r.ser }, { id: 'chg', type: 'change', value: (r) => r.chg, format: { digits: 1 }, heat: { domain: [-8, 8] } }, { id: 'ups', type: 'number', value: (r) => r.ups, format: { digits: 0 } }, { id: 'flow', type: 'bar', value: (r) => r.flow / 1e8, format: { digits: 0 } },
]
const rkLay = ([['rank', '名次', 44], ['name', '题材', 80], ['ser', '两小时', 48], ['chg', '涨跌', 50], ['ups', '涨停', 34], ['flow', '主力', 72]] as const).map(([id, label, width]) => ({ id, label, width, visible: true, align: (['chg', 'ups'].includes(id) ? 'end' : 'start') as 'start' | 'end' }))
function Rank({ k }: { k: number }) {
  const { theme, setTheme } = useDesk()
  const rows = useMemo(() => { const st = (t: number, i: number) => D.thPath[t]![i]! * 8 + D.thUps(t, i).length * 4 + D.thFlow[t]![i]! / 1e9 + 20, ord = (i: number) => D.THEMES.map((t) => t.i).sort((a, b) => st(b, i) - st(a, i)), now = ord(k), was = ord(Math.max(0, k - 20)); return now.map((t, i): Rk => ({ t, rank: i + 1, mv: was.indexOf(t) - i, st: st(t, k), ser: Array.from({ length: 25 }, (_, j) => D.thPath[t]![Math.max(0, k - (24 - j) * 5)]!), ups: D.thUps(t, k).length, chg: D.thPath[t]![k]!, flow: D.thFlow[t]![k]! })) }, [k])
  return <DataGrid columns={rkCols} layout={rkLay} rows={rows} rowId={(r) => String(r.t)} label="板块榜" density="compact" stretch ruled={false} collapseColumns={false} locale="zh-CN" onOpen={(r) => setTheme(theme === r.t ? null : r.t)} isOpened={(r) => r.t === theme} />
}

function Themes({ k }: { k: number }) {
  const { theme, setTheme, setStock } = useDesk()
  const list = useMemo(() => D.THEMES.map((t) => ({ t: t.i, u: [...D.thUps(t.i, k)].sort((a, b) => b.boards - a.boards || D.first(a)! - D.first(b)!) })).filter((q) => q.u.length && (theme === null || q.t === theme)).sort((a, b) => b.u.length - a.u.length || b.u[0]!.boards - a.u[0]!.boards), [k, theme])
  if (!list.length) return <None />
  return <ThemeCards themes={list.map(({ t, u }) => { const n = D.THEMES[t]!.name, q = D.NEWS[n]!; return { key: String(t), name: n, limitUpCount: u.length, firstBoardCount: u.filter((s) => s.boards === 1).length, brokenCount: D.inTheme[t]!.filter((s) => D.status(s, k) === 'broken').length, highestBoard: u[0]!.boards, amount: D.sum(u, (s) => D.amount(s, k)), catalyst: { text: q.text, source: q.source, time: q.time }, members: u.map((s) => ({ code: s.code, name: s.name, time: clk(D.first(s)), lastSeal: clk(D.last(s, k)), openCount: D.opens(s, k), sealAmount: D.sealAmt(s, k), streak: s.boards, reason: s.reason, spark: every(k, 6).map((i) => s.path[i]!) })) } })} selectedKey={theme === null ? null : String(theme)} onSelect={(key) => setTheme(theme === Number(key) ? null : Number(key))} onSelectMember={(m) => setStock(D.BY.get(m.code)!)} />
}
function Cloud({ k }: { k: number }) {
  const { stock, setStock, theme } = useDesk()
  const items = useMemo(() => D.STOCKS.filter((s) => theme === null || s.t === theme).map((s) => ({ symbol: s.name, name: s.name, group: s.theme, price: s.prevClose * (1 + s.path[k]! / 100), size: { amt: D.amount(s, k) + 1, flow: Math.abs(D.flowOf(s, k)) + 1 }, value: { day: s.path[k]!, sp: D.speed(s, k) } })), [k, theme])
  return <MarketHeatmap items={items} sizeBy={[{ key: 'amt', label: '成交', format: (v) => yi(v) }, { key: 'flow', label: '主力净额', format: (v) => yi(v) }]} colorBy={[{ key: 'day', label: '涨跌', unit: '%', step: 3, digits: 1 }, { key: 'sp', label: '5 分钟', unit: '%', step: 0.5, digits: 1 }]} labels={HEAT_LABELS} toolbar="segments" selected={stock.name} onSelect={(c) => setStock(D.BY.get(c)!)} />
}
type R = { s: Stock; k: number }
const rowsOf = (a: Stock[], k: number): R[] => a.map((s) => ({ s, k }))
const cName: Col<R> = { id: 'name', label: '名称', w: 132, type: 'custom', value: (r) => r.s.name, text: (r) => r.s.name, sort: (r) => r.s.name, render: (r) => <NameCell s={r.s} badge={D.isUp(r.s, r.k)} /> }
const cLine: Col<R> = { id: 'line', label: '今天', w: 80, type: 'custom', value: (r) => r.s.path[r.k], text: () => '', render: (r) => <DayLine s={r.s} k={r.k} /> }
const cChg: Col<R> = { id: 'chg', label: '涨跌', w: 62, type: 'change', value: (r) => r.s.path[r.k], format: { digits: 1 }, heat: { domain: [-10, 10] } }
const cSpeed: Col<R> = { id: 'sp', label: '5 分钟', w: 62, type: 'change', value: (r) => D.speed(r.s, r.k), format: { digits: 1 }, heat: { domain: [-2.5, 2.5] } }
const cAmt: Col<R> = { id: 'amt', label: '成交', w: 64, type: 'cnAmount', value: (r) => D.amount(r.s, r.k) }
const cFlow: Col<R> = { id: 'flow', label: '主力', w: 84, type: 'bar', value: (r) => D.flowOf(r.s, r.k) / 1e8, format: { digits: 1 } }
const cHeat: Col<R> = { id: 'heat', label: '热度', w: 74, type: 'bar', value: (r) => D.heat(r.s, r.k), sort: (r) => D.heat(r.s, r.k), format: { barMax: 160, digits: 0 } }
const cWhy: Col<R> = { id: 'why', label: '原因', w: 66, type: 'text', value: (r) => r.s.reason }
const cFirst: Col<R> = { id: 'first', label: '首封', w: 50, type: 'text', end: true, value: (r) => clk(D.first(r.s)), sort: (r) => D.first(r.s) }
const cOpens: Col<R> = { id: 'opens', label: '开板', w: 44, type: 'number', value: (r) => D.opens(r.s, r.k) }
const cFall: Col<R> = { id: 'fall', label: '比板价低', w: 78, type: 'change', value: (r) => r.s.path[r.k]! - 10, format: { digits: 1 }, heat: { domain: [-8, 8] } }
const cStatus: Col<R> = { id: 'st', label: '状态', w: 58, type: 'limitStatus', value: (r) => D.status(r.s, r.k) }
const cStreak: Col<R> = { id: 'y', label: '昨天', w: 62, type: 'streak', value: (r) => r.s.y }
const cSeal: Col<R> = { id: 'seal', label: '封单', w: 66, type: 'cnAmount', value: (r) => D.sealAmt(r.s, r.k) || null }
const cRate: Col<R> = { id: 'rate', label: '换手', w: 52, type: 'number', value: (r) => D.turnoverRate(r.s, r.k), format: { digits: 1 } }
const cHead: Col<R> = { ...cName, id: 'name' }
export const HOT = [cHead, cHeat, cLine, cChg, cSpeed, cAmt, cFlow, cWhy], BROKE = [cHead, cLine, cFall, cFirst, cOpens, cFlow, cWhy], DOWN = [cHead, cLine, cChg, cFlow, cAmt], YES = [cHead, cStreak, cStatus, cLine, cChg, cAmt], FAST = [cHead, cSpeed, cLine, cChg, cFlow]
export const FULL = [cHead, cStatus, cChg, cLine, cFirst, cOpens, cSeal, cAmt, cRate, cFlow, cHeat, cWhy]

export const ladderOf = (k: number, theme: number | null) => {
  const mine = (s: Stock) => theme === null || s.t === theme, u = D.ups(k).filter(mine), all = D.STOCKS.filter(mine), yest = D.yest.filter(mine), top = Math.max(1, ...all.map((s) => (s.y ? s.boards : 1))), out = []
  for (let b = top; b >= 1; b--) {
    const seal = all.filter((s) => s.boards === b && D.isUp(s, k)), miss = all.filter((s) => s.boards === b && !D.isUp(s, k) && (b > 1 || D.status(s, k) === 'broken')), cand = yest.filter((s) => s.boards === b).length
    if (b > 1 && !cand) continue
    out.push({ board: b, ...(b > 1 ? { promoted: [u.filter((s) => s.boards === b).length, cand] as [number, number] } : {}), items: [...seal.sort((x, y) => D.first(x)! - D.first(y)!), ...miss].map((s) => ({ code: s.code, name: s.name, change: s.path[k]!, ...(D.first(s) !== undefined && D.first(s)! <= k ? { firstSeal: D.clock(D.first(s)!) } : {}), sealAmount: D.sealAmt(s, k), opens: D.opens(s, k), industry: s.theme, status: D.isUp(s, k) ? ('sealed' as const) : D.status(s, k) === 'broken' ? ('broken' as const) : D.status(s, k) === 'limitDown' ? ('down' as const) : ('none' as const) })) })
  }
  return out
}
function Ladder({ k }: { k: number }) {
  const { theme, stock, setStock } = useDesk(), lv = useMemo(() => ladderOf(k, theme), [k, theme])
  return <LimitLadder levels={lv} labels={LADDER_LABELS} selected={stock.code} onSelect={(i: { code: string } | string) => setStock(D.BY.get(typeof i === 'string' ? i : i.code)!)} locale="zh-CN" />
}
function Seals({ k }: { k: number }) {
  const { theme } = useDesk()
  const rows = useMemo(() => D.STOCKS.filter((s) => (theme === null || s.t === theme) && D.first(s) !== undefined && D.first(s)! <= k).sort((a, b) => D.first(a)! - D.first(b)!).map((s) => ({ code: s.code, name: s.name, theme: s.theme, time: clk(D.first(s)), lastSeal: clk(D.last(s, k)), openCount: D.opens(s, k), sealAmount: D.sealAmt(s, k) || null, streak: s.boards, reason: s.reason, status: D.isUp(s, k) ? ('sealed' as const) : ('broken' as const) })), [k, theme])
  if (!rows.length) return <None />
  return <LimitUpSealChart rows={rows} now={D.clock(k)} />
}
/** 梯队：一行一个高度，左边的柱子是昨天的几只里接上了几只。 */
export function Tower({ k }: { k: number }) {
  const { theme, stock, setStock } = useDesk(), lv = useMemo(() => ladderOf(k, theme), [k, theme])
  return <div className="tower">{lv.map((l) => { const ok = l.items.filter((i) => i.status === 'sealed'), no = l.items.filter((i) => i.status !== 'sealed'); return <div key={l.board} className="tw"><u>{l.board}<small>板</small></u>{l.promoted ? <em title={`昨天 ${l.promoted[1]} 只，接上 ${l.promoted[0]} 只`}><i style={{ height: `${(l.promoted[0] / Math.max(1, l.promoted[1])) * 100}%` }} /><small>{l.promoted[0]}/{l.promoted[1]}</small></em> : <em className="none"><small>{ok.length}</small></em>}
    <div>{[...ok, ...no].map((i) => { const s = D.BY.get(i.code)!; return <button type="button" key={i.code} data-off={i.status !== 'sealed' || undefined} aria-pressed={s === stock} title={`${i.status === 'sealed' ? `${i.firstSeal} 封住，封单 ${yi(i.sealAmount)}` : i.status === 'broken' ? '炸板' : '断了'} ${pc(i.change, 1)}`} onClick={() => setStock(s)}><ThemeIcon t={s.t} size={13} />{s.name}{i.status !== 'sealed' ? <Num v={i.change}>{pc(i.change, 1)}</Num> : <small>{i.firstSeal}</small>}</button> })}</div></div> })}</div>
}
/** 每个题材一行：几只涨停、为什么、是谁。放大以后换成带封单和成交的表。 */
export function Reasons({ k, big }: { k: number; big: boolean }) {
  const { theme, setTheme, stock, setStock } = useDesk(), g = D.THEMES.map((t) => ({ t: t.i, u: [...D.thUps(t.i, k)].sort((a, b) => b.boards - a.boards || D.first(a)! - D.first(b)!) })).filter((q) => q.u.length && (theme === null || q.t === theme)).sort((a, b) => b.u.length - a.u.length)
  if (!g.length) return <None />
  if (big) return <ReasonTable k={k} />
  return <div className="why2">{g.map(({ t, u }) => <div key={t}><button type="button" className="wh" onClick={() => setTheme(theme === t ? null : t)}><ThemeIcon t={t} size={18} /><b>{D.THEMES[t]!.name}</b><u>{u.length}</u><span>{D.NEWS[D.THEMES[t]!.name]!.text}</span></button>
    {[...new Set(u.map((s) => s.reason))].map((w) => <p key={w}><small>{w}</small>{u.filter((s) => s.reason === w).map((s) => <button type="button" key={s.code} aria-pressed={s === stock} onClick={() => setStock(s)}>{s.name}{s.boards > 1 ? <em>{s.boards}</em> : null}</button>)}</p>)}</div>)}</div>
}
function ReasonTable({ k }: { k: number }) {
  const { theme, setStock } = useDesk()
  const groups = useMemo(() => D.THEMES.filter((t) => theme === null || t.i === theme).map((t) => ({ id: String(t.i), reason: t.name, items: [...D.thUps(t.i, k)].sort((a, b) => b.boards - a.boards || D.first(a)! - D.first(b)!).map((s) => ({ code: s.code, name: s.name, board: s.boards, change: 10, firstSeal: clk(D.first(s))!, sealAmount: D.sealAmt(s, k), turnover: D.amount(s, k), tags: [s.reason, s.tag] })) })).filter((g) => g.items.length).sort((a, b) => b.items.length - a.items.length), [k, theme])
  return <ReasonGroupList groups={groups} labels={REASON_LABELS} formatAmount={(v) => yi(v)} onSelect={(s) => setStock(D.BY.get(s.code)!)} />
}
function When({ k, big }: { k: number; big: boolean }) {
  const [m, setM] = useState<number | null>(null), { setStock, theme } = useDesk()
  const ev = useMemo(() => D.STOCKS.filter((s) => theme === null || s.t === theme).flatMap((s) => s.seals.flatMap((q) => [{ code: s.code, time: D.clock(q.at), kind: 'seal' as const, k: q.at }, ...(q.to < D.LEN ? [{ code: s.code, time: D.clock(q.to), kind: 'break' as const, k: q.to }] : [])])).filter((e) => e.k <= k), [k, theme])
  const items = useMemo(() => D.STOCKS.filter((s) => D.isUp(s, k) && (theme === null || s.t === theme)).map((s) => ({ code: s.code, name: s.name, time: clk(D.first(s))!, streak: s.boards, themes: [s.theme], amount: D.amount(s, k) })), [k, theme])
  return <div className="when"><div style={{ height: big ? 300 : 168 }}><LimitUpWaterfall events={ev} now={D.clock(k)} activeMinute={m} onActiveMinuteChange={setM} /></div><LimitUpTimeline items={items} activeMinute={m} onActiveMinuteChange={setM} onSelect={(i) => setStock(D.BY.get(i.code)!)} /></div>
}

// 盘口异动：封板、开板、跌停用真实时刻，其余从分钟涨跌里挑动得快的
export const MOVES: (MoveItem & { k: number; s: Stock })[] = (() => {
  const o: (MoveItem & { k: number; s: Stock })[] = []; let n = 0
  const add = (s: Stock, k: number, type: string, value: number, unit: 'percent' | 'amount') => o.push({ id: `m${n++}`, time: `${D.clock(k)}:${String((k * 17 + s.code.charCodeAt(2) * 7) % 60).padStart(2, '0')}`, name: s.name, code: s.code, type, value, unit, k, s })
  D.STOCKS.forEach((s) => {
    s.seals.forEach((q) => { add(s, q.at, 'sealUp', s.path[q.at]!, 'percent'); if (q.to < D.LEN) add(s, q.to, 'openUp', s.path[q.to]!, 'percent') })
    if (s.down) add(s, s.down, 'sealDown', -10, 'percent')
    let hold = 0; for (let k = 6; k < D.LEN; k++) { if (k < hold || D.isUp(s, k)) continue; const v = s.path[k]! - s.path[k - 5]!; if (Math.abs(v) > 1.35) { add(s, k, v > 0 ? (s.path[k]! > 3 ? 'rocket' : 'rebound') : s.path[k]! > 0 ? 'dive' : 'plunge', v, 'percent'); hold = k + 24 } }
    if (Math.abs(s.flow) > 1.1) for (let j = 1; j < 5; j++) add(s, Math.round((s.raw.w * 53 * j * 7) % 236) + 2, s.flow > 0 ? 'bigBuy' : 'bigSell', Math.abs(s.flow) * 1e8 * (0.05 + ((s.raw.w * 31 * j) % 1) * 0.12), 'amount')
  }); return o.sort((a, b) => b.k - a.k)
})()
function Feed({ k }: { k: number }) {
  const { theme, setStock } = useDesk(), a = useMemo(() => MOVES.filter((m) => m.k <= k && (theme === null || m.s.t === theme)).slice(0, 160), [k, theme])
  if (!a.length) return <None />
  return <MoveFeed items={a} framed={false} height={9999} onSelect={(m) => setStock(D.BY.get(m.code!)!)} />
}
function Volume({ k }: { k: number }) {
  const series = useMemo(() => every(k, 1).map((i) => ({ time: D.CLOCKS[i]!, today: D.total(i), forecast: i > 8 ? D.forecast(i) : null, yesterdaySameTime: D.totalY(i) })), [k])
  return <TurnoverForecast series={series} yesterdayTotal={D.YTOTAL} time={D.clock(k)} />
}
function Counts({ k, h }: { k: number; h: number }) {
  const i = every(k, 1), mk = (f: (j: number) => number) => i.map((j) => ({ time: D.CLOCKS[j]!, value: f(j) }))
  return <IntradaySeries label="涨停、炸板、跌停今天的变化" height={h - 24} series={[{ key: 'u', name: '涨停', points: mk((j) => D.ups(j).length) }, { key: 'b', name: '炸板', points: mk((j) => D.broken(j).length) }, { key: 'd', name: '跌停', points: mk((j) => D.downN(j)) }, { key: 'y', name: '昨天涨停的', axis: 'right', format: (v) => pc(v, 1), points: mk((j) => D.sum(D.yest, (s) => s.path[j]!) / D.yest.length) }]} />
}

export function LiveDesk({ k, big, onBig }: { k: number; big: string | null; onBig: (a: string | null) => void }) {
  const { theme } = useDesk(), only = useOnly(), all = only(D.STOCKS), yest = only(D.yest), down = only(D.downs(k)).length
  const p = { big, onBig }, f = theme === null ? D.NOW_FLOW(k) : D.NOW_FLOW(k).filter((q) => q.t === theme), u = only(D.ups(k)), b = only(D.broken(k)), tops = D.THEMES.map((t) => [t.i, D.thUps(t.i, k).length] as const).filter(([t]) => theme === null || t === theme).sort((x, y) => y[1] - x[1]), hot = [...all].sort((x, y) => D.heat(y, k) - D.heat(x, k)), early = u.filter((s) => D.first(s)! <= 30).length, more = (D.total(k) / D.totalY(k) - 1) * 100
  const cand = yest.length, done = u.filter((s) => s.boards > 1).length
  return (
    <div className="desk live">
      <Tile {...p} area="race" icon={ArrowLeftRight} tabs={[
        { id: 'r', name: '钱往哪走', answer: <><ThemeIcon t={f[0]!.t} />{D.THEMES[f[0]!.t]!.name} {yi(f[0]!.v, true)}</>, body: (x) => <Fit>{(h) => <Race k={k} big={x} h={h} />}</Fit> },
        { id: 'w', name: '轮到谁', answer: '颜色越深越比大盘强', body: (x) => <Waves k={k} big={x} /> },
        { id: 'k', name: '板块榜', answer: '比 20 分钟前', body: () => <Rank k={k} /> }]} />
      <Tile {...p} area="theme" icon={Flame} tabs={[
        { id: 't', name: '题材涨停', answer: <><ThemeIcon t={tops[0]![0]} />{D.THEMES[tops[0]![0]]!.name} {tops[0]![1]} 只</>, body: () => <Themes k={k} /> },
        { id: 'c', name: '大盘云图', answer: '块越大成交越多', body: () => <Cloud k={k} /> },
        { id: 'h', name: '人气榜', answer: `${hot[0]!.name}最热`, body: () => <Table cols={HOT} rows={rowsOf(D.STOCKS, k)} label="人气榜" sort={{ id: 'heat', desc: true } as never} /> }]} />
      <Tile {...p} area="ladder" icon={Trophy} tabs={[
        { id: 'l', name: '连板梯队', answer: cand ? `昨天 ${cand} 只，接上 ${done} 只` : '昨天没有涨停', body: (x) => (x ? <Ladder k={k} /> : <Tower k={k} />) },
        { id: 'r', name: '涨停原因', answer: `${u.length} 只`, body: (x) => <Reasons k={k} big={x} /> }]} />
      <Tile {...p} area="when" icon={Timer} tabs={[
        { id: 's', name: '封得牢吗', answer: `${early} 只 10 点前封住`, body: () => <Seals k={k} /> },
        { id: 'w', name: '几点涨停', answer: `现在 ${u.length} 只在板上`, body: (x) => <When k={k} big={x} /> },
        { id: 'f', name: '涨停明细', answer: '点表头排序', body: () => <Table cols={FULL} rows={rowsOf([...u, ...b], k)} label="涨停明细" sort={{ id: 'seal', desc: true } as never} /> }]} />
      <Tile {...p} area="move" icon={Activity} tabs={[
        { id: 'm', name: '谁刚动', answer: `${MOVES.filter((m) => m.k <= k && m.k > k - 10 && (theme === null || m.s.t === theme)).length} 条在 10 分钟内`, body: () => <Feed k={k} /> },
        { id: 'u', name: '涨得快', body: () => <Table cols={FAST} rows={rowsOf(D.STOCKS, k)} label="涨速" sort={{ id: 'sp', desc: true } as never} /> },
        { id: 'd', name: '跌得快', body: () => <Table cols={FAST} rows={rowsOf(D.STOCKS, k)} label="跌速" sort={{ id: 'sp', desc: false } as never} /> }]} />
      <Tile {...p} area="pool" icon={TriangleAlert} tabs={[
        { id: 'b', name: '炸板', answer: `${b.length} 只，回封 ${u.filter((s) => D.opens(s, k)).length}`, body: () => <Table cols={BROKE} rows={rowsOf(b, k)} label="炸板" sort={{ id: 'fall', desc: false } as never} /> },
        { id: 'd', name: '跌停', answer: theme === null ? `全市场 ${D.downN(k)} 只，下面按跌幅排` : `${down} 只跌停，下面按跌幅排`, body: () => <Table cols={DOWN} rows={rowsOf([...all].sort((x, y) => x.path[k]! - y.path[k]!).slice(0, 24), k)} label="跌得最多" sort={{ id: 'chg', desc: false } as never} /> },
        { id: 'y', name: '昨天涨停的', answer: `${yest.filter((s) => s.path[k]! > 0).length}/${cand} 还红着`, body: () => <Table cols={YES} rows={rowsOf(yest, k)} label="昨天涨停今天" sort={{ id: 'y', desc: true } as never} /> }]} />
      <Tile {...p} area="vol" icon={ChartColumn} tabs={[
        { id: 'v', name: '量够不够', answer: `比昨天${more >= 0 ? '多' : '少'} ${Math.abs(more).toFixed(0)}%`, body: () => <Volume k={k} /> },
        { id: 'c', name: '涨停曲线', answer: <TrendingDown size={12} />, body: () => <Fit>{(h) => <Counts k={k} h={h} />}</Fit> }]} />
    </div>
  )
}
void Layers
