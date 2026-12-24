// 盘中三格：钱从哪个题材挪到哪个、谁领着谁接棒、封单薄没薄。
import { useMemo, useRef, useState, type PointerEvent as PE } from 'react'
import { StreakBadge } from '../src/cn/index.ts'
import * as D from './data.ts'
import type { Stock } from './data.ts'
import { None, Roll, ThemeIcon, useDesk, useGlide, useSize, yi } from './parts.tsx'

// ---- 看哪一段时间：拖两头改长短，拖中间整段挪 ----
export type Win = { len: number; lag: number } // 多长、离现在多远；这样时间条往后走，这一段也跟着走
export const spanOf = (w: Win, k: number) => { const b = Math.min(k, Math.max(w.len, k - w.lag)); return [Math.max(0, b - w.len), b] as const }
const PRESET: [string, number][] = [['10 分', 10], ['30 分', 30], ['全天', 240]]
function Span({ k, win, setWin }: { k: number; win: Win; setWin: (w: Win) => void }) {
  const [a, b] = spanOf(win, k), box = useRef<HTMLDivElement>(null), grab = useRef<{ how: 'a' | 'b' | 'all'; at: number; a: number; b: number } | null>(null)
  const put = (x: number, y: number) => { const p = Math.max(0, Math.min(k - 3, x)), q = Math.max(p + 3, Math.min(k, y)); setWin({ len: q - p, lag: k - q }) }
  const at = (e: PE) => { const r = box.current!.getBoundingClientRect(); return Math.round(((e.clientX - r.left) / r.width) * 240) }
  const down = (e: PE) => { if (k < 4) return; const v = at(e), near = Math.max(4, (b - a) * 0.2), how = Math.abs(v - a) <= near && v < (a + b) / 2 ? 'a' : Math.abs(v - b) <= near ? 'b' : 'all'; e.currentTarget.setPointerCapture(e.pointerId); const half = (b - a) / 2, off = how === 'all' && (v < a || v > b) ? Math.max(0, Math.min(k - (b - a), v - half)) - a : 0; grab.current = { how, at: v, a: a + off, b: b + off }; if (off) put(a + off, b + off) }
  const move = (e: PE) => { const g = grab.current; if (!g) return; const d = at(e) - g.at; if (g.how === 'a') put(Math.min(g.a + d, g.b - 3), g.b); else if (g.how === 'b') put(g.a, Math.max(g.b + d, g.a + 3)); else { const s = Math.max(-g.a, Math.min(k - g.b, d)); put(g.a + s, g.b + s) } }
  return (
    <div className="span">
      <span role="group" aria-label="看多长一段">{PRESET.map(([n, len]) => <button type="button" key={n} aria-pressed={win.lag === 0 && win.len === len} onClick={() => setWin({ len, lag: 0 })}>{n}</button>)}</span>
      <div className="sbox" ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={() => { grab.current = null }} onPointerCancel={() => { grab.current = null }}>
        <u style={{ width: `${(k / 240) * 100}%` }} /><i style={{ left: `${(a / 240) * 100}%`, width: `${((b - a) / 240) * 100}%` }} />
        <input type="range" min={0} max={240} value={a} aria-label="从几点" aria-valuetext={D.clock(a)} onChange={(e) => put(Math.min(Number(e.target.value), b - 3), b)} />
        <input type="range" min={0} max={240} value={b} aria-label="到几点" aria-valuetext={D.clock(b)} onChange={(e) => put(a, Math.max(Number(e.target.value), a + 3))} />
      </div>
      <b>{D.clock(a)}–{D.clock(b)}</b>
    </div>
  )
}

