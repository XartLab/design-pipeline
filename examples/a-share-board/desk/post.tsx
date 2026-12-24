// 盘后：今天跟昨天比怎样、钱转到哪、谁带谁、梯队还剩谁、谁在买、明天盯什么。
import { useMemo, useState } from 'react'
import { CalendarClock, ClipboardCheck, HeartPulse, Repeat, Route, Trophy, Wallet } from 'lucide-react'
import { DataGrid, NetBuyBar, SentimentCycle, type GridColumn } from '../src/blocks/index.ts'
import { SeatTable } from '../src/cn/index.ts'
import * as D from './data.ts'
import type { Stock } from './data.ts'
import { CYCLE_LABELS, NET_LABELS } from './labels.ts'
import { FULL, Reasons, Tower } from './live.tsx'
import { DayLine, NameCell, None, Num, Table, ThemeIcon, Tile, pc, tone, useDesk, useOnly, yi, type Col } from './parts.tsx'
import { DayPlan } from './pre.tsx'
import { HeatGrid, LeadGrid, Leads, RankLines, Rotation, Tomorrow, bestPairs, fired, quadOf, sureOf } from './rotate.tsx'

const K = D.LEN - 1, Y = D.PAST.at(-1)!, N = D.TODAYP, ALLP = [...D.PAST.slice(-59), N]

// ---- 今天对昨天，加四个时段 ----
const cmp: { n: string; now: number; was: number; f: (v: number) => string; s: number[]; bad?: 1 }[] = (() => {
  const g = (f: (p: D.Past) => number) => ALLP.slice(-20).map(f)
  return [
    { n: '涨停', now: N.ups, was: Y.ups, f: (v) => `${v}`, s: g((p) => p.ups) }, { n: '最高板', now: N.height, was: Y.height, f: (v) => `${v}`, s: g((p) => p.height) }, { n: '两板以上', now: N.two, was: Y.two, f: (v) => `${v}`, s: g((p) => p.two) },
    { n: '接上的', now: N.promote * 100, was: Y.promote * 100, f: (v) => `${v.toFixed(0)}%`, s: g((p) => p.promote) }, { n: '昨涨停今天', now: N.next, was: Y.next, f: (v) => pc(v, 1), s: g((p) => p.next) }, { n: '上涨家数', now: N.up * 100, was: (D.YDAY.rising / D.ALL) * 100, f: (v) => `${v.toFixed(0)}%`, s: g((p) => p.up) }, { n: '情绪分', now: N.score, was: Y.score, f: (v) => `${v.toFixed(0)}`, s: g((p) => p.score) },
  ]
})()
const PARTS = [['竞价', -1, 0], ['开盘半小时', 0, 30], ['上午', 30, 120], ['下午', 120, 210], ['尾盘', 210, 240]] as const
const partTop = PARTS.map(([, a, b]) => D.THEMES.map((t) => ({ t: t.i, v: (a < 0 ? D.thOpen[t.i]! : D.thPath[t.i]![b]!) - (a < 0 ? 0 : a === 0 ? D.thOpen[t.i]! : D.thPath[t.i]![a]!) })).sort((p, q) => q.v - p.v))
const partUps = PARTS.map(([, a, b]) => D.STOCKS.filter((s) => { const f = D.first(s); return f !== undefined && f > a && f <= b }).length)
export function Recap() {
  const { setTheme, theme } = useDesk()
  return (
    <div className="strip recap">
      {cmp.map((c) => { const up = c.now >= c.was, m = Math.max(...c.s.map(Math.abs)) || 1; return <div key={c.n} className="cmp"><span>{c.n}</span><b>{c.f(c.now)}</b><small data-tone={up ? 'up' : 'down'}>{up ? '▲' : '▼'} 昨 {c.f(c.was)}</small><div aria-hidden>{c.s.map((v, i) => <i key={i} data-last={i === c.s.length - 1 || undefined} style={{ height: `${Math.max(4, (Math.abs(v) / m) * 100)}%` }} />)}</div></div> })}
      <ol className="parts">{PARTS.map(([n], i) => <li key={n}><span>{n}<small>{partUps[i] ? `涨停 ${partUps[i]}` : ''}</small></span><div>{partTop[i]!.slice(0, 3).map((q) => <button type="button" key={q.t} aria-pressed={theme === q.t} onClick={() => setTheme(theme === q.t ? null : q.t)}><ThemeIcon t={q.t} size={15} />{D.THEMES[q.t]!.name}<Num v={q.v}>{pc(q.v, 1)}</Num></button>)}</div></li>)}</ol>
    </div>
  )
}

