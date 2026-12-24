// 板块轮动和谁带谁。轮动图：往右是比大盘强，往上是还在变强；拖日期看它们怎么转。
// 谁带谁：带头的题材大涨那些天以后，别的题材第几天跟着强，跟平时比多几成。
import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Pause, Play } from 'lucide-react'
import { MatrixHeat, ThemeHeatMatrix } from '../src/quant/index.ts'
import * as D from './data.ts'
import type { Pair } from './data.ts'
import { HEAT_CELL_LABELS, MATRIX_LABELS } from './labels.ts'
import { ThemeIcon, pc, tone, useDesk, useSize } from './parts.tsx'
import { themeRows } from './pre.tsx'

const QUAD = [['领涨', 1, 1], ['走弱', 1, -1], ['落后', -1, -1], ['转强', -1, 1]] as const
export const quadOf = (t: number, d: number) => { const [x, y] = D.rot(t, d); return x >= 0 ? (y >= 0 ? 0 : 1) : y >= 0 ? 3 : 2 }

export function Rotation() {
  const { theme, setTheme } = useDesk(), [ref, { w, h }] = useSize(), [d, setD] = useState(D.LASTD), [play, setPlay] = useState(false), [over, setOver] = useState<number | null>(null)
  const first = D.LASTD - 60, on = over ?? theme
  useEffect(() => {
    if (!play) return
    let id = 0, t0 = 0; const go = (t: number) => { const dt = t0 ? (t - t0) / 1000 : 0; t0 = t; setD((v) => { const n = v + dt * 5; if (n >= D.LASTD) { setPlay(false); return D.LASTD } return n }); id = requestAnimationFrame(go) }
    id = requestAnimationFrame(go); return () => cancelAnimationFrame(id)
  }, [play])
  const [mx, my] = useMemo(() => { let a = 1, b = 1; for (let i = first - 6; i <= D.LASTD; i++) for (const t of D.THEMES) { const [x, y] = D.rot(t.i, i); a = Math.max(a, Math.abs(x)); b = Math.max(b, Math.abs(y)) } return [a * 1.08, b * 1.12] }, [first])
  // 中间稍微拉开：多数题材挤在中心附近
  const sq = (v: number, m: number) => Math.sign(v) * (Math.abs(v) / m) ** 0.72, X = (v: number) => w / 2 + sq(v, mx) * (w / 2 - 34), Y = (v: number) => h / 2 - sq(v, my) * (h / 2 - 22)
  const heads = D.THEMES.map((t) => { const [x, y] = D.rot(t.i, d); return { t: t.i, x: X(x), y: Y(y), vx: x, vy: y } })
  // 名字撞在一起就上下挪开
  const lab = [...heads].sort((a, b) => a.y - b.y).map((p) => ({ ...p, lx: Math.min(p.x + 9, w - 84), ly: p.y }))
  lab.forEach((p, i) => { p.ly = Math.max(10, p.y - 6); for (const q of lab.slice(0, i)) if (Math.abs(p.lx - q.lx) < 80 && p.ly < q.ly + 18) p.ly = q.ly + 18 })
  for (let i = lab.length - 1, lim = h - 10; i >= 0; i--) { const p = lab[i]!; if (p.ly > lim) { p.ly = lim; lim -= 18 } }
  const day = Math.round(d), groups = QUAD.map((_, i) => D.THEMES.filter((t) => quadOf(t.i, day) === i))
  return (
    <div className="stackf rotv">
      <div className="rotbox" ref={ref}>
        {w > 0 && h > 60 && <svg width={w} height={h} role="img" aria-label={`${D.DAYS2[day]} 板块轮动：${QUAD.map(([n], i) => `${n} ${groups[i]!.map((t) => t.name).join('、') || '没有'}`).join('；')}`}>
          <rect x={w / 2} y={0} width={w / 2} height={h / 2} className="q0" /><rect x={0} y={h / 2} width={w / 2} height={h / 2} className="q2" />
          <path className="axis" d={`M${w / 2} 0V${h}M0 ${h / 2}H${w}`} />
          {QUAD.map(([n, x, y], i) => <text key={n} className="qn" x={x > 0 ? (y > 0 ? w / 2 + 8 : w - 10) : 10} y={y > 0 ? 18 : h - 10} textAnchor={x > 0 && y < 0 ? 'end' : 'start'}>{n} {groups[i]!.length}</text>)}
          <text className="ax" x={w - 10} y={h / 2 - 6} textAnchor="end">比大盘强 →</text><text className="ax" x={w / 2 - 6} y={12} textAnchor="end">↑ 还在变强</text>
          {lab.map((p) => {
            const q = quadOf(p.t, d), dim = on !== null && on !== p.t, long = on === p.t ? 12 : 4
            const tail = Array.from({ length: long * 4 + 1 }, (_, j) => D.rot(p.t, Math.max(14, d - long + j / 4))).map(([x, y]) => [X(x), Y(y)] as const)
            return <g key={p.t} className={`q${q}t`} data-dim={dim || undefined} data-on={on === p.t || undefined} onPointerEnter={() => setOver(p.t)} onPointerLeave={() => setOver(null)} onClick={() => setTheme(theme === p.t ? null : p.t)}>
              {tail.slice(1).map((b, j) => <line key={j} x1={tail[j]![0]} y1={tail[j]![1]} x2={b[0]} y2={b[1]} strokeWidth={0.8 + (j / tail.length) * 2.2} opacity={0.12 + (j / tail.length) * 0.75} />)}
              <circle cx={p.x} cy={p.y} r={4.5} />{Math.abs(p.ly - p.y) > 7 ? <line x1={p.x} y1={p.y} x2={p.x + 9} y2={p.ly} strokeWidth={0.8} opacity={0.5} /> : null}
              <g transform={`translate(${p.lx} ${p.ly - 9})`}><rect width={p.t === 3 || p.t === 6 || p.t === 7 ? 74 : 62} height={18} className="hit" /><g transform="translate(2 2)"><ThemeIcon t={p.t} size={14} /></g><text x={20} y={13}>{D.THEMES[p.t]!.name}</text></g>
            </g>
          })}
        </svg>}
      </div>
      <div className="scrub"><button type="button" className="ico" aria-label={play ? '停' : '放一遍'} onClick={() => { if (!play && d >= D.LASTD) setD(first); setPlay(!play) }}>{play ? <Pause size={14} /> : <Play size={14} />}</button><input type="range" min={first} max={D.LASTD} step={0.1} value={d} aria-label="看哪一天" aria-valuetext={D.DAYS2[day]} onChange={(e) => { setPlay(false); setD(Number(e.target.value)) }} /><b>{D.DAYS2[day]}</b></div>
    </div>
  )
}

