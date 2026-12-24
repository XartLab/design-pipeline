// 三张工作台共用的部件：格子、表格、右边的股票详情、题材条。图表和表都是 KatanaUI 的件。
import { Fragment, createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import {
  BatteryCharging, Bot, Building2, Car, ChartCandlestick, Coins, Cpu, Drone, Droplets, Flame, Landmark, Maximize2, Minimize2, Pill, Shield, Smartphone, Wine, Zap, type LucideIcon,
} from 'lucide-react'
import { DataGrid, type DataGridProps, type GridColumn, type SortSpec } from '../src/blocks/index.ts'
import { AuctionStep, IntradaySeries, LimitStatus, MiniKline, StreakBadge } from '../src/cn/index.ts'
import { layoutTreemap } from '../src/quotes/treemap-model.ts'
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
  const [el, ref] = useState<HTMLDivElement | null>(null), [s, set] = useState({ w: 0, h: 0 }) // 空的时候盒子不在，回来了再接着量
  useEffect(() => { if (!el) return; const o = new ResizeObserver(([e]) => set({ w: Math.floor(e!.contentRect.width), h: Math.floor(e!.contentRect.height) })); o.observe(el); return () => o.disconnect() }, [el])
  return [ref, s] as const
}
export const Fit = ({ children }: { children: (h: number) => ReactNode }) => { const [ref, { h }] = useSize(); return <div ref={ref} className="fit">{h > 0 && children(h)}</div> }

