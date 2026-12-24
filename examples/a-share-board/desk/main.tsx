// 盘前、盘中、盘后三张工作台的入口。「开盘半小时」是原来那 47 张图，跟工作台轮流显示：
// 两边各有一份样式表，切到哪边就只开哪边的。
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { ChartNoAxesCombined, Moon, Pause, Play, Search, Sunrise, Sun, X } from 'lucide-react'
import './desk.css'
import { installThemeRestyle, installTruncationTitles } from '../src/index.ts'
import * as D from './data.ts'
import { LiveDesk, PulseStrip } from './live.tsx'
import { Desk, Rail, ThemeBar, ThemeIcon, pc, tone } from './parts.tsx'
import { PostDesk, Recap } from './post.tsx'
import { PreDesk } from './pre.tsx'

const TABS = [['pre', '盘前', Sunrise], ['live', '盘中', Sun], ['post', '盘后', Moon], ['half', '开盘半小时', ChartNoAxesCombined]] as const
type Mode = (typeof TABS)[number][0]
function show(m: Mode) {
  const b = document.querySelector<HTMLLinkElement>('#css-board'), d = document.querySelector<HTMLLinkElement>('#css-desk'), half = m === 'half'
  if (b) b.disabled = !half
  if (d) d.disabled = half
  document.documentElement.dataset.mode = m
  if (half) dispatchEvent(new Event('resize'))
}
const fromHash = (): Mode => TABS.find(([id]) => `#${id}` === location.hash)?.[0] ?? 'live'

const IDX = ([['上证', 0.62, 3], ['深成', 0.97, 5], ['创业板', 1.18, 8], ['科创 50', 1.45, 13], ['中证 2000', 0.94, 21]] as const).map(([n, b, q]) => ({ n, p: D.mkPath.map((v, k) => v * b * 0.34 + 0.12 * Math.sin(k / 21 + q) * Math.min(1, k / 20)) }))
function Index({ k, pre, short }: { k: number; pre: boolean; short: boolean }) {
  return <div className="idx">{(short ? IDX.filter((_, i) => i % 2 === 0) : IDX).map(({ n, p }) => { const v = pre ? p[0]! : p[k]!, W = 54; let hi = 0.2, lo = -0.2; for (let i = 0; i <= k; i++) { hi = Math.max(hi, p[i]!); lo = Math.min(lo, p[i]!) } const y = (q: number) => 17 - ((q - lo) / (hi - lo)) * 16; let d = ''; for (let i = 0; i <= (pre ? 0 : k); i += 3) d += `${d ? 'L' : 'M'}${((i / 240) * W).toFixed(1)} ${y(p[i]!).toFixed(1)}`; return <span key={n} data-tone={tone(v)}>{n}<svg width={W} height={18} aria-hidden><path className="zero" d={`M0 ${y(0)}H${W}`} /><path d={d} /></svg><b>{pc(v)}</b></span> })}</div>
}
const UPS = Array.from({ length: 81 }, (_, i) => D.ups(i * 3).length), DNS = Array.from({ length: 81 }, (_, i) => D.broken(i * 3).length), UMX = Math.max(...UPS)
/** 时间条：底下的影子是每一刻的涨停只数，拖到哪，整屏就回到那一刻。 */
function Clock({ k, setK }: { k: number; setK: (f: (k: number) => number) => void }) {
  const [play, setPlay] = useState(false)
  useEffect(() => { if (!play) return; const id = setInterval(() => setK((v) => { if (v >= 240) { setPlay(false); return 240 } return Math.min(240, v + 2) }), 160); return () => clearInterval(id) }, [play, setK])
  const area = (a: number[]) => `M0 30${a.map((v, i) => `L${i * 5} ${30 - (v / UMX) * 28}`).join('')}L400 30Z`
  return <div className="clock"><button type="button" className="ico" aria-label={play ? '停' : '从这里往后放'} onClick={() => { if (!play && k >= 240) setK(() => 0); setPlay(!play) }}>{play ? <Pause size={14} /> : <Play size={14} />}</button><b>{D.clock(k)}</b>
    <div className="track"><svg viewBox="0 0 400 30" preserveAspectRatio="none" aria-hidden><path className="u" d={area(UPS)} /><path className="d" d={area(DNS)} /></svg><i style={{ left: `${(k / 240) * 100}%` }} /><input type="range" min={0} max={240} value={k} aria-label="看几点" aria-valuetext={D.clock(k)} onChange={(e) => { const v = Number(e.target.value); setPlay(false); setK(() => v) }} /></div>
    <span className="ticks"><small>9:30</small><small>10:30</small><small>13:00</small><small>14:00</small><small>15:00</small></span></div>
}
function Find({ onPick }: { onPick: (s: D.Stock | number) => void }) {
  const [q, setQ] = useState(''), [i, setI] = useState(0), ref = useRef<HTMLInputElement>(null)
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key === '/' && !(e.target as HTMLElement).matches('input,textarea') && document.documentElement.dataset.mode !== 'half') { e.preventDefault(); ref.current?.focus() } }; addEventListener('keydown', f); return () => removeEventListener('keydown', f) }, [])
  const hit = useMemo(() => { const w = q.trim().toLowerCase(); return w ? [...D.THEMES.filter((t) => t.name.includes(w)).map((t) => ({ id: `t${t.i}`, t: t.i, name: t.name, sub: '题材', v: t.i as D.Stock | number })), ...D.STOCKS.filter((s) => s.name.toLowerCase().includes(w) || s.code.toLowerCase().includes(w) || s.reason.includes(w)).map((s) => ({ id: s.code, t: s.t, name: s.name, sub: s.reason, v: s as D.Stock | number }))].slice(0, 9) : [] }, [q])
  const go = (n: number) => { const h = hit[n]; if (h) { onPick(h.v); setQ(''); ref.current?.blur() } }
  return <div className="find"><Search size={13} /><input ref={ref} value={q} placeholder="股票、题材、原因" aria-label="搜股票、题材或涨停原因" role="combobox" aria-expanded={hit.length > 0} aria-controls="wk-hits" aria-activedescendant={hit[i] ? `wk-${hit[i]!.id}` : undefined} onChange={(e) => { setQ(e.target.value); setI(0) }} onKeyDown={(e) => { if (e.nativeEvent.isComposing) return; if (e.key === 'ArrowDown') { e.preventDefault(); setI(Math.min(hit.length - 1, i + 1)) } else if (e.key === 'ArrowUp') { e.preventDefault(); setI(Math.max(0, i - 1)) } else if (e.key === 'Enter') go(i); else if (e.key === 'Escape') { e.stopPropagation(); setQ('') } }} />
    {hit.length > 0 && <ul id="wk-hits" role="listbox">{hit.map((h, n) => <li key={h.id} id={`wk-${h.id}`} role="option" aria-selected={n === i} onPointerDown={(e) => { e.preventDefault(); go(n) }}><ThemeIcon t={h.t} />{h.name}<small>{h.sub}</small></li>)}</ul>}</div>
}

