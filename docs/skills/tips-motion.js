// Vibe Design Tips comparisons: motion.
(() => {
  "use strict";
  const { add, slider, choice, side, still } = GuideTips;
  const { requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, performance } = GuideTips.clock;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);

  // One requestAnimationFrame loop per control. tick(dt in seconds, now) returns true while anything moves.
  function ticker(tick) {
    let frame = 0, last = 0;
    const run = (now) => {
      const dt = Math.min(0.034, (now - last) / 1000);
      last = now;
      frame = tick(dt, now) ? requestAnimationFrame(run) : 0;
    };
    return {
      kick() { if (!frame) { last = performance.now(); frame = requestAnimationFrame(run); } },
      stop() { cancelAnimationFrame(frame); frame = 0; },
    };
  }
  // Damped spring with mass 1 on s = { x, v, to }; damping c = 2 * ratio * sqrt(k). True while moving.
  function spring(s, k, c, dt, rest = 0.05) {
    for (let n = 0; n < 4; n++) {
      s.v += (k * (s.to - s.x) - c * s.v) * (dt / 4);
      s.x += s.v * (dt / 4);
    }
    if (Math.abs(s.to - s.x) > rest || Math.abs(s.v) > rest * 20) return true;
    s.x = s.to;
    s.v = 0;
    return false;
  }
  // cubic-bezier(x1, y1, x2, y2) as a function of time 0..1 (Newton's method on x).
  function bezier(x1, y1, x2, y2) {
    const at = (a, b, t) => 3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t;
    return (x) => {
      if (x <= 0 || x >= 1) return clamp(x, 0, 1);
      let t = x;
      for (let n = 0; n < 8; n++) {
        const slope = 3 * (1 - t) * (1 - t) * x1 + 6 * (1 - t) * t * (x2 - x1) + 3 * t * t * (1 - x2);
        if (Math.abs(slope) < 1e-5) break;
        t = clamp(t - (at(x1, x2, t) - x) / slope, 0, 1);
      }
      return at(y1, y2, t);
    };
  }
  const press = (button, on) => button.setAttribute("aria-pressed", String(on));

  // 002. Open and close delays and the safe zone come from GuideRules.hoverIntent (220 and 360 ms; the hull of
  // the pointer's previous position and the submenu's four corners, released after a 50 ms rest). The zone is
  // rechecked every 80 ms for at most 1200 ms. Entrance: translateX(-8px) scale(.88,.98), 360 ms cubic-bezier(.2,1.45,.35,1).
  function cascadeMenu({ stages, readings, trigger, live, on, extra }) {
    const tree = [["新建", ["文档", "表格", "演示文稿", "白板"]], ["最近打开", ["季度复盘", "订单导出", "发布计划"]], ["导出为", ["PDF", "Word", "Markdown"]], ["移动到", ["我的空间", "团队空间", "归档"]], ["重命名"]];
    const rule = GuideRules.hoverIntent({ type: "delay", size: "cascade" });
    const T = { open: rule.openMs, close: rule.closeMs, recheck: 80, safeMax: 1200 };
    const folder = `<svg class="tn-ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M1.6 4.3c0-.7.5-1.2 1.2-1.2h2.9l1.4 1.5h6.1c.7 0 1.2.5 1.2 1.2v6.5c0 .7-.5 1.2-1.2 1.2H2.8c-.7 0-1.2-.5-1.2-1.2z"/><path class="tn-flap" d="M1.6 6.6h12.8v5.7c0 .7-.5 1.2-1.2 1.2H2.8c-.7 0-1.2-.5-1.2-1.2z"/></svg>`;
    const sheet = `<svg class="tn-ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 1.8h5.2L12.5 5v8c0 .7-.5 1.2-1.2 1.2H4c-.7 0-1.2-.5-1.2-1.2V3c0-.7.5-1.2 1.2-1.2z"/><path d="M9 2v3.2h3.3"/></svg>`;
    const chevron = `<svg class="tn-chev" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5"/></svg>`;
    stages.forEach((stage, i) => {
      stage.innerHTML = `<div class="ab-app tn-cas" data-side="${i}"><div class="ab-bar tn-menubar"><span><b>文件</b><i>编辑</i><i>视图</i></span><small>季度复盘</small></div>
        <div class="tn-doc" aria-hidden="true"><b></b><i></i><i></i><i></i><i></i><i></i><i></i></div>
        <div class="tn-menu tn-root" role="menu" aria-label="${side(i)} 文件菜单"><small>文件</small>${tree.map(([name, kids], r) =>
          `<button type="button" class="tn-row" role="menuitem" data-row="${r}" aria-label="${side(i)} ${name}"${kids ? ' aria-haspopup="true" aria-expanded="false"' : ""}>${kids ? folder : sheet}<span>${name}</span>${kids ? chevron : ""}</button>`).join("")}</div>
        <div class="tn-menu tn-sub" role="menu" hidden></div>
        <svg class="tn-zone" aria-hidden="true"><polygon points="0,0"/></svg><i class="tn-cursor" aria-hidden="true"></i></div>`;
    });
    const delay = slider(live, "打开延迟", 0, 400, 20, T.open);
    const debug = extra("显示安全区");
    press(debug, true);
    const menus = stages.map((stage, i) => {
      const scene = stage.firstElementChild;
      return { i, scene, root: scene.querySelector(".tn-root"), rows: [...scene.querySelectorAll(".tn-row")], sub: scene.querySelector(".tn-sub"), zone: scene.querySelector("polygon"),
        cursor: scene.querySelector(".tn-cursor"), open: -1, hover: -1, item: -1, pend: -1, pts: [], note: "" };
    });
    const box = (el) => ({ l: el.offsetLeft, t: el.offsetTop, r: el.offsetLeft + el.offsetWidth, b: el.offsetTop + el.offsetHeight });
    const hit = (b, x, y) => x >= b.l && x < b.r && y >= b.t && y < b.b;
    const idle = (m) => { clearTimeout(m.tOpen); clearTimeout(m.tSafe); m.pend = -1; };

    function paint(m) {
      m.rows.forEach((row, r) => {
        row.dataset.on = m.open === r ? "active" : m.hover === r ? "hover" : "";
        if (tree[r][1]) row.setAttribute("aria-expanded", String(m.open === r));
      });
      [...m.sub.querySelectorAll("button")].forEach((b, n) => (b.dataset.on = n === m.item ? "hover" : ""));
      readings[m.i].textContent = m.note || (m.open >= 0 ? "已展开：" + tree[m.open][0] : "未展开子菜单");
    }
    function show(m, r) {
      if (m.open === r) return paint(m);
      m.open = r;
      m.item = -1;
      m.zone.setAttribute("points", "0,0");
      if (r < 0) {
        m.sub.hidden = true;
        return paint(m);
      }
      m.sub.innerHTML = `<small>${tree[r][0]}</small>` + tree[r][1].map((name) => `<button type="button" class="tn-row" role="menuitem" aria-label="${side(m.i)} ${tree[r][0]}：${name}">${sheet}<span>${name}</span></button>`).join("");
      m.sub.hidden = false;
      const first = m.sub.querySelector("button").offsetTop;
      m.sub.style.left = m.root.offsetLeft + m.root.offsetWidth - 8 + "px";
      m.sub.style.top = clamp(m.root.offsetTop + m.rows[r].offsetTop - first, 4, m.scene.clientHeight - m.sub.offsetHeight - 4) + "px";
      if (m.i) {
        // B opens from its parent's edge; A just appears.
        if (!still()) m.sub.animate([{ transform: "translateX(-8px) scale(.88,.98)" }, { transform: "none" }], { duration: 360, easing: "cubic-bezier(.2,1.45,.35,1)" });
        m.sub.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 170, easing: "ease" });
      }
      paint(m);
    }
    function safe(m) {
      if (m.open < 0 || m.pts.length < 2) return false;
      const sub = box(m.sub), [apex, p] = m.pts;
      // The tool's own rule decides: the hull of the pointer's previous position and the submenu's four
      // corners is safe, until the pointer has rested in it for 50 ms.
      const zone = GuideRules.hoverIntent({ type: "safe-zone", previous: { x: apex[0], y: apex[1] }, pointer: { x: p[0], y: p[1] },
        popover: { x: sub.l, y: sub.t, width: sub.r - sub.l, height: sub.b - sub.t }, restMs: performance.now() - m.moved });
      const corners = [apex[1] < sub.t ? null : [sub.l, sub.t], [sub.r, sub.t], [sub.r, sub.b], apex[1] > sub.b ? null : [sub.l, sub.b]].filter(Boolean);
      m.zone.setAttribute("points", zone.safe ? [apex, ...corners].map((c) => c.join(",")).join(" ") : "0,0");
      return zone.safe && !zone.switchNow;
    }
    // Every pointer position, real or scripted, comes through here in scene coordinates.
    function feed(m, x, y) {
      const last = m.pts[1];
      if (last && last[0] === x && last[1] === y) return;
      m.pts = [last || [x, y], [x, y]];
      m.moved = performance.now();
      const inSub = m.open >= 0 && hit(box(m.sub), x, y);
      const inRoot = !inSub && hit(box(m.root), x, y);
      const row = inRoot ? m.rows.findIndex((el) => y >= m.root.offsetTop + el.offsetTop - 1 && y < m.root.offsetTop + el.offsetTop + el.offsetHeight + 1) : -1;
      m.note = "";
      if (inSub) {
        // Inside the open submenu all protection ends.
        idle(m);
        clearTimeout(m.tClose);
        m.hover = -1;
        m.item = [...m.sub.querySelectorAll("button")].findIndex((el) => y >= m.sub.offsetTop + el.offsetTop && y < m.sub.offsetTop + el.offsetTop + el.offsetHeight + 2);
        m.zone.setAttribute("points", "0,0");
      } else if (!m.i) {
        // A: plain hover. Whatever row is under the pointer wins at once; leaving closes at once.
        m.hover = row;
        if (row >= 0) show(m, tree[row][1] ? row : -1);
        else if (!inRoot) show(m, -1);
      } else if (row >= 0) {
        clearTimeout(m.tClose);
        const commit = () => { m.pend = -1; m.hover = row; m.note = ""; show(m, tree[row][1] ? row : -1); };
        if (row === m.open) { idle(m); m.hover = row; safe(m); }
        else if (row !== m.pend) {
          idle(m);
          m.pend = row;
          if (safe(m)) {
            const since = performance.now();
            const check = () => {
              if (!safe(m) || performance.now() - since >= T.safeMax) commit();
              else m.tSafe = setTimeout(check, T.recheck);
            };
            m.tSafe = setTimeout(check, T.recheck);
            m.hover = -1;
          } else {
            m.hover = row;
            m.tOpen = setTimeout(commit, T.open);
          }
        } else if (m.hover !== row) safe(m);
        if (m.pend >= 0) m.note = m.hover < 0 ? "安全区内，保持「" + tree[m.open][0] + "」" : T.open + " ms 后" + (tree[row][1] ? "展开" : "收起");
      } else if (!inRoot) {
        idle(m);
        m.hover = -1;
        m.zone.setAttribute("points", "0,0");
        if (m.open >= 0) {
          m.note = T.close + " ms 后关闭";
          clearTimeout(m.tClose);
          m.tClose = setTimeout(() => { m.note = ""; show(m, -1); }, T.close);
        }
      }
      paint(m);
    }

    // Scripted pointer: rest on 新建, then cut diagonally to its last item across the rows in between.
    let began = 0;
    const eased = bezier(0.42, 0, 0.58, 1);
    const walk = (t) => menus.forEach((m) => {
        const root = box(m.root), rowY = (r) => root.t + m.rows[r].offsetTop + m.rows[r].offsetHeight / 2;
        const x = mix(root.l + (root.r - root.l) * 0.5, root.r - 8 + m.root.offsetWidth * 0.42, eased(t));
        const y = mix(rowY(0), rowY(3), eased(t));
        m.cursor.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
        if (t > 0) feed(m, Math.round(x), Math.round(y));
    });
    const demo = ticker((dt, now) => {
      const t = clamp((now - began - 600) / 800, 0, 1);
      walk(t);
      return t < 1;
    });
    function run() {
      began = performance.now();
      menus.forEach((m) => {
        idle(m);
        clearTimeout(m.tClose);
        m.pts = [];
        m.note = "";
        m.hover = -1;
        m.cursor.hidden = false;
        show(m, -1);
        show(m, 0);
      });
      live.textContent = "两侧指针走同一条斜线：从「新建」到它的子菜单「白板」";
      // With motion off the pointer is not animated: the same path is fed in one go and the result shown.
      if (still()) for (let n = 0; n <= 24; n++) walk(n / 24);
      else demo.kick();
    }
    menus.forEach((m) => {
      const local = (e) => { const r = m.scene.getBoundingClientRect(); return [Math.round(e.clientX - r.left), Math.round(e.clientY - r.top)]; };
      on(m.scene, "pointermove", (e) => {
        if (e.pointerType === "touch") return;
        demo.stop();
        m.cursor.hidden = true;
        feed(m, ...local(e));
      });
      on(m.scene, "pointerleave", () => feed(m, -9, -9));
      // Touch and keyboard act at once.
      on(m.scene, "click", (e) => {
        const row = e.target.closest(".tn-root .tn-row");
        if (!row) return;
        idle(m);
        m.hover = Number(row.dataset.row);
        show(m, tree[m.hover][1] ? m.hover : -1);
      });
      on(m.scene, "keydown", (e) => {
        const here = document.activeElement.closest?.(".tn-row");
        if (!here) return;
        const level = here.parentElement, list = [...level.querySelectorAll(".tn-row")], at = list.indexOf(here);
        if (e.key === "ArrowDown" || e.key === "ArrowUp") list[(at + (e.key === "ArrowDown" ? 1 : list.length - 1)) % list.length].focus();
        else if (level === m.root && (e.key === "ArrowRight" || e.key === "Enter") && tree[at][1]) { show(m, at); m.sub.querySelector("button").focus(); }
        else if (level === m.sub && (e.key === "ArrowLeft" || e.key === "Escape")) { const back = m.rows[m.open]; show(m, -1); back.focus(); }
        else return;
        e.preventDefault();
      });
    });
    on(delay.input, "input", () => { T.open = Number(delay.input.value); delay.output.textContent = T.open + " ms"; });
    on(debug, "click", () => {
      const shown = debug.getAttribute("aria-pressed") !== "true";
      press(debug, shown);
      menus[1].scene.classList.toggle("tn-nozone", !shown);
    });
    on(trigger, "click", run);
    delay.output.textContent = T.open + " ms";
    run();
    return () => { demo.stop(); menus.forEach((m) => { idle(m); clearTimeout(m.tClose); }); };
  }

  // 005. Counting n from the drop line (0 touches it), item n leans A * 0.7^n away from it and starts
  // 24 ms * n later, on a spring that barely overshoots and settles in about 0.25 s (k 700, ratio 0.82).
  // The lifted row is pulled aside and shrunk to 90% on a livelier spring (k 520, ratio 0.55).
  function dragRipple({ stages, readings, trigger, live, on }) {
    const tasks = [["回复供应商报价", "10:30"], ["核对 3 月发票", "14:00"], ["发布 2.4 版本说明", "周三"], ["预约季度复盘", "周四"], ["归档已完成订单", "周五"]];
    const H = 30, PITCH = 35, PAD = 11, slot = (k) => PAD + k * PITCH;
    const grip = `<svg class="tn-grip" viewBox="0 0 10 16" aria-hidden="true"><circle cx="3" cy="4" r="1.1"/><circle cx="7" cy="4" r="1.1"/><circle cx="3" cy="8" r="1.1"/><circle cx="7" cy="8" r="1.1"/><circle cx="3" cy="12" r="1.1"/><circle cx="7" cy="12" r="1.1"/></svg>`;
    stages.forEach((stage, i) => {
      stage.innerHTML = `<div class="ab-app tn-sort"><div class="ab-bar"><b>今日待办</b><small>拖动排序</small></div>
        <div class="tn-list" style="height:${PAD * 2 + PITCH * (tasks.length - 1) + H}px">${tasks.map(([name, due], id) =>
          `<button type="button" class="tn-task" data-id="${id}" aria-label="${side(i)} ${name}，拖动或按上下键排序">${grip}<span>${name}</span><small>${due}</small></button>`).join("")}<i class="tn-drop" aria-hidden="true"></i></div></div>`;
    });
    const amount = slider(live, "避让幅度", 0, 14, 1, 8);
    const lists = stages.map((stage, i) => {
      const el = stage.querySelector(".tn-list");
      const rows = [...el.querySelectorAll(".tn-task")].map((node, id) => ({ node, id, y: { x: slot(id), v: 0, to: slot(id) }, x: { x: 0, v: 0, to: 0 }, lift: { x: 0, v: 0, to: 0 }, at: 0, next: null }));
      return { i, el, rows, line: el.querySelector(".tn-drop"), order: rows.map((r) => r.id), drag: null };
    });
    const write = (row) => {
      const text = `translate(${row.x.x.toFixed(2)}px,${row.y.x.toFixed(2)}px) scale(${(1 - 0.1 * row.lift.x).toFixed(4)})`;
      if (row.text !== text) row.node.style.transform = row.text = text;
    };
    const loop = ticker((dt, now) => {
      let moving = script(now);
      lists.forEach((list) => {
        const springs = list.i && !still();
        list.rows.forEach((row) => {
          if (row.next !== null && now >= row.at) { row.y.to = row.next; row.next = null; }
          const held = list.drag?.row === row;
          if (springs) {
            if (!held) moving = spring(row.y, 700, 43, dt) | spring(row.x, 700, 43, dt) || moving;
            moving = spring(row.lift, 520, 25, dt, 0.002) || moving;
          } else if (!held) { row.y.x = row.y.to; row.x.x = row.x.to; row.lift.x = row.lift.to; }
          if (row.next !== null) moving = true;
          if (!held && row.y.x === row.y.to && row.x.x === 0) row.node.classList.remove("tn-held");
          write(row);
        });
      });
      return moving;
    });
    // Where every row that is not held should be: closed up, and in B leaning away from the line.
    function settle(list, now) {
      const d = list.drag, A = Number(amount.input.value);
      const others = list.order.filter((id) => !d || id !== d.row.id);
      const ripple = list.i && d && d.gap !== null && d.gap !== d.from && !still();
      others.forEach((id, j) => {
        const row = list.rows[id];
        let to = slot(list.i || !d ? j : list.order.indexOf(id));
        const lean = ripple ? GuideRules.neighbourShift(j, d.gap, others.length, A) : null;
        if (lean) to += lean.shiftPx;
        row.next = to;
        row.at = now + (lean ? lean.delayMs : 0);
        row.node.classList.toggle("tn-over", Boolean(!list.i && d && d.gap !== null && list.order.indexOf(id) === d.gap));
      });
      const shown = Boolean(list.i && d && d.gap !== null && d.gap !== d.from);
      list.line.classList.toggle("tn-on", shown);
      if (shown) list.line.style.setProperty("--y", slot(d.gap) - (PITCH - H) / 2 - 1 + "px");
      readings[list.i].textContent = !d ? "" : list.i ? (shown ? "落点线 · 第 " + (d.gap + 1) + " 位" : "原位，不画线") : "盖住了要放的位置";
      loop.kick();
    }
    function grab(list, id, px, py) {
      if (list.drag) release(list, true);
      const row = list.rows[id];
      list.drag = { row, from: list.order.indexOf(id), gap: null, ox: px, oy: py - row.y.x };
      row.node.classList.add("tn-held");
      row.lift.to = list.i ? 1 : 0;
      move(list, px, py);
    }
    function move(list, px, py) {
      const d = list.drag;
      if (!d) return;
      d.row.y.x = py - d.oy;
      // B pulls the row aside so it never covers the gap; A leaves it where the pointer puts it.
      d.row.x.x = px - d.ox + (list.i && !still() ? list.el.clientWidth * 0.1 * d.row.lift.x : 0);
      const inside = px > -20 && px < list.el.clientWidth + 20 && py > -24 && py < list.el.clientHeight + 24;
      const gap = inside ? clamp(Math.round((d.row.y.x - PAD) / PITCH), 0, tasks.length - 1) : null;
      if (gap !== d.gap) { d.gap = gap; settle(list, performance.now()); }
      loop.kick();
    }
    function release(list, cancel) {
      const d = list.drag;
      if (!d) return;
      const to = cancel || d.gap === null ? d.from : d.gap;
      list.order = list.order.filter((id) => id !== d.row.id);
      list.order.splice(to, 0, d.row.id);
      list.drag = null;
      d.row.lift.to = 0;
      d.row.x.to = 0;
      place(list);
      readings[list.i].textContent = cancel || to === d.from ? "已放回原位" : list.i ? "弹簧落位" : "直接跳到新位置";
      live.textContent = cancel ? "已取消" : "「" + tasks[d.row.id][0] + "」排到第 " + (to + 1) + " 位";
    }
    function place(list) {
      list.order.forEach((id, k) => { const row = list.rows[id]; row.next = null; row.y.to = slot(k); row.node.classList.remove("tn-over"); });
      list.line.classList.remove("tn-on");
      loop.kick();
    }
    // Scripted drag: the second row travels down to the fourth place on both sides.
    let began = -1;
    const hand = bezier(0.3, 0, 0.2, 1);
    function script(now) {
      if (began < 0) return false;
      const t = now - began, x = 60, from = slot(1) + H / 2;
      lists.forEach((list) => {
        if (t >= 2000) return release(list);
        if (!list.drag) grab(list, 1, x, from);
        const k = still() ? 1 : hand(clamp((t - 120) / 1500, 0, 1));
        move(list, x + 6 * Math.sin(k * Math.PI), from + k * PITCH * 2.25);
      });
      if (t >= 2000) began = -1;
      return began >= 0;
    }
    function run() {
      lists.forEach((list) => {
        if (list.drag) release(list, true);
        list.order = list.rows.map((r) => r.id);
        place(list);
        // A replay starts from the resting list, not from wherever the last run left the springs.
        list.rows.forEach((row) => { Object.assign(row.y, { x: row.y.to, v: 0 }); Object.assign(row.x, { x: 0, v: 0, to: 0 }); Object.assign(row.lift, { x: 0, v: 0, to: 0 }); });
      });
      began = performance.now() + (still() ? 0 : 80);
      live.textContent = "两侧同时把第 2 行拖到第 4 位";
      loop.kick();
    }
    lists.forEach((list) => {
      const local = (e) => { const r = list.el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      on(list.el, "pointerdown", (e) => {
        const node = e.target.closest(".tn-task");
        if (!node || e.button || (e.pointerType === "touch" && !e.target.closest(".tn-grip"))) return;
        began = -1;
        node.setPointerCapture(e.pointerId);
        grab(list, Number(node.dataset.id), ...local(e));
      });
      on(list.el, "pointermove", (e) => { if (list.drag && began < 0) move(list, ...local(e)); });
      on(list.el, "pointerup", () => { if (began < 0) release(list); });
      on(list.el, "pointercancel", () => { if (began < 0) release(list, true); });
      on(list.el, "keydown", (e) => {
        const node = e.target.closest(".tn-task");
        if (e.key === "Escape") return release(list, true);
        if (!node || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
        e.preventDefault();
        const id = Number(node.dataset.id), at = list.order.indexOf(id), to = clamp(at + (e.key === "ArrowDown" ? 1 : -1), 0, tasks.length - 1);
        list.order.splice(at, 1);
        list.order.splice(to, 0, id);
        place(list);
        live.textContent = "「" + tasks[id][0] + "」排到第 " + (to + 1) + " 位";
      });
    });
    on(amount.input, "input", () => { amount.output.textContent = amount.input.value + " px"; lists.forEach((list) => list.drag && settle(list, performance.now())); });
    on(trigger, "click", run);
    amount.output.textContent = amount.input.value + " px";
    lists.forEach((list) => list.rows.forEach(write));
    run();
    return () => loop.stop();
  }

  add(["cascade-menu","级联菜单","polish","让级联菜单的子菜单稳住，斜着移过去不会换掉","给文件菜单的级联菜单加安全三角区和延迟，子菜单别一滑就换。","指到哪行就立刻展开哪行，斜着移向子菜单时被中间的行换掉。","指针朝子菜单移动时落在安全区内，路过的行不高亮也不展开；停住就换。","自动演示","级联菜单 子菜单 安全三角区 延迟 cascade menu safe triangle submenu hover kubai 002","子菜单在右边，人会走斜线过去，路上必然压到别的行。右边用三个时间加一个三角形挡住误触：悬停 220 毫秒才展开，指针离开后 360 毫秒才关，从上一个指针位置到子菜单近边两角围成的三角形内，路过的行不高亮；停在三角形里超过 1200 毫秒仍会切换，所以不会卡住。子菜单从父行一侧弹出，360 毫秒，略微过冲。这个小演示的根菜单一直开着，没有做根菜单的开合、向左翻转、拖拽悬停 420 毫秒和 popover 顶层。"], cascadeMenu);
  add(["drag-ripple","拖拽避让","gestures","拖拽排序时让两侧的行像水波一样避让","给待办列表做拖拽排序，落点两侧的行带避让动效。","拖起的行盖住落点，其余行不动，松手后直接跳到新顺序。","拖起的行缩到九成并让到一边，落点画一条细线，两侧的行按距离依次让开。","自动演示","拖拽排序 避让动效 波纹 落点线 弹簧 drag to reorder ripple sortable kubai 005","拖动时最需要看清的是落点，所以拖起的行缩到 90% 并让到一边，落点处只画一条文字色 15% 的细线。线两侧第 n 行移动 8 × 0.7ⁿ 像素，并晚 24 × n 毫秒起步，近的先动、动得多，推力像水波一样传开；松手后每一行用弹簧落位，约 0.25 秒停稳。按 Esc 或拖出列表会取消并弹回。这个小演示只做了竖向列表，没有做横向图标栏。"], dragRipple);

  // 006. Layer n (0 the cover, 1..N the pages) turns angle(n) = A * 0.7^n about the left hinge and starts
  // 28 ms * n later (closing: 28 ms * (N - n)), each on its own spring (k 240, ratio 0.86). A page is shaded by
  // clamp(gap / 6, 0, 1) * max(0, 1 - gap / 30), gap = the angle of the leaf in front minus its own.
  // The shadow cross-fades two pre-blurred pairs on one progress spring (k 200, ratio 0.9).
  function bookCards({ stages, readings, trigger, live, on }) {
    const N = 4;
    const cards = [["订单看板", "今日 128 笔，12 笔待发货", "3 分钟前更新", "§ 04", "M3 3.5h10v9H3zM3 6.5h10M6.5 6.5v6"], ["发票导出", "按月汇总，生成 PDF 与表格", "上次导出：周一", "§ 07", "M4.5 2.5h5l2.5 2.5v8.5h-7.5zM6.5 8h3M6.5 10.5h3"]];
    const cover = ([name, line, meta, mark, icon], minimal) => minimal
      ? `<span class="tn-cover"><span class="tn-top"><small>${mark}</small><small>v2.4</small></span><svg class="tn-fig" viewBox="0 0 64 26" aria-hidden="true"><path d="M2 20h14l6-12h12l6 12h22"/><circle cx="28" cy="8" r="3"/></svg><b>${name}</b><small>操作手册</small></span>`
      : `<span class="tn-cover"><span class="tn-tile"><svg class="tn-ico" viewBox="0 0 16 16" aria-hidden="true"><path d="${icon}"/></svg></span><i class="tn-go">↗</i><b>${name}</b><span class="tn-line">${line}</span><small>${meta}</small></span>`;
    const style = choice(live, "风格", [["default", "产品卡片"], ["minimal", "文档卷册"]]);
    const angle = slider(live, "张角", 24, 60, 2, 42);
    let books = [], pinned = false;
    function build() {
      const minimal = style.value === "minimal";
      stages.forEach((stage, i) => {
        stage.innerHTML = `<div class="tn-shelf" data-style="${style.value}">${cards.map((card) =>
          `<button type="button" class="tn-book${i ? "" : " tn-flat"}" aria-label="${side(i)} ${card[0]}">${i ? '<i class="tn-sh tn-sh-rest"></i><i class="tn-sh tn-sh-open"></i>' : ""}<span class="tn-body">${
            i ? '<i class="tn-board"></i>' + '<i class="tn-leaf"><b></b></i>'.repeat(N) : ""}${cover(card, minimal)}</span></button>`).join("")}</div>`;
      });
      books = [...stages[1].querySelectorAll(".tn-book")].map((el) => {
        const leaves = [el.querySelector(".tn-cover"), ...[...el.querySelectorAll(".tn-leaf")].reverse()];
        return { el, hover: false, focus: false, open: false, o: { x: 0, v: 0, to: 0 }, rest: el.querySelector(".tn-sh-rest"), far: el.querySelector(".tn-sh-open"),
          layers: leaves.map((leaf, n) => ({ leaf, shade: leaf.firstElementChild, n, s: { x: 0, v: 0, to: 0 }, at: 0, next: null })) };
      });
      books.forEach((book) => {
        on(book.el, "pointerenter", (e) => { book.hover = e.pointerType !== "touch"; sync(); });
        on(book.el, "pointerleave", () => { book.hover = false; sync(); });
        on(book.el, "pointerdown", (e) => { if (e.pointerType === "touch") { book.hover = true; sync(); } });
        on(book.el, "pointerup", (e) => { if (e.pointerType === "touch") { book.hover = false; sync(); } });
        on(book.el, "focus", () => { book.focus = book.el.matches(":focus-visible"); sync(); });
        on(book.el, "blur", () => { book.focus = false; sync(); });
      });
      sync(true);
    }
    const set = (node, key, value) => { if (node[key] !== value) { node[key] = value; return true; } };
    // One loop for every card; a card whose springs are at rest is skipped, and the loop stops with the last one.
    const loop = ticker((dt, now) => {
      let moving = false;
      const flat = still();
      books.forEach((book) => {
        let busy = spring(book.o, 200, 25.5, dt, 0.002);
        book.layers.forEach((layer) => {
          if (layer.next !== null && now >= layer.at) { layer.s.to = layer.next; layer.next = null; }
          busy = spring(layer.s, 240, 26.6, dt, 0.02) || layer.next !== null || busy;
        });
        book.layers.forEach((layer, n) => {
          const text = flat ? (n ? "" : `translateY(${(-2 * book.o.x).toFixed(2)}px)`) : `translateZ(${((N + 1 - n) * 0.6).toFixed(1)}px) rotateY(${(-layer.s.x).toFixed(2)}deg)`;
          if (set(layer, "text", text)) layer.leaf.style.transform = text;
          if (!n) return;
          const gap = book.layers[n - 1].s.x - layer.s.x, shade = (clamp(gap / 6, 0, 1) * Math.max(0, 1 - gap / 30)).toFixed(3);
          if (set(layer, "dim", shade)) layer.shade.style.opacity = shade;
        });
        const o = clamp(book.o.x, 0, 1).toFixed(3);
        if (set(book, "shown", o)) {
          book.rest.style.opacity = 1 - o;
          book.far.style.opacity = o;
          book.far.style.transform = `translateY(${(7 * o).toFixed(2)}px) scaleX(${(1 + 0.04 * o).toFixed(4)})`;
        }
        moving = busy || moving;
      });
      return moving;
    });
    function sync(force) {
      const A = Number(angle.input.value), now = performance.now(), flat = still();
      books.forEach((book) => {
        const open = pinned || book.hover || book.focus;
        if (open === book.open && !force) return;
        book.open = open;
        book.o.to = open ? 1 : 0;
        book.layers.forEach((layer, n) => {
          const turn = GuideRules.stagger(n, { kind: "book", intensity: A, pages: N, closing: !open });
          layer.next = open && !flat ? turn.angleDeg : 0;
          layer.at = now + turn.delayMs;
        });
      });
      stages[0].querySelectorAll(".tn-book").forEach((el) => el.classList.toggle("tn-up", pinned));
      angle.output.textContent = A + "°";
      readings[0].textContent = "悬停：上浮 4 像素";
      readings[1].textContent = flat ? "减少动态：只抬起 2 像素" : `封面 ${A}° · ${N} 页依次 ×0.7`;
      loop.kick();
    }
    on(style, "change", build);
    on(angle.input, "input", () => sync(true));
    on(trigger, "click", () => { pinned = !pinned; live.textContent = pinned ? "已翻开；把指针移到卡片上也会翻开" : "已合上"; sync(); });
    build();
    trigger.click();
    return () => loop.stop();
  }

  // 011. One curve per role. Enter: ease-out (0,0,.58,1) 200 ms; leave: ease-in (.42,0,1,1) 150 ms; move:
  // ease-in-out (.42,0,.58,1) 300 ms; small confirmation: overshoot (.34,1.56,.64,1) at 1.5 x 200 ms;
  // release: spring linear(0,.32,.78,1.04,1.09,1.06,1.02,1,.99,.99,1) at 1.5 x 300 ms. A runs everything on ease, 300 ms.
  function easingCurves({ stages, readings, trigger, live, on, extra }) {
    const stops = [0, 0.32, 0.78, 1.04, 1.09, 1.06, 1.02, 1, 0.99, 0.99, 1];
    const curves = {
      ease: ["ease", bezier(0.25, 0.1, 0.25, 1), "ease"],
      out: ["ease-out", bezier(0, 0, 0.58, 1), "cubic-bezier(0,0,.58,1)"],
      in: ["ease-in", bezier(0.42, 0, 1, 1), "cubic-bezier(.42,0,1,1)"],
      inOut: ["ease-in-out", bezier(0.42, 0, 0.58, 1), "cubic-bezier(.42,0,.58,1)"],
      over: ["overshoot", bezier(0.34, 1.56, 0.64, 1), "cubic-bezier(.34,1.56,.64,1)"],
      spring: CSS.supports("transition-timing-function", "linear(0, 1)")
        ? ["spring", (t) => { const k = Math.min(9, Math.floor(t * 10)); return mix(stops[k], stops[k + 1], t * 10 - k); }, `linear(${stops})`]
        : ["ease-out-strong", bezier(0.22, 1, 0.36, 1), "cubic-bezier(.22,1,.36,1)"],
    };
    const roles = { enter: ["入场", "out", 200], leave: ["离场", "in", 150], move: ["移动", "inOut", 300], pop: ["小确认", "over", 300], release: ["松手", "spring", 450] };
    const order = ["enter", "move", "pop", "release"];
    stages.forEach((stage, i) => {
      const s = side(i);
      stage.innerHTML = `<div class="ab-app tn-ease"><div class="ab-bar"><b>订单</b><small>3 笔待处理</small></div>
        <div class="tn-seg" role="group" aria-label="${s} 筛选"><i class="tn-pill" aria-hidden="true"></i>${["全部", "待发货", "已完成"].map((name, k) => `<button type="button" aria-pressed="${!k}" aria-label="${s} ${name}">${name}</button>`).join("")}</div>
        <div class="tn-swipe"><span aria-hidden="true">归档</span><button type="button" class="tn-order" aria-label="${s} 订单 20931，可左右拖动"><b>#20931 蓝牙耳机</b><small>¥268.00</small></button></div>
        <button type="button" class="tn-check" role="checkbox" aria-checked="false" aria-label="${s} 已核对收货地址"><i class="tn-box"><b><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.6 6.3 5 8.6 9.5 3.7"/></svg></b></i>已核对收货地址</button>
        <div class="tn-toast" aria-hidden="true">已复制订单号</div>
        <div class="tn-plot" aria-hidden="true"><svg viewBox="0 0 100 44" preserveAspectRatio="none"><path class="tn-axis" d="M0 40H100M0 10H100"/><path class="tn-curve"/></svg><i class="tn-dx"><i class="tn-dy"></i></i></div></div>`;
    });
    const pick = choice(live, "角色", [["enter", "入场与离场"], ["move", "位置移动"], ["pop", "小确认"], ["release", "松手回位"]]);
    const slow = extra("0.25× 慢放");
    press(slow, false);
    let rate = 1, step = 0;
    const views = stages.map((stage, i) => {
      const q = (s) => stage.querySelector(s);
      return { i, tab: 0, pill: q(".tn-pill"), tabs: [...stage.querySelectorAll(".tn-seg button")], card: q(".tn-order"), check: q(".tn-check"), mark: q(".tn-box b"), toast: q(".tn-toast"), path: q(".tn-curve"), dx: q(".tn-dx"), dy: q(".tn-dy"), drag: null };
    });
    const play = (el, frames, options) => { el.getAnimations().forEach((a) => a.cancel()); return el.animate(frames, options); };
    // Draws the curve this side uses for the role, runs the dot along it, and returns the animation timing.
    function use(v, role) {
      const [, key, ms] = roles[role], [name, f, css] = v.i ? curves[key] : curves.ease, duration = (v.i ? ms : 300) * rate;
      v.path.setAttribute("d", Array.from({ length: 41 }, (_, n) => `${n ? "L" : "M"}${n * 2.5} ${(40 - 30 * f(n / 40)).toFixed(2)}`).join(""));
      readings[v.i].textContent = `${roles[role][0]} · ${name} ${v.i ? ms : 300} ms`;
      if (still()) return { duration: 150, easing: "ease", fill: "both" };
      play(v.dx, [{ transform: "translateX(0)" }, { transform: "translateX(100%)" }], { duration, fill: "both" });
      play(v.dy, [{ transform: "translateY(0)" }, { transform: "translateY(-100%)" }], { duration, easing: css, fill: "both" });
      return { duration, easing: css, fill: "both" };
    }
    const away = "translateY(-16px) scale(.96)";
    function toast(v, shown) {
      const timing = use(v, shown ? "enter" : "leave"), flat = still();
      v.shown = shown;
      const hidden = { opacity: 0, transform: flat ? "none" : away, filter: v.i && shown && !flat ? "blur(8px)" : "blur(0)" };
      play(v.toast, shown ? [hidden, { opacity: 1, offset: 0.7 }, { opacity: 1, transform: "none", filter: "blur(0)" }] : [{ opacity: 1, transform: "none" }, hidden], timing);
    }
    function tab(v, k) {
      const timing = use(v, "move");
      v.tab = k;
      v.tabs.forEach((button, n) => press(button, n === k));
      v.pill.style.transition = still() ? "none" : `transform ${timing.duration}ms ${timing.easing}`;
      v.pill.style.transform = `translateX(${k * 100}%)`;
    }
    function tick(v, yes) {
      v.check.setAttribute("aria-checked", String(yes));
      if (yes) play(v.mark, [{ opacity: 0, transform: still() ? "none" : "scale(.4)" }, { opacity: 1, offset: 0.4 }, { opacity: 1, transform: "none" }], use(v, "pop"));
      else v.mark.getAnimations().forEach((a) => a.cancel());
    }
    const letGo = (v, dx) => play(v.card, [{ transform: `translateX(${still() ? 0 : dx}px)` }, { transform: "none" }], use(v, "release"));
    let timers = [];
    const wait = (ms, fn) => timers.push(setTimeout(fn, ms * rate));
    function act(role) {
      timers.forEach(clearTimeout);
      timers = [];
      pick.value = role;
      views.forEach((v) => {
        if (v.shown && role !== "enter") toast(v, false);
        if (role === "enter") { toast(v, true); wait(2900, () => toast(v, false)); }
        if (role === "move") tab(v, (v.tab + 1) % 3);
        if (role === "pop") { tick(v, false); tick(v, true); }
        if (role === "release") {
          const far = -0.36 * v.card.offsetWidth;
          if (still()) return letGo(v, far);
          play(v.card, [{ transform: "none" }, { transform: `translateX(${far}px)` }], { duration: 520 * rate, easing: "cubic-bezier(.3,0,.2,1)", fill: "both" });
          wait(760, () => letGo(v, far));
        }
      });
      live.textContent = { enter: "提示入场，约 3 秒后离场", move: "指示条移到下一格", pop: "勾选框打勾", release: "卡片被拖开后松手" }[role];
    }
    views.forEach((v) => {
      v.tabs.forEach((button, k) => on(button, "click", () => tab(v, k)));
      on(v.check, "click", () => tick(v, v.check.getAttribute("aria-checked") !== "true"));
      // While the pointer drags, the card follows 1:1 with no easing; the curve only runs on release.
      on(v.card, "pointerdown", (e) => {
        if (e.button) return;
        v.card.setPointerCapture(e.pointerId);
        v.card.getAnimations().forEach((a) => a.cancel());
        v.drag = { x: e.clientX, dx: 0 };
      });
      on(v.card, "pointermove", (e) => {
        if (!v.drag) return;
        v.drag.dx = clamp(e.clientX - v.drag.x, -v.card.offsetWidth * 0.6, 24);
        v.card.style.transform = `translateX(${v.drag.dx}px)`;
      });
      const end = () => {
        if (!v.drag) return;
        v.card.style.transform = "";
        letGo(v, v.drag.dx);
        v.drag = null;
      };
      on(v.card, "pointerup", end);
      on(v.card, "pointercancel", end);
    });
    on(pick, "change", () => { step = order.indexOf(pick.value) + 1; act(pick.value); });
    on(slow, "click", () => { rate = rate === 1 ? 4 : 1; press(slow, rate !== 1); act(pick.value); });
    on(trigger, "click", () => act(order[step++ % order.length]));
    views.forEach((v) => { use(v, "move"); v.dx.getAnimations().concat(v.dy.getAnimations()).forEach((a) => a.finish()); });
    trigger.click();
    return () => timers.forEach(clearTimeout);
  }

  add(["book-cards","书本卡片","motion","悬停时让卡片像书一样翻开","把这两张入口做成书本卡片，悬停时掀开一点，露出里面的页。","悬停时整张卡片上浮 4 像素，阴影加深。","封面绕左边掀起 42 度，四张内页依次跟上，阴影随之拉长。","翻开","书本卡片 像书一样翻开 翻页 悬停 3D 封面 book cards hover kubai 006","静止时两边一模一样，悬停才看出右边是一本小书。第 n 层转 42 × 0.7ⁿ 度，并晚 28 × n 毫秒起步，封面领头、内页扇形跟上；合上时顺序反过来。每一层用自己的弹簧，中途移开指针会从当前角度接着走，不会跳。阴影不是 box-shadow，而是两组预先模糊好的实心形状交叉淡化，封面掀开后不会露出一圈空心轮廓。这个小演示做了产品卡片和文档卷册两种风格，没有做拟物精装、ASCII 封面、右侧和顶部书脊，也没有做超椭圆圆角。"], bookCards);
  add(["easing-curves","缓动曲线","motion","按角色给动效配对的缓动曲线","订单页的动效都是默认 ease，帮我按角色换成合适的缓动曲线。","入场、离场、移动、打勾、松手回位全部是 ease，300 毫秒。","入场 ease-out，离场 ease-in 且更短，移动 ease-in-out，打勾略微过冲，松手用弹簧。","下一种","缓动曲线 缓动 贝塞尔 弹簧 过冲 easing curves ease-out ease-in overshoot spring kubai 011","默认的 ease 不是一个选择。进来的东西用 ease-out，200 毫秒，一开始就动，停得柔和；离开用 ease-in，150 毫秒，比进来短；留在屏幕上换位置的用 ease-in-out；打勾这样的小确认过冲约 10%，时长是普通的 1.5 倍。拖动时卡片 1:1 跟手，松手后才走弹簧曲线。每块下方的曲线图就是这一侧刚用的曲线。这个小演示的弹簧是固定曲线，没有接上松手时的速度，也没有演示入场后内部元素晚 100 到 200 毫秒跟进。"], easingCurves);

  // 015. One element carries over. The card's frame, picture and title are measured at both ends and moved
  // between the two boxes on cubic-bezier(.32,.72,0,1); what only the end state has fades in after 50% of the move.
  // Tab indicator: the leading edge runs on t / 0.7 and the trailing edge on (t - 0.3) / 0.7, squashed by up to 15%.
  // Sorting: each row moves from where it was to where it goes (FLIP), ease-in-out, 20 ms apart.
  function uiContinuity({ stages, readings, trigger, live, on }) {
    const projects = [["结算页改版", "评审中 · 6 人", "把三步结算合并成一页，地址和支付方式默认带出上次的选择。"], ["发票导出", "开发中 · 3 人", "按月汇总订单，一次导出 PDF 和表格两种格式。"],
      ["深色模式", "排期 · 2 人", "跟随系统切换，图表和插画各有一套深色配色。"], ["搜索提速", "已上线 · 4 人", "输入时先出本地结果，再补上服务器的结果。"]];
    const panels = [["概览", [["负责人", "陈雨"], ["截止", "周五"], ["进度", "68%"]]], ["任务", [["合并地址与支付", "完成"], ["优惠券入口", "进行中"], ["空购物车状态", "待办"]]], ["评论", [["林夏", "按钮再大一点"], ["周航", "已改，见新稿"], ["陈雨", "可以合并了"]]]];
    const files = [["发布计划.md", "12 KB"], ["订单导出.xlsx", "840 KB"], ["季度复盘.docx", "96 KB"], ["首页走查.fig", "2.4 MB"], ["报价单.pdf", "310 KB"]];
    const orders = [["按时间", [0, 1, 2, 3, 4]], ["按大小", [3, 1, 4, 2, 0]], ["按名称", [4, 0, 2, 1, 3]]];
    const lines = (rows) => rows.map(([a, b]) => `<div class="ab-line"><span>${a}</span><b>${b}</b></div>`).join("");
    const html = {
      card: (s) => `<div class="ab-bar"><b>本周项目</b><small>4 个</small></div><div class="tn-grid">${projects.map(([name, meta], k) =>
        `<button type="button" class="tn-card" data-k="${k}" aria-label="${s} 打开${name}"><i class="tn-pic" data-k="${k}"></i><b>${name}</b><small>${meta}</small></button>`).join("")}</div>
        <div class="tn-detail" role="group" aria-label="${s} 项目详情" hidden><i class="tn-pic"></i><button type="button" class="tn-back" aria-label="${s} 返回项目列表">‹ 返回</button><b class="tn-name"></b><div class="tn-rest"><small></small><p></p></div></div>`,
      tabs: (s) => `<div class="ab-bar"><b>结算页改版</b><small>项目</small></div><div class="tn-tabs" role="tablist" aria-label="${s} 项目分栏"><i class="tn-ind" aria-hidden="true"></i>${panels.map(([name], k) =>
        `<button type="button" role="tab" data-k="${k}" aria-selected="${!k}" aria-label="${s} ${name}">${name}</button>`).join("")}</div><div class="tn-panel">${lines(panels[0][1])}</div>`,
      sort: (s) => `<div class="ab-bar"><b>文件</b><button type="button" class="tn-sortby" aria-label="${s} 切换排序方式">按时间</button></div><div class="tn-files">${files.map(([name, size], k) =>
        `<div class="ab-line" data-k="${k}"><span>${name}</span><b>${size}</b></div>`).join("")}</div>`,
    };
    const pick = choice(live, "场景", [["card", "卡片展开为详情"], ["tabs", "标签指示条"], ["sort", "列表重新排序"]]);
    const time = slider(live, "时长", 200, 900, 20, 420);
    const curve = "cubic-bezier(.32,.72,0,1)", swing = bezier(0.32, 0.72, 0, 1);
    const ms = () => Number(time.input.value);
    let views = [], next = 0;
    const rel = (el, base) => { const a = el.getBoundingClientRect(), b = base.getBoundingClientRect(); return { l: a.left - b.left, t: a.top - b.top, w: a.width, h: a.height }; };
    const say = (v, moved, cut) => { readings[v.i].textContent = v.i ? (still() ? "150 ms 交叉淡化" : moved) : cut; };

    function openCard(v, k, user) {
      const cards = [...v.el.querySelectorAll(".tn-card")], detail = v.el.querySelector(".tn-detail");
      if (v.open >= 0) {
        // Closing reverses the same animations from wherever they are, back into the same card.
        v.back = cards[v.open];
        v.open = -1;
        v.anims.forEach((a) => a.reverse());
        say(v, "详情缩回原来的卡片", "整屏淡出");
        if (user) v.back.focus({ preventScroll: true });
        return;
      }
      if (!detail.hidden && v.back === cards[k]) v.anims.forEach((a) => a.reverse());
      else {
        v.anims.forEach((a) => a.cancel());
        cards.forEach((c) => (c.style.visibility = ""));
        const [name, meta, text] = projects[k], pic = detail.querySelector(".tn-pic"), title = detail.querySelector(".tn-name"), rest = [detail.querySelector(".tn-rest"), detail.querySelector(".tn-back")];
        pic.dataset.k = k;
        title.textContent = name;
        rest[0].firstElementChild.textContent = meta + "参与";
        rest[0].lastElementChild.textContent = text;
        detail.hidden = false;
        if (!v.i || still()) v.anims = [detail.animate([{ opacity: 0 }, { opacity: 1 }], { duration: still() ? 150 : 200, easing: "ease", fill: "both" })];
        else {
          const timing = { duration: ms(), easing: curve, fill: "both" }, box = rel(detail, detail);
          const c = rel(cards[k], detail), p0 = rel(cards[k].querySelector(".tn-pic"), detail), p1 = rel(pic, detail), t0 = rel(cards[k].querySelector("b"), detail), t1 = rel(title, detail);
          v.anims = [
            detail.animate([{ clipPath: `inset(${c.t}px ${box.w - c.l - c.w}px ${box.h - c.t - c.h}px ${c.l}px round 10px)` }, { clipPath: "inset(0 0 0 0 round 12px)" }], timing),
            pic.animate([{ transform: `translate(${p0.l - p1.l}px,${p0.t - p1.t}px) scale(${p0.w / p1.w},${p0.h / p1.h})`, borderRadius: "14px/40px" }, { transform: "none", borderRadius: "0" }], timing),
            title.animate([{ transform: `translate(${t0.l - t1.l}px,${t0.t - t1.t}px) scale(${t0.h / t1.h})` }, { transform: "none" }], timing),
            ...rest.map((node) => node.animate([{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1 }], { duration: ms(), fill: "both" })),
          ];
          cards[k].style.visibility = "hidden";
        }
        v.anims[0].onfinish = () => {
          if (v.open >= 0) return;
          detail.hidden = true;
          cards.forEach((c) => (c.style.visibility = ""));
        };
      }
      v.open = k;
      v.back = cards[k];
      say(v, "卡片、图、标题各自长到位", "整屏淡入，200 ms");
      if (user) detail.querySelector(".tn-back").focus({ preventScroll: true });
    }

    const loop = ticker((dt, now) => {
      let moving = false;
      views.forEach((v) => {
        if (!v.to) return;
        const t = clamp((now - v.since) / (ms() * 0.75), 0, 1), lead = swing(clamp(t / 0.7, 0, 1)), trail = swing(clamp((t - 0.3) / 0.7, 0, 1));
        const right = v.to[0] > v.from[0];
        v.edge = [mix(v.from[0], v.to[0], right ? trail : lead), mix(v.from[1], v.to[1], right ? lead : trail)];
        edge(v, v.edge[1] - v.edge[0] - (v.to[1] - v.to[0]));
        if (t < 1) moving = true;
        else v.to = null;
      });
      return moving;
    });
    function edge(v, stretch) {
      const bar = v.el.querySelector(".tn-ind"), squash = clamp(stretch / 60, 0, 1) * 0.15 * bar.offsetHeight / 2;
      bar.style.clipPath = `inset(${squash.toFixed(2)}px ${(bar.offsetWidth - v.edge[1]).toFixed(2)}px ${squash.toFixed(2)}px ${v.edge[0].toFixed(2)}px round 7px)`;
    }
    function setTab(v, k, jump) {
      const tabs = [...v.el.querySelectorAll("[role=tab]")], panel = v.el.querySelector(".tn-panel"), side = Math.sign(k - v.tab);
      tabs.forEach((tab, n) => tab.setAttribute("aria-selected", String(n === k)));
      const to = [tabs[k].offsetLeft, tabs[k].offsetLeft + tabs[k].offsetWidth];
      if (k !== v.tab) panel.innerHTML = lines(panels[k][1]);
      v.tab = k;
      if (!v.i || still() || jump || !v.edge) {
        v.edge = to;
        v.to = null;
        edge(v, 0);
        if (v.i && still() && !jump) panel.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150 });
      } else {
        Object.assign(v, { from: v.edge, to, since: performance.now() });
        loop.kick();
        // New content comes in from the side of the tab that was chosen.
        panel.animate([{ opacity: 0, transform: `translateX(${side * 16}px)` }, { opacity: 1, offset: 0.6 }, { opacity: 1, transform: "none" }], { duration: ms() * 0.6, easing: "cubic-bezier(.22,1,.36,1)" });
      }
      if (!jump) say(v, "指示条前缘先走，后缘跟上", "指示条直接跳过去");
    }

    function sortBy(v, n) {
      const list = v.el.querySelector(".tn-files"), rows = [...list.children], was = new Map(rows.map((row) => [row, row.getBoundingClientRect().top]));
      rows.forEach((row) => row.getAnimations().forEach((a) => a.cancel()));
      v.sort = n;
      v.el.querySelector(".tn-sortby").textContent = orders[n][0];
      orders[n][1].forEach((k) => list.append(rows[k]));
      if (v.i && !still()) [...list.children].forEach((row, at) => {
        const dy = was.get(row) - row.getBoundingClientRect().top;
        row.style.zIndex = dy > 0 ? 1 : 0;
        if (dy) row.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: ms() * 0.75, delay: at * 20, easing: "cubic-bezier(.42,0,.58,1)", fill: "backwards" });
      });
      else if (v.i) list.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150 });
      say(v, "每一行从原位移到新位置", "顺序直接换掉");
    }

    function build() {
      loop.stop();
      views = stages.map((stage, i) => {
        stage.innerHTML = `<div class="ab-app tn-cont" data-scene="${pick.value}">${html[pick.value](side(i))}</div>`;
        return { i, el: stage.firstElementChild, open: -1, anims: [], tab: 0, sort: 0 };
      });
      readings.forEach((reading) => (reading.textContent = ""));
      if (pick.value === "tabs") views.forEach((v) => setTab(v, 0, true));
      next = 0;
    }
    function advance() {
      const kind = pick.value;
      views.forEach((v) => {
        if (kind === "card") openCard(v, next % projects.length);
        if (kind === "tabs") setTab(v, (v.tab + 1) % panels.length);
        if (kind === "sort") sortBy(v, (v.sort + 1) % orders.length);
      });
      if (kind === "card" && views[0].open < 0) next++;
      live.textContent = { card: views[0].open >= 0 ? "打开了「" + projects[next % projects.length][0] + "」" : "已返回列表", tabs: "切到「" + panels[views[0].tab][0] + "」", sort: "已" + orders[views[0].sort][0] + "排序" }[kind];
    }
    stages.forEach((stage, i) => on(stage, "click", (e) => {
      const v = views[i], hit = (s) => e.target.closest(s);
      if (hit(".tn-card")) openCard(v, Number(hit(".tn-card").dataset.k), true);
      else if (hit(".tn-back")) openCard(v, v.open, true);
      else if (hit("[role=tab]")) setTab(v, Number(hit("[role=tab]").dataset.k));
      else if (hit(".tn-sortby")) sortBy(v, (v.sort + 1) % orders.length);
    }));
    stages.forEach((stage, i) => on(stage, "keydown", (e) => { if (e.key === "Escape" && views[i].open >= 0) openCard(views[i], views[i].open, true); }));
    on(pick, "change", () => { build(); advance(); });
    on(time.input, "input", () => { time.output.textContent = time.input.value + " ms"; });
    on(trigger, "click", advance);
    time.output.textContent = time.input.value + " ms";
    build();
    advance();
    return () => loop.stop();
  }

  // 019. Every property is a function of the scroll position s, never of time; scrolling back plays it in reverse.
  // Stack: card i sits at max(top_i, start_i - s), scale 1 - k * 0.05, shade k * 0.12, k = clamp((s - stuck_i) / D, 0, cards after).
  // Deck: t = clamp(s / T - i, 0, 1), x = side * t^2 * W, y = t * (160t - 40) * u, rotate side * t * 16deg. Gallery: translateX(-p * overflow).
  // Cover flow: c = floor(r) + smoothstep(fract(r)), d = i - c, x = d * 260u, rotateY clamp(d, -1, 1) * -30deg, scale max(.6, 1 - |d| * .2), shade min(|d|, 3) * .15.
  function scrollCards({ stages, readings, trigger, live, on }) {
    const goods = [["蓝牙耳机", "¥268"], ["机械键盘", "¥459"], ["人体工学椅", "¥1,299"], ["显示器支架", "¥189"], ["桌面台灯", "¥129"], ["降噪耳塞", "¥99"], ["移动电源", "¥149"], ["无线鼠标", "¥89"]];
    const kinds = {
      stack: ["层叠卡片", "四步完成一笔订单", [["01 下单", "选好商品，一页填完地址"], ["02 支付", "默认带出上次的支付方式"], ["03 发货", "仓库接单后 2 小时内出库"], ["04 签收", "签收后自动开具发票"]]],
      deck: ["卡片牌堆", "本周精选", goods.slice(0, 5)],
      gallery: ["横向展廊", "新品上架", goods],
      cover: ["封面轮播", "本月歌单", Array.from({ length: 7 }, (_, n) => ["歌单 " + (n + 1), ""])],
    };
    const order = Object.keys(kinds);
    const pick = choice(live, "交互", order.map((key) => [key, kinds[key][0]]));
    const scrub = slider(live, "滚动", 0, 100, 1, 0);
    let step = 0, began = -1, frame = 0, parts = null;
    const card = ([name, line], n) => `<div class="tn-sc" data-t="${n % 4}"><i class="tn-art" data-n="${n}"></i><b>${name}</b><small>${line}</small><u></u></div>`;
    function build() {
      const kind = pick.value, [, title, items] = kinds[kind], pinned = !still();
      stages.forEach((stage, i) => {
        stage.innerHTML = `<div class="tn-scroll" data-kind="${kind}" tabindex="0" role="group" aria-label="${side(i)} 可滚动的页面"><div class="tn-sec"><small>向下滚动</small><b>${kind === "stack" ? title : "今日更新"}</b></div>${
          i && pinned ? `<section class="tn-pinned"><div class="tn-stick"><b class="tn-h">${title}</b>${items.map(card).join("")}<i class="tn-bar"><i></i></i><span class="tn-dots">${items.map(() => "<i></i>").join("")}</span></div></section>`
            : `<div class="tn-plain">${kind === "stack" ? "" : `<b class="tn-ph">${title}</b>`}${items.map(card).join("")}</div>`}<div class="tn-sec tn-foot"><b>常见问题</b><i></i><i></i><i></i></div></div>`;
      });
      const box = stages[1].firstElementChild;
      parts = pinned ? { box, section: box.querySelector(".tn-pinned"), stick: box.querySelector(".tn-stick"), cards: [...box.querySelectorAll(".tn-sc")], bar: box.querySelector(".tn-bar i"), dots: [...box.querySelectorAll(".tn-dots i")] } : null;
      stages.forEach((stage) => on(stage.firstElementChild, "scroll", () => { frame ||= requestAnimationFrame(render); }, { passive: true }));
      measure();
    }
    // Sizes come from the scroll box, measured on build and on resize; nothing is read per frame except scrollTop.
    function measure() {
      const g = parts;
      if (g) {
        const V = g.box.clientHeight, W = g.box.clientWidth, n = g.cards.length, kind = pick.value;
        const size = (w, h, x, y) => g.cards.forEach((el, i) => Object.assign(el.style, { width: w + "px", height: h + "px", left: (typeof x === "function" ? x(i) : x) + "px", top: y + "px" }));
        Object.assign(g, { V, W, n });
        if (kind === "stack") { g.H = V - 8 - (n - 1) * 5 - 12; g.D = g.H + 9; g.far = (n - 1) * g.D + 70; size(W - 20, g.H, 10, 0); }
        if (kind === "deck") { g.w = Math.min(150, W * 0.58); g.T = 110; g.far = (n - 1) * g.T + 60; size(g.w, V - 46 - 38, (W - g.w) / 2, 46); }
        if (kind === "gallery") { g.far = Math.max(40, 12 + n * 113 - 9 + 12 - W); size(104, V - 46 - 34, (i) => 12 + i * 113, 46); }
        if (kind === "cover") { g.w = Math.min(V * 0.48, W * 0.46); g.T = 84; g.far = (n - 1) * g.T; size(g.w, g.w, (W - g.w) / 2, 46 + (V - 46 - 26 - g.w) / 2); g.stick.style.perspective = (1400 * g.w) / 432 + "px"; }
        g.section.style.height = V + g.far + "px";
      }
      render();
    }
    function render() {
      frame = 0;
      const first = stages[0].firstElementChild, g = parts, top = (g ? g.box : stages[1].firstElementChild).scrollTop;
      const whole = (g ? g.box : stages[1].firstElementChild).scrollHeight - first.clientHeight;
      scrub.input.value = Math.round((100 * top) / Math.max(1, whole));
      scrub.output.textContent = scrub.input.value + "%";
      readings[0].textContent = "卡片照常滚过去";
      if (!g) return void (readings[1].textContent = "减少动态：普通分节");
      const s = clamp(top - g.section.offsetTop, 0, g.far), kind = pick.value, p = s / g.far;
      g.cards.forEach((el, i) => {
        let move = "", shade = 0, z = i, show = 1;
        if (kind === "stack") {
          const k = clamp((s - i * g.D) / g.D, 0, g.n - 1 - i);
          move = `translateY(${Math.max(8 + i * 5, 8 + i * (g.H + 14) - s).toFixed(2)}px) scale(${(1 - k * 0.05).toFixed(4)})`;
          shade = k * 0.12;
        } else if (kind === "deck") {
          const t = i < g.n - 1 ? clamp(s / g.T - i, 0, 1) : 0, way = i % 2 ? -1 : 1, place = Math.max(0, i - s / g.T), u = g.w / 432;
          move = `translate(${(way * t * t * g.W).toFixed(2)}px,${(t * (160 * t - 40) * u + place * 7).toFixed(2)}px) rotate(${(way * t * 16).toFixed(2)}deg) scale(${(1 - 0.05 * place).toFixed(4)})`;
          shade = place * 0.04;
          z = g.n - i;
          show = t >= 1 ? 0 : clamp(3.5 - place, 0, 1);
        } else if (kind === "gallery") move = `translateX(${(-p * g.far).toFixed(2)}px)`;
        else {
          const r = clamp(s / g.T, 0, g.n - 1), c = Math.floor(r) + smooth(r - Math.floor(r)), d = i - c, u = g.w / 432;
          move = `translateX(${(d * 260 * u).toFixed(2)}px) rotateY(${(clamp(d, -1, 1) * -30).toFixed(2)}deg) scale(${Math.max(0.6, 1 - Math.abs(d) * 0.2).toFixed(4)})`;
          shade = Math.min(Math.abs(d), 3) * 0.15;
          z = 100 - Math.round(Math.abs(d) * 10);
          show = Math.abs(d) > 3.5 ? 0 : 1;
          g.dots[i].style.opacity = 0.2 + 0.8 * clamp(1 - Math.abs(d), 0, 1);
        }
        el.style.transform = move;
        el.style.zIndex = z;
        el.style.opacity = show;
        el.lastElementChild.style.opacity = shade.toFixed(3);
      });
      g.bar.style.transform = `scaleX(${p.toFixed(4)})`;
      readings[1].textContent = (top < g.section.offsetTop ? "尚未钉住" : p < 1 ? "已钉住" : "放开") + " · " + Math.round(p * 100) + "%";
    }
    const to = (p) => stages.forEach((stage) => { const box = stage.firstElementChild; box.scrollTop = p * (box.scrollHeight - box.clientHeight); });
    // Scripted scroll: both pages go from top to bottom together; any real input takes over.
    const glide = bezier(0.42, 0, 0.58, 1);
    const auto = ticker((dt, now) => {
      if (began < 0) return false;
      const t = clamp((now - began - 300) / 3400, 0, 1);
      to(glide(t));
      if (t >= 1) began = -1;
      return began >= 0;
    });
    function run(kind) {
      if (kind !== pick.value || !stages[1].childElementCount) { pick.value = kind; build(); }
      to(0);
      began = still() ? -1 : performance.now();
      live.textContent = kinds[kind][0] + (still() ? "：已暂停，可以自己滚动" : "：两侧一起从头滚到底，也可以自己滚");
      auto.kick();
    }
    stages.forEach((stage) => ["wheel", "pointerdown", "keydown", "touchstart"].forEach((type) => on(stage, type, () => { began = -1; }, { passive: true })));
    on(scrub.input, "input", () => { began = -1; to(scrub.input.value / 100); });
    on(pick, "change", () => { step = order.indexOf(pick.value) + 1; build(); run(pick.value); });
    on(window, "resize", measure);
    on(trigger, "click", () => run(order[step++ % order.length]));
    trigger.click();
    return () => { auto.stop(); cancelAnimationFrame(frame); };
  }

  add(["ui-continuity","界面连续性","choreograph","用共享元素转场把卡片接到详情页","点项目卡片时不要整屏切换，做成共享元素转场，保持界面连续性。","点开后整屏淡入详情，原来的卡片凭空消失。","被点的卡片自己长成详情，图和标题只是移动、放大，其余内容后半程淡入。","下一步","界面连续性 共享元素转场 连续 FLIP 标签指示条 排序 ui continuity shared element kubai 015","人点了哪个元素，眼睛就跟着哪个元素。右边动的始终是同一个元素：卡片的外框、图和标题各自量出起点和终点两个盒子，用 transform 在两者之间移动，曲线是先快后长收尾的 cubic-bezier(.32,.72,0,1)，桌面约 420 毫秒；只有终点才有的正文在过半后才淡入，返回时原路缩回同一张卡片。另外两个场景里，指示条前缘先走、后缘跟上，排序时每一行从原位移到新位置。这个小演示做了原文八类里的三类，没有做迷你播放条、搜索、指标展开图表、菜单从控件长出，也没有做下拉拖拽关闭。"], uiContinuity);
  add(["scroll-cards","滚动卡片","motion","让长页面里的卡片跟着滚动走，做成层叠卡片或横向展廊","把这段步骤改成滚动卡片，新的一张盖住上一张，上一张缩小变暗。","卡片一张接一张照常滚过去，和页面其余部分没有区别。","这一节钉住不动，滚动位置直接驱动卡片：层叠、飞出、横移或转成封面流。","下一种","滚动卡片 层叠卡片 牌堆 横向展廊 封面轮播 sticky 滚动驱动 scroll cards cover flow kubai 019","右边每个属性都是滚动位置的函数，不是被滚动触发的定时动画，所以停在一半它就停在一半，往回滚就原样倒放。层叠卡片每张比上一张低 5 像素钉住，被盖住的每多一张缩 5%、暗 12%；牌堆的顶牌按 t² 飞向一侧并转 16 度；展廊把竖向滚动 1:1 变成横移；封面轮播的中间一张最大，两侧转 30 度、每格缩 20%。尺寸是原文数值按舞台宽度缩小后的结果。这个小演示做了五种里的四种，没有做图片展开，也没有做手机上改成原生横滑的降级。"], scrollCards, 5600);

  // A spring with mass 1 sampled into a CSS linear() easing (the tip's own route on the web): { easing, duration in ms }.
  function springEase(k, c) {
    const s = { x: 0, v: 0, to: 1 }, points = [0];
    while (spring(s, k, c, 1 / 60, 0.0015) && points.length < 90) points.push(Number(s.x.toFixed(4)));
    points.push(1);
    const linear = CSS.supports("transition-timing-function", "linear(0, 1)");
    return { easing: linear ? `linear(${points})` : "cubic-bezier(.18,1.32,.32,1)", duration: linear ? ((points.length - 1) * 1000) / 60 : 220 };
  }
  const halt = (el) => el.getAnimations({ subtree: true }).forEach((a) => a.cancel());

  // 027. Menu: from translateY(-6px) scale(.96, .86) at the trigger's corner, transform 360 ms cubic-bezier(.2,1.45,.35,1), opacity 170 ms.
  // Centred panel: from translateY(8px) scale(.94) on a spring with damping ratio 0.68 that lands in 180 ms (w = 17.6, k = w^2, c = 2 * ratio * w), opacity 80 ms.
  // Preview: from scale(.78) at the point clicked on a spring k 600, c 26, opacity 110 ms; the page behind recedes to scale(.95) blur(4px)
  // over 360 ms cubic-bezier(.2,.9,.1,1); its close button follows 60 ms later from scale(.7) on k 640, c 38. Leaving: 150 ms ease-in, no bounce.
  function elasticEntrances({ stages, readings, trigger, live, on, extra }) {
    const orders = [["#20931 蓝牙耳机", "¥268"], ["#20930 机械键盘", "¥459"], ["#20929 桌面台灯", "¥129"], ["#20928 移动电源", "¥149"], ["#20927 无线鼠标", "¥89"]];
    // kind: [name, slider label, min, max, step, the tip's default]
    const kinds = { menu: ["菜单", "压扁", 0.5, 1, 0.02, 0.86], panel: ["居中面板", "阻尼比", 0.35, 1, 0.01, 0.68], preview: ["预览窗口", "起始缩放", 0.5, 1, 0.02, 0.78] };
    const order = Object.keys(kinds), value = Object.fromEntries(order.map((key) => [key, kinds[key][5]]));
    stages.forEach((stage, i) => {
      const s = side(i);
      stage.innerHTML = `<div class="ab-app tn-ent"><div class="tn-page"><div class="ab-bar"><b>订单</b><span class="tn-tools"><button type="button" class="tn-find" aria-label="${s} 搜索订单">搜索</button><button type="button" class="tn-more" aria-haspopup="menu" aria-label="${s} 更多操作">⋯</button></span></div>
        ${orders.map(([name, price], k) => `<button type="button" class="ab-line tn-item" data-k="${k}" aria-label="${s} 预览订单 ${name}"><span>${name}</span><b>${price}</b></button>`).join("")}</div>
        <i class="tn-scrim" hidden></i>
        <div class="tn-pop tn-pop-menu" role="menu" aria-label="${s} 更多操作" hidden>${["导出 CSV", "批量发货", "打印面单", "归档"].map((name) => `<button type="button" role="menuitem" aria-label="${s} ${name}">${name}</button>`).join("")}</div>
        <div class="tn-pop tn-pop-panel" role="dialog" aria-label="${s} 搜索" hidden><span class="tn-query">搜索订单、客户、商品</span>${["订单 #20931", "客户 林夏", "商品 蓝牙耳机"].map((name) => `<button type="button" aria-label="${s} ${name}">${name}</button>`).join("")}</div>
        <div class="tn-pop tn-pop-preview" role="dialog" aria-label="${s} 订单预览" hidden><button type="button" class="tn-x" aria-label="${s} 关闭预览">×</button><b></b><small>待发货 · 顺丰 · 预计周三送达</small>
          <div class="ab-line"><span>收货人</span><b>林夏</b></div><div class="ab-line"><span>实付</span><b class="tn-paid"></b></div></div></div>`;
    });
    const pick = choice(live, "入场", order.map((key) => [key, kinds[key][0]]));
    const tune = slider(live, "压扁", 0.5, 1, 0.02, 0.86);
    const slow = extra("0.25× 慢放");
    press(slow, false);
    let rate = 1, step = 0, timer = 0;
    const views = stages.map((stage, i) => {
      const el = stage.firstElementChild, q = (s) => el.querySelector(s);
      return { i, el, page: q(".tn-page"), scrim: q(".tn-scrim"), kind: null, pops: { menu: q(".tn-pop-menu"), panel: q(".tn-pop-panel"), preview: q(".tn-pop-preview") } };
    });
    const timing = (duration, easing = "ease", delay = 0) => ({ duration: duration * rate, easing, delay: delay * rate, fill: "both" });
    function setKind(kind) {
      const [, label, min, max, by] = kinds[kind];
      pick.value = kind;
      tune.input.parentElement.firstElementChild.textContent = label;
      Object.assign(tune.input, { min, max, step: by });
      tune.input.value = value[kind];
      tune.output.textContent = Number(value[kind]).toFixed(2);
    }
    // Container first, content after: children start 25 ms later, 30 ms apart, eight at most.
    const follow = (el, shift) => [...el.children].forEach((kid, n) => kid.animate([{ opacity: 0, transform: shift }, { opacity: 1, transform: "none" }], timing(260, "cubic-bezier(.22,1,.36,1)", 25 + GuideRules.stagger(n, { kind: "list" }).delayMs)));
    function open(v, kind, k = 1, at) {
      if (v.kind) shut(v);
      const el = v.pops[kind], S = Number(value[kind]);
      if (kind === "preview") { el.querySelector("b").textContent = "订单 " + orders[k][0]; el.querySelector(".tn-paid").textContent = orders[k][1]; }
      halt(el);
      el.hidden = false;
      v.scrim.hidden = kind === "menu";
      v.kind = kind;
      el.style.transformOrigin = "50% 50%";
      readings[v.i].textContent = v.i ? (still() ? "只淡入，150 ms" : { menu: `从按钮一角，高度 ${S} 起，过冲 6.6%`, panel: `弹簧，阻尼比 ${S}`, preview: `从点击处长出，${S} 起` }[kind]) : "居中淡入，缩放 0.95，200 ms";
      if (still()) return void el.animate([{ opacity: 0 }, { opacity: 1 }], timing(150));
      if (!v.i) return void el.animate([{ opacity: 0, transform: "scale(.95)" }, { opacity: 1, transform: "none" }], timing(200));
      if (kind === "menu") {
        el.style.transformOrigin = "100% 0";
        el.animate([{ transform: `translateY(-6px) scale(.96,${S})` }, { transform: "none" }], timing(360, "cubic-bezier(.2,1.45,.35,1)"));
        el.animate([{ opacity: 0 }, { opacity: 1 }], timing(170));
        follow(el, "translateX(8px)");
      } else if (kind === "panel") {
        const bounce = springEase(17.6 ** 2, 2 * S * 17.6);
        el.animate([{ transform: "translateY(8px) scale(.94)" }, { transform: "none" }], timing(bounce.duration, bounce.easing));
        el.animate([{ opacity: 0 }, { opacity: 1 }], timing(80, "cubic-bezier(0,0,.58,1)"));
        follow(el, "translateY(6px)");
      } else {
        const item = v.el.querySelectorAll(".tn-item")[k], point = at || [item.offsetLeft + item.offsetWidth * 0.3, item.offsetTop + item.offsetHeight / 2];
        const grow = springEase(600, 26), soft = springEase(640, 38);
        el.style.transformOrigin = `${clamp(point[0] - el.offsetLeft, 0, el.offsetWidth)}px ${clamp(point[1] - el.offsetTop, 0, el.offsetHeight)}px`;
        el.animate([{ transform: `scale(${S})` }, { transform: "none" }], timing(grow.duration, grow.easing));
        el.animate([{ opacity: 0 }, { opacity: 1 }], timing(110, "cubic-bezier(0,0,.58,1)"));
        v.page.animate([{ transform: "none", filter: "blur(0)" }, { transform: "scale(.95)", filter: "blur(4px)" }], timing(360, "cubic-bezier(.2,.9,.1,1)"));
        el.querySelector(".tn-x").animate([{ transform: "scale(.7)", opacity: 0 }, { transform: "none", opacity: 1 }], timing(soft.duration, soft.easing, 60));
      }
    }
    // Leaving starts from wherever the entrance is, never from its start.
    function shut(v) {
      const kind = v.kind, el = v.pops[kind];
      if (!kind) return;
      const now = getComputedStyle(el), from = { transform: now.transform, opacity: now.opacity }, moved = v.i && !still();
      halt(el);
      el.animate([from, { opacity: 0, transform: moved ? (kind === "menu" ? "translateY(-4px) scale(.98,.94)" : "scale(.97)") : from.transform }], { duration: 150 * rate, easing: moved ? "cubic-bezier(.42,0,1,1)" : "ease" }).onfinish = () => { if (v.kind !== kind) el.hidden = true; };
      if (kind === "preview" && moved) {
        const back = getComputedStyle(v.page);
        const start = { transform: back.transform, filter: back.filter };
        halt(v.page);
        v.page.animate([start, { transform: "none", filter: "blur(0)" }], { duration: 200 * rate, easing: "cubic-bezier(.22,1,.36,1)" });
      }
      v.kind = null;
      v.scrim.hidden = true;
    }
    function play(kind) {
      clearTimeout(timer);
      setKind(kind);
      const wasOpen = views.some((v) => v.kind);
      views.forEach(shut);
      timer = setTimeout(() => views.forEach((v) => open(v, kind)), wasOpen ? 220 * rate : 0);
      live.textContent = { menu: "「⋯」打开菜单", panel: "「搜索」打开居中面板", preview: "点一行订单打开预览" }[kind] + "，两侧可以直接点";
    }
    views.forEach((v) => {
      on(v.el, "click", (e) => {
        const hit = (s) => e.target.closest(s), box = v.el.getBoundingClientRect();
        if (hit(".tn-more")) v.kind === "menu" ? shut(v) : (setKind("menu"), open(v, "menu"));
        else if (hit(".tn-find")) (setKind("panel"), open(v, "panel"));
        else if (hit(".tn-item")) (setKind("preview"), open(v, "preview", Number(hit(".tn-item").dataset.k), e.detail ? [e.clientX - box.left, e.clientY - box.top] : null));
        else if (v.kind && (hit(".tn-x") || hit(".tn-scrim") || hit(".tn-pop button") || !hit(".tn-pop"))) shut(v);
      });
      on(v.el, "keydown", (e) => { if (e.key === "Escape") shut(v); });
    });
    on(pick, "change", () => { step = order.indexOf(pick.value) + 1; play(pick.value); });
    on(tune.input, "input", () => { value[pick.value] = tune.input.value; tune.output.textContent = Number(tune.input.value).toFixed(2); });
    on(tune.input, "change", () => play(pick.value));
    on(slow, "click", () => { rate = rate === 1 ? 4 : 1; press(slow, rate !== 1); play(pick.value); });
    on(trigger, "click", () => play(order[step++ % order.length]));
    trigger.click();
    return () => clearTimeout(timer);
  }

  // Note "Popover origin". The transform origin is the point of the overlay nearest its trigger and follows the side it really
  // opens on (below, flipped above, or the pointer for a context menu). Scale 0.96 to 1 with opacity, 150 ms ease-out in, 100 ms out.
  function popoverOrigin({ stages, readings, trigger, live, on, extra }) {
    const people = [["林夏", "待回访"], ["周航", "已成交"], ["陈雨", "本月新增"], ["苏明", "已流失"]];
    const menus = { below: ["按钮下方", ["全部客户", "本月新增", "待回访", "已流失"]], above: ["翻到上方", ["每页 10 条", "每页 20 条", "每页 50 条"]], context: ["右键菜单", ["查看详情", "发消息", "标为待回访", "删除"]] };
    const order = Object.keys(menus);
    stages.forEach((stage, i) => {
      const s = side(i);
      stage.innerHTML = `<div class="ab-app tn-orig"><div class="ab-bar"><b>客户</b><button type="button" class="tn-trig" data-kind="below" aria-haspopup="menu" aria-label="${s} 筛选客户">筛选 ▾</button></div>
        <div class="tn-people">${people.map(([name, state]) => `<button type="button" class="ab-line tn-person" aria-label="${s} ${name}，点按或右键打开菜单"><span>${name}</span><b>${state}</b></button>`).join("")}</div>
        <div class="tn-pager"><button type="button" class="tn-trig" data-kind="above" aria-haspopup="menu" aria-label="${s} 每页条数">每页 20 条 ▴</button><small>共 4 位</small></div>
        <div class="tn-pop tn-pop-origin" role="menu" hidden></div><i class="tn-pin" aria-hidden="true" hidden></i></div>`;
    });
    const pick = choice(live, "位置", order.map((key) => [key, menus[key][0]]));
    const start = slider(live, "起始缩放", 0.5, 1, 0.01, 0.96);
    const slow = extra("0.25× 慢放");
    press(slow, false);
    let rate = 1, step = 0, timer = 0;
    const views = stages.map((stage, i) => {
      const el = stage.firstElementChild;
      return { i, el, pop: el.querySelector(".tn-pop"), pin: el.querySelector(".tn-pin"), kind: null };
    });
    const frames = () => [{ opacity: 0, transform: still() ? "none" : `scale(${start.input.value})` }, { opacity: 1, transform: "none" }];
    function open(v, kind, at) {
      const pop = v.pop, W = v.el.clientWidth, H = v.el.clientHeight;
      halt(pop);
      pop.innerHTML = menus[kind][1].map((name) => `<button type="button" role="menuitem" aria-label="${side(v.i)} ${name}">${name}</button>`).join("");
      pop.setAttribute("aria-label", side(v.i) + " " + menus[kind][0]);
      pop.hidden = false;
      const w = pop.offsetWidth, h = pop.offsetHeight;
      let left, top, right, below;
      if (kind === "context") {
        const [x, y] = at || (() => { const row = v.el.querySelectorAll(".tn-person")[1]; return [row.offsetLeft + row.offsetWidth * 0.36, row.offsetTop + row.offsetHeight / 2]; })();
        right = x + w > W - 4;
        below = y + h <= H - 4;
        left = right ? x - w : x;
        top = below ? y : y - h;
      } else {
        const b = v.el.querySelector(`[data-kind=${kind}]`), box = b.getBoundingClientRect(), host = v.el.getBoundingClientRect(), l = box.left - host.left, t = box.top - host.top;
        right = l + w > W - 4;
        below = t + box.height + 4 + h <= H - 4;
        left = right ? l + box.width - w : l;
        top = below ? t + box.height + 4 : t - 4 - h;
      }
      Object.assign(pop.style, { left: left + "px", top: top + "px" });
      // B: the corner that meets the trigger. A: the overlay's own centre, the CSS default.
      const origin = v.i ? [right ? w : 0, below ? 0 : h] : [w / 2, h / 2];
      pop.style.transformOrigin = `${origin[0]}px ${origin[1]}px`;
      Object.assign(v.pin.style, { left: left + origin[0] + "px", top: top + origin[1] + "px" });
      v.pin.hidden = false;
      v.kind = kind;
      pop.animate(frames(), { duration: 150 * rate, easing: "cubic-bezier(0,0,.58,1)", fill: "both" });
      readings[v.i].textContent = "原点：" + (v.i ? (kind === "context" ? "指针所在的" : "贴着按钮的") + (below ? "上" : "下") + (right ? "右" : "左") + "角" : "菜单自己的中心");
    }
    function shut(v) {
      if (!v.kind) return;
      const kind = v.kind, now = getComputedStyle(v.pop), from = { opacity: now.opacity, transform: now.transform };
      halt(v.pop);
      v.kind = null;
      v.pin.hidden = true;
      v.pop.animate([from, frames()[0]], { duration: 100 * rate, easing: "ease-out" }).onfinish = () => { if (!v.kind) v.pop.hidden = true; };
    }
    function play(kind) {
      clearTimeout(timer);
      pick.value = kind;
      const wasOpen = views.some((v) => v.kind);
      views.forEach(shut);
      timer = setTimeout(() => views.forEach((v) => open(v, kind)), wasOpen ? 260 * rate : 0);
      live.textContent = menus[kind][0] + "：圆点标出缩放原点；两侧的按钮和行都可以直接点";
    }
    views.forEach((v) => {
      const menu = (e) => {
        const box = v.el.getBoundingClientRect();
        e.preventDefault();
        if (v.kind) shut(v);
        open(v, "context", e.detail || e.type === "contextmenu" ? [e.clientX - box.left, e.clientY - box.top] : null);
      };
      on(v.el, "contextmenu", (e) => { if (e.target.closest(".tn-people")) menu(e); });
      on(v.el, "click", (e) => {
        const button = e.target.closest(".tn-trig");
        if (button) v.kind === button.dataset.kind ? shut(v) : (shut(v), open(v, button.dataset.kind));
        else if (v.kind) shut(v);
        else if (e.target.closest(".tn-person")) menu(e);
      });
      on(v.el, "keydown", (e) => { if (e.key === "Escape") shut(v); });
    });
    on(pick, "change", () => { step = order.indexOf(pick.value) + 1; play(pick.value); });
    on(start.input, "input", () => { start.output.textContent = Number(start.input.value).toFixed(2); });
    on(start.input, "change", () => play(pick.value));
    on(slow, "click", () => { rate = rate === 1 ? 4 : 1; press(slow, rate !== 1); play(pick.value); });
    on(trigger, "click", () => play(order[step++ % order.length]));
    start.output.textContent = "0.96";
    trigger.click();
    return () => clearTimeout(timer);
  }

  add(["elastic-entrances","弹性入场","motion","给菜单、面板和预览做弹性入场","订单页的菜单、搜索面板和预览都是居中淡入，改成弹性入场。","三种浮层都从自己的中心淡入并放大，背后的页面不动。","菜单从按钮一角压扁着弹出，面板用弹簧落位，预览从点击处长出，页面后退并变模糊。","下一种","弹性入场 弹簧动画 错开动画 入场 回弹 菜单 面板 预览 elastic entrance spring stagger kubai 027","入场不只是淡入：位移、形变、透明度一起走，周围的东西也跟着动。菜单从按钮一角出发，沿展开方向压到 0.86，360 毫秒里过冲约 6.6%，透明度 170 毫秒就到位；居中面板用阻尼比 0.68 的弹簧，180 毫秒落位；预览从点击的那一点以 0.78 长出，背后的页面退到 0.95 并模糊 4 像素。容器先到，里面的内容晚 25 毫秒、每项隔 30 毫秒跟上。越大的东西弹得越少，离场一律 150 毫秒 ease-in、不回弹。这个小演示做了十种预设里的三种，没有做子菜单、浮动工具栏、提示、手风琴、列表、通知和页面切换。"], elasticEntrances);
  add(["popover-origin","弹出层锚点","motion","修正弹出层锚点，让浮层从按钮那一角长出来","客户列表的筛选浮层像凭空冒出来，帮我修一下弹出层锚点。","菜单以自己的中心为原点缩放，看起来和按钮没有关系。","原点放在菜单贴着按钮的那个角；翻到上方或跟着指针时，原点一起换。","下一个位置","弹出层锚点 下拉菜单锚点 从触发处展开 transform-origin 原点 右键菜单 popover origin dropdown kubai","两边的时长、曲线和缩放完全一样，只差一个 transform-origin。按钮下方的菜单从贴着按钮的上角长出，放不下翻到上方时原点换到下角，右键菜单从指针处长出，关闭时缩回同一个点。原文的默认值是 0.96 到 1、打开 150 毫秒 ease-out、关闭 100 毫秒，这个幅度下差别很细，可以把起始缩放拉小或开慢放来看；圆点标出的是当前原点。这个小演示没有做子菜单从父项一侧展开，也没有做居中覆盖触发器时才用中心的情形。"], popoverOrigin);
})();