function Cycle({ big }: { big: boolean }) {
  const [st, setSt] = useState<string | null>(null)
  const tones = { ice: 'neutral', cool: 'ok', warm: 'warn', hot: 'danger' } as const
  return <SentimentCycle fill days={ALLP.map((p) => ({ date: p.day, score: p.score, stage: p.stage }))} stages={D.STAGES.map((s) => ({ ...s, tone: tones[s.id] }))} activeStage={st} onStageSelect={(s) => setSt(s?.id ?? null)} labels={CYCLE_LABELS}
    {...(big ? { metrics: [{ key: 'u', label: '涨停', values: ALLP.map((p) => p.ups), format: (v: number) => `${v} 只` }, { key: 'h', label: '最高板', values: ALLP.map((p) => p.height), format: (v: number) => `${v} 板` }, { key: 'p', label: '接上的', values: ALLP.map((p) => p.promote * 100), format: (v: number) => `${v.toFixed(0)}%` }, { key: 'n', label: '昨涨停今天', values: ALLP.map((p) => p.next), format: (v: number) => pc(v, 1) }] } : {})} />
}
const dCols: GridColumn<D.Past>[] = [
  { id: 'day', type: 'text', value: (r) => r.day }, { id: 'st', type: 'custom', value: (r) => r.score, text: (r) => D.STAGES.find((s) => s.id === r.stage)!.name, render: (r) => <span className="stg" data-s={r.stage}>{D.STAGES.find((s) => s.id === r.stage)!.name}</span> }, { id: 'score', type: 'bar', value: (r) => r.score, format: { barMax: 100, digits: 0 } }, { id: 'ups', type: 'bar', value: (r) => r.ups, format: { barMax: 80, digits: 0 } },
  { id: 'h', type: 'streak', value: (r) => r.height }, { id: 'two', type: 'number', value: (r) => r.two, format: { digits: 0 } }, { id: 'nx', type: 'change', value: (r) => r.next, format: { digits: 1 }, heat: { domain: [-6, 6] } },
  { id: 'top', type: 'custom', value: (r) => Math.max(...r.byTheme), text: (r) => String(Math.max(...r.byTheme)), render: (r) => <span className="tops">{D.THEMES.map((t) => t.i).sort((a, b) => r.byTheme[b]! - r.byTheme[a]!).slice(0, 3).filter((t) => r.byTheme[t]).map((t) => <i key={t} title={`${D.THEMES[t]!.name} ${r.byTheme[t]} 只`}><ThemeIcon t={t} size={13} />{r.byTheme[t]}</i>)}</span> },
]
const dLay = ([['day', '日期', 44], ['st', '阶段', 46], ['score', '情绪', 68], ['ups', '涨停', 66], ['h', '最高', 46], ['two', '两板+', 40], ['nx', '昨涨停', 52], ['top', '最多的题材', 90]] as const).map(([id, label, width]) => ({ id, label, width, visible: true, align: (['number', 'change'].includes(dCols.find((c) => c.id === id)!.type as string) ? 'end' : 'start') as 'start' | 'end' }))
const dRows = [...ALLP].reverse()
const Days = () => <DataGrid columns={dCols} layout={dLay} rows={dRows} rowId={(r) => r.day} label="每天汇总" density="compact" stretch ruled={false} interactive={false} collapseColumns={false} locale="zh-CN" />