// ---- 钱往哪走：左边是流出的题材，右边是流进的 ----
type Node = { id: string; t: number | null; name: string; v: number }
const REST = '其他'
export const shift = (a: number, b: number) => {
  const d = D.THEMES.map((t) => ({ id: String(t.i), t: t.i as number | null, name: t.name, v: D.thFlow[t.i]![b]! - D.thFlow[t.i]![a]! })).sort((p, q) => Math.abs(q.v) - Math.abs(p.v))
  const out: Node[] = d.filter((n) => n.v < 0).map((n) => ({ ...n, v: -n.v })), into: Node[] = d.filter((n) => n.v > 0), gap = D.sum(into, (n) => n.v) - D.sum(out, (n) => n.v)
  // 两边对不上的那部分，是从这 16 个题材外面来的，或者走掉的
  if (gap > 0) out.push({ id: 'x', t: null, name: '场外', v: gap }); else if (gap < 0) into.push({ id: 'x', t: null, name: '走掉了', v: -gap })
  return { out: out.sort((p, q) => q.v - p.v), into: into.sort((p, q) => q.v - p.v) }
}
const fold = (a: Node[], n: number, keep: number | null): Node[] => { if (a.length <= n) return a; const top = a.slice(0, n - 1), mine = a.find((x) => x.t !== null && x.t === keep); if (mine && !top.includes(mine)) top[top.length - 1] = mine; const rest = a.filter((x) => !top.includes(x)); return [...top, { id: 'r', t: null, name: `${REST} ${rest.length} 个`, v: D.sum(rest, (x) => x.v) }] }
export function ShiftHead({ k, win }: { k: number; win: Win }) {
  const [a, b] = spanOf(win, k), { out, into } = shift(a, b); if (!out.length || !into.length) return null
  const say = (n: Node) => <>{n.t === null ? null : <ThemeIcon t={n.t} />}{n.name}</>
  return <>流进{say(into[0]!)}</>
}
export function Shift({ k, win, setWin }: { k: number; win: Win; setWin: (w: Win) => void }) {
  const { theme, setTheme } = useDesk(), [ref, { w, h }] = useSize(), [over, setOver] = useState<string | null>(null), [a, b] = spanOf(win, k)
  const all = useMemo(() => shift(a, b), [a, b]), room = Math.max(3, Math.floor((h - 18) / 24)), L = fold(all.out, room, theme), R = fold(all.into, room, theme), total = D.sum(L, (n) => n.v)
  const side = Math.max(98, Math.min(170, w * 0.29)), H = h - 20, S = Math.max(0, Math.min(H - L.length * 18, H - R.length * 18)), to: Record<string, number> = {}
  for (const [s, a] of [['L', L], ['R', R]] as const) { const used = a.length * 18 + S, air = a.length > 1 ? Math.min(14, (H - used) / (a.length - 1)) : 0; let y = 3 + (H - used - air * (a.length - 1)) / 2; for (const n of a) { const v = (n.v / total) * S; to[`${s}${n.id}y`] = y + 9 + v / 2; to[`${s}${n.id}h`] = Math.max(1.5, v); y += 18 + v + air } }
  const g = useGlide(to), x0 = side + 5, x1 = w - side - 5, xm = (x0 + x1) / 2, on = over ?? (theme === null ? null : [...L, ...R].some((n) => n.t === theme) ? `${L.some((n) => n.t === theme) ? 'L' : 'R'}${theme}` : null)
  const links = total > 0 ? L.flatMap((l) => { let ly = 0; return R.map((r) => { const lh = g(`L${l.id}h`), rh = g(`R${r.id}h`), pr = r.v / total, before = D.sum(L.slice(0, L.indexOf(l)), (n) => n.v) / total, y0 = g(`L${l.id}y`) - lh / 2 + ly, y1 = g(`R${r.id}y`) - rh / 2 + before * rh, th = lh * pr, tr = (l.v / total) * rh; ly += th; return { id: `${l.id}-${r.id}`, l, r, y0, y1, th, tr, v: l.v * pr } }) }) : []
  const names = (s: 'L' | 'R', a: Node[]) => a.map((n) => { const id = `${s}${n.id}`, y = g(`${id}y`), hh = g(`${id}h`), lit = on === null || on === id || on[0] !== s; return (
    <g key={id} className={s === 'L' ? 'fout' : 'fin'} data-x={n.t === null || undefined} data-off={!lit || undefined} data-on={on === id || undefined} onPointerEnter={() => setOver(id)} onPointerLeave={() => setOver(null)} onClick={() => n.t !== null && setTheme(theme === n.t ? null : n.t)}>
      <rect className="hit" x={s === 'L' ? 0 : x1} y={y - Math.max(9, hh / 2)} width={side + 5} height={Math.max(18, hh)} /><rect className="bar" x={s === 'L' ? side : x1} y={y - hh / 2} width={5} height={hh} />
      {n.t !== null && <g transform={`translate(${s === 'L' ? 4 : x1 + 10} ${y - 7})`}><ThemeIcon t={n.t} size={14} /></g>}
      <text x={s === 'L' ? 21 : x1 + (n.t === null ? 10 : 27)} y={y + 4}>{n.name}</text><text className="fv" x={s === 'L' ? side - 5 : w - 3} y={y + 4} textAnchor="end">{(n.v / 1e8).toFixed(n.v < 1e9 ? 1 : 0)}</text>
    </g>) })
  return (
    <div className="stackf shiftv">
      <div className="rotbox" ref={ref}>{b - a < 1 ? <p className="none">刚开盘，还看不出</p> : w > 0 && h > 60 && total > 0 && <svg width={w} height={h} role="img" aria-label={`${D.clock(a)} 到 ${D.clock(b)}，流出：${L.map((n) => `${n.name} ${yi(n.v)}`).join('、')}；流进：${R.map((n) => `${n.name} ${yi(n.v)}`).join('、')}`}>
        <defs><linearGradient id="fgo" gradientUnits="userSpaceOnUse" x1={x0} x2={x1}><stop offset="0" stopColor="var(--pnl-down)" /><stop offset="1" stopColor="var(--pnl-up)" /></linearGradient></defs>
        {links.map((q) => { const hot = on !== null && (on === `L${q.l.id}` || on === `R${q.r.id}`); return <g key={q.id} className="fl" data-off={(on !== null && !hot) || undefined} data-on={hot || undefined}>
          <path d={`M${x0} ${q.y0}C${xm} ${q.y0} ${xm} ${q.y1} ${x1} ${q.y1}V${q.y1 + q.tr}C${xm} ${q.y1 + q.tr} ${xm} ${q.y0 + q.th} ${x0} ${q.y0 + q.th}Z`} fill="url(#fgo)" />
          {(q.th > 3 || hot) && <path className="run" d={`M${x0} ${q.y0 + q.th / 2}C${xm} ${q.y0 + q.th / 2} ${xm} ${q.y1 + q.tr / 2} ${x1} ${q.y1 + q.tr / 2}`} />}
        </g> })}
        {names('L', L)}{names('R', R)}
        <text className="ax" x={4} y={h - 5}>流出 · 亿</text><text className="ax" x={w / 2} y={h - 5} textAnchor="middle">连线按比例推算</text><text className="ax" x={w - 3} y={h - 5} textAnchor="end">流进 · 亿</text>
      </svg>}</div>
      <Span k={k} win={win} setWin={setWin} />
    </div>
  )
}