/** 每天谁最强：一列一天，从上到下按当天强弱排；同一个题材连成一条线。 */
export function RankLines() {
  const { theme, setTheme } = useDesk(), [ref, { w, h }] = useSize(), n = 16, [over, setOver] = useState<number | null>(null), on = over ?? theme
  const cols = useMemo(() => Array.from({ length: n }, (_, j) => { const d = D.LASTD - n + 1 + j, o = D.THEMES.map((t) => t.i).sort((a, b) => D.rot(b, d)[0] - D.rot(a, d)[0]); return { d, rank: D.THEMES.map((t) => o.indexOf(t.i)) } }), [])
  const X = (j: number) => 14 + (j / (n - 1)) * (w - 118), Y = (r: number) => 14 + (r / 15) * (h - 38), now = cols[n - 1]!.rank, was = cols[0]!.rank
  return <div className="rotbox" ref={ref}>{w > 0 && h > 60 && <svg width={w} height={h} role="img" aria-label="16 天里每个题材的强弱名次">
    {cols.map((c, j) => (j % 3 === 0 || j === n - 1) && <text key={c.d} className="ax" x={X(j)} y={h - 4} textAnchor="middle">{D.DAYS2[c.d]}</text>)}
    {D.THEMES.map(({ i: t, name }) => { const mv = was[t]! - now[t]!, hot = on === null ? now[t]! < 3 || mv >= 7 : on === t; return <g key={t} className={mv > 0 ? 'q0t' : 'q2t'} data-dim={!hot || undefined} data-on={on === t || undefined} onPointerEnter={() => setOver(t)} onPointerLeave={() => setOver(null)} onClick={() => setTheme(theme === t ? null : t)}>
      <path fill="none" strokeWidth={hot ? 2.4 : 1.2} d={cols.map((c, j) => { const y = Y(c.rank[t]!); if (!j) return `M${X(0)} ${y}`; const px = X(j - 1), py = Y(cols[j - 1]!.rank[t]!), m = (px + X(j)) / 2; return `C${m} ${py} ${m} ${y} ${X(j)} ${y}` }).join('')} />
      {cols.map((c, j) => <circle key={j} cx={X(j)} cy={Y(c.rank[t]!)} r={hot ? 3 : 1.6} />)}
      <g transform={`translate(${w - 96} ${Y(now[t]!) - 9})`}><rect width={94} height={18} className="hit" /><g transform="translate(2 2)"><ThemeIcon t={t} size={14} /></g><text x={20} y={13}>{name}</text><text x={92} y={13} textAnchor="end" className="mv">{mv ? `${mv > 0 ? '▲' : '▼'}${Math.abs(mv)}` : ''}</text></g>
    </g> })}
  </svg>}</div>
}
const hist = D.PAST.slice(-19)
export function HeatGrid({ big }: { big: boolean }) {
  const { setTheme } = useDesk(), days = big ? hist : hist.slice(-7), rows = useMemo(() => themeRows(days, D.TODAYP.byTheme), [big])
  return <ThemeHeatMatrix dates={[...days.map((p) => p.day), D.TODAY]} rows={rows} labels={MATRIX_LABELS} onSelect={(r) => setTheme(Number(r.id.slice(1)))} />
}