// ---- 龙虎榜 ----
const SEAT = ['机构专用', '示例一号 · 打板', '示例二号 · 隔夜', '示例三号 · 量化', '示例四号 · 波段', '示例五号 · 低吸', '北向专用', '示例六号 · 打板', '示例七号 · 普通']
const TAGS: Record<string, { label: string; kind: 'hot-money' | 'institution' | 'northbound' | 'quant' | 'other' }> = Object.fromEntries(SEAT.map((s, i) => [s, { label: ['机构', '打板', '隔夜', '量化', '波段', '低吸', '北向', '打板', '普通'][i]!, kind: (['institution', 'hot-money', 'hot-money', 'quant', 'hot-money', 'hot-money', 'northbound', 'hot-money', 'other'] as const)[i]! }]))
const rn = (n: number) => { const v = Math.sin(n * 91.7) * 9973.13; return v - Math.floor(v) }
type Row = { s: Stock; net: number; buy: { name: string; amount: number }[]; sell: { name: string; amount: number }[] }
const LHB: Row[] = [...D.ups(K).filter((s) => s.boards > 1 || D.opens(s, K)), ...D.downs(K), ...D.broken(K)].slice(0, 24).map((s, i) => {
  const amt = D.amount(s, K), side = (o: number, q: number) => { const at = Math.floor(rn(i * 7 + o) * 9); return Array.from({ length: 5 }, (_, j) => ({ name: SEAT[(at + j * 2) % 9]!, amount: Math.round(amt * q * (0.075 - j * 0.012) * (0.7 + rn(i * 31 + j + o) * 0.6)) })) }
  const up = D.isUp(s, K), buy = side(1, up ? 1.2 : 0.6), sell = side(5, up ? 0.65 : 1.15); return { s, buy, sell, net: D.sum(buy, (b) => b.amount) - D.sum(sell, (b) => b.amount) }
}).sort((a, b) => b.net - a.net)
type TR = { s: Stock; r: Row }
const tCols: Col<TR>[] = [
  { id: 'name', label: '名称', w: 134, type: 'custom', value: (r) => r.s.name, text: (r) => r.s.name, sort: (r) => r.s.name, render: (r) => <NameCell s={r.s} /> }, { id: 'chg', label: '涨跌', w: 50, type: 'change', value: (r) => r.s.path[K], format: { digits: 1 }, heat: { domain: [-10, 10] } },
  { id: 'net', label: '净买（亿）', w: 78, type: 'bar', value: (r) => r.r.net / 1e8, format: { digits: 1 } }, { id: 'in', label: '机构', w: 40, type: 'number', value: (r) => (D.sum(r.r.buy.filter((b) => b.name === SEAT[0]), (b) => b.amount) - D.sum(r.r.sell.filter((b) => b.name === SEAT[0]), (b) => b.amount)) / 1e8 || null, format: { digits: 1 } },
  { id: 'who', label: '谁在买', w: 92, type: 'custom', value: (r) => r.r.buy[0]!.name, text: (r) => r.r.buy[0]!.name, render: (r) => <span className="whob">{r.r.buy.slice(0, 3).map((b, i) => <i key={i} title={`${b.name} ${yi(b.amount)}`} data-k={TAGS[b.name]!.kind}>{TAGS[b.name]!.label}</i>)}</span> },
]
const TigerTable = () => <Table cols={tCols} rows={LHB.map((r) => ({ s: r.s, r }))} label="龙虎榜" sort={{ id: 'net', desc: true } as never} />
function Tiger() {
  const { theme, setStock } = useDesk(), [ex, setEx] = useState<string | null>(null)
  return <NetBuyBar items={LHB.filter((r) => theme === null || r.s.t === theme).map((r) => ({ code: r.s.code, name: r.s.name, net: r.net, buy: D.sum(r.buy, (b) => b.amount), sell: D.sum(r.sell, (b) => b.amount), change: r.s.path[K]!, reason: r.s.reason, seats: { buy: r.buy, sell: r.sell } }) as never)} labels={NET_LABELS} formatAmount={(v) => yi(v)} expanded={ex} onExpandedChange={(c) => { setEx(c); if (c) setStock(D.BY.get(c)!) }} />
}
function Seats() {
  const { stock, theme } = useDesk(), mine = LHB.filter((r) => theme === null || r.s.t === theme), pick = mine.find((r) => r.s === stock) ?? mine[0]
  if (!pick) return <None />
  const join = (r: Row) => { const m = new Map<string, { name: string; buy: number; sell: number }>(); const at = (n: string) => m.get(n) ?? m.set(n, { name: n, buy: 0, sell: 0 }).get(n)!; r.buy.forEach((b) => { at(b.name).buy += b.amount }); r.sell.forEach((b) => { at(b.name).sell += b.amount }); return [...m.values()] }
  const a = join(pick)
  return <div className="stackf"><div className="seath"><NameCell s={pick.s} /><Num v={pick.net}>{yi(pick.net, true)}</Num></div><SeatTable buy={a.filter((s) => s.buy)} sell={a.filter((s) => s.sell)} tags={TAGS} /></div>
}
/** 每类席位今天买了哪些题材。 */
function Hands() {
  const { setTheme, theme } = useDesk()
  const g = useMemo(() => SEAT.map((n, i) => { const by = D.THEMES.map((t) => D.sum(LHB.filter((r) => r.s.t === t.i), (r) => D.sum(r.buy.filter((b) => b.name === n), (b) => b.amount) - D.sum(r.sell.filter((b) => b.name === n), (b) => b.amount))); return { n, tag: TAGS[n]!.label, by, net: D.sum(by, (v) => v) } }).sort((a, b) => b.net - a.net), []), mx = Math.max(...g.flatMap((q) => q.by.map(Math.abs)))
  const show = D.THEMES.filter((t) => g.some((q) => q.by[t.i]))
  return <div className="hands" style={{ gridTemplateColumns: `118px 62px repeat(${show.length}, minmax(22px, 1fr))` }}><span /><span />{show.map((t) => <button type="button" key={t.i} title={t.name} aria-pressed={theme === t.i} onClick={() => setTheme(theme === t.i ? null : t.i)}><ThemeIcon t={t.i} size={15} /></button>)}{g.flatMap((q) => [<span key={q.n}>{q.n.replace(/ · .*/, '')} <small>{q.tag}</small></span>, <Num key={`${q.n}n`} v={q.net}>{yi(q.net, true)}</Num>, ...show.map((t) => { const v = q.by[t.i]!; return <i key={q.n + t.i} title={`${q.n} ${t.name} ${yi(v, true)}`}><s data-tone={tone(v)} style={{ width: `${Math.sqrt(Math.abs(v) / mx) * 20}px`, height: `${Math.sqrt(Math.abs(v) / mx) * 20}px` }} /></i> })])}</div>
}
const FUT = [['沪深 300', 'IF', 8.2, 11.6, -2.4], ['中证 500', 'IC', 5.1, 6.4, 1.2], ['中证 1000', 'IM', 7.4, 9.8, 3.1], ['上证 50', 'IH', 2.6, 3.3, -0.6]] as const
const Futures = () => <div className="fut">{FUT.map(([n, c, l, s, d]) => <div key={c}><b>{n}<small>{c}</small></b><em><i data-tone="up" style={{ width: `${l * 7}%` }}>{l}</i></em><em><i data-tone="down" style={{ width: `${s * 7}%` }}>{s}</i></em><Num v={d}>{d > 0 ? '看多加仓' : '看空加仓'} {Math.abs(d)}</Num></div>)}<p>单位万手 · 上面看多，下面看空</p></div>

