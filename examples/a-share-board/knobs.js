// 拧一下：一个滑块带动整张图。拖动时方块当场淡出或回来，右边的数字和曲线一起变。
// 滑块停在哪，换看法、重放之后都还在哪。
//
// 一个 knob 至少要有 ask、label、min、max、step、v0、fmt、pre（档位）。
// 能落到个股的，给 pool（谁参加）、keep（留不留）、hit（算不算成了）、good（“成了”怎么说），其余自动算。
// 落不到个股的，自己给 at3（三个数）、rate（停在 x 时的结果，[样本数, 0 到 1]）、all（拿来比的那个数）。
// line 给出图上那根能拖的线：[位置, 起点, 终点]；axis 是 "y" 时是横线。side 是 1 表示留下的在后面，-1 在前面。
const pct = (v) => Math.round(v * 100) + "%";
const KNOBS = {
  竞价: { ask: "高开多少，追进去才划算", label: "高开至少", min: -3, max: 8, step: 0.1, v0: 2, fmt: (x) => (x > 0 ? "+" : "") + x.toFixed(1) + "%", pre: [["平开", 0], ["高开 3%", 3], ["高开 6%", 6]],
    pool: () => flat, keep: (s, x) => s.au >= x, hit: (s, f) => chg(s, f) > s.au, good: "现在比开盘高", line: (x) => [qx(x), 10, 600], side: 1 },
  几点涨停: { ask: "早封的，是不是更牢", label: "几点前封板", min: 0, max: 22, step: 1, v0: 5, fmt: (x) => at(Math.round(x)), pre: [["开盘 3 分钟", 2], ["前 10 分钟", 10], ["到现在", 22]],
    pool: (f) => flat.filter((s) => s.e && s.e.m <= f), keep: (s, x) => !s.e || s.e.m <= x, hit: (s) => !s.e.x, good: "封住没炸", line: (x) => [98 + x * 39.5 + 37, 0, 592], side: -1, from: 98 },
  资金对涨幅: { ask: "只看大成交，涨的是真有人买吗", label: "成交至少", min: 0, max: 70, step: 1, v0: 20, fmt: (x) => Math.round(x) + " 亿", pre: [["全看", 0], ["20 亿", 20], ["50 亿", 50]],
    pool: (f) => flat.filter((s) => chg(s, f) > 0), only: (s, f) => chg(s, f) > 0, keep: (s, x, f) => turn(s, f) >= x, hit: (s, f) => flow(s, f) > 0, good: "涨着，钱也在进" },
  昨涨停: { ask: "昨天板越高，今天越难接吗", label: "昨天至少", min: 1, max: 4, step: 1, v0: 1, fmt: (x) => Math.round(x) + " 板", pre: [["全看", 1], ["2 板以上", 2], ["3 板以上", 3]],
    pool: () => flat.filter((s) => s.y), only: (s) => s.y > 0, keep: (s, x) => s.y >= x, hit: (s, f) => chg(s, f) > 0, good: "今天还在涨" },
  亏大钱: { ask: "亏钱的日子，会不会连着来", label: "超过这么多只算危险", min: 5, max: 30, step: 1, v0: 20, fmt: (x) => Math.round(x) + " 只", pre: [["10 只", 10], ["20 只", 20], ["25 只", 25]], vs: "和平时比", note: "曲线是今天危险、明天还危险的比例；横虚线是随便哪天危险的比例",
    rate: (x) => { let n = 0, k = 0; for (let i = 0; i < 239; i++) if (YEAR[i] > x) { n++; if (YEAR[i + 1] > x) k++; } return [n, n ? k / n : null]; }, all: (f, x) => YEAR.filter((v) => v > x).length / 240,
    at3: (x) => { const [n, r] = KNOBS.亏大钱.rate(x); return [["这样的日子", n + " 天"], ["第二天还是这样", r === null ? "—" : pct(r)], null]; }, line: (x) => [560 - x * 13, 0, WS], axis: "y" },
  人气: { ask: "越热闹，钱越真吗", label: "人气至少", min: 0, max: 100, step: 1, v0: 60, fmt: (x) => Math.round(x) + "", pre: [["全看", 0], ["60", 60], ["80", 80]],
    pool: () => flat, keep: (s, x, f) => heat(s, f) >= x, hit: (s, f) => flow(s, f) > 0, good: "钱在进" },
  ...LINKNOBS,
};
const KW = 364, KH = 230; mkc("kcv", KW, KH);
let kv = null, kOff = false;
const kPool = (k, x, f) => { const a = k.pool(f).filter((s) => k.keep(s, x, f)); return [a.length, a.length ? a.filter((s) => k.hit(s, f)).length / a.length : null]; };
const kStat = (k, x, f) => (k.rate ? k.rate(x, f) : kPool(k, x, f));
const kAll = (k, f, x) => { if (k.all) return k.all(f, x); const a = k.pool(f); return a.length ? a.filter((s) => k.hit(s, f)).length / a.length : null; };
for (const n in KNOBS) {
  const v = V.find((v) => v.n === n), k = (v.knob = KNOBS[n]), lay = v.lay, draw = v.draw; k.at = k.v0; k.x = new Sp(k.v0, { r: 0.22 }); k.y = new Sp(0.5, { r: 0.3 });
  if (k.keep) v.lay = function (f) { const m = lay.call(this, f); if (!kOff) for (const [s, r] of m) if (!k.keep(s, k.at, Math.floor(f + 1e-4)) || (k.only && !k.only(s, f))) r.a *= 0.13; return m; };
  if (v.top) { const top = v.top; v.top = function (f) { const a = top.call(this, f); return kOff ? a : a.filter((s) => k.keep(s, k.at, Math.floor(f + 1e-4)) && (!k.only || k.only(s, f))); }; }
  if (k.line) v.draw = function (c, f) {
    draw.call(this, c, f); if (kOff) return; const [p, a, b] = k.line(k.x.x); c.save(); c.fillStyle = rgb(P.ink);
    if (k.axis === "y") { c.fillRect(a, p - 1, b - a, 2); c.beginPath(); c.arc(b - 6, p, 6, 0, 7); c.fill(); }
    else { c.fillRect(p - 1, a, 2, b - a); c.beginPath(); c.arc(p, a + 6, 6, 0, 7); c.fill(); if (k.side) { c.globalAlpha *= 0.05; k.side > 0 ? c.fillRect(p, a, WS - p, b - a) : c.fillRect(k.from, a, p - k.from, b - a); } }
    c.restore();
  };
}
function kSet(k, x, slide) { k.at = clamp(x, k.min, k.max); k.x.to(k.at, undefined, slide ? 0.45 : 0.12); place(); lines(); wake(); }
function kPaint(k, f) {
  const n = Math.floor(f + 1e-4), key = [n, k.at, k.min, k.max, k.key?.()].join(); if (kPaint.key === key && kPaint.k === k) return; kPaint.key = key; kPaint.k = k;
  const [c1, r1] = kStat(k, k.at, n), r0 = kAll(k, n, k.at), e = $("#krange"), few = k.few ?? 5; e.min = k.min; e.max = k.max; e.value = k.at; e.setAttribute("aria-valuetext", k.fmt(k.at)); $("#kval").textContent = k.fmt(k.at);
  const d = r1 === null || r0 === null ? 0 : Math.round(r1 * 100) - Math.round(r0 * 100), vs = [k.vs || "和全部比", c1 < few ? "太少，别当真" : d ? (d > 0 ? "高 " : "低 ") + Math.abs(d) + " 个点" : "没差别", c1 < few || !d ? "" : d > 0 ? "up" : "dn"];
  const three = k.at3 ? k.at3(k.at, n) : [["剩下", c1 + " 只"], [k.good, r1 === null ? "—" : pct(r1)], null], box = $$("#knob .knum>div");
  [three[0], three[1], three[2] || vs].forEach(([a, b, q], i) => { box[i].children[0].textContent = a; box[i].children[1].textContent = b; box[i].children[1].className = q || ""; });
  const pre = k.pre; $$("#kpre button").forEach((b, i) => b.setAttribute("aria-pressed", Math.abs(pre[i][1] - k.at) < 1e-6)); if (r1 !== null) k.y.to(r1);
}
function drawKnob(f) {
  const k = V[view].knob || null, on = !!k && !kOff && !sel; if (drawKnob.can !== !!k) { drawKnob.can = !!k; body.classList.toggle("kable", !!k); }
  if (kv !== (on ? k : null)) { kv = on ? k : null; body.classList.toggle("knobbed", on); if (on) { kPaint.key = null; $("#kask").textContent = k.ask; $("#klabel").textContent = k.label; $("#khint").textContent = (k.line ? "拖滑块，或者直接拖图上的白线。" : "拖滑块。") + (k.note || "曲线是停在每个位置的结果，横虚线是全部的平均"); const e = $("#krange"); Object.assign(e, { min: k.min, max: k.max, step: k.step }); e.value = k.at; e.setAttribute("aria-label", k.label); $("#kpre").innerHTML = k.pre.map((q) => `<button>${q[0]}</button>`).join(""); } }
  if (!on) return; k.at = clamp(k.at, k.min, k.max); kPaint(k, f);
  const n = Math.floor(f + 1e-4), c = begin("kcv"), X0 = 34, X1 = KW - 12, Y0 = 16, Y1 = KH - 26, px = (x) => X0 + ((x - k.min) / (k.max - k.min)) * (X1 - X0), py = (r) => Y1 - r * (Y1 - Y0), base = kAll(k, n, k.at);
  const ck = [n, k.min, k.max, k.key?.()].join(); if (k.ck !== ck) { k.ck = ck; k.pts = []; const m = k.step === 1 && k.max - k.min < 66 ? k.max - k.min : 66; for (let i = 0; i <= m; i++) { const x = k.min + ((k.max - k.min) * i) / m, [q, r] = kStat(k, x, n); if (r !== null) k.pts.push([x, r, q]); } }
  const pts = k.pts.map(([x, r, q]) => [px(x), py(r), q]), few = k.few ?? 5;
  for (const r of [0, 0.5, 1]) { c.fillStyle = rgb(P.grid); c.fillRect(X0, py(r), X1 - X0, 1); txt(c, pct(r), X0 - 6, py(r) + 4, rgb(P.ink3), 11, 400, "right"); }
  c.lineJoin = c.lineCap = "round"; if (base !== null) { c.strokeStyle = rgb(P.ink3); c.lineWidth = 1; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(X0, py(base)); c.lineTo(X1, py(base)); c.stroke(); c.setLineDash([]); }
  // 走过的一段画亮，没走到的画暗；样本太少的画成点线
  const hx0 = px(k.x.x), part = (lit) => { for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; if (b[0] <= hx0 + 0.01 !== lit) continue; c.setLineDash(b[2] < few ? [1, 5] : []); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); } c.setLineDash([]); };
  c.strokeStyle = rgb(P.ink); c.save(); c.globalAlpha = 0.4; c.lineWidth = 2; part(false); c.restore(); c.lineWidth = 2.5; part(true);
  const yy = py(clamp(k.y.x, 0, 1)); c.fillStyle = rgb(P.ink3); c.globalAlpha = 0.5; c.fillRect(hx0 - 0.5, yy, 1, Y1 - yy); c.globalAlpha = 1; c.strokeStyle = rgb(P.ink); c.lineWidth = 1.5; c.beginPath(); c.arc(hx0, yy, 10, 0, 7); c.stroke(); c.fillStyle = rgb(P.ink); c.beginPath(); c.arc(hx0, yy, 5, 0, 7); c.fill();
  txt(c, k.fmt(k.min), X0, KH - 6, rgb(P.ink3), 11); txt(c, k.fmt(k.max), X1, KH - 6, rgb(P.ink3), 11, 400, "right");
}
function buildKnob() {
  $("#krange").oninput = (e) => kv && kSet(kv, +e.target.value); $("#kpre").onclick = (e) => { const i = [...$("#kpre").children].indexOf(e.target); if (i >= 0 && kv) kSet(kv, kv.pre[i][1], true); };
  $("#koff").onclick = () => { kOff = true; body.classList.add("kshut"); place(); wake(); }; $("#kon").onclick = () => { kOff = false; body.classList.remove("kshut"); place(); wake(); };
  // 图上的那根线也能直接拖
  const e = cv.stage.e, pos = (q) => { const [x, y] = loc("stage", q); return kv.axis === "y" ? [y, x] : [x, y]; }; let drag = null;
  const near = (q) => { if (!kv?.line || homeOpen) return false; const [p, o] = pos(q), [l, a, b] = kv.line(kv.x.x); return Math.abs(p - l) < 9 && o >= a - 4 && o <= b + 4; };
  const inv = (p) => { const k = kv, a = k.line(k.min)[0], b = k.line(k.max)[0]; return Math.round((k.min + ((p - a) / (b - a)) * (k.max - k.min)) / k.step) * k.step; };
  e.addEventListener("pointerdown", (q) => { if (!near(q)) return; drag = kv; e.setPointerCapture(q.pointerId); q.stopImmediatePropagation(); }, true);
  e.addEventListener("pointermove", (q) => { if (drag && drag !== kv) drag = null; if (drag) { q.stopImmediatePropagation(); kSet(kv, inv(pos(q)[0])); } else if (near(q)) { q.stopImmediatePropagation(); e.style.cursor = kv.axis === "y" ? "ns-resize" : "ew-resize"; } }, true);
  for (const t of ["pointerup", "pointercancel"]) e.addEventListener(t, (q) => { if (drag) { drag = null; q.stopImmediatePropagation(); } }, true);
}