// ---- 谁带谁 ----
const memo = new Map<string, Pair[]>()
/** 每一对题材只留最像样的那一天。 */
export const bestPairs = (x: number) => {
  const key = x.toFixed(1); if (memo.has(key)) return memo.get(key)!
  const o: Pair[] = []; for (const a of D.THEMES) for (const b of D.THEMES) if (a !== b) o.push([0, 1, 2, 3].map((l) => D.pair(a.i, b.i, l, x)).reduce((p, q) => (q.t > p.t ? q : p)))
  // 当天一起动的两边是一回事，只留一条
  const once = o.filter((p) => p.lag > 0 || p.a < p.b); o.length = 0; o.push(...once.sort((p, q) => q.t - p.t)); memo.set(key, o); return o
}
export const lagName = (l: number) => (l === 0 ? '当天' : l === 1 ? '第二天' : l === 2 ? '第三天' : '第四天')
export const sureOf = (p: Pair) => (p.t >= D.SURE ? 2 : p.t >= D.MAYBE ? 1 : 0)
const Dots = ({ p }: { p: Pair }) => <span className="dots" data-n={sureOf(p)} title={['看不出关系', '像是有关系', '靠得住'][sureOf(p)]}><i /><i /><i /></span>
const tenths = (v: number) => `${(v * 10).toFixed(1).replace('.0', '')} 成`

