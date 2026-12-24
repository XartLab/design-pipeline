// 盘后的「明天轮到谁」和盘前的「涨停还剩几只」。
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { ArrowRight, Check, Copy, Lock, Pause, Pin, Play, X } from 'lucide-react'
import { DistributionBars } from '../src/quant/index.ts'
import * as D from './data.ts'
import type { Pair, Stock } from './data.ts'
import { None, Num, Roll, ThemeIcon, pc, tone, useDesk, useOnly, useSize } from './parts.tsx'
import { bestPairs, fired, lagName, sureOf } from './rotate.tsx'

// ---- 明天盯：记在这台电脑上，切页签、刷新都还在 ----
const KEY = 'a-share-watch', subs = new Set<() => void>()
const go1 = () => [...new Set(bestPairs(1).filter((p) => fired(p)).map((p) => p.b))].slice(0, 3)
let watch: number[] = (() => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as unknown; if (Array.isArray(v)) return v.filter((t): t is number => Number.isInteger(t) && t >= 0 && t < D.THEMES.length) } catch { /* 存不了就只在这一次里记着 */ } return go1() })()
const toggle = (t: number) => { watch = watch.includes(t) ? watch.filter((x) => x !== t) : [...watch, t]; try { localStorage.setItem(KEY, JSON.stringify(watch)) } catch { /* 同上 */ } subs.forEach((f) => f()) }
const useWatch = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => watch)

const firedOn = (p: Pair) => D.exAt(p.a, D.LASTD + 1 - p.lag), SAY = ['', '今天', '昨天', '前天']
const K = D.LEN - 1
/** 明天能看的：今天板高的在前，再看涨得多的。 */
const picks = (t: number) => [...D.inTheme[t]!].filter((s) => D.status(s, K) !== 'limitDown').sort((a, b) => D.boardsAt(b, K) - D.boardsAt(a, K) || b.path[K]! - a.path[K]!)
const xs = Array.from({ length: 7 }, (_, i) => i - 3).filter((v) => v % 3 === 0)

