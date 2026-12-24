// 三张工作台共用的部件：格子、表格、右边的股票详情、题材条。图表和表都是 KatanaUI 的件。
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  BatteryCharging, Bot, Building2, Car, ChartCandlestick, Coins, Cpu, Drone, Droplets, Flame, Landmark, Maximize2, Minimize2, Pill, Shield, Smartphone, Wine, Zap, type LucideIcon,
} from 'lucide-react'
import { DataGrid, type GridColumn, type SortSpec } from '../src/blocks/index.ts'
import { AuctionStep, IntradaySeries, LimitStatus, MiniKline, StreakBadge } from '../src/cn/index.ts'
import * as D from './data.ts'
import type { Stock } from './data.ts'

export const THEME_ICON: LucideIcon[] = [Bot, Droplets, Pill, Drone, Coins, Cpu, BatteryCharging, Smartphone, Shield, Flame, Landmark, ChartCandlestick, Car, Wine, Zap, Building2]
export const ThemeIcon = ({ t, size = 14 }: { t: number; size?: number }) => { const I = THEME_ICON[t]!; return <I size={size} strokeWidth={size > 20 ? 1.4 : 1.6} aria-hidden /> }

export type DeskState = { k: number; stock: Stock; setStock: (s: Stock) => void; theme: number | null; setTheme: (t: number | null) => void; pre: boolean }
export const Desk = createContext<DeskState>(null!)
export const useDesk = () => useContext(Desk)

export const pc = (v: number, d = 2) => `${v > 0 ? '+' : ''}${v.toFixed(d).replace('-', '−')}%`
export const yi = (v: number, sign = false) => `${sign && v > 0 ? '+' : ''}${(v / 1e8).toFixed(Math.abs(v) >= 1e10 ? 0 : 1).replace('-', '−')} 亿`
export const tone = (v: number) => (v > 0 ? 'up' : v < 0 ? 'down' : 'flat')
export const Num = ({ v, children }: { v: number; children?: ReactNode }) => <span data-tone={tone(v)}>{children ?? pc(v)}</span>

/** 图跟着格子的大小走。 */
export function useSize() {
  const ref = useRef<HTMLDivElement>(null), [s, set] = useState({ w: 0, h: 0 })
  useEffect(() => { const o = new ResizeObserver(([e]) => set({ w: Math.floor(e!.contentRect.width), h: Math.floor(e!.contentRect.height) })); o.observe(ref.current!); return () => o.disconnect() }, [])
  return [ref, s] as const
}
export const Fit = ({ children }: { children: (h: number) => ReactNode }) => { const [ref, { h }] = useSize(); return <div ref={ref} className="fit">{h > 0 && children(h)}</div> }

/** 只看一个题材时，股票、只数和标题都从这里筛。 */
export const useOnly = () => { const { theme } = useDesk(); return useMemo(() => (a: readonly Stock[]) => (theme === null ? [...a] : a.filter((s) => s.t === theme)), [theme]) }
export function None() { const { theme } = useDesk(); return <p className="none">{theme === null ? '现在一只都没有' : `${D.THEMES[theme]!.name}现在一只都没有`}</p> }

export type Tab = { id: string; name: string; answer?: ReactNode; body: (big: boolean) => ReactNode }
/** 一格：图标、页签、一句答案、放大。只画开着的那一页。 */
export function Tile({ area, icon: I, tabs, big, onBig }: { area: string; icon: LucideIcon; tabs: Tab[]; big: string | null; onBig: (a: string | null) => void }) {
  const [on, setOn] = useState(tabs[0]!.id)
  const tab = tabs.find((t) => t.id === on) ?? tabs[0]!, full = big === area
  if (big && !full) return null
  return (
    <section className="tile" data-full={full || undefined} style={{ gridArea: full ? '1 / 1 / -1 / -1' : area }} aria-label={tab.name}>
      <header>
        <I size={14} strokeWidth={1.6} aria-hidden />
        <div role="tablist" className="tabs" onKeyDown={(e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d) return; e.preventDefault(); const n = tabs[(tabs.indexOf(tab) + d + tabs.length) % tabs.length]!; setOn(n.id); e.currentTarget.querySelector<HTMLElement>(`#${area}-${n.id}`)?.focus() }}>
          {tabs.map((t) => <button key={t.id} type="button" role="tab" aria-selected={t.id === tab.id} id={`${area}-${t.id}`} aria-controls={`${area}-body`} tabIndex={t.id === tab.id ? 0 : -1} onClick={() => setOn(t.id)}>{t.name}</button>)}
        </div>
        <b className="answer">{tab.answer}</b>
        <button type="button" className="ico" aria-label={full ? '缩回去' : '放大这一格'} title={full ? '缩回去（Esc）' : '放大'} onClick={() => onBig(full ? null : area)}>{full ? <Minimize2 size={13} /> : <Maximize2 size={13} />}</button>
      </header>
      <div className="body" key={tab.id} role="tabpanel" id={`${area}-body`} aria-labelledby={`${area}-${tab.id}`}>{tab.body(full)}</div>
    </section>
  )
}