// ---- 强弱：近 20/60/250 天在全部股票里排第几 ----
type S = { s: Stock }
const rps = [20, 60, 250].map((n) => { const v = D.STOCKS.map((s) => { const c = s.raw.bars.c; return (c.at(-1)! * (1 + s.path[K]! / 100)) / c[Math.max(0, c.length - n)]! - 1 }), o = [...v].sort((a, b) => a - b); return new Map(D.STOCKS.map((s, i) => [s, { v: v[i]! * 100, r: Math.round((o.indexOf(v[i]!) / (v.length - 1)) * 100) }])) })
const far = new Map(D.STOCKS.map((s) => { const now = s.raw.bars.c.at(-1)! * (1 + s.path[K]! / 100), hi = Math.max(now, ...s.raw.bars.h); return [s, (now / hi - 1) * 100] }))
const highs = D.STOCKS.filter((s) => far.get(s)! > -0.05)
const nm: Col<S> = { id: 'name', label: '名称', w: 112, type: 'custom', value: (r) => r.s.name, text: (r) => r.s.name, sort: (r) => r.s.name, render: (r) => <NameCell s={r.s} /> }
const RPS: Col<S>[] = [nm, { id: 'k', label: '近 60 天', w: 70, type: 'spark', value: (r) => r.s.candles.map((c) => c.close) }, ...[20, 60, 250].map((n, i): Col<S> => ({ id: `r${n}`, label: `${n} 天强`, w: 54, type: 'bar', value: (r) => rps[i]!.get(r.s)!.r, format: { barMax: 100, digits: 0 } })), { id: 'v', label: '20 天', w: 50, type: 'change', value: (r) => rps[0]!.get(r.s)!.v, format: { digits: 0 }, heat: { domain: [-60, 60] } }, { id: 'far', label: '离最高', w: 50, type: 'change', value: (r) => far.get(r.s)!, format: { digits: 0 } }]