// ---- 轮到谁：最近 20 分钟涨得最快的题材算领着；要明显超过才算接棒，免得来回跳 ----
const gain = (t: number, i: number) => D.thPath[t]![i]! - (i < 20 ? D.thOpen[t]! : D.thPath[t]![i - 20]!)
export type Leg = { t: number; a: number; b: number }
const LEGS: Leg[] = (() => {
  const o: Leg[] = []
  for (let i = 3; i < D.LEN; i++) { const top = D.THEMES.reduce((p, q) => (gain(q.i, i) > gain(p, i) ? q.i : p), 0), cur = o.at(-1); if (!cur) o.push({ t: top, a: 0, b: i }); else if (top !== cur.t && i - cur.a >= 10 && gain(top, i) > gain(cur.t, i) + 0.22) { cur.b = i; o.push({ t: top, a: i, b: i }) } else cur.b = i }
  return o
})()
export const legsAt = (k: number) => LEGS.filter((l) => l.a <= k).map((l) => ({ ...l, b: Math.min(k, l.b) }))
const upIn = (t: number, a: number, b: number) => D.inTheme[t]!.filter((s) => { const f = D.first(s); return f !== undefined && f >= a && f <= b })
export function RelayHead({ k }: { k: number }) { const l = legsAt(k).at(-1)!; return <><ThemeIcon t={l.t} />{D.THEMES[l.t]!.name}领 {l.b - l.a} 分</> }
export function Relay({ k, big }: { k: number; big: boolean }) {
  const { theme, setTheme, setStock } = useDesk(), [ref, { w, h }] = useSize(), [hov, setHov] = useState<number | null>(null)
  const legs = legsAt(k), led = [...new Set(legs.map((l) => l.t))], room = Math.max(4, Math.floor((h - 18) / 19)), others = D.THEMES.map((t) => t.i).filter((t) => !led.includes(t)).sort((a, b) => D.thUps(b, k).length - D.thUps(a, k).length)
  const recent = led.length > room ? led.filter((t) => [...new Set([...legs].reverse().map((l) => l.t))].slice(0, room).includes(t)) : led, base = [...recent, ...others.slice(0, Math.max(0, Math.min(big ? 16 : Math.max(room, 0), 16) - recent.length))], rows = theme !== null && !base.includes(theme) ? [...base.slice(0, -1), theme] : base
  const lh = (h - 18) / rows.length, x0 = 84, x1 = w - 30, X = (i: number) => x0 + (i / 240) * (x1 - x0), mx = 4.2, row = (t: number) => rows.indexOf(t), on = theme
  const area = (t: number, a: number, b: number) => { const y = (row(t) + 1) * lh - 2, H = lh - 5, p: string[] = []; for (let i = a; ; i = Math.min(b, i + 3)) { p.push(`L${X(i).toFixed(1)} ${(y - Math.sqrt(Math.min(1, Math.max(0, gain(t, i)) / mx)) * H).toFixed(1)}`); if (i >= b) break } return `M${X(a).toFixed(1)} ${y}${p.join('')}L${X(b).toFixed(1)} ${y}Z` }
  const long = legs.reduce((p, q) => (q.b - q.a > p.b - p.a ? q : p)), at = hov === null ? null : legs.find((l) => hov <= l.b) ?? legs.at(-1)!
  return (
    <div className="stackf relayv">
      <p className="rl">{at === null ? <><span>换了 {legs.length - 1} 棒</span><span>最长是<button type="button" onClick={() => setTheme(long.t)}><ThemeIcon t={long.t} />{D.THEMES[long.t]!.name}</button>{long.b - long.a} 分钟</span></> : <><b>{D.clock(at.a)}–{D.clock(at.b)}</b><span><ThemeIcon t={at.t} />{D.THEMES[at.t]!.name}领着</span><span>这段涨停 {upIn(at.t, at.a, at.b).length} 只</span></>}</p>
      <div className="rotbox wipe" ref={ref}>{w > 0 && h > 60 && <svg width={w} height={h} role="img" aria-label={legs.map((l) => `${D.clock(l.a)} 到 ${D.clock(l.b)} ${D.THEMES[l.t]!.name}`).join('，')}
        onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(), i = (((e.clientX - r.left) * (w / r.width) - x0) / (x1 - x0)) * 240; setHov(i >= 0 && i <= k ? i : null) }} onPointerLeave={() => setHov(null)}>
        {[0, 60, 120, 180, 240].map((i) => <g key={i}><path className="tickl" d={`M${X(i)} 0V${h - 16}`} /><text className="ax" x={X(i)} y={h - 4} textAnchor={i === 240 ? 'end' : i ? 'middle' : 'start'}>{i === 120 ? '午休' : D.clock(i)}</text></g>)}
        {rows.map((t) => { const y = (row(t) + 1) * lh, own = legs.filter((l) => l.t === t), n = D.thUps(t, k).length; return <g key={t} className="lane" data-off={(on !== null && on !== t) || undefined} data-led={own.length > 0 || undefined} onClick={() => setTheme(theme === t ? null : t)}>
          <rect className="hit" x={0} y={y - lh} width={w} height={lh} /><path className="base" d={`M${x0} ${y - 1.5}H${x1}`} /><path className="ga" d={area(t, 0, Math.max(1, k))} />
          {own.map((l) => <path key={l.a} className="gl" d={`${area(t, l.a, Math.max(l.a + 1, l.b))}M${X(l.a)} ${y - 3}H${X(Math.max(l.a + 1, l.b))}V${y}H${X(l.a)}Z`} />)}
          <g transform={`translate(2 ${y - lh / 2 - 7})`}><ThemeIcon t={t} size={14} /></g><text x={20} y={y - lh / 2 + 4}>{D.THEMES[t]!.name}</text><text className="ln" x={w - 3} y={y - lh / 2 + 4} textAnchor="end">{n || ''}</text>
        </g> })}
        {legs.slice(1).map((l, i) => { const p = legs[i]!; if (row(p.t) < 0 || row(l.t) < 0) return null; return <path key={l.a} className="baton" pathLength={1} d={`M${X(l.a)} ${(row(p.t) + 0.5) * lh}V${(row(l.t) + 0.5) * lh}`} /> })}
        {rows.map((t) => { const by = new Map<number, Stock[]>(); for (const s of upIn(t, 0, k)) { const b = Math.floor(D.first(s)! / 5); by.set(b, [...(by.get(b) ?? []), s]) } return [...by].map(([b, a]) => <circle key={`${t}-${b}`} className="upd" data-off={(on !== null && on !== t) || undefined} cx={X(b * 5 + 2)} cy={(row(t) + 0.5) * lh} r={Math.min(lh / 2 - 1, 1.6 * Math.sqrt(a.length) + 0.8)} onClick={(e) => { e.stopPropagation(); setStock(a[0]!) }}><title>{a.map((s) => `${D.clock(D.first(s)!)} ${s.name}`).join('、')}</title></circle>) })}
        {k < 240 && (() => { const l = legs.at(-1)!; return row(l.t) < 0 ? null : <circle className="now" cx={X(k)} cy={(row(l.t) + 0.5) * lh} r={4} /> })()}
        {hov !== null && <path className="cur" d={`M${X(hov)} 0V${h - 16}`} />}
      </svg>}</div>
    </div>
  )
}