export function Tomorrow() {
  const { theme, setTheme, stock, setStock } = useDesk(), mine = useWatch(), [ref, { w, h }] = useSize(), [done, setDone] = useState(false)
  const rows = useMemo(() => bestPairs(1).filter((p) => sureOf(p) > 0 && p.lag > 0).map((p) => { const a = D.after(p.a, p.b, p.lag, 1); return { p, ex: firedOn(p), on: fired(p, 1), a, mean: D.sum(a, (v) => v) / a.length, worst: Math.min(...a) } }).sort((a, b) => Number(b.on) - Number(a.on) || b.mean - a.mean), [])
  const show = rows.filter((r) => theme === null || r.p.a === theme || r.p.b === theme), codes = mine.flatMap((t) => picks(t).slice(0, 4)).map((s) => s.code)
  useEffect(() => { if (!done) return; const id = setTimeout(() => setDone(false), 1400); return () => clearTimeout(id) }, [done])
  const copy = async () => { try { await navigator.clipboard.writeText(codes.join(',')); setDone(true) } catch { /* 浏览器不让复制，代码也都在表里 */ } }
  const x = (v: number, W: number) => 6 + ((Math.max(-4, Math.min(4, v)) + 4) / 8) * (W - 12)
  return (
    <div className="routes">
      <div className="rts" ref={ref}>
        <div className="rth"><span>带头的</span><span>隔几天</span><span>跟着的</span><span className="rax">{xs.map((v) => <i key={v} style={{ left: `${((v + 4) / 8) * 100}%` }}>{v > 0 ? `+${v}%` : v ? `−${-v}%` : '0'}</i>)}</span><span>跟过</span><span>平均</span><span>最差</span><span>盯</span></div>
        {show.length ? <ul>{show.map(({ p, ex, on, a, mean, worst }) => { const W = Math.max(80, w - 469), rh = Math.min(20, Math.max(14, (h - 22) / Math.max(1, show.length) - 10)), pin = mine.includes(p.b); return <li key={`${p.a}-${p.b}`} data-on={on || undefined}>
          <button type="button" className="ra" onClick={() => setTheme(theme === p.a ? null : p.a)}><i data-tone={on ? tone(ex) : undefined}><ThemeIcon t={p.a} size={17} /></i><b>{D.THEMES[p.a]!.name}</b><small>{SAY[p.lag]} {pc(ex, 1)}</small></button>
          <em><ArrowRight size={14} /><small>{lagName(p.lag)}</small></em>
          <button type="button" className="ra" onClick={() => setTheme(theme === p.b ? null : p.b)}><i><ThemeIcon t={p.b} size={17} /></i><b>{D.THEMES[p.b]!.name}</b></button>
          <svg width={W} height={rh} role="img" aria-label={`${a.length} 次里，隔天比大盘多涨的有 ${p.hit} 次`}><path className="rz" d={`M${x(0, W)} 0V${rh}`} />{a.map((v, i) => <circle key={i} cx={x(v, W)} cy={rh / 2 + ((i * 7) % 5 - 2) * (rh / 7)} r={2} data-tone={tone(v)} />)}<path className="rm" d={`M${x(mean, W)} 0V${rh}`} /></svg>
          <span><b>{p.hit}</b>/{p.n}</span><Num v={mean}>{pc(mean, 1)}</Num><Num v={worst}>{pc(worst, 1)}</Num>
          <button type="button" className="pin" aria-pressed={pin} aria-label={`${pin ? '不盯' : '盯'}${D.THEMES[p.b]!.name}`} onClick={() => toggle(p.b)}>{pin ? <Check size={14} /> : <Pin size={13} />}</button>
        </li> })}</ul> : <p className="none">{D.THEMES[theme!]!.name}没有够得上的配对</p>}
      </div>
      <div className="wat"><header><b>明天盯 {mine.length} 个</b><button type="button" disabled={!codes.length} onClick={copy}>{done ? <Check size={13} /> : <Copy size={13} />}{done ? '复制好了' : '复制代码'}</button></header>
        {mine.length ? <ul>{mine.map((t) => <li key={t}><p><ThemeIcon t={t} size={15} /><b>{D.THEMES[t]!.name}</b><Num v={D.thPath[t]![K]!}>{pc(D.thPath[t]![K]!, 1)}</Num><button type="button" aria-label={`不盯${D.THEMES[t]!.name}`} onClick={() => toggle(t)}><X size={13} /></button></p>
          <div>{picks(t).slice(0, 4).map((s) => <button type="button" key={s.code} aria-pressed={s === stock} onClick={() => setStock(s)}><span>{s.name}</span><small>{D.boardsAt(s, K) ? `${D.boardsAt(s, K)}板` : pc(s.path[K]!, 1)}</small></button>)}</div></li>)}</ul> : <p className="none">点图钉加进来</p>}</div>
    </div>
  )
}