export function Leads({ big }: { big: boolean }) {
  const { theme, setTheme } = useDesk(), [x, setX] = useState(1), all = bestPairs(x)
  const near = all.filter((p) => theme === null || p.a === theme || p.b === theme), list = near.slice(0, big ? 24 : 11)
  const [pick, setPick] = useState<string | null>(null), cur = near.find((p) => `${p.a}-${p.b}` === pick) ?? near[0]!
  const lags = useMemo(() => [0, 1, 2, 3].map((l) => D.pair(cur.a, cur.b, l, x)), [cur.a, cur.b, x])
  return (
    <div className="stackf leads">
      <div className="scrub"><span>带头的比大盘多涨</span><input type="range" min={0.5} max={3} step={0.1} value={x} aria-label="带头的至少比大盘多涨多少" aria-valuetext={`${x.toFixed(1)}%`} onChange={(e) => setX(Number(e.target.value))} /><b>{x.toFixed(1)}%</b></div>
      <div className="lbody">
        <ul className="plist">{list.map((p) => { const ok = sureOf(p) > 0, id = `${p.a}-${p.b}`; return <li key={id} data-ok={ok || undefined}><button type="button" aria-pressed={p === cur} title={`${p.n} 次里跟了 ${p.hit} 次`} onClick={() => setPick(id)}><span className="nm"><i><ThemeIcon t={p.a} size={15} /></i>{D.THEMES[p.a]!.name}</span><em data-lag={p.lag}><ArrowRight size={13} /><small>{lagName(p.lag)}</small></em><span className="nm"><i><ThemeIcon t={p.b} size={15} /></i>{D.THEMES[p.b]!.name}</span><span className="rate"><i style={{ width: `${p.rate * 100}%` }} /><s style={{ left: `${p.usual * 100}%` }} /></span><b>{p.n ? tenths(p.rate) : '—'}</b><Dots p={p} /></button></li> })}</ul>
        <Echo p={cur} x={x} lags={lags} onTheme={setTheme} />
      </div>
    </div>
  )
}
/** 把带头大涨的那些天对齐到同一点，看跟着的那个后面几天怎么走。 */
function Echo({ p, x, lags, onTheme }: { p: Pair; x: number; lags: Pair[]; onTheme: (t: number) => void }) {
  const [ref, { w, h }] = useSize(), ev = useMemo(() => D.eventsOf(p.a, x), [p.a, x])
  const lines = useMemo(() => ev.map((d) => { let s = 0; return [-1, 0, 1, 2, 3, 4, 5].map((o) => (o < 0 ? 0 : (s += D.EX[p.b]![d + o]!))) }), [ev, p.b])
  const mean = Array.from({ length: 7 }, (_, j) => D.sum(lines, (l) => l[j]!) / Math.max(1, lines.length)), lead = Array.from({ length: 7 }, (_, j) => D.sum(ev, (d) => { let s = 0; for (let o = 0; o < j; o++) s += D.EX[p.a]![d + o]!; return s }) / Math.max(1, ev.length))
  const top = Math.max(3, ...mean.map(Math.abs), ...lead.map(Math.abs)) * 1.25, X = (j: number) => 34 + (j / 6) * (w - 74), Y = (v: number) => h / 2 - Math.max(-1, Math.min(1, v / top)) * (h / 2 - 16), path = (a: number[]) => a.map((v, j) => `${j ? 'L' : 'M'}${X(j).toFixed(1)} ${Y(v).toFixed(1)}`).join('')
  const na = D.THEMES[p.a]!.name, nb = D.THEMES[p.b]!.name, ok = sureOf(p) > 0 && p.n >= 8
  return (
    <div className="echo">
      <p className="say">{ok ? <><button type="button" onClick={() => onTheme(p.a)}><ThemeIcon t={p.a} />{na}</button>大涨，<b>{lagName(p.lag)}</b><button type="button" onClick={() => onTheme(p.b)}><ThemeIcon t={p.b} />{nb}</button>有 <b>{tenths(p.rate)}</b>更强<small>平时 {tenths(p.usual)} · {p.n} 次</small></> : <>{na}和{nb}：{p.n < 8 ? `只有 ${p.n} 次，太少` : '看不出关系，可能是碰巧'}</>}</p>
      <div className="rotbox" ref={ref}>{w > 0 && h > 60 && <svg width={w} height={h} role="img" aria-label={`${na}大涨后 5 天，${nb}平均比大盘多涨 ${mean[6]!.toFixed(1)}%`}>
        <rect className="q0" x={X(p.lag + 0.5)} y={0} width={X(1) - X(0)} height={h - 14} /><path className="axis" d={`M34 ${Y(0)}H${w - 40}M${X(1)} 0V${h - 14}`} />
        <g className="faint">{lines.map((l, i) => <path key={i} d={path(l)} fill="none" />)}</g>
        <path className="la" d={path(lead)} fill="none" /><path className="lb" d={path(mean)} fill="none" />{mean.map((v, j) => <circle key={j} className="lbd" cx={X(j)} cy={Y(v)} r={3} />)}
        {['', '大涨', '+1 天', '+2 天', '+3 天', '+4 天', '+5 天'].map((t, j) => <text key={t} className="ax" x={X(j)} y={h - 2} textAnchor="middle">{t}</text>)}
        <text className="ax" x={30} y={Y(top * 0.8) + 4} textAnchor="end">{pc(top * 0.8, 0)}</text><text className="ax" x={30} y={Y(-top * 0.8) + 4} textAnchor="end">{pc(-top * 0.8, 0)}</text>
        <g className="lat" transform={`translate(${w - 36} ${Y(lead[6]!) - (lead[6]! >= mean[6]! ? 12 : 0)})`}><ThemeIcon t={p.a} size={16} /></g><g className="lbt" transform={`translate(${w - 36} ${Y(mean[6]!) - (lead[6]! >= mean[6]! ? 2 : 14)})`}><ThemeIcon t={p.b} size={16} /></g>
      </svg>}</div>
      <div className="lags">{lags.map((q) => <div key={q.lag} data-on={(q.lag === p.lag && ok) || undefined}><span>{lagName(q.lag)}</span><em><i style={{ height: `${q.rate * 100}%` }} /><s style={{ bottom: `${q.usual * 100}%` }} /></em><b>{q.n ? tenths(q.rate) : '—'}</b></div>)}</div>
    </div>
  )
}
export function LeadGrid() {
  const { setTheme } = useDesk(), all = bestPairs(1)
  const rows = useMemo(() => D.THEMES.map((a) => ({ id: String(a.i), label: a.name, cells: D.THEMES.map((b) => { if (a === b) return null; const p = all.find((q) => (q.a === a.i && q.b === b.i) || (q.lag === 0 && q.a === b.i && q.b === a.i)), v = p ? Math.max(4, Math.round((p.rate - p.usual) * 100)) : 0; return p && sureOf(p) > 0 ? { value: v, text: `${p.lag ? `+${p.lag}天` : '当天'}`, reason: `${lagName(p.lag)} ${tenths(p.rate)}更强，平时 ${tenths(p.usual)}，${p.n} 次${sureOf(p) > 1 ? '' : '，只能算像'}` } : { value: 0, text: '', reason: '看不出关系' } }) })), [all])
  return <MatrixHeat columns={D.THEMES.map((t) => ({ id: String(t.i), label: t.name }))} rows={rows} scale="sequential" domain={[0, 32]} labels={HEAT_CELL_LABELS} onSelect={(r) => setTheme(Number(r))} />
}
/** 明天轮到谁：隔 1 天的看今天，隔 2 天的看昨天，隔 3 天的看前天，那天带头的大涨过才算。 */
const firedOn = (p: Pair) => D.exAt(p.a, D.LASTD + 1 - p.lag), SAY = ['', '今天', '昨天', '前天']
export const fired = (p: Pair, x = 1) => sureOf(p) > 0 && p.lag > 0 && firedOn(p) >= x
export function Tomorrow() {
  const { theme, setTheme, setStock } = useDesk(), x = 1, all = bestPairs(x).filter((p) => sureOf(p) > 0 && p.lag > 0 && (theme === null || p.a === theme || p.b === theme))
  const rows = all.map((p) => ({ p, ex: firedOn(p), on: fired(p, x) })).sort((a, b) => Number(b.on) - Number(a.on) || b.p.rate - a.p.rate)
  if (!rows.length) return <p className="none">{D.THEMES[theme!]!.name}没有够得上的配对</p>
  return <div className="tomo">{rows.map(({ p, ex, on }) => <article key={`${p.a}-${p.b}`} data-on={on || undefined}>
    <button type="button" onClick={() => setTheme(p.b)}><span><i data-tone={tone(ex)}><ThemeIcon t={p.a} size={24} /></i>{D.THEMES[p.a]!.name}<small>{SAY[p.lag]} {pc(ex, 1)}</small></span><em><ArrowRight size={18} /><small>{lagName(p.lag)}</small><Dots p={p} /></em><span><i><ThemeIcon t={p.b} size={24} /></i>{D.THEMES[p.b]!.name}<small>{on ? `明天 ${tenths(p.rate)}更强` : `${SAY[p.lag]}没触发`}</small></span></button>
    <div>{[...D.inTheme[p.b]!].sort((a, b) => b.boards - a.boards || b.path[240]! - a.path[240]!).slice(0, 4).map((s) => <button type="button" key={s.code} onClick={() => setStock(s)}>{s.name}<b data-tone={tone(s.path[240]!)}>{pc(s.path[240]!, 1)}</b></button>)}</div>
  </article>)}</div>
}