// ---- 早上怎么想的，收盘对不对 ----
function Check() {
  const { setTheme } = useDesk()
  const am = D.THEMES.map((t) => ({ t: t.i, a: D.thOpen[t.i]! })).sort((p, q) => q.a - p.a), pm = [...D.THEMES].sort((p, q) => D.thPath[q.i]![K]! - D.thPath[p.i]![K]!).map((t) => t.i)
  return <ol className="check">{[...am.slice(0, 6), ...am.slice(-3)].map(({ t, a }) => { const c = D.thPath[t]![K]!, ok = a > 0.5 ? c > a : c < 1; return <li key={t}><button type="button" onClick={() => setTheme(t)}><span className="nm"><i><ThemeIcon t={t} size={16} /></i>{D.THEMES[t]!.name}</span><Num v={a}>{pc(a, 1)}</Num><svg viewBox="0 0 120 26" preserveAspectRatio="none" data-tone={tone(c - a)}><path d={`M0 ${16 - a * 1.6}${Array.from({ length: 41 }, (_, i) => `L${i * 3} ${(16 - D.thPath[t]![i * 6]! * 1.6).toFixed(1)}`).join('')}`} fill="none" vectorEffect="non-scaling-stroke" /></svg><Num v={c}>{pc(c, 1)}</Num><small>第 {pm.indexOf(t) + 1}</small><b data-ok={ok}>{ok ? '✓' : '✗'}</b></button></li> })}</ol>
}
const NEXT = [{ m: 540, icon: CalendarClock, t: 2, say: '新药数据会', hot: 1 as const }, { m: 555, icon: CalendarClock, t: null, say: '竞价看高标' }, { m: 600, icon: CalendarClock, t: 5, say: '芯片展开幕', hot: 1 as const }, { m: 660, icon: CalendarClock, t: 6, say: '电池量产发布', hot: 1 as const }, { m: 780, icon: CalendarClock, t: 12, say: '汽车销量快报' }, { m: 840, icon: CalendarClock, t: 14, say: '电价听证' }, { m: 900, icon: CalendarClock, t: null, say: '解禁 5 家，64 亿' }]