export type Col<R> = GridColumn<R> & { label: string; w: number; end?: boolean }
/** 股票表：点表头排序，点一行右边就换成这一只；选了题材时别的题材变淡。 */
export function Table<R extends { s: Stock }>({ cols, rows, label, sort: s0 = null }: { cols: readonly Col<R>[]; rows: readonly R[]; label: string; sort?: SortSpec | null }) {
  const { stock, setStock, theme } = useDesk()
  const [sort, setSort] = useState<SortSpec | null>(s0)
  const layout = useMemo(() => cols.map((c) => ({ id: c.id, label: c.label, width: c.w, visible: true, ...(c.end === undefined ? {} : { align: c.end ? ('end' as const) : ('start' as const) }) })), [cols])
  const shown = useMemo(() => (theme === null ? rows : [...rows].filter((r) => r.s.t === theme)), [rows, theme])
  if (!shown.length) return <None />
  return (
    <DataGrid
      columns={cols} layout={layout} rows={shown} rowId={(r) => r.s.code} label={label} sort={sort} onSortChange={setSort} stretch density="compact" locale="zh-CN" ruled={false}
      onOpen={(r) => setStock(r.s)} isOpened={(r) => r.s === stock} collapseColumns={false}
    />
  )
}
export const NameCell = ({ s, badge = true }: { s: Stock; badge?: boolean }) => { const { k, pre } = useDesk(), n = D.boardsAt(s, k, pre); return <span className="nm"><i title={s.theme}><ThemeIcon t={s.t} size={13} /></i>{s.name}{badge && n > 1 ? <StreakBadge streak={n} /> : null}</span> }
export const nameCol = <R extends { s: Stock }>(w = 128, badge = true): Col<R> => ({ id: 'name', label: '名称', w, type: 'custom', value: (r) => r.s.name, text: (r) => r.s.name, sort: (r) => r.s.name, render: (r) => <NameCell s={r.s} badge={badge} /> })

/** 当天走势小图：横轴是一整天，没走到的留空。 */
export function DayLine({ s, k, w = 72, h = 20 }: { s: Stock; k: number; w?: number; h?: number }) {
  const d = useMemo(() => {
    let lo = 0, hi = 0; const step = 3; for (let i = 0; i <= k; i += step) { lo = Math.min(lo, s.path[i]!); hi = Math.max(hi, s.path[i]!) }
    lo = Math.min(lo, s.path[k]!); hi = Math.max(hi, s.path[k]!); const y = (v: number) => (h - 2 - ((v - lo) / Math.max(0.5, hi - lo)) * (h - 4)).toFixed(1), x = (i: number) => ((i / 240) * w).toFixed(1)
    let p = ''; for (let i = 0; i <= k; i += step) p += `${p ? 'L' : 'M'}${x(i)} ${y(s.path[i]!)}`; return { p: `${p}L${x(k)} ${y(s.path[k]!)}`, zero: y(0) }
  }, [s, k, w, h])
  return <svg className="dayline" width={w} height={h} data-tone={tone(s.path[k]!)} aria-hidden><path className="zero" d={`M0 ${d.zero}H${w}`} /><path d={d.p} /></svg>
}

/** 顶上一排题材：图标、涨跌、涨停几只。点一个，整屏只看它。 */
export function ThemeBar() {
  const { k, theme, setTheme, pre } = useDesk()
  return (
    <div className="themes" role="group" aria-label="只看一个题材">
      {D.THEMES.map((t) => {
        const v = pre ? D.thOpen[t.i]! : D.thPath[t.i]![k]!, n = pre ? D.inTheme[t.i]!.filter((s) => s.open > 9).length : D.thUps(t.i, k).length
        return (
          <button key={t.i} type="button" aria-pressed={theme === t.i} onClick={() => setTheme(theme === t.i ? null : t.i)} style={{ '--h': `${Math.min(1, Math.abs(v) / 6) * 100}%` } as React.CSSProperties} data-tone={tone(v)}>
            <ThemeIcon t={t.i} size={16} /><span>{t.name}</span><b>{pc(v, 1)}</b>{n ? <em>{n}</em> : null}
          </button>
        )
      })}
    </div>
  )
}