// ---- 封得牢吗：每只一条带子，越粗封单越多；薄到门槛以下就变黄 ----
type Spell = { s: Stock; min: number; broke: boolean }
const STEP = 3
const amtRow = new Map(D.STOCKS.filter((s) => s.seals.length).map((s) => [s, Float64Array.from({ length: D.LEN }, (_, k) => D.sealAmt(s, k))]))
const peakRow = new Map([...amtRow].map(([s, a]) => { let p = 0; return [s, a.map((v) => (p = Math.max(p, v)))] }))
const leftOf = (s: Stock, k: number) => { const p = peakRow.get(s)![k]!; return p ? amtRow.get(s)![k]! / p : 0 }
export const shaky = (k: number, thr: number, all: readonly Stock[]) => all.filter((s) => D.isUp(s, k) && leftOf(s, k) < thr)
export function Hold({ k, thr, setThr }: { k: number; thr: number; setThr: (v: number) => void }) {
  const { theme, stock, setStock } = useDesk(), [ref, { w }] = useSize()
  const list = useMemo(() => D.STOCKS.filter((s) => (theme === null || s.t === theme) && s.seals.length && s.seals[0]!.at <= k), [k, theme])
  const rows = useMemo(() => list.map((s) => { const up = D.isUp(s, k), left = leftOf(s, k); return { s, up, left, g: !up ? 2 : left < thr ? 0 : 1 } }).sort((a, b) => a.g - b.g || (a.g === 0 ? a.left - b.left : a.g === 1 ? D.sealAmt(b.s, k) - D.sealAmt(a.s, k) : D.opens(a.s, k) - D.opens(b.s, k))), [list, k, thr])
  // 薄过的后来炸没炸：每封一次算一回
  const seen = useMemo(() => { const o: Spell[] = []; for (const s of list) for (const q of s.seals) if (q.at <= k) { let min = 1; for (let i = q.at; i < Math.min(q.to, k + 1); i++) min = Math.min(min, leftOf(s, i)); o.push({ s, min, broke: q.to <= k }) } return o }, [list, k])
  const thinN = seen.filter((q) => q.min < thr), fat = seen.filter((q) => q.min >= thr), bad = rows.filter((r) => r.g === 0).length, mx = Math.max(1, ...rows.map((r) => peakRow.get(r.s)![k]!))
  if (!rows.length) return <None />
  const RH = 21, x0 = 122, x1 = Math.max(x0 + 40, w - 118), X = (i: number) => (i / Math.max(60, k)) * (x1 - x0) // 早上只铺到现在，条子不挤在左边
  const ribbon = (s: Stock) => { const a = amtRow.get(s)!, one = (test: (i: number) => boolean) => { let d = '', run: number[] = []; const end = () => { if (run.length) { const y = (i: number) => Math.max(0.6, Math.sqrt(a[i]! / mx) * 8.5), r = run.length > 1 ? run : [run[0]!, Math.min(k, run[0]! + 1)]; d += `M${r.map((i) => `${X(i).toFixed(1)} ${(10 - y(run.includes(i) ? i : run[0]!)).toFixed(1)}`).join('L')}L${[...r].reverse().map((i) => `${X(i).toFixed(1)} ${(10 + y(run.includes(i) ? i : run[0]!)).toFixed(1)}`).join('L')}Z` } run = [] }; for (let i = 0; i <= k; i++) { if (!a[i] || !test(i)) end(); else if (!run.length || i % STEP === 0 || i === k || !a[i + 1]) run.push(i) } end(); return d }; return [one(() => true), one((i) => leftOf(s, i) < thr)] as const }
  return (
    <div className="stackf holdv">
      <div className="scrub"><span>封单剩不到</span><input type="range" min={1} max={9} step={0.5} value={thr * 10} aria-label="封单剩不到几成算不稳" aria-valuetext={`${thr * 10} 成`} onChange={(e) => setThr(Number(e.target.value) / 10)} /><b>{thr * 10} 成</b></div>
      <div className="hsay"><b data-bad={bad > 0 || undefined}><Roll v={bad} /></b><span>只不稳</span><p><i style={{ width: `${(thinN.filter((q) => q.broke).length / Math.max(1, thinN.length)) * 100}%` }} data-k="thin" /><span>薄过的 {thinN.length} 回，炸了 {thinN.filter((q) => q.broke).length}</span></p><p><i style={{ width: `${(fat.filter((q) => q.broke).length / Math.max(1, fat.length)) * 100}%` }} /><span>没薄过的 {fat.length} 回，炸了 {fat.filter((q) => q.broke).length}</span></p></div>
      <div className="holds"><div ref={ref} style={{ height: rows.length * RH }}>{w > 0 && rows.map(({ s, up, left, g }, n) => { const [all, thinP] = ribbon(s), op = D.opens(s, k); return (
        <button type="button" key={s.code} data-g={g} aria-pressed={s === stock} style={{ transform: `translateY(${n * RH}px)` }} onClick={() => setStock(s)} aria-label={`${s.name} ${up ? `封单 ${yi(D.sealAmt(s, k))}，剩 ${(left * 10).toFixed(0)} 成` : '炸板'}，开过 ${op} 次`}>
          <span className="nm"><i><ThemeIcon t={s.t} size={13} /></i>{s.name}{s.boards > 1 ? <StreakBadge streak={s.boards} /> : null}</span>
          <svg width={x1 - x0} height={20} aria-hidden><path className="hb" d={`M${X(s.seals[0]!.at)} 10H${X(k)}`} /><path className="hr" d={all} /><path className="hy" d={thinP} /></svg>
          <span className="ha">{up ? yi(D.sealAmt(s, k)) : '—'}</span><b>{up ? (left > 0.955 ? '满' : `${(left * 10).toFixed(left < 0.095 ? 1 : 0)} 成`) : '炸了'}</b><small>{op ? `开${op}` : ''}</small>
        </button>) })}</div></div>
    </div>
  )
}
