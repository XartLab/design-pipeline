// 首页：九个问题九张卡片。一个问题一种颜色，线描图全部由当天的数据画成。
// 平时只有图和答案；鼠标移上去，同一张图标出数字；点一下，卡片长大成详细页。
const HOMEW = 1440, HOMEH = 854; mkc("home", HOMEW, HOMEH);
const TAU = Math.PI * 2, homeS = new Sp(1, { r: 0.42 }), hx = (h) => hex(h);
let homeOpen = true, homeCard = 0, homePt = [0, 0], homeAns = [];
const lineTo = (c, pts) => { c.beginPath(); pts.forEach(([x, y]) => c.lineTo(x, y)); c.stroke(); };
const dotAt = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const ordTheme = (f) => V[IV("题材")].ord(Math.floor(f + 1e-4));

// 每张：问题、去哪个看法、底色、线色、位置、答案、画法。画法拿到的坐标系原点在图的正中，k 是鼠标移上去的程度
const CARDS = [
  { q: "今天能做吗", to: 0, bg: "#0c2850", ln: "#b9d6ff", at: [0, 0, 707, 452],
    ans: (n) => { const t = M[n].temp, bad = M[n].R.filter((r) => r[2] < -0.12); return [t > 60 ? "能做" : t > 45 ? "少做" : "先别做", `${M[n].R.filter((r) => r[2] > 0.12).length} 项比平时好${bad.length ? "，只差" + bad.map((r) => r[0]).join("、") : ""}`]; },
    // 六圈跑道：一圈一个信号，线越长越好，缺口就是差在哪
    draw(c, f, k, col, p) { M[0].R.forEach((r, i) => { const v = at0(M.map((m) => m.R[i][2]), f), s = clamp((v + 1) / 2, 0.03, 1), rad = 34 + i * 19, half = 118; const path = (to) => { const L = half * 4 + TAU * rad, a = to * L; c.beginPath(); for (let d = 0; d <= a; d += 5) { let e = d, x, y; if (e < half) { x = e; y = -rad; } else if ((e -= half) < Math.PI * rad) { x = half + Math.sin(e / rad) * rad; y = -Math.cos(e / rad) * rad; } else if ((e -= Math.PI * rad) < half * 2) { x = half - e; y = rad; } else if ((e -= half * 2) < Math.PI * rad) { x = -half - Math.sin(e / rad) * rad; y = Math.cos(e / rad) * rad; } else { x = -half + e - Math.PI * rad; y = -rad; } c.lineTo(x, y); path.end = [x, y]; } c.stroke(); };
      c.globalAlpha *= 0.22; c.lineWidth = 1; path(1); c.globalAlpha /= 0.22; const hot = v < -0.12; c.strokeStyle = hot ? rgb(P.am) : col; c.lineWidth = 2.5; path(s * p); c.fillStyle = hot ? rgb(P.am) : col; dotAt(c, ...path.end, 4.5); c.strokeStyle = col; if (k > 0.02) { c.save(); c.globalAlpha *= k; txt(c, r[0], -8, -rad + 4, hot ? rgb(P.am) : col, 11, 600, "right"); txt(c, M[Math.round(f)].R[i][1], -8 + 14, -rad - 5, col, 11, 600); c.restore(); } }); } },
  { q: "哪个题材强", to: 1, bg: "#07463a", ln: "#aef0da", at: [710, 0, 363, 340],
    ans: (n) => { const o = ordTheme(n); return [T[o[0]][0], `${thUp(o[0], n)} 只涨停，第二是${T[o[1]][0]}`]; },
    draw(c, f, k, col, p) { const x = (d) => -140 + d * 31, y = (r) => -96 + r * 12.5, now = ordTheme(f), top = now[0]; T.forEach((q, t) => { const rk = (d) => (d === 9 ? now.indexOf(t) : PASTRANK[d].indexOf(t)), n = Math.floor(9 * p); c.save(); c.globalAlpha *= t === top ? 1 : 0.35 + 0.2 * k; c.lineWidth = t === top ? 3 : 1; c.beginPath(); c.moveTo(x(0), y(rk(0))); for (let d = 1; d <= n; d++) c.bezierCurveTo(x(d - 0.5), y(rk(d - 1)), x(d - 0.5), y(rk(d)), x(d), y(rk(d))); c.stroke(); if (t === top) dotAt(c, x(n), y(rk(n)), 5); c.restore(); if (now.indexOf(t) < 5 && k > 0.02) { c.save(); c.globalAlpha *= k; txt(c, q[0], x(9) - 4, y(now.indexOf(t) * 2.6) - 4, col, 11, 600, "right"); c.restore(); } }); } },
  { q: "还能接力吗", to: 2, bg: "#553407", ln: "#ffe0a3", at: [1076, 0, 364, 452],
    ans: (n) => { const a = flat.filter((s) => s.y), k = a.filter((s) => isUp(s, n)).length; return [`${a.length} 只接住 ${k} 只`, `最高 ${Math.max(1, ...flat.filter((s) => isUp(s, n)).map((s) => s.e.b))} 连板`]; },
    // 楼梯：一级一个高度，一个点一只股票，空心的没接住
    draw(c, f, k, col, p) { for (let b = 1; b <= 5; b++) { const up = b === 1 ? 0 : flat.filter((s) => isUp(s, f) && s.e.b === b).length, miss = b === 1 ? 0 : flat.filter((s) => s.y === b - 1 && !isUp(s, f)).length, x = -146 + (b - 1) * 58, y = 88 - (b - 1) * 44; c.lineWidth = 1.5; c.save(); c.globalAlpha *= clamp(p * 6 - b, 0, 1); lineTo(c, [[x, y], [x + 58, y], [x + 58, y - (b < 5 ? 44 : 0)]]); for (let i = 1; i < 5; i++) { c.save(); c.globalAlpha *= 0.25; c.lineWidth = 1; lineTo(c, [[x, y + i * 5], [x + 58, y + i * 5]]); c.restore(); } if (b === 1) { const n = flat.filter((s) => isUp(s, f) && s.e.b === 1).length; for (let i = 0; i < n; i++) dotAt(c, x + 8 + (i % 5) * 10, y - 9 - Math.floor(i / 5) * 9, 2.8); } else for (let i = 0; i < up + miss; i++) { const cx = x + 9 + (i % 5) * 10, cy = y - 9 - Math.floor(i / 5) * 10; if (i < up) dotAt(c, cx, cy, 3.6); else { c.lineWidth = 1; c.beginPath(); c.arc(cx, cy, 3.2, 0, TAU); c.stroke(); } } if (k > 0.02) { c.globalAlpha *= k; txt(c, b === 1 ? "首板" : b + " 板", x + 29, y + 38, col, 11, 600, "center"); } c.restore(); } } },
  { q: "这只股票怎么回事", to: -1, bg: "#3b1f12", ln: "#ffcfb0", at: [710, 343, 363, 250],
    ans: (n) => { const s = by(heat, n)[0]; return [s.n, `现在最多人看，${isUp(s, n) ? (s.e.b > 1 ? s.e.b + " 连板" : "涨停") : pc(chg(s, n))}`]; },
    draw(c, f, k, col, p) { const s = by(heat, f)[0], a = s.days.slice(-26), hi = Math.max(...a.map((d) => d[2])) * 1.1, lo = Math.min(...a.map((d) => d[3])), y = (v) => 52 - ((v - lo) / (hi - lo)) * 112, last = a.at(-1)[1], all = [...a, [last * (1 + s.au / 100), last * (1 + chg(s, f) / 100), last * (1 + Math.max(s.au, chg(s, f)) / 100), last * (1 + Math.min(s.au, chg(s, f)) / 100)]]; all.slice(0, Math.ceil(27 * p)).forEach((d, i) => { const x = -138 + i * 10.4, t = y(Math.max(d[0], d[1])), h = Math.max(1.5, Math.abs(y(d[0]) - y(d[1]))); c.lineWidth = 1; lineTo(c, [[x, y(d[2])], [x, y(d[3])]]); if (d[1] >= d[0]) c.fillRect(x - 3, t, 6, h); else { c.save(); c.globalAlpha *= 0.4; c.fillRect(x - 3, t, 6, h); c.restore(); } }); if (k > 0.02) { c.save(); c.globalAlpha *= k; txt(c, "今天", 132, y(all.at(-1)[2]) - 8, col, 11, 600, "center"); c.restore(); } } },
  { q: "钱去哪了", to: 4, bg: "#0d3b1c", ln: "#b8f2c1", at: [0, 455, 363, 399],
    ans: (n) => { const o = T.map((_, i) => i).sort((a, b) => thFlow(b, n) - thFlow(a, n)); return n < 1 ? ["还看不出来", "刚开盘"] : [`进${T[o[0]][0]}`, `从${T[o.at(-1)][0]}出来 ${Math.abs(thFlow(o.at(-1), n)).toFixed(1)} 亿`]; },
    // 左边是钱离开的题材，右边是钱进去的，一亿一根线
    draw(c, f, k, col, p) { const a = T.map((t, i) => [t[0], thFlow(i, f)]), out = a.filter((q) => q[1] < 0).sort((x, y) => x[1] - y[1]).slice(0, 5), into = a.filter((q) => q[1] > 0).sort((x, y) => y[1] - x[1]).slice(0, 5), slots = (g) => { const all = []; let y = -104; for (const q of g) { const n = Math.max(1, Math.round(Math.abs(q[1]))); q.y0 = y; for (let i = 0; i < n; i++) { all.push(y); y += 3.6; } q.y1 = y; y += 11; } return all; }; const L = slots(out), Rr = slots(into), n = Math.max(L.length, Rr.length); c.lineWidth = 1; for (let i = 0; i < n; i++) { const l = L[Math.floor((i / n) * L.length)], r = Rr[Math.floor((i / n) * Rr.length)]; if (l === undefined || r === undefined) continue; c.save(); c.globalAlpha *= 0.75; c.beginPath(); c.moveTo(-140, l); for (let q = 0.05; q <= p + 1e-6; q += 0.05) { const u = q * q * (3 - 2 * q); c.lineTo(-140 + q * 280, l + (r - l) * u); } c.stroke(); c.restore(); const q = (p < 1 ? p : (f * 0.13 + i * 0.37) % 1), u = q * q * (3 - 2 * q); dotAt(c, -140 + q * 280, l + (r - l) * u, 1.9); } if (k > 0.02) { c.save(); c.globalAlpha *= k; for (const [g, x, al] of [[out, -140, "left"], [into, 140, "right"]]) g.slice(0, 4).forEach((q) => { const w = 66, yy = (q.y0 + q.y1) / 2; c.save(); c.globalAlpha *= 0.86; c.fillStyle = this.ground; c.fillRect(al === "left" ? x - 2 : x - w + 2, yy - 9, w, 17); c.restore(); txt(c, q[0], x, yy + 4, col, 11, 600, al); }); c.restore(); } } },
  { q: "封得牢吗", to: 3, bg: "#2c1a4d", ln: "#dcc6ff", at: [366, 455, 341, 399],
    ans: (n) => [`${M[n].R[1][1]} 封住了`, `${M[n].se.length} 只涨停，${M[n].br.length} 只炸板`],
    // 唱片：一圈一个题材，转一圈是半小时，点是封板，黄圈是炸板，指针是现在
    draw(c, f, k, col, p) { for (let r = 0; r < 26; r++) { c.save(); c.globalAlpha *= 0.3; c.lineWidth = 0.8; c.beginPath(); c.arc(0, 0, 16 + r * 3.9, 0, TAU * p); c.stroke(); c.restore(); } const ang = (m) => (m / X) * TAU - Math.PI / 2; c.save(); c.lineWidth = 1.5; lineTo(c, [[0, 0], [Math.cos(ang(f)) * 116, Math.sin(ang(f)) * 116]]); c.restore(); for (const e of ev) { const a = clamp(e.a.x, 0, 1.3); if (a < 0.02) continue; const r = 26 + e.t * 9.2, x = Math.cos(ang(e.m)) * r, y = Math.sin(ang(e.m)) * r; c.fillStyle = e.x ? rgb(P.am) : col; dotAt(c, x, y, (e.x ? 3.4 : 2.6 + e.b * 0.7) * a); if (e.x) { c.save(); c.strokeStyle = rgb(P.am); c.lineWidth = 1; c.beginPath(); c.arc(x, y, 6.5 * a, 0, TAU); c.stroke(); c.restore(); } } c.fillStyle = col; if (k > 0.02) { c.save(); c.globalAlpha *= k; [[0, "09:30"], [10, "09:40"], [20, "09:50"]].forEach(([m, t]) => txt(c, t, Math.cos(ang(m)) * 134, Math.sin(ang(m)) * 130 + 4, col, 11, 600, "center")); c.restore(); } } },
  { q: "谁在买", to: 5, bg: "#4a1736", ln: "#ffc4e4", at: [710, 596, 363, 258],
    ans: () => { const v = SEAT.map((q, i) => [q.n, sum(flat, (s) => (s.seat === i ? s.db : 0))]).sort((a, b) => b[1] - a[1]); return [v[0][0], `昨天净买 ${v[0][1].toFixed(1)} 亿，最多`]; },
    // 一个席位一枚唱片，圈数是出手次数，实心点是买对了
    draw(c, f, k, col, p) { SEATDAY.slice(0, 8).forEach((q, i) => { const a = q.d.filter((v) => v !== null), x = -133 + (i % 4) * 88, y = -33 + Math.floor(i / 4) * 66; a.forEach((v, j) => { c.save(); c.globalAlpha *= v > 0 ? 0.95 : 0.25; c.lineWidth = 1; c.beginPath(); c.arc(x, y, 4 + j * 1.7, 0, TAU * clamp(p * 1.4 - j * 0.03, 0, 1)); c.stroke(); c.restore(); }); dotAt(c, x, y, 2.4); if (k > 0.02) { const w = 62; c.save(); c.globalAlpha *= k; c.save(); c.globalAlpha *= 0.86; c.fillStyle = this.ground; c.fillRect(x - w / 2, y - 9, w, 18); c.restore(); txt(c, q.n, x, y + 4, col, 11, 600, "center"); c.restore(); } }); } },
  { q: "现在谁在动", to: 6, bg: "#101f5c", ln: "#c3cdff", at: [1076, 455, 364, 250],
    ans: (n) => { const a = by(speed, n); return n < 1 ? ["刚开盘", "还看不出来"] : [a[0].n, `${Math.min(5, n)} 分钟冲了 ${speed(a[0], n).toFixed(1)}%`]; },
    // 星轨：一只股票一段弧，动得越快弧越长；往上冲的亮，往下掉的暗
    draw(c, f, k, col, p) { flat.forEach((s, i) => { const v = speed(s, f), r = 12 + ((i * 37) % 140) * 1.05, a0 = s.j * 1.05 + f * 0.035, len = clamp(Math.abs(v) * 0.32, 0.02, 2.2) * p; c.save(); c.beginPath(); c.rect(-168, -78, 336, 146); c.clip(); c.globalAlpha *= v > 0 ? 0.95 : 0.3; c.lineWidth = Math.abs(v) > 1.5 ? 2 : 1; c.beginPath(); c.arc(0, -4, r, a0, a0 + len); c.stroke(); if (v > 1.5) dotAt(c, Math.cos(a0 + len) * r, -4 + Math.sin(a0 + len) * r, 2.6); c.restore(); }); if (k > 0.02) by(speed, f).slice(0, 3).forEach((s, i) => { c.save(); c.globalAlpha *= k; c.save(); c.globalAlpha *= 0.86; c.fillStyle = this.ground; c.fillRect(34, -76 + i * 22, 134, 20); c.restore(); txt(c, s.n, 40, -62 + i * 22, col, 11, 600); txt(c, signed(speed(s, f), 1), 162, -62 + i * 22, col, 11, 600, "right"); c.restore(); }); } },
  { q: "挑哪只", to: 7, bg: "#4c2a10", ln: "#ffd3a1", at: [1076, 708, 364, 146],
    ans: (n) => { const a = flat.filter((s) => POOLS.盘中.弱转强(s, n) && flow(s, n) > 0); return [`${a.length} 只`, "低开后转强，还有钱进"]; },
    draw(c, f, k, col, p) { flat.forEach((s, i) => { const ok = s.au < 0 && chg(s, f) > 0 && flow(s, f) > 0, x = -90 + (i % 20) * 9.2, y = -34 + Math.floor(i / 20) * 11; if (i / 140 > p) return; if (ok) dotAt(c, x, y, 3.6); else { c.save(); c.globalAlpha *= 0.35; dotAt(c, x, y, 1.3); c.restore(); } }); } },
];
CARDS.forEach((q) => { q.h = new Sp(0, { r: 0.28 }); q.pr = new Sp(1, { r: 0.2, e: 0.001 }); q.dim = new Sp(1, { r: 0.28 }); q.B = hx(q.bg); q.L = hx(q.ln); });
const homeP = new Sp(1, { r: 1.1, e: 0.001 });
const homeGone = () => homeS.x < 0.004 && !homeOpen;
function drawHome(f) {
  if (homeGone()) { if (!drawHome.off) { begin("home"); drawHome.off = true; } return; } drawHome.off = false;
  const c = begin("home"), n = Math.floor(f + 1e-4), z = 1 - clamp(homeS.x, 0, 1), light = P.panel[0] > 128; if (homeAns.n !== n) { homeAns = CARDS.map((q) => q.ans(n)); homeAns.n = n; }
  const one = (q, i) => {
    const big = i === homeCard, [X0, Y0, W0, H0] = q.at, x = big ? L0(X0, 0, z) : X0, y = big ? L0(Y0, 0, z) : Y0, w = big ? L0(W0, HOMEW, z) : W0, h = big ? L0(H0, HOMEH, z) : H0, k = clamp(q.h.x, 0, 1), s = q.pr.x;
    const ground = light ? mixc(q.L, [255, 255, 255], 0.35 - 0.2 * k) : mixc(q.B, [30, 30, 30], k * 0.45), line = light ? mixc(q.B, [0, 0, 0], 0.1) : q.L, col = rgb(line); q.ground = rgb(ground);
    c.save(); c.globalAlpha = big ? clamp(1.6 - z * 1.7, 0, 1) : clamp(1 - z * 2, 0, 1) * (0.55 + 0.45 * q.dim.x); if (c.globalAlpha < 0.01) return c.restore();
    c.translate(x + w / 2, y + h / 2); c.scale(s, s); c.translate(-w / 2, -h / 2); rr(c, 0, 0, w, h, L0(P.tr, 12, 0.6)); c.fillStyle = q.ground; c.fill(); c.clip();
    c.save(); c.globalAlpha *= 0.05 * (1 - k); c.fillStyle = col; for (let g = 4; g < w; g += 8) c.fillRect(g, 0, 1, h); c.restore();
    const small = H0 < 200, fade = clamp(1 - z * 3, 0, 1); c.globalAlpha *= fade; const tx = 20, a = homeAns[i];
    txt(c, q.q, tx, 32, rgb(mixc(ground, line, 0.72)), 14, 500); txt(c, a[0], tx, h - 42, col, W0 > 500 ? 44 : 27, 600); txt(c, a[1], tx, h - 18, rgb(mixc(ground, line, 0.78)), 13);
    c.translate(w / 2 + (small ? 70 : 0), small ? h / 2 : 46 + (h - 46 - (W0 > 500 ? 96 : 84)) / 2); const big1 = W0 > 500 ? 1.02 : 1; c.scale(big1, big1); c.strokeStyle = c.fillStyle = col; c.lineCap = c.lineJoin = "round"; q.draw(c, f, k, col, clamp(homeP.x, 0, 1)); c.restore();
  };
  CARDS.forEach((q, i) => i !== homeCard && one(q, i)); one(CARDS[homeCard], homeCard);
}
function setHome(open, i = homeCard) {
  homeCard = i; const q = CARDS[i]; if (!open) { if (q.to < 0) { setView(0); setSel(by(heat, clamp(tm.x, 0, LAST))[0]); } else openGroup(q.to); }
  homeOpen = open; homeS.to(open ? 1 : 0, undefined, 0.42); CARDS.forEach((q) => { q.h.to(0); q.dim.to(1); }); if (open) { homeP.set(calm ? 1 : 0.25); homeP.to(1); }
  body.classList.toggle("athome", open); if (open) { sel = null; homeCard = Math.max(0, CARDS.findIndex((q) => q.to === NAV.findIndex((g) => g[1].includes(V[view].n)))); place(); lines(); cv.home.e.focus({ preventScroll: true }); } else cv.stage.e.focus({ preventScroll: true }); wake();
}
function buildHome() {
  const e = cv.home.e, find = (q) => { const [x, y] = loc("home", q); return CARDS.findIndex(({ at: [a, b, w, h] }) => x >= a && x < a + w && y >= b && y < b + h); }; let down = -1, over = -1;
  const hot = (i) => { if (i === over) return; over = i; CARDS.forEach((q, k) => { q.h.to(k === i ? 1 : 0); q.dim.to(i < 0 || k === i ? 1 : 0.35); }); const a = homeAns[i]; e.setAttribute("aria-label", i < 0 ? "九个问题，方向键选择，回车打开" : `${CARDS[i].q}：${a[0]}，${a[1]}`); wake(); };
  e.onpointermove = (q) => { hot(find(q)); e.style.cursor = over < 0 ? "default" : "pointer"; }; e.onpointerleave = () => { hot(-1); if (down >= 0) CARDS[down].pr.to(1); down = -1; };
  e.onpointerdown = (q) => { down = find(q); if (down >= 0) CARDS[down].pr.to(0.98, undefined, 0.12); wake(); };
  e.onpointerup = (q) => { const i = find(q); if (down >= 0) CARDS[down].pr.to(1); if (i >= 0 && i === down) { over = -1; setHome(false, i); } down = -1; };
  e.onkeydown = (q) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[q.key]; if (d) { q.preventDefault(); hot((over + d + CARDS.length) % CARDS.length); } else if ((q.key === "Enter" || q.key === " ") && over >= 0) { q.preventDefault(); const i = over; over = -1; setHome(false, i); } };
  $("#gohome").onclick = () => setHome(true); body.classList.add("athome");
}