/** 右边一直开着的股票详情。 */
export function Rail() {
  const { stock: s, k, pre, setStock } = useDesk()
  const now = pre ? s.open : s.path[k]!, price = s.prevClose * (1 + now / 100), st = pre ? null : D.status(s, k), peers = [...D.inTheme[s.t]!].sort((a, b) => (pre ? b.open - a.open : b.path[k]! - a.path[k]!)).slice(0, 9)
  const candles = useMemo(() => {
    if (pre) return s.candles
    const o = s.prevClose * (1 + s.open / 100); let hi = Math.max(o, price), lo = Math.min(o, price); for (let i = 0; i <= k; i++) { const p = s.prevClose * (1 + s.path[i]! / 100); hi = Math.max(hi, p); lo = Math.min(lo, p) }
    return [...s.candles.slice(1), { open: o, high: hi, low: lo, close: price, volume: s.candles.at(-1)!.volume * (0.3 + (k / 240) * 1.2), time: D.TODAY }]
  }, [s, k, pre, price])
  const line = useMemo(() => [
    { key: 's', name: s.name, points: D.CLOCKS.map((time, i) => ({ time, value: i <= k ? s.path[i]! : null })), format: (v: number) => pc(v) },
    { key: 't', name: s.theme, points: D.CLOCKS.map((time, i) => ({ time, value: i <= k ? D.thPath[s.t]![i]! : null })), format: (v: number) => pc(v) },
  ], [s, k])
  const why = D.NEWS[s.theme]!
  return (
    <aside className="rail" aria-label={`${s.name} 详情`}>
      <div className="who"><i><ThemeIcon t={s.t} size={26} /></i><div><h2>{s.name}</h2><small>{s.code} · {s.theme}</small></div><div className="px" data-tone={tone(now)}><b>{price.toFixed(2)}</b><span>{pc(now)}</span></div></div>
      <div className="badges">{D.boardsAt(s, k) > 1 && !pre ? <StreakBadge streak={s.boards} /> : s.y ? <span className="chip">昨天 {s.y} 板</span> : null}{st ? <LimitStatus status={{ status: st, sealAmount: D.sealAmt(s, k) || null }} /> : null}<span className="chip">{s.reason}</span><span className="chip">{s.tag}</span></div>
      <h3>日 K<small>近 60 天</small></h3>
      <div className="kbox"><MiniKline candles={candles} movingAverages volume /></div>
      {pre ? <><h3>竞价<small>9:15 到 9:25</small></h3><AuctionStep points={s.auPts} prevClose={s.prevClose} height={128} /></> : <><h3>分时<small>跟题材比</small></h3><IntradaySeries series={line} label={`${s.name}和${s.theme}今天的分时`} height={132} /></>}
      <dl className="stats">
        {([['竞价', pc(s.open), s.open], ['量比', (s.auAmt / s.auPrev).toFixed(1), 0], ['成交', yi(pre ? s.auAmt * 1e8 : D.amount(s, k)), 0], ['换手', pre ? '—' : `${D.turnoverRate(s, k).toFixed(1)}%`, 0], ['主力', pre ? '—' : yi(D.flowOf(s, k), true), pre ? 0 : s.flow], ['封单', pre ? yi(s.bid * 1e8) : D.isUp(s, k) ? yi(D.sealAmt(s, k)) : '—', 0], ['首封', !pre && D.first(s) !== undefined && D.first(s)! <= k ? D.clock(D.first(s)!) : '—', 0], ['开板', pre ? '—' : `${D.opens(s, k)} 次`, 0]] as const).map(([a, b, v]) => <div key={a}><dt>{a}</dt><dd data-tone={v ? tone(v) : undefined}>{b}</dd></div>)}
      </dl>
      <p className="why"><ThemeIcon t={s.t} size={14} />{why.text}<small>{why.source} {why.time}</small></p>
      <h3>同题材<small>{D.inTheme[s.t]!.length} 只</small></h3>
      <ul className="peers">{peers.map((p) => <li key={p.code}><button type="button" aria-pressed={p === s} onClick={() => setStock(p)}><span>{p.name}</span>{D.boardsAt(p, k, pre) > 1 ? <StreakBadge streak={D.boardsAt(p, k, pre)} /> : <i />}<DayLine s={p} k={pre ? 0 : k} w={64} h={18} /><Num v={pre ? p.open : p.path[k]!}>{pc(pre ? p.open : p.path[k]!, 1)}</Num></button></li>)}</ul>
    </aside>
  )
}