// ---- 动画 ----
const still = () => document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches
/** 一组数慢慢走到新的值：拖的时候图是滑过去的，不是跳过去的。 */
export function useGlide(to: Record<string, number>) {
  const cur = useRef(to), goal = useRef(to), [, tick] = useState(0), sig = JSON.stringify(to)
  goal.current = to
  useEffect(() => {
    if (still()) { cur.current = goal.current; tick((n) => n + 1); return }
    let id = 0, t0 = 0
    const go = (t: number) => {
      const f = 1 - Math.exp(-(t0 ? Math.min(0.05, (t - t0) / 1000) : 0.016) * 13), next: Record<string, number> = {}; let far = 0; t0 = t
      for (const [key, g] of Object.entries(goal.current)) { const c = cur.current[key] ?? g; next[key] = c + (g - c) * f; far = Math.max(far, Math.abs(g - next[key]!)) }
      cur.current = far > 0.3 ? next : goal.current; tick((n) => n + 1); if (far > 0.3) id = requestAnimationFrame(go)
    }
    id = requestAnimationFrame(go); return () => cancelAnimationFrame(id)
  }, [sig])
  return (key: string) => cur.current[key] ?? to[key]!
}
/** 整数一格一格地变过去。 */
export const Roll = ({ v }: { v: number }) => <>{Math.round(useGlide({ v })('v'))}</>
/** 换了位置的格子飞过去，新来的弹出来。里面要动的元素写 data-fly。 */
export function useFly(sig: string) {
  const ref = useRef<HTMLDivElement>(null), was = useRef(new Map<string, { x: number; y: number }>())
  useLayoutEffect(() => {
    const box = ref.current; if (!box) return
    const z = box.getBoundingClientRect().width / box.offsetWidth || 1, o = box.getBoundingClientRect(), now = new Map<string, { x: number; y: number }>(), quiet = still() || !was.current.size
    for (const e of box.querySelectorAll<HTMLElement>('[data-fly]')) {
      const id = e.dataset.fly!, p = was.current.get(id), r = e.getBoundingClientRect(), seen = { x: (r.left - o.left) / z, y: (r.top - o.top) / z }
      e.getAnimations().forEach((a) => { if (a.id === 'fly') a.cancel() }); const q = e.getBoundingClientRect(), to = { x: (q.left - o.left) / z, y: (q.top - o.top) / z }; now.set(id, to)
      if (quiet) continue
      const from = p && Math.hypot(seen.x - to.x, seen.y - to.y) > 1 ? seen : p
      if (!p) e.animate([{ transform: 'scale(0.5)', opacity: 0, filter: 'brightness(2.4)' }, { transform: 'scale(1.06)', opacity: 1, filter: 'brightness(1.6)', offset: 0.55 }, { transform: 'none', filter: 'none' }], { duration: 460, easing: 'ease-out', id: 'pop' })
      else if (from && Math.hypot(from.x - to.x, from.y - to.y) > 1) e.animate([{ transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)`, zIndex: 2 }, { transform: 'none', zIndex: 2 }], { duration: 420, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)', id: 'fly' })
    }
    was.current = now
  }, [sig])
  return ref
}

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
/** 从前往后放，放不下的整列跳过，后面窄的还能放；头一列和正在排序的那列一定留着。 */
export const fitCols = <C extends { id: string; w: number }>(cols: readonly C[], w: number, keep?: string) => { let left = w - 14 - cols.reduce((n, c, i) => n + (i === 0 || c.id === keep ? c.w : 0), 0); return cols.filter((c, i) => i === 0 || c.id === keep || (c.w <= left && ((left -= c.w), true))) }
/** 小 K 线：填满给它的框，下面带成交量。 */
export function Candles({ data }: { data: D.Candle[] }) {
  const [ref, { w, h }] = useSize()
  const hi = Math.max(...data.map((c) => c.high)), lo = Math.min(...data.map((c) => c.low)), mv = Math.max(...data.map((c) => c.volume)), vh = h * 0.2, y = (v: number) => 2 + ((hi - v) / (hi - lo || 1)) * (h - vh - 6), s = w / data.length, bw = Math.max(1, s * 0.62)
  return <div ref={ref} className="candles">{w > 0 && h > 0 && <svg width={w} height={h} aria-hidden>{data.map((c, i) => { const x = (i + 0.5) * s, top = y(Math.max(c.open, c.close)); return <g key={c.time} data-tone={c.close >= c.open ? 'up' : 'down'}><path d={`M${x} ${y(c.high)}V${y(c.low)}`} stroke="currentColor" /><rect x={x - bw / 2} y={top} width={bw} height={Math.max(1, y(Math.min(c.open, c.close)) - top)} fill="currentColor" /><rect x={x - bw / 2} y={h - (c.volume / mv) * vh} width={bw} height={(c.volume / mv) * vh} fill="currentColor" opacity={0.45} /></g> })}</svg>}</div>
}
/** 近 24 天收盘连成的小线。 */
const Trend = ({ s, w = 64, h = 18 }: { s: Stock; w?: number; h?: number }) => { const a = s.candles.slice(-24).map((c) => c.close), hi = Math.max(...a), lo = Math.min(...a); return <svg className="dayline" width={w} height={h} data-tone={tone(a.at(-1)! - a[0]!)} aria-hidden><path d={a.map((v, i) => `${i ? 'L' : 'M'}${((i / 23) * w).toFixed(1)} ${(h - 2 - ((v - lo) / (hi - lo || 1)) * (h - 4)).toFixed(1)}`).join('')} /></svg> }

/** 表自己滚、表头不动，滚动条的位置一直留着，算列宽时先扣掉它。 */
let bar = -1
const inner = (w: number) => { if (bar < 0) { const d = document.createElement('div'); d.style.cssText = 'position:absolute;width:60px;height:20px;overflow-y:scroll;scrollbar-width:thin'; document.body.append(d); bar = d.offsetWidth - d.clientWidth || 0; d.remove() } return Math.max(0, w - bar) }

/** 股票表：点表头排序，点一行右边就换成这一只；选了题材时别的题材变淡。 */
export function Table<R extends { s: Stock }>({ cols, rows, label, sort: s0 = null }: { cols: readonly Col<R>[]; rows: readonly R[]; label: string; sort?: SortSpec | null }) {
  const { stock, setStock, theme } = useDesk(), [ref, size] = useSize(), w = inner(size.w)
  const [sort, setSort] = useState<SortSpec | null>(s0)
  const layout = useMemo(() => fitCols(cols, w || 9999, sort?.id).map((c) => ({ id: c.id, label: c.label, width: c.w, visible: true, ...(c.end === undefined ? {} : { align: c.end ? ('end' as const) : ('start' as const) }) })), [cols, w, sort?.id])
  const shown = useMemo(() => (theme === null ? rows : [...rows].filter((r) => r.s.t === theme)), [rows, theme])
  return (
    <div ref={ref} className="tbl">{!shown.length ? <None /> : w > 0 && <DataGrid
      columns={cols} layout={layout} rows={shown} rowId={(r) => r.s.code} label={label} sort={sort} onSortChange={setSort} stretch density="compact" locale="zh-CN" ruled={false}
      onOpen={(r) => setStock(r.s)} isOpened={(r) => r.s === stock} collapseColumns={false}
    />}</div>
  )
}
/** 不是股票的表：last 里的列最后才放，放不下就整列不放。列宽要装得下最长的数字，格子里的字会被切。 */
export function FitGrid<R extends object>({ cols, last, ...rest }: { cols: readonly { id: string; label: string; w: number; end?: boolean }[]; last: readonly string[] } & Omit<DataGridProps<R>, 'layout'>) {
  const [ref, size] = useSize(), w = inner(size.w)
  const layout = useMemo(() => { const late = (id: string) => last.indexOf(id) + 1, on = new Set(fitCols([...cols].sort((a, b) => late(a.id) - late(b.id)), w)); return cols.filter((c) => on.has(c)).map((c) => ({ id: c.id, label: c.label, width: c.w, visible: true, align: c.end ? ('end' as const) : ('start' as const) })) }, [cols, last, w])
  return <div ref={ref} className="tbl">{w > 0 && <DataGrid {...rest} layout={layout} density="compact" stretch ruled={false} collapseColumns={false} locale="zh-CN" />}</div>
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
  const now = pre ? s.open : s.path[k]!, price = s.prevClose * (1 + now / 100), st = pre ? null : D.status(s, k), peers = [...D.inTheme[s.t]!].sort((a, b) => (pre ? b.open - a.open : b.path[k]! - a.path[k]!))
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
      <ul className="peers">{peers.map((p) => <li key={p.code}><button type="button" aria-pressed={p === s} onClick={() => setStock(p)}><span>{p.name}</span>{D.boardsAt(p, k, pre) > 1 ? <StreakBadge streak={D.boardsAt(p, k, pre)} /> : <i />}{pre ? <Trend s={p} /> : <DayLine s={p} k={k} w={64} h={18} />}<Num v={pre ? p.open : p.path[k]!}>{pc(pre ? p.open : p.path[k]!, 1)}</Num></button></li>)}</ul>
    </aside>
  )
}

/** 云图：块的大小是成交，颜色是涨跌，铺满格子。写得下全名写全名；在题材里写不下就只写后缀；再小就悬停看。 */
export type CloudItem = { s: Stock; size: number[]; val: number[] }
type CloudBy = { name: string; step?: number; digits?: number }
const textW = (t: string, px = 12) => [...t].reduce((n, c) => n + (c > '\u2e80' ? px : px * 0.62), 0)
const Pick = ({ label, all, at, set }: { label: string; all: string[]; at: number; set: (i: number) => void }) => <span role="group" aria-label={label}>{all.map((n, i) => <button type="button" key={n} aria-pressed={i === at} onClick={() => set(i)}>{n}</button>)}</span>
export function StockCloud({ items, sizeBy, colorBy, label }: { items: CloudItem[]; sizeBy: string[]; colorBy: CloudBy[]; label: string }) {
  const { stock, setStock, theme, setTheme } = useDesk(), [ref, { w, h }] = useSize()
  const [si, setSi] = useState(0), [ci, setCi] = useState(0), [flat, setFlat] = useState(0)
  const by = colorBy[ci]!, blocks = useMemo(() => (w > 0 && h > 0 ? layoutTreemap(items.map((d) => ({ data: d, size: d.size[si]!, group: String(d.s.t) })), !flat, { width: w, height: h, head: 17 }) : []), [items, si, flat, w, h])
  const at = (c: { x0: number; y0: number; x1: number; y1: number }) => ({ left: c.x0, top: c.y0, width: c.x1 - c.x0, height: c.y1 - c.y0 })
  return (
    <div className="stackf cloudb">
      <div className="picks"><Pick label="块的大小" all={sizeBy.map((n) => `按${n}`)} at={si} set={setSi} /><Pick label="块的颜色" all={colorBy.map((c) => c.name)} at={ci} set={setCi} /><Pick label="分组" all={['按题材', '不分']} at={flat} set={setFlat} /></div>
      <div ref={ref} className="cloud" role="group" aria-label={label}>{blocks.map((b) => {
        const t = Number(b.name), name = flat ? '' : D.THEMES[t]!.name, bw = b.x1 - b.x0
        return <Fragment key={b.name}>
          {!flat && bw >= 14 && <button type="button" className="ch" title={name} aria-pressed={theme === t} onClick={() => setTheme(theme === t ? null : t)} style={{ left: b.x0, top: b.y0, width: bw, height: 17 }}>{(bw >= 17 + textW(name) || bw < textW(name)) && <ThemeIcon t={t} size={12} />}{bw >= textW(name) && name}</button>}
          {b.cells.map((c) => {
            const { s, val } = c.data, v = val[ci]!, cw = c.x1 - c.x0, ch = c.y1 - c.y0, num = pc(v, by.digits ?? 1), full = cw >= textW(s.name) + 4 && ch >= 14
            const tail = !flat && s.name.startsWith(name) ? s.name.slice(name.length) : '', say = full ? s.name : tail && cw >= textW(tail) + 2 && ch >= 13 ? tail : ''
            return <button type="button" key={s.code} className="cc" data-tone={tone(v)} title={`${s.name} ${num}`} aria-label={`${s.name} ${num}`} aria-pressed={s === stock} onClick={() => setStock(s)} style={{ ...at(c), '--m': `${Math.round(Math.min(1, Math.abs(v) / (by.step ?? 9)) * 58 + 12)}%` } as CSSProperties}>{say && <span>{say}</span>}{say && cw >= textW(num, 11) + 4 && ch >= 29 && <small>{num}</small>}</button>
          })}
        </Fragment>
      })}</div>
    </div>
  )
}