function App() {
  const [mode, setMode] = useState<Mode>(fromHash), [k, setK] = useState(240), [stock, setStock] = useState(() => [...D.yest].sort((a, b) => b.y - a.y)[0]!), [theme, setTheme] = useState<number | null>(null), [big, setBig] = useState<string | null>(null)
  const go = useCallback((m: Mode) => { flushSync(() => { setMode(m); setBig(null) }); show(m); try { history.replaceState(null, '', `#${m}`) } catch { /* 嵌在别的页面里时改不了地址，不影响用 */ } }, [])
  useEffect(() => { show(mode) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const f = () => go(fromHash()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [go])
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key !== 'Escape' || document.documentElement.dataset.mode === 'half') return; if (big) setBig(null); else setTheme(null) }; addEventListener('keydown', f); return () => removeEventListener('keydown', f) }, [big])
  const pre = mode === 'pre', at = pre ? 0 : mode === 'post' ? 240 : k, state = useMemo(() => ({ k: at, stock, setStock, theme, setTheme, pre }), [at, stock, theme, pre])
  const nav = <nav aria-label="看哪一段">{TABS.map(([id, n, I]) => <button type="button" key={id} aria-current={mode === id ? 'page' : undefined} onClick={() => go(id)}><I size={15} strokeWidth={1.7} aria-hidden />{n}</button>)}</nav>
  if (mode === 'half') return <header className="wkbar">{nav}</header>
  return (
    <Desk.Provider value={state}>
      <header className="wkbar">{nav}<Index k={at} pre={pre} short={mode === 'live'} />{mode === 'live' ? <Clock k={k} setK={setK} /> : <span className="grow" />}{theme !== null && <button type="button" className="only" onClick={() => setTheme(null)}><ThemeIcon t={theme} />只看{D.THEMES[theme]!.name}<X size={13} /></button>}<Find onPick={(v) => (typeof v === 'number' ? setTheme(v) : setStock(v))} /><small className="fake">数据是编的</small></header>
      <ThemeBar />
      {mode === 'live' ? <PulseStrip k={k} /> : mode === 'post' ? <Recap /> : null}
      <main>{pre ? <PreDesk big={big} onBig={setBig} /> : mode === 'live' ? <LiveDesk k={k} big={big} onBig={setBig} /> : <PostDesk big={big} onBig={setBig} />}<Rail /></main>
    </Desk.Provider>
  )
}
document.documentElement.dataset.theme = 'graphite'
document.documentElement.dataset.updown = 'cn'
installTruncationTitles()
installThemeRestyle()
const el = document.createElement('div'); el.id = 'wk'; document.body.prepend(el)
// 版面按 1600 宽排，窗口窄就整体缩小，格子里的列不用再砍
const scale = () => el.style.setProperty('--z', String(Math.max(0.8, Math.min(1, innerWidth / 1600))))
scale(); addEventListener('resize', scale)
createRoot(el).render(<App />)