// ---- 涨停还剩几只：拖 9:15 到 9:25，看哪只撤了 ----
const LIVE = Array.from({ length: 11 }, (_, j) => D.HANG.filter((q) => j >= q.from && (q.gone === null || j < q.gone)))
export const hangN = LIVE.map((a) => a.length)
export function Left() {
  const { theme, setTheme, stock, setStock } = useDesk(), [j, setJ] = useState(10), [play, setPlay] = useState(false), mx = Math.max(...hangN)
  useEffect(() => { if (!play) return; const id = setInterval(() => setJ((v) => { if (v >= 10) { setPlay(false); return 10 } return v + 1 }), 620); return () => clearInterval(id) }, [play])
  const on = (q: D.Hang) => j >= q.from && (q.gone === null || j < q.gone), left = D.HANG.filter((q) => q.gone !== null && j >= q.gone), all = D.HANG.filter((q) => theme === null || q.s.t === theme)
  const g = useMemo(() => D.THEMES.map((t) => ({ t: t.i, a: all.filter((q) => q.s.t === t.i).sort((p, q) => Number(q.gone === null) - Number(p.gone === null) || (q.gone ?? 9) - (p.gone ?? 9) || q.amt - p.amt) })).filter((q) => q.a.length).sort((a, b) => b.a.filter((q) => q.gone === null).length - a.a.filter((q) => q.gone === null).length || b.a.length - a.a.length), [theme]) // eslint-disable-line react-hooks/exhaustive-deps
  const money = D.sum(left, (q) => q.amt)
  return (
    <div className="left3">
      <div className="lbars"><button type="button" className="ico" aria-label={play ? '停' : '从 9:15 放一遍'} onClick={() => { if (!play && j >= 10) setJ(0); setPlay(!play) }}>{play ? <Pause size={14} /> : <Play size={14} />}</button>
        <div>{hangN.map((n, i) => { const keep = LIVE[i]!.filter((q) => q.gone === null).length; return <span key={i} data-on={i === j || undefined} data-past={i < j || undefined}><b>{n}</b><em style={{ height: `${(n / mx) * 100}%` }}><u style={{ height: `${(keep / n) * 100}%` }} /></em><small>{`9:${15 + i}`}</small></span> })}
          <input type="range" min={0} max={10} value={j} aria-label="看竞价第几分钟" aria-valuetext={`9:${15 + j}，挂着 ${hangN[j]} 只`} onChange={(e) => { setPlay(false); setJ(Number(e.target.value)) }} /></div></div>
      <div className="lsay"><b>{`9:${15 + j}`}</b><span>挂着 <b data-tone="up"><Roll v={hangN[j]!} /></b> 只</span><span>撤了 <b><Roll v={left.length} /></b> 只，<Roll v={money} /> 亿</span><span className="lk2"><Lock size={12} />{j >= 5 ? '撤不了了' : '还能撤'}</span></div>
      {g.length ? <ul className="lth">{g.map(({ t, a }) => <li key={t}><button type="button" aria-pressed={theme === t} onClick={() => setTheme(theme === t ? null : t)}><ThemeIcon t={t} size={15} />{D.THEMES[t]!.name}<small>{a.filter(on).length}/{a.length}</small></button>
        <div>{a.map((q) => { const s: Stock = q.s, st = on(q) ? 'on' : q.gone !== null && j >= q.gone ? 'off' : 'wait'; return <button type="button" key={s.code} data-st={st} data-real={q.gone === null || undefined} aria-pressed={s === stock} onClick={() => setStock(s)} aria-label={`${s.name} ${st === 'on' ? `挂着 ${q.amt.toFixed(1)} 亿` : st === 'off' ? `撤了，开在 ${pc(s.open, 1)}` : '还没挂'}`}><span>{s.name}</span><small>{st === 'on' ? `${q.amt.toFixed(1)}亿` : st === 'off' ? pc(s.open, 1) : '—'}</small></button> })}</div></li>)}</ul> : <None />}
    </div>
  )
}
const BIN = [[-99, -9.5], [-9.5, -6], [-6, -4], [-4, -2], [-2, -0.05], [-0.05, 0.05], [0.05, 2], [2, 4], [4, 6], [6, 9.5], [9.5, 99]] as const
export function OpenDist() {
  const only = useOnly(), real = only(D.HANG.filter((q) => q.gone === null).map((q) => q.s)).length, mean = D.sum(D.STOCKS, (s) => s.open) / D.STOCKS.length, cdf = (x: number) => 1 / (1 + Math.exp(-(x - mean * 0.5) / 0.92))
  const n = BIN.map(([a, b], i) => Math.round(D.ALL * (cdf(Math.min(b, 10.5)) - cdf(Math.max(a, -10.5)))) + (i === 10 ? real : 0)), up = D.sum(n.slice(6), (v) => v), dn = D.sum(n.slice(0, 5), (v) => v)
  return <div className="odist">
    <dl>{([['高开', up, 'up'], ['低开', dn, 'down'], ['高开 4% 以上', D.sum(n.slice(8), (v) => v), 'up'], ['低开 4% 以上', D.sum(n.slice(0, 3), (v) => v), 'down']] as const).map(([k, v, c]) => <div key={k}><dt>{k}</dt><dd data-tone={c}>{v.toLocaleString()}</dd></div>)}</dl>
    <DistributionBars height="fill" bins={n.map((count, i) => ({ key: String(i), label: D.BINS[i]!, count, tone: i < 5 ? 'down' : i === 5 ? 'muted' : 'up' }))} label="开盘涨跌分布" /></div>
}