export function PostDesk({ big, onBig }: { big: string | null; onBig: (a: string | null) => void }) {
  const { theme } = useDesk(), only = useOnly(), mineP = (q: D.Pair) => theme === null || q.a === theme || q.b === theme, u = only(D.ups(K)), tiger = LHB.filter((r) => theme === null || r.s.t === theme)
  const p = { big, onBig }, lead = D.THEMES.filter((t) => quadOf(t.i, D.LASTD) === 0).sort((a, b) => D.rot(b.i, D.LASTD)[0] - D.rot(a.i, D.LASTD)[0])[0], rise = D.THEMES.filter((t) => quadOf(t.i, D.LASTD) === 3).length, sure = bestPairs(1).filter((q) => sureOf(q) > 0 && mineP(q)), go = sure.filter((q) => fired(q)).length, inst = D.sum(tiger, (r) => D.sum(r.buy.filter((b) => b.name === SEAT[0]), (b) => b.amount) - D.sum(r.sell.filter((b) => b.name === SEAT[0]), (b) => b.amount))
  return (
    <div className="desk post">
      <Tile {...p} area="rot" icon={Repeat} tabs={[
        { id: 'r', name: '板块轮动', answer: lead ? <><ThemeIcon t={lead.i} />{lead.name}领涨，{rise} 个在转强</> : `${rise} 个在转强`, body: () => <Rotation /> },
        { id: 'l', name: '名次变化', answer: '16 天', body: () => <RankLines /> },
        { id: 'h', name: '涨停热度', answer: '数字是涨停只数', body: (x) => <HeatGrid big={x} /> }]} />
      <Tile {...p} area="lead" icon={Route} tabs={[
        { id: 'l', name: '谁带谁', answer: `${sure.filter((q) => sureOf(q) > 1).length} 对靠得住，${sure.filter((q) => sureOf(q) === 1).length} 对像`, body: (b) => <Leads big={b} /> },
        { id: 't', name: '明天轮到谁', answer: `${go} 对等着明天`, body: () => <Tomorrow /> },
        { id: 'g', name: '总表', answer: '左边带头，上面跟着', body: () => <LeadGrid /> }]} />
      <Tile {...p} area="cyc" icon={HeartPulse} tabs={[
        { id: 'c', name: '情绪周期', answer: D.STAGES.find((s) => s.id === N.stage)!.name, body: (x) => <Cycle big={x} /> },
        { id: 'd', name: '每天汇总', answer: '60 天', body: () => <Days /> }]} />
      <Tile {...p} area="ladder" icon={Trophy} tabs={[
        { id: 't', name: '梯队', answer: `${u.filter((s) => s.boards > 1).length} 只两板以上`, body: () => <Tower k={K} /> },
        { id: 'r', name: '涨停原因', answer: `${u.length} 只`, body: (x) => <Reasons k={K} big={x} /> },
        { id: 'f', name: '明细', body: () => <Table cols={FULL} rows={D.ups(K).map((s) => ({ s, k: K }))} label="今天涨停" sort={{ id: 'seal', desc: true } as never} /> }]} />
      <Tile {...p} area="money" icon={Wallet} tabs={[
        { id: 'n', name: '龙虎榜', answer: `机构净${inst >= 0 ? '买' : '卖'} ${yi(Math.abs(inst))}`, body: (x) => (x ? <Tiger /> : <TigerTable />) },
        { id: 'h', name: '谁买了什么', body: () => <Hands /> },
        { id: 's', name: '席位', body: () => <Seats /> },
        { id: 'f', name: '期指', body: () => <Futures /> }]} />
      <Tile {...p} area="next" icon={ClipboardCheck} tabs={[
        { id: 'c', name: '早上看对了吗', answer: '开盘 → 收盘', body: () => <Check /> },
        { id: 'n', name: '明天几点', answer: '3 件要盯', body: () => <DayPlan plan={NEXT} /> },
        { id: 'r', name: '强弱榜', answer: `${only(highs).length} 只创新高`, body: () => <Table cols={RPS} rows={D.STOCKS.map((s) => ({ s }))} label="强弱榜" sort={{ id: 'r60', desc: true } as never} /> }]} />
    </div>
  )
}
void DayLine
