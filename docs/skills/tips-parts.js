// Vibe Design Tips comparisons: parts.
(() => {
  "use strict";
  const { add, slider, choice, side, still, dark } = GuideTips;
  const { requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, performance } = GuideTips.clock;

  const make = (html) => {
    const holder = document.createElement("template");
    holder.innerHTML = html.trim();
    return holder.content.firstElementChild;
  };
  // Timers a control cancels one by one, and clears together when it is disposed.
  function clock() {
    const ids = new Set();
    const after = (ms, fn) => {
      const id = setTimeout(() => {
        ids.delete(id);
        fn();
      }, ms);
      ids.add(id);
      return id;
    };
    after.cancel = (id) => {
      clearTimeout(id);
      ids.delete(id);
    };
    after.clear = () => {
      ids.forEach(clearTimeout);
      ids.clear();
    };
    return after;
  }
  // Web Animations with the reduced form built in: the fade stays, 150 ms, no movement, scale or blur.
  function anim(node, frames, options) {
    if (still()) {
      frames = frames.map((frame) => (frame.opacity === undefined ? {} : { opacity: frame.opacity }));
      options = { ...options, duration: Math.min(options.duration, 150), easing: "linear" };
    }
    return node.animate(frames, options);
  }
  const svg = (d, size = 16) =>
    `<svg viewBox="0 0 16 16" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const icons = {
    check: "M3.5 8.5l3 3 6-7",
    close: "M4.5 4.5l7 7M11.5 4.5l-7 7",
    bell: "M4 11V7.5a4 4 0 0 1 8 0V11l1 1.5H3L4 11zM6.8 14.2h2.4",
    sync: "M13 8a5 5 0 1 1-1.5-3.6M13 2.6v2.9h-2.9",
    more: "M3.5 8h.01M8 8h.01M12.5 8h.01",
    search: "M7 12A5 5 0 1 0 7 2a5 5 0 0 0 0 10zM10.6 10.6L14 14",
    down: "M4 6l4 4 4-4",
  };
  // The page presses the trigger again and again: each press moves the choice on one case and plays it.
  const advance = (pick) => (pick.selectedIndex = (pick.selectedIndex + 1) % pick.options.length);
  const pop = [{ opacity: 0, transform: "scale(.96)" }, { opacity: 1, transform: "none" }];

  // 009. One kind per case. Undoable: do it at once and offer Undo. One item of my own, irreversible: a
  // popconfirm that grows from its button. Other people affected: a dialog that names the impact. Long form:
  // a drawer that leaves the page in view. Escape closes, focus returns to the opener, buttons name the action.
  function overlays({ stages, readings, trigger, live, on }) {
    const after = clock();
    // What each case is, in the tool's own terms. GuideRules.chooseOverlay picks the surface from it.
    const facts = { archive: { about: "action", reversible: true }, remove: { about: "action", reversible: false, scope: "item", anchored: true },
      member: { about: "action", reversible: false, scope: "large" }, edit: { about: "form", length: "long", needsPage: true } };
    const surface = (act) => GuideRules.chooseOverlay(facts[act]).kind;
    const kinds = { "direct-undo": "立即执行，可撤销", popconfirm: "气泡确认，贴着按钮", dialog: "对话框，写明影响", drawer: "抽屉，页面仍可见" };
    const fresh = () => ({ name: "陈雨", place: "上海浦东", file: true, member: true, archived: false });
    const state = [fresh(), fresh()], open = [null, null];
    stages.forEach((stage, i) => {
      const s = side(i);
      stage.innerHTML = `<div class="ab-app tp-ov"><div class="tp-ov-page">
        <div class="ab-bar"><b>订单 SO-2318</b><button type="button" class="tp-btn" data-act="archive" aria-label="${s} 归档订单">归档</button></div>
        <div class="tp-ov-row"><span><small>收货人</small><b data-out="ship"></b></span><button type="button" class="tp-btn" data-act="edit" aria-label="${s} 编辑收货信息">编辑</button></div>
        <div class="tp-ov-row"><span><small>附件</small><b data-out="file"></b></span><button type="button" class="tp-btn" data-act="remove" aria-label="${s} 删除附件">删除</button></div>
        <div class="tp-ov-row"><span><small>协作者</small><b data-out="member"></b></span><button type="button" class="tp-btn" data-act="member" aria-label="${s} 移除协作者">移除</button></div>
      </div></div>`;
    });
    const pick = choice(live, "场景", [["remove", "删除一个附件"], ["member", "移除协作者"], ["edit", "编辑收货信息"], ["archive", "归档订单"]]);
    const panel = (i) => stages[i].firstElementChild;
    function paint(i) {
      const s = state[i], root = panel(i);
      const out = (key) => root.querySelector(`[data-out=${key}]`), act = (key) => root.querySelector(`[data-act=${key}]`);
      out("ship").textContent = s.name + " · " + s.place;
      out("file").textContent = s.file ? "报价单-v3.pdf" : "已删除";
      out("member").textContent = s.member ? "周宁 · 负责 3 个项目" : "已移除，项目转给你";
      act("remove").disabled = !s.file;
      act("member").disabled = !s.member;
      act("archive").disabled = s.archived;
      act("archive").textContent = s.archived ? "已归档" : "归档";
    }
    function shut(i, refocus) {
      const o = open[i];
      if (!o) return;
      open[i] = null;
      after.cancel(o.timer);
      panel(i).firstElementChild.inert = false;
      o.nodes.forEach((node, n) => {
        node.inert = true;
        const out = n === o.nodes.length - 1 ? [...o.frames].reverse() : [{ opacity: 1 }, { opacity: 0 }];
        anim(node, out, { duration: 130, easing: "ease-in", fill: "forwards" }).onfinish = () => node.remove();
      });
      if (refocus) o.opener.focus({ preventScroll: true });
    }
    function show(i, opener, focus, html, modal, frames) {
      shut(i);
      const root = panel(i), node = make(html), nodes = [node];
      if (modal) {
        const scrim = make('<div class="tp-scrim"></div>');
        scrim.addEventListener("click", () => shut(i, true));
        root.append(scrim);
        nodes.unshift(scrim);
        anim(scrim, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: "ease-out" });
        root.firstElementChild.inert = true;
      }
      root.append(node);
      anim(node, frames, { duration: 240, easing: "cubic-bezier(.22,1,.36,1)" });
      open[i] = { node, nodes, opener, modal, frames };
      if (focus) node.querySelector("[data-focus]").focus({ preventScroll: true });
      return node;
    }
    const fields = (i) => `<label>收货人<input class="tp-input" data-field="name" value="${state[i].name}" aria-label="${side(i)} 收货人" autocomplete="off"></label>
      <label>地址<input class="tp-input" data-field="place" value="${state[i].place}" aria-label="${side(i)} 地址" autocomplete="off"></label>`;
    function apply(i, act) {
      const s = state[i];
      if (act === "remove") s.file = false;
      if (act === "member") s.member = false;
      if (act === "archive") s.archived = true;
      paint(i);
      live.textContent = side(i) + "：" + { remove: "附件已删除", member: "已移除周宁", archive: "订单已归档", edit: "收货信息已更新" }[act];
    }
    function launch(i, act, focus) {
      const root = panel(i), opener = root.querySelector(`[data-act=${act}]`);
      if (opener.disabled) return;
      if (!i) {
        // A: every case gets the same centred dialog with the same two words.
        const form = act === "edit";
        show(0, opener, focus, `<div class="tp-dialog" role="dialog" aria-modal="true" aria-label="A 确认"><strong>${form ? "编辑" : "提示"}</strong>
          ${form ? fields(0) : "<p>确定要执行此操作吗？</p>"}<div class="tp-acts"><button type="button" class="tp-btn" data-cancel aria-label="A 取消">取消</button>
          <button type="button" class="tp-btn" data-tone="main" data-do="${act}" data-focus aria-label="A 确定">确定</button></div></div>`, true, pop);
        return;
      }
      const kind = surface(act);
      readings[1].textContent = kinds[kind];
      if (kind === "direct-undo") {
        apply(1, act);
        show(1, opener, false, `<div class="tp-undo"><span>订单已归档</span><button type="button" class="tp-link" data-undo aria-label="B 撤销归档">撤销</button></div>`,
          false, [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }]);
        open[1].timer = after(5000, () => shut(1));
      } else if (kind === "popconfirm") {
        const node = show(1, opener, focus, `<div class="tp-pop" role="dialog" aria-label="B 删除附件确认"><p><b>删除这个附件？</b>删除后无法恢复。</p>
          <div class="tp-acts"><button type="button" class="tp-btn" data-cancel aria-label="B 保留附件">取消</button>
          <button type="button" class="tp-btn" data-tone="danger" data-do="remove" data-focus aria-label="B 删除附件，无法恢复">删除附件</button></div></div>`,
          false, [{ opacity: 0, transform: "scale(.9)" }, { opacity: 1, transform: "none" }]);
        const from = opener.getBoundingClientRect(), box = root.getBoundingClientRect();
        node.style.top = Math.min(from.bottom - box.top + 6, root.clientHeight - node.offsetHeight - 6) + "px";
        node.style.right = box.right - from.right + "px";
      } else if (kind === "dialog") {
        show(1, opener, focus, `<div class="tp-dialog" role="dialog" aria-modal="true" aria-label="B 移除协作者"><strong>把周宁移出这笔订单？</strong>
          <p>他负责的 3 个项目会转给你。移除后不能撤销，要再加入得重新邀请。</p><div class="tp-acts"><button type="button" class="tp-btn" data-cancel aria-label="B 保留协作者">取消</button>
          <button type="button" class="tp-btn" data-tone="danger" data-do="member" data-focus aria-label="B 移除协作者周宁">移除协作者</button></div></div>`, true, pop);
      } else {
        show(1, opener, focus, `<div class="tp-drawer" role="dialog" aria-label="B 编辑收货信息"><div class="tp-drawer-top"><strong>收货信息</strong>
          <button type="button" class="tp-x" data-cancel aria-label="B 关闭抽屉">${svg(icons.close, 14)}</button></div>${fields(1).replace("<input", "<input data-focus")}
          <small>改动会直接显示在左侧订单里。</small></div>`, false, [{ transform: "translateX(100%)" }, { transform: "none" }]);
      }
    }
    stages.forEach((stage, i) => {
      on(stage, "click", (event) => {
        const hit = (name) => event.target.closest(`[data-${name}]`);
        if (hit("act") && !hit("act").disabled) return launch(i, hit("act").dataset.act, true);
        if (hit("undo")) {
          state[1].archived = false;
          paint(1);
          live.textContent = "B：已撤销归档";
          return shut(1);
        }
        if (hit("do")) {
          const act = hit("do").dataset.do;
          if (act === "edit") open[i].node.querySelectorAll("input").forEach((input) => (state[i][input.dataset.field] = input.value.trim() || state[i][input.dataset.field]));
          apply(i, act);
        }
        if (hit("do") || hit("cancel")) shut(i, true);
      });
      // The drawer writes through as you type; the page beside it is the preview.
      on(stage, "input", (event) => {
        if (!i || !event.target.dataset.field) return;
        state[1][event.target.dataset.field] = event.target.value;
        paint(1);
      });
      on(stage, "pointerdown", (event) => {
        if (open[i]?.node.matches(".tp-pop") && !open[i].node.contains(event.target)) shut(i);
      });
      on(stage, "keydown", (event) => {
        const o = open[i];
        if (event.key !== "Tab" || !o?.modal) return;
        const stops = [...o.node.querySelectorAll("button,input")], edge = event.shiftKey ? stops[0] : stops.at(-1);
        if (document.activeElement === edge) {
          event.preventDefault();
          (event.shiftKey ? stops.at(-1) : stops[0]).focus();
        }
      });
    });
    on(document, "keydown", (event) => {
      if (event.key === "Escape") stages.forEach((stage, i) => shut(i, stage.contains(document.activeElement)));
    });
    function run() {
      after.clear();
      stages.forEach((stage, i) => {
        shut(i);
        state[i] = fresh();
        paint(i);
        launch(i, pick.value, false);
      });
      readings[0].textContent = "一律居中弹窗";
      live.textContent = "场景：" + pick.selectedOptions[0].textContent;
      // Scripted typing for the form case: B's page follows each keystroke, A's waits behind its dialog.
      if (pick.value === "edit")
        [[700, "name", "陈雨桐"], [1300, "place", "上海徐"], [1500, "place", "上海徐汇"]].forEach(([at, field, value]) =>
          after(at, () => open.forEach((o) => {
            const input = o?.node.querySelector(`[data-field=${field}]`);
            if (!input) return;
            input.value = value;
            input.dispatchEvent(new Event("input", { bubbles: true }));
          })));
    }
    on(trigger, "click", () => {
      advance(pick);
      run();
    });
    on(pick, "change", run);
    run();
    return after.clear;
  }

  // 016. Who caused it decides the kind. My own action just now: a toast, one at a time, top centre (status,
  // action with Undo and the time left, progress that turns into its result in place). News from others or
  // the system: a notification, top right, that stacks, spreads on hover and stays until handled.
  // Toast in 500 ms, out 220 ms, swap 180 + 300 ms, width 380 ms; stack peeks 12 at 95% and 90%, arrival 560 ms.
  function toastOrNotification({ stages, readings, trigger, live, on }) {
    const after = clock();
    const tasks = [["结算页改版", "进行中"], ["发票导出", "待归档"], ["深色模式", "评审中"], ["搜索重排", "排期"], ["权限审计", "进行中"], ["首页改版", "排期"]];
    const news = [
      { pic: "周", title: "周宁 提到了你", time: "刚刚", body: "结算页第 3 屏的间距再看一下。" },
      { pic: "¥", title: "收款成功", time: "1 分钟前", body: "青禾设计支付 ¥1,280.00，已入账。" },
      { pic: "!", title: "新设备登录", time: "2 分钟前", body: "Windows · 上海。不是你的话请立即处理。", acts: ["不是我", "是我"], keep: true },
    ];
    // What each event is, in the tool's own terms. GuideRules.chooseFeedback says toast or notification and how long it stays.
    const facts = { archive: { cause: "own-now", need: "step" }, copy: { cause: "own-now", need: "none" }, upload: { cause: "own-now", running: true }, mention: { cause: "other" } };
    const feedback = (event) => GuideRules.chooseFeedback(facts[event]);
    const stay = (dismiss, ms) => Math.min(dismiss.maxMs ?? ms, Math.max(dismiss.minMs, ms));
    const kinds = { "toast-action": (d) => `动作提示：${d.minMs / 1000} 秒内可撤销`, "toast-status": (d) => `状态提示：${stay(d, 3500) / 1000} 秒后离开`,
      "toast-progress": () => "进度提示：就地变成结果", notification: () => "通知：叠放并留存" };
    stages.forEach((stage, i) => {
      const s = side(i);
      stage.innerHTML = `<div class="ab-app tp-tn"><div class="ab-bar"><b>本周任务</b><span class="tp-bell" role="img" aria-label="${s} 没有未读通知">${svg(icons.bell)}<i hidden></i></span></div>
        <div class="tp-tn-list">${tasks.map(([name, status]) => `<div class="ab-line"><span>${name}</span><b>${status}</b></div>`).join("")}</div>
        ${i ? '<div class="tp-toast-host" role="status"></div><div class="tp-stack" role="group" aria-label="B 通知"><button type="button" class="tp-link tp-clear" hidden aria-label="B 清除全部通知">清除全部</button></div>' : '<div class="tp-snacks" role="status"></div>'}</div>`;
    });
    const pick = choice(live, "事件", [["archive", "我归档了任务"], ["copy", "我复制了链接"], ["upload", "我上传了文件"], ["mention", "别人发来消息"]]);
    const rows = stages.map((stage) => stage.querySelectorAll(".ab-line")[1]);
    const snacks = stages[0].querySelector(".tp-snacks"), host = stages[1].querySelector(".tp-toast-host");
    const stack = stages[1].querySelector(".tp-stack"), clear = stack.querySelector(".tp-clear"), bell = stages[1].querySelector(".tp-bell");

    // A: every event is the same bottom snackbar; three seconds, then gone, nowhere to find it again.
    function snack(text) {
      const node = make(`<div class="tp-snack">${text}</div>`);
      snacks.append(node);
      anim(node, [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 200, easing: "ease-out" });
      node.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, delay: 3000, easing: "ease-in", fill: "forwards" }).onfinish = () => node.remove();
    }

    // B toast.
    let toast = null, beat = 0;
    const glyph = {
      done: `<span class="tp-tile">${svg(icons.check, 14)}</span>`,
      busy: '<span class="tp-tile tp-busy"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="8" pathLength="100"/></svg></span>',
      count: '<span class="tp-tile tp-count"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle class="tp-left" cx="12" cy="12" r="10" pathLength="100"/></svg><b>5</b></span>',
    };
    const lineOf = ({ text, action, close }) => `<span class="tp-toast-line"><span>${text}</span>${action ? `<button type="button" class="tp-toast-btn" data-toast="act" aria-label="B ${action}">${action}</button>` : ""}${
      close ? `<button type="button" class="tp-toast-x" data-toast="close" aria-label="B 关闭提示">${svg(icons.close, 14)}</button>` : ""}</span>`;
    function leave() {
      const t = toast;
      if (!t) return;
      toast = null;
      after.cancel(beat);
      t.node.inert = true;
      anim(t.node, [{ opacity: 1, transform: "none", filter: "blur(0)" }, { opacity: 0, transform: "translateY(-6px)", filter: "blur(6px)" }],
        { duration: 220, easing: "ease-in", fill: "forwards" }).onfinish = () => t.node.remove();
    }
    function tick() {
      const t = toast;
      if (!t) return;
      // The timer pauses while the pointer is over the toast or focus is inside it.
      if (Number.isFinite(t.remain) && !t.node.matches(":hover") && !t.node.contains(document.activeElement)) {
        t.remain -= 100;
        const left = t.node.querySelector(".tp-left");
        if (left) {
          left.style.strokeDashoffset = 100 * (1 - Math.max(0, t.remain) / t.ms);
          t.node.querySelector(".tp-count b").textContent = Math.max(1, Math.ceil(t.remain / 1000));
        }
        if (t.remain <= 0) return leave();
      }
      beat = after(100, tick);
    }
    function sheen(node) {
      if (still()) return;
      const band = make('<i class="tp-sheen"></i>');
      node.append(band);
      band.animate([{ transform: "translateX(-140%)" }, { transform: "translateX(520%)" }], { duration: 900, easing: "ease-out" }).onfinish = () => band.remove();
    }
    function show(spec) {
      if (toast && spec.swap) {
        // Change in place: the old line blurs out 5px up, the new one in from 5px below, the width follows.
        const node = toast.node, width = node.offsetWidth;
        const old = [...node.querySelectorAll(".tp-tile,.tp-toast-line")], at = old.map((part) => [part.offsetLeft, part.offsetTop]);
        old.forEach((part, n) => {
          part.style.cssText = `position:absolute;left:${at[n][0]}px;top:${at[n][1]}px`;
          part.inert = true;
          const gone = n ? "translateY(-5px)" : "scale(.5)";
          anim(part, [{ opacity: 1, transform: "none", filter: "blur(0)" }, { opacity: 0, transform: gone, filter: "blur(4px)" }], { duration: 180, easing: "ease-in", fill: "forwards" }).onfinish = () => part.remove();
        });
        const parts = [make(glyph[spec.icon]), make(lineOf(spec))];
        node.append(...parts);
        parts.forEach((part, n) => anim(part, [{ opacity: 0, transform: n ? "translateY(5px)" : "rotate(-40deg) scale(.5)", filter: "blur(4px)" }, { opacity: 1, transform: "none", filter: "blur(0)" }],
          { duration: 300, delay: 100, easing: "ease-out", fill: "backwards" }));
        if (!still()) node.animate([{ width: width + "px" }, { width: node.offsetWidth + "px" }], { duration: 380, easing: "cubic-bezier(.32,.72,0,1)" });
        Object.assign(toast, spec, { remain: spec.ms });
      } else {
        leave();
        const node = make(`<div class="tp-toast">${glyph[spec.icon]}${lineOf(spec)}</div>`);
        host.append(node);
        anim(node, [{ opacity: 0, transform: "translateY(-10px) scale(.96)", filter: "blur(8px)" }, { opacity: 1, offset: 0.8 }, { opacity: 1, transform: "none", filter: "blur(0)" }],
          { duration: 500, easing: "cubic-bezier(.25,.1,.25,1)" });
        toast = { ...spec, node, remain: spec.ms };
        beat = after(100, tick);
      }
      if (spec.shine) sheen(toast.node);
    }
    on(host, "click", (event) => {
      const hit = event.target.closest("[data-toast]");
      if (hit?.dataset.toast === "act") toast?.onAct();
      else if (hit) leave();
    });
    on(host, "keydown", (event) => event.key === "Escape" && leave());

    // B notifications. cards[0] is the newest and sits in front.
    let cards = [], spread = false, kept = 0;
    function arrange(ms) {
      stack.style.setProperty("--ms", ms + "ms");
      const front = cards[0]?.h ?? 0;
      let y = 0;
      cards.forEach((card, k) => {
        const css = card.node.style, back = Math.min(k, 2);
        css.zIndex = 9 - k;
        css.height = (spread ? card.h : front) + "px";
        css.transform = spread ? `translateY(${y}px)` : `translateY(${12 * back}px) scale(${1 - 0.05 * back})`;
        css.opacity = 1;
        card.node.inert = !spread && k > 0;
        card.node.classList.toggle("tp-front", !spread && k === 0);
        y += card.h + 8;
      });
      stack.classList.toggle("tp-spread", spread);
      clear.hidden = !(spread && cards.length > 1);
      clear.style.transform = `translateY(${y - 4}px)`;
      stack.style.height = (cards.length ? (spread ? y + 20 : front + 12 * Math.min(cards.length - 1, 2)) : 0) + "px";
      const waiting = cards.length + kept;
      bell.lastElementChild.hidden = !waiting;
      bell.lastElementChild.textContent = waiting;
      bell.setAttribute("aria-label", waiting ? `B 有 ${waiting} 条通知待处理` : "B 没有未读通知");
    }
    function notify(item) {
      const node = make(`<article class="tp-note" aria-label="B 通知：${item.title}"><div class="tp-note-in"><span class="tp-pic" aria-hidden="true">${item.pic}</span>
        <div><p class="tp-note-top"><b>${item.title}</b><small>${item.time}</small></p><p class="tp-note-body">${item.body}</p>
        ${item.acts ? `<p class="tp-acts">${item.acts.map((text, n) => `<button type="button" class="tp-btn" data-note="handle"${n ? ' data-tone="main"' : ""} aria-label="B ${text}：${item.title}">${text}</button>`).join("")}</p>` : ""}</div></div>
        <button type="button" class="tp-note-x" data-note="close" aria-label="B 关闭通知：${item.title}">${svg(icons.close, 12)}</button></article>`);
      stack.prepend(node);
      const h = node.firstElementChild.offsetHeight;
      node.style.cssText = `height:${h}px;transform:translateY(-56px);opacity:0;filter:blur(4px);transition:none`;
      cards.unshift({ node, h, item });
      // At most three on screen; an older one leaves the screen but stays counted behind the bell.
      if (cards.length > 3) {
        cards.pop().node.remove();
        kept++;
      }
      void node.offsetWidth;
      node.style.transition = node.style.filter = "";
      arrange(560);
    }
    function dismiss(card, handled) {
      cards = cards.filter((other) => other !== card);
      if (card.item.keep && !handled) kept++;
      card.node.inert = true;
      card.node.style.transition = "transform 260ms ease-in,opacity 260ms ease-in";
      card.node.style.transform += " translateX(48px)";
      card.node.style.opacity = 0;
      after(260, () => card.node.remove());
      if (!cards.length) spread = false;
      arrange(400);
    }
    const fan = (next) => {
      if (spread === next) return;
      spread = next;
      arrange(380);
    };
    on(stack, "pointerenter", (event) => event.pointerType === "mouse" && fan(true));
    on(stack, "pointerleave", (event) => event.pointerType === "mouse" && fan(false));
    on(stack, "focusin", () => fan(true));
    on(stack, "focusout", (event) => !stack.contains(event.relatedTarget) && !stack.matches(":hover") && fan(false));
    on(stages[1], "click", (event) => {
      // Touch has no hover: a tap on the stack spreads it, a tap elsewhere closes it.
      const hit = event.target.closest("[data-note]"), card = cards.find((c) => c.node.contains(event.target));
      if (event.target === clear) {
        [...cards].forEach((c) => dismiss(c, false));
        live.textContent = kept ? "已清除；需要决定的那条还留在铃铛里" : "已清除全部通知";
      } else if (hit && card) {
        dismiss(card, hit.dataset.note === "handle");
        live.textContent = (hit.dataset.note === "handle" ? "已处理：" : "已关闭：") + card.item.title;
      } else fan(stack.contains(event.target));
    });

    function run() {
      const { kind, dismiss } = feedback(pick.value);
      after.clear();
      if (toast) beat = after(100, tick);
      rows.forEach((row) => (row.hidden = false));
      readings[0].textContent = "一律底部提示，3 秒消失";
      readings[1].textContent = kinds[kind](dismiss);
      live.textContent = "事件：" + pick.selectedOptions[0].textContent;
      cards.forEach((card) => card.node.remove());
      cards = [];
      kept = 0;
      spread = false;
      arrange(0);
      if (kind === "notification") {
        leave();
        return news.forEach((item, n) => after(n * 900, () => {
          snack(item.title);
          notify(item);
        }));
      }
      if (kind === "toast-status") {
        snack("操作成功");
        show({ icon: "done", text: "链接已复制", ms: stay(dismiss, 3500), shine: true });
      } else if (kind === "toast-action") {
        rows.forEach((row) => (row.hidden = true));
        snack("操作成功");
        show({
          icon: "count", text: "已归档<i>“发票导出”</i>", action: "撤销", close: true, ms: dismiss.minMs,
          onAct() {
            rows[1].hidden = false;
            show({ swap: true, icon: "done", text: "任务已恢复", action: "", close: false, ms: 1500, shine: true });
          },
        });
      } else {
        snack("开始上传");
        show({ icon: "busy", text: "正在上传<i> 品牌手册.pdf</i>", ms: Infinity });
        after(1800, () => {
          snack("上传成功");
          show({ swap: true, icon: "done", text: "已上传<i>到文件</i>", action: "打开", ms: dismiss.minMs, shine: true, onAct: leave });
        });
      }
    }
    on(trigger, "click", () => {
      advance(pick);
      run();
    });
    on(pick, "change", run);
    arrange(0);
    run();
    return after.clear;
  }

  // 012. The thread moves as one: every bubble is placed with translateY and follows its place on its own
  // spring (response, damping per material); a send rises 40px (18 here) and comes in the material's way; a
  // reply opens from the typing matrix's corner with its text already laid out, words 14-22 ms apart; a delete
  // leaves the layout at once and the bubbles above land on the one below, keeping 20-45% of their speed.
  function bubbles({ stages, readings, trigger, live, on }) {
    const after = clock(), out = "cubic-bezier(.22,1,.36,1)";
    // name, spring [response s, damping], speed kept on landing, matrix size, matrix ink, reply opening ms
    const mats = {
      solid: ["纯色", [0.42, 0.86], 0.3, 5, [142, 142, 147], 560],
      aqua: ["Aqua 水晶", [0.46, 0.74], 0.45, 5, [28, 111, 220], 760],
      skeu: ["拟物", [0.34, 0.84], 0.35, 4, [39, 48, 66], 520],
      gradient: ["品牌渐变", [0.52, 0.92], 0.2, 6, [31, 191, 143], 580],
    };
    const opening = [["me", "订单 SO-2318 到哪了"], ["them", "已到上海转运中心，预计明天上午送达。"], ["me", "能改到周六送吗"], ["me", "工作日家里没人"], ["them", "可以，已改约周六 9:00–12:00。"]];
    const turns = [["发票能一起开吗", "可以。签收后电子发票会自动发到你的邮箱，抬头沿用“上海青禾设计”。"], ["顺便查下上一单的退款", "退款 ¥268.00 已在 12 月 9 日原路退回，一般 1–3 个工作日到账。"], ["好的，谢谢", "不客气，周六见。"]];
    const who = (key) => (key === "me" ? "我" : "助手");
    stages.forEach((stage, i) => {
      stage.innerHTML = `<div class="ab-app tp-chat"><div class="ab-bar"><b>订单助手</b><small>本地模拟</small></div><div class="tp-thread${i ? "" : " tp-flow"}"></div>
        <div class="tp-compose"><span></span><button type="button" class="tp-send" aria-label="${side(i)} 发送">${svg("M8 13V3.5M4 7l4-4 4 4", 14)}</button></div></div>`;
    });
    const pick = choice(live, "材质", Object.entries(mats).map(([key, [name]]) => [key, name]));
    const [flow, thread] = stages.map((stage) => stage.querySelector(".tp-thread"));
    let list = [], frame = 0, last = 0, height = 0, step = 0, menu = null;

    // A: bubbles in normal flow. A new one pushes the column up in one jump; a deleted one just disappears.
    function flat(key, text) {
      const node = make(`<button type="button" class="tp-flat" data-who="${key}" aria-label="A ${who(key)}：${text}">${text}</button>`);
      flow.append(node);
      while (flow.children.length > 8) flow.firstElementChild.remove();
      return node;
    }

    // Underdamped spring from `from` to 1, sampled into keyframes.
    const sprung = (response, damping, from, build) => Array.from({ length: 29 }, (_, n) => {
      const t = (n / 28) * 0.8, w = (2 * Math.PI) / response, wd = w * Math.sqrt(1 - damping ** 2), decay = Math.exp(-damping * w * t);
      return build(1 + (from - 1) * decay * (Math.cos(wd * t) + ((damping * w) / wd) * Math.sin(wd * t)), t);
    });
    const fade = (node, ms) => node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: still() ? 150 : ms });
    const enter = {
      solid: (b) => (fade(b, 120), anim(b, [{ transform: "scale(.9)" }, { transform: "none" }], { duration: 380, easing: out })),
      gradient: (b) => (fade(b, 300), anim(b, [{ transform: "scale(.96)", filter: "blur(7px)" }, { transform: "none", filter: "blur(0)" }], { duration: 440, easing: out })),
      // Jelly: width and height wobble against each other, 12% apart at first, never taller than 1.04.
      aqua: (b) => (fade(b, 120), anim(b, sprung(0.5, 0.5, 0.5, (s, t) => {
        const wobble = 0.06 * Math.exp(-t / 0.08) * Math.cos(t * 42);
        return { transform: `scale(${s * (1 + wobble)},${Math.min(1.04, s * (1 - wobble))})` };
      }), { duration: 800 })),
      skeu: (b) => (fade(b, 100), anim(b, sprung(0.36, 0.55, 1.1, (s) => ({ transform: `scale(${s})` })), { duration: 800 })),
    };
    const exit = {
      solid: [[{ opacity: 1, transform: "none", filter: "blur(0)" }, { opacity: 0, transform: "scale(.7)", filter: "blur(4px)" }], 260],
      aqua: [[{ opacity: 1, transform: "none" }, { opacity: 1, transform: "scale(1.14)", offset: 0.78 }, { opacity: 0, transform: "scale(1.22)" }], 320],
      skeu: [[{ opacity: 1, transform: "none" }, { opacity: 1, transform: "scale(.94)", offset: 0.3 }, { opacity: 0, transform: "translateY(17px) scale(.94)" }], 320],
      gradient: [[{ opacity: 1, transform: "none", filter: "blur(0)" }, { opacity: 0, transform: "scale(1.12)", filter: "blur(11px)" }], 380],
    };
    const menuIn = {
      solid: [[{ opacity: 0, transform: "scale(.88)" }, { opacity: 1, transform: "none" }], { duration: 200, easing: out }],
      aqua: [[{ opacity: 0, transform: "scale(.7)" }, { opacity: 1, transform: "none" }], { duration: 300, easing: "cubic-bezier(.34,1.56,.64,1)" }],
      skeu: [[{ opacity: 0, transform: "translateY(-6px)" }, { opacity: 1, transform: "translateY(1.5px)", offset: 0.6 }, { opacity: 1, transform: "none" }], { duration: 260, easing: "ease-out" }],
      gradient: [[{ opacity: 0, filter: "blur(5.5px)" }, { opacity: 1, filter: "blur(0)" }], { duration: 280, easing: out }],
    };
    // Typing matrix: one smooth function of time per material, averaged over a 1/24 s shutter.
    const fields = {
      solid(x, y, t) { // a plucked string: the fundamental plus a quieter second mode
        const w = (2 * Math.PI * t) / 0.9, s = 0.5 + 0.3 * (Math.sin(Math.PI * x) * Math.cos(w) + 0.4 * Math.sin(2 * Math.PI * x) * Math.cos(2 * w));
        return Math.exp(-(((y - s) / 0.17) ** 2));
      },
      aqua(x, y, t) { // a drop every 0.9 s, rings travelling out and dying away
        const age = t % 0.9, r = Math.hypot(x - 0.5, y - 0.5);
        return r > 0.95 * age + 0.1 ? 0 : Math.max(0, Math.exp(-2.6 * age) * Math.cos(15 * (r - 0.95 * age)));
      },
      skeu(x, y, t) { // a ball bouncing every 0.62 s and drifting between the walls
        const p = (t % 0.62) / 0.62, turn = (t * 0.7) % 2, bx = 0.1 + 0.8 * (turn < 1 ? turn : 2 - turn), by = 0.9 - 3.2 * p * (1 - p);
        return Math.exp(-((x - bx) ** 2 + (y - by) ** 2) / 0.035);
      },
      gradient(x, y, t) { // two equal lights orbiting their centre, one turn in 1.3 s
        const a = (2 * Math.PI * t) / 1.3, dx = 0.3 * Math.cos(a), dy = 0.3 * Math.sin(a);
        return Math.min(1, Math.exp(-((x - 0.5 - dx) ** 2 + (y - 0.5 - dy) ** 2) / 0.03) + Math.exp(-((x - 0.5 + dx) ** 2 + (y - 0.5 + dy) ** 2) / 0.03));
      },
    };
    function draw(canvas, t) {
      const key = pick.value, count = mats[key][3], cell = 48 / count, pen = canvas.getContext("2d");
      pen.clearRect(0, 0, 48, 48);
      for (let row = 0; row < count; row++)
        for (let col = 0; col < count; col++) {
          const x = (col + 0.5) / count, y = (row + 0.5) / count;
          const light = (fields[key](x, y, t) + fields[key](x, y, t - 0.014) + fields[key](x, y, t - 0.028)) / 3;
          const [r, g, b] = key === "gradient" ? [31 - 20 * x, 191 - 64 * x, 143 - 9 * x] : mats[key][4];
          pen.fillStyle = `rgb(${r} ${g} ${b} / ${(0.16 + 0.84 * light).toFixed(3)})`;
          pen.beginPath();
          pen.arc((col + 0.5) * cell, (row + 0.5) * cell, cell * 0.3, 0, 7);
          pen.fill();
        }
    }

    // B: list[0] is the oldest. y is the height of a bubble's foot above the thread's floor.
    function place() {
      let y = 8;
      for (let n = list.length - 1; n >= 0; n--) {
        list[n].target = y;
        y += list[n].h + (n && list[n - 1].who === list[n].who ? 2 : 7);
      }
    }
    function group() {
      list.forEach((item, n) => {
        const up = list[n - 1]?.who === item.who, down = list[n + 1]?.who === item.who;
        item.node.dataset.pos = item.dots ? "" : up ? (down ? "middle" : "last") : down ? "first" : "single";
      });
    }
    function tick(now) {
      const [, [response, damping], keep] = mats[pick.value];
      const dt = Math.min(0.034, (now - last) / 1000) / 4, k = ((2 * Math.PI) / response) ** 2, c = (4 * Math.PI * damping) / response;
      let busy = false, held = -1;
      last = now;
      list.forEach((item, n) => {
        const g = item.grow;
        if (!g) return;
        // The reply opens from the matrix's corner; the text is clipped, never rewrapped.
        const p = Math.min(1, (now - g.start) / g.ms), q = 1 - p;
        const e = pick.value === "aqua" ? 1 - q ** 3 * (1 - 3.2 * p) : 1 - q ** 4;
        item.h = g.from + (g.to - g.from) * e;
        g.bub.style.clipPath = p < 1 ? `inset(${Math.max(0, g.to - item.h)}px ${Math.max(0, (g.wide - 24) * (1 - e))}px 0 0 round 11px)` : "";
        if (p === 1) item.grow = null;
        busy = true;
        held = n;
      });
      place();
      list.forEach((item, n) => {
        if (n < held || still()) {
          // Bubbles above an opening reply are held to it instead of the spring, so nothing overlaps.
          item.y = item.target;
          item.v = 0;
        } else if (now >= (item.wait || 0)) {
          for (let sub = 0; sub < 4; sub++) {
            item.v += (-k * (item.y - item.target) - c * item.v) * dt;
            item.y += item.v * dt;
          }
          if (item.land && item.y <= item.target && item.v < 0) {
            item.y = item.target;
            item.v *= -keep;
            if (item.v < 14) item.land = false;
          }
          if (Math.abs(item.y - item.target) < 0.3 && Math.abs(item.v) < 5) {
            item.y = item.target;
            item.v = 0;
          } else busy = true;
        } else busy = true;
        item.node.style.transform = `translateY(${-item.y.toFixed(2)}px)`;
        item.node.style.setProperty("--top", (height - item.y - item.h).toFixed(1) + "px");
        item.node.style.setProperty("--h", item.h.toFixed(1) + "px");
        if (item.dots && !still()) {
          draw(item.dots, now / 1000);
          busy = true;
        }
      });
      frame = busy ? requestAnimationFrame(tick) : 0;
    }
    function kick() {
      place();
      group();
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
    const label = (key, text) => `<button type="button" class="tp-bub" aria-label="B ${who(key)}：${text}">`;
    function push(key, text) {
      const node = make(`<div class="tp-msg" data-who="${key}">${text ? label(key, text) + text + "</button>" : '<canvas class="tp-dots" width="48" height="48" aria-hidden="true"></canvas>'}</div>`);
      thread.append(node);
      const item = { node, who: key, h: node.offsetHeight, v: 0, dots: text ? null : node.firstElementChild };
      list.push(item);
      if (list.length > 8) list.shift().node.remove();
      place();
      item.y = item.target - (still() ? 0 : 18);
      if (text) enter[pick.value](node.firstElementChild);
      else {
        draw(item.dots, 0.3);
        fade(item.dots, 200);
      }
      kick();
      return item;
    }
    function landReply(item, text) {
      if (!list.includes(item)) return;
      const cut = "Segmenter" in Intl ? [...new Intl.Segmenter("zh", { granularity: "word" }).segment(text)].map((part) => part.segment) : [...text];
      const dots = item.dots, bub = make(label("them", text) + cut.map((word, n) => `<span class="tp-w" style="--i:${n}">${word}</span>`).join("") + "</button>");
      item.node.append(bub);
      item.dots = null;
      dots.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: "forwards" }).onfinish = () => dots.remove();
      if (still()) item.h = bub.offsetHeight;
      else item.grow = { bub, start: performance.now(), ms: mats[pick.value][5], from: item.h, to: bub.offsetHeight, wide: bub.offsetWidth };
      bub.addEventListener("animationend", (event) => event.target === bub.lastElementChild && bub.replaceChildren(text));
      kick();
    }
    function send() {
      const [ask, answer] = turns[step % turns.length];
      stages.forEach((stage) => (stage.querySelector(".tp-compose span").textContent = turns[(step + 1) % turns.length][0]));
      step++;
      flat("me", ask);
      push("me", ask);
      after(520, () => {
        const waiting = flat("them", "正在输入…"), typing = push("them", "");
        after(1150, () => {
          waiting.textContent = answer;
          waiting.setAttribute("aria-label", "A 助手：" + answer);
          landReply(typing, answer);
        });
      });
      live.textContent = "已发送：" + ask;
    }

    // Long press (or a click, or Enter) lifts the bubble, dims the rest and opens the menu on its side.
    function closeMenu() {
      if (!menu) return;
      const { node, i } = menu;
      menu = null;
      if (i) thread.classList.remove("tp-pick");
      thread.querySelector(".tp-on")?.classList.remove("tp-on");
      node.inert = true;
      if (i) anim(node, [{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: "ease-in", fill: "forwards" }).onfinish = () => node.remove();
      else node.remove();
    }
    function openMenu(i, bub, focus) {
      if (menu?.bub === bub) return;
      closeMenu();
      const s = side(i), panel = stages[i].firstElementChild;
      const node = make(`<div class="tp-menu" role="menu" aria-label="${s} 消息操作">${[["copy", "复制"], ["again", "重新生成"], ["read", "朗读"], ["delete", "删除"]]
        .map(([key, text]) => `<button type="button" role="menuitem" data-menu="${key}" aria-label="${s} ${text}这条消息">${text}</button>`).join("")}</div>`);
      panel.append(node);
      const at = bub.getBoundingClientRect(), box = panel.getBoundingClientRect(), mine = bub.closest("[data-who=me]");
      const below = at.bottom - box.top + 5, top = below + node.offsetHeight > box.height - 44 ? at.top - box.top - node.offsetHeight - 5 : below;
      node.style.top = Math.max(44, top) + "px";
      node.style[mine ? "right" : "left"] = Math.max(6, Math.min(box.width - node.offsetWidth - 6, mine ? box.right - at.right : at.left - box.left)) + "px";
      menu = { node, bub, i };
      if (i) {
        thread.classList.add("tp-pick");
        bub.parentElement.classList.add("tp-on");
        anim(node, ...menuIn[pick.value]);
      }
      if (focus) node.firstElementChild.focus({ preventScroll: true });
    }
    function erase(i, bub) {
      closeMenu();
      if (!i) return bub.remove();
      const index = list.findIndex((item) => item.node === bub.parentElement), item = list[index];
      if (!item) return;
      const [frames, ms] = exit[pick.value], now = performance.now();
      list.splice(index, 1);
      item.node.inert = true;
      anim(bub, frames, { duration: ms, easing: "ease-in", fill: "forwards" }).onfinish = () => item.node.remove();
      // The nearest bubble above starts 60 ms in, each one above it 65 ms after the one below.
      for (let n = index - 1; n >= 0; n--) Object.assign(list[n], { wait: now + 60 + 65 * (index - 1 - n), land: true });
      kick();
    }
    function eraseMiddle() {
      const targets = [flow.children[flow.children.length - 3], list[list.length - 3]?.node.querySelector(".tp-bub")];
      targets.forEach((bub, i) => bub && openMenu(i, bub, false));
      after(1100, () => targets.forEach((bub, i) => bub?.isConnected && erase(i, bub)));
      live.textContent = "长按中间一条，然后删除";
    }
    stages.forEach((stage, i) => {
      let hold = 0;
      on(stage, "pointerdown", (event) => {
        const bub = event.target.closest(".tp-bub,.tp-flat");
        if (bub) hold = after(350, () => openMenu(i, bub, true));
        else if (!event.target.closest(".tp-menu")) closeMenu();
      });
      on(stage, "pointerup", () => after.cancel(hold));
      on(stage, "pointerleave", () => after.cancel(hold));
      on(stage, "click", (event) => {
        const bub = event.target.closest(".tp-bub,.tp-flat"), item = event.target.closest("[data-menu]");
        if (event.target.closest(".tp-send")) send();
        else if (bub) openMenu(i, bub, true);
        else if (item) {
          const target = menu.bub;
          live.textContent = side(i) + "：" + item.textContent;
          if (item.dataset.menu === "delete") erase(i, target);
          else closeMenu();
        }
      });
    });
    on(document, "keydown", (event) => event.key === "Escape" && menu && (menu.bub.focus({ preventScroll: true }), closeMenu()));

    function dress() {
      const [name, [response, damping]] = mats[pick.value];
      closeMenu();
      thread.dataset.mat = pick.value;
      anim(thread, [{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: "ease-out" });
      readings[0].textContent = "直接出现，整列跳一下";
      readings[1].textContent = `${name} · 弹簧 ${response}s / ${damping}`;
      kick();
    }
    const watch = new ResizeObserver(() => {
      height = thread.clientHeight;
      thread.style.setProperty("--th", height + "px");
      list.forEach((item) => {
        if (!item.grow) item.h = item.node.offsetHeight;
      });
      place();
      list.forEach((item) => Object.assign(item, { y: item.target, v: 0 }));
      kick();
    });
    // The page presses the trigger on a loop: two sends, then a delete from the middle, then the next material.
    let press = 0;
    on(trigger, "click", () => {
      press++;
      if (press % 3 === 0) return eraseMiddle();
      if (press % 3 === 1 && press > 1) {
        advance(pick);
        dress();
      }
      closeMenu();
      send();
    });
    on(pick, "change", dress);
    height = thread.clientHeight;
    thread.style.setProperty("--th", height + "px");
    opening.forEach(([key, text]) => {
      flat(key, text);
      const item = push(key, text);
      item.y = item.target;
    });
    list.forEach((item) => item.node.firstElementChild.getAnimations().forEach((a) => a.finish()));
    place();
    list.forEach((item) => (item.y = item.target));
    watch.observe(thread);
    dress();
    send();
    return () => {
      after.clear();
      watch.disconnect();
      cancelAnimationFrame(frame);
    };
  }

  // 017. Under 300 ms: no loader. A list whose layout is known: the header at once, after 300 ms skeleton rows
  // at the real sizes for at least 500 ms, one band every 1.2 s, real rows fading in 200 ms, 40 ms apart.
  // One action: its own icon turns, whole turns only (about 600 deg a second), label and width unchanged, then
  // a toast. Easy to reverse: tick at once, save behind, put it back with the reason and Retry when it fails.
  function loadingStates({ stages, readings, trigger, live, on }) {
    const after = clock();
    const tasks = [["结算页改版", "陈雨 · 今天到期", "进行中"], ["发票导出", "周宁 · 周四", "评审中"], ["深色模式", "林夏 · 下周一", "排期"], ["搜索重排", "赵青 · 下周三", "排期"]];
    const spinner = '<i class="tp-spinner" aria-hidden="true"></i>';
    const row = ([title, sub, status], n, i) => `<div class="tp-row"><button type="button" class="tp-tick" role="checkbox" aria-checked="false" data-tick="${n}" aria-label="${side(i)} 完成：${title}">${svg(icons.check, 12)}</button>
      <span><b>${title}</b><small>${sub}</small></span><em>${status}</em></div>`;
    const bone = (n) => `<div class="tp-row" aria-hidden="true"><i class="tp-sk tp-sk-dot"></i><span><i class="tp-sk" style="width:${[52, 40, 46, 58][n]}%"></i><i class="tp-sk tp-sk-thin" style="width:${[70, 56, 76, 50][n]}%"></i></span><i class="tp-sk" style="width:32px"></i></div>`;
    stages.forEach((stage, i) => {
      stage.innerHTML = `<div class="ab-app tp-ld"><div class="ab-bar"><b>任务 <small></small></b><button type="button" class="tp-btn" data-sync aria-label="${side(i)} 同步任务"><span class="tp-ico">${svg(icons.sync, 14)}</span><span>同步</span></button></div>
        <div class="tp-ld-list${i ? " tp-keep" : ""}"></div>${i ? '<div class="tp-toast-host" role="status"></div>' : '<div class="tp-snacks" role="status"></div>'}</div>`;
    });
    const pick = choice(live, "等待", [["list", "打开列表"], ["sync", "点同步按钮"], ["tick", "勾选完成"]]);
    const speed = slider(live, "耗时", 100, 3000, 100, 1400);
    const lists = stages.map((stage) => stage.querySelector(".tp-ld-list")), panels = stages.map((stage) => stage.firstElementChild);
    const host = stages[1].querySelector(".tp-toast-host");
    let spin = null, failed = [false, false];
    const count = (i) => (panels[i].querySelector(".ab-bar small").textContent = `已完成 ${lists[i].querySelectorAll("[aria-checked=true]").length}/4`);
    function toast(text) {
      const node = make(`<div class="tp-toast"><span class="tp-tile">${svg(icons.check, 14)}</span><span class="tp-toast-line"><span>${text}</span></span></div>`);
      host.replaceChildren(node);
      anim(node, [{ opacity: 0, transform: "translateY(-10px)", filter: "blur(6px)" }, { opacity: 1, transform: "none", filter: "blur(0)" }], { duration: 500, easing: "cubic-bezier(.25,.1,.25,1)" });
      anim(node, [{ opacity: 1 }, { opacity: 0 }], { duration: 220, delay: 3000, easing: "ease-in", fill: "forwards" }).onfinish = () => node.remove();
    }
    function sync(i) {
      const button = panels[i].querySelector("[data-sync]"), icon = button.firstElementChild, ms = Number(speed.input.value);
      if (button.dataset.busy) return; // a second press is blocked, the page is never greyed out
      button.dataset.busy = "1";
      const done = () => {
        delete button.dataset.busy;
        const status = lists[i].querySelectorAll("em")[1];
        if (status) status.textContent = "已合并";
        if (i) toast("已同步，更新 1 个任务");
        else {
          panels[0].querySelector(".tp-veil")?.remove();
          button.lastElementChild.textContent = "同步";
        }
      };
      if (!i) {
        button.lastElementChild.textContent = "正在同步…";
        panels[0].append(make(`<div class="tp-veil">${spinner}</div>`));
        return after(ms, done);
      }
      if (still()) return after(ms, done);
      // Speed up over 115 ms, hold 600 deg a second, then slow down onto the next whole turn.
      const begun = performance.now();
      icon.animate([{ rotate: "0deg" }, { rotate: "35deg" }], { duration: 115, easing: "ease-in" });
      spin = icon.animate([{ rotate: "35deg" }, { rotate: "395deg" }], { duration: 600, delay: 115, iterations: Infinity });
      after(ms, () => {
        const angle = 35 + 0.6 * Math.max(0, performance.now() - begun - 115), end = Math.ceil((angle + 50) / 360) * 360;
        spin.cancel();
        spin = icon.animate([{ rotate: angle + "deg" }, { rotate: end + "deg" }], { duration: ((end - angle) / 0.6) * 2, easing: "cubic-bezier(.25,.5,.5,1)" });
        spin.onfinish = done;
      });
    }
    function tick(i, n) {
      const line = lists[i].children[n], box = line?.querySelector(".tp-tick"), ms = Number(speed.input.value);
      if (!box || box.dataset.busy || box.getAttribute("aria-checked") === "true") return;
      const state = line.querySelector("em"), fail = n === 2 && !failed[i];
      const set = (value) => {
        box.setAttribute("aria-checked", value);
        count(i);
      };
      box.dataset.busy = "1";
      if (fail) failed[i] = true;
      if (i) {
        // B: the tick and the total change at once; the save is a quiet status in the row's last column.
        set(true);
        state.innerHTML = spinner + "保存中";
        after(ms, () => {
          delete box.dataset.busy;
          if (fail) {
            set(false);
            anim(line, [0, -6, 6, -6, 6, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 360, easing: "ease-in-out" });
            state.innerHTML = `<span class="tp-bad">没保存上</span><button type="button" class="tp-link" data-tick="${n}" aria-label="B 重试保存：${tasks[n][0]}">重试</button>`;
            live.textContent = "B：没保存上，已恢复原状";
          } else {
            state.innerHTML = svg(icons.check, 12) + "已保存";
            after(1400, () => (state.textContent = "已完成"));
          }
        });
      } else {
        // A: nothing changes until the server answers; a failure is a snackbar that leaves.
        box.innerHTML = spinner;
        after(ms, () => {
          delete box.dataset.busy;
          box.innerHTML = svg(icons.check, 12);
          if (!fail) return set(true), (state.textContent = "已完成");
          const note = make('<div class="tp-snack">操作失败</div>');
          panels[0].querySelector(".tp-snacks").replaceChildren(note);
          note.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, delay: 2000, fill: "forwards" }).onfinish = () => note.remove();
        });
      }
    }
    function load() {
      const ms = Number(speed.input.value), fill = (i) => tasks.map((task, n) => row(task, n, i)).join("");
      // The tool's own rule says whether this wait shows a skeleton, after how long, and for how long at least.
      const wait = GuideRules.chooseWait({ shape: "content", durationMs: ms, layoutKnown: true });
      let shown = 0;
      lists[0].innerHTML = `<div class="tp-wait">${spinner}</div>`;
      after(ms, () => ((lists[0].innerHTML = fill(0)), count(0)));
      lists[1].replaceChildren();
      lists[1].setAttribute("aria-busy", "true");
      const bones = wait.timing && after(wait.timing.showAfterMs, () => {
        shown = performance.now();
        lists[1].innerHTML = tasks.map((task, n) => bone(n)).join("");
        const left = lists[1].getBoundingClientRect().left;
        lists[1].style.setProperty("--w", lists[1].clientWidth + "px");
        lists[1].querySelectorAll(".tp-sk").forEach((shape) => shape.style.setProperty("--x", shape.getBoundingClientRect().left - left + "px"));
      });
      after(ms, () => {
        if (bones) after.cancel(bones);
        after(shown ? Math.max(0, wait.timing.minShownMs - (performance.now() - shown)) : 0, () => {
          lists[1].setAttribute("aria-busy", "false");
          if (!shown) return (lists[1].innerHTML = fill(1)), count(1);
          tasks.forEach((task, n) => after(n * 40, () => {
            const real = make(row(task, n, 1));
            lists[1].children[n].replaceWith(real);
            anim(real, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: "ease-out" });
          }));
          live.textContent = "已加载 4 个任务";
        });
      });
    }
    function run() {
      const ms = Number(speed.input.value), kind = pick.value;
      after.clear();
      spin?.cancel();
      failed = [false, false];
      speed.output.textContent = ms + " 毫秒";
      stages.forEach((stage, i) => {
        panels[i].querySelector(".tp-veil")?.remove();
        panels[i].querySelector(".tp-toast,.tp-snack")?.remove();
        const button = panels[i].querySelector("[data-sync]");
        delete button.dataset.busy;
        button.lastElementChild.textContent = "同步";
        lists[i].innerHTML = tasks.map((task, n) => row(task, n, i)).join("");
        count(i);
      });
      if (kind === "list") {
        load();
        readings[0].textContent = "空白里转圈，然后整块跳出";
        const { timing } = GuideRules.chooseWait({ shape: "content", durationMs: ms, layoutKnown: true });
        readings[1].textContent = timing ? `${timing.showAfterMs} 毫秒后出骨架，至少留 ${timing.minShownMs}` : "不到 300 毫秒：不显示加载";
      } else if (kind === "sync") {
        stages.forEach((stage, i) => sync(i));
        readings[0].textContent = "按钮变宽，整页蒙灰";
        readings[1].textContent = "图标转整圈，文字和宽度不变";
      } else {
        // The scripted run ticks a task that saves, then one whose first save fails.
        stages.forEach((stage, i) => (tick(i, 0), after(Math.min(1500, ms + 300), () => tick(i, 2))));
        readings[0].textContent = "等服务器回来才打勾";
        readings[1].textContent = "立刻打勾，失败再放回";
      }
      live.textContent = "等待：" + pick.selectedOptions[0].textContent;
    }
    stages.forEach((stage, i) => on(stage, "click", (event) => {
      const hit = event.target.closest("[data-tick]");
      if (event.target.closest("[data-sync]")) sync(i);
      else if (hit) tick(i, Number(hit.dataset.tick));
    }));
    on(trigger, "click", () => {
      advance(pick);
      run();
    });
    on(pick, "change", run);
    on(speed.input, "input", () => (speed.output.textContent = speed.input.value + " 毫秒"));
    on(speed.input, "change", run);
    run();
    return () => {
      after.clear();
      spin?.cancel();
    };
  }

  // 020. Switch or checkbox: when the change takes effect (at once, or on submit). 2 to 5 short options: a
  // segmented control, not a select; names that can grow stay a select. A select holds a value and shows it;
  // a menu holds actions and its button keeps its name.
  function choiceControls({ stages, readings, trigger, live, on }) {
    const after = clock();
    const pick = choice(live, "场景", [["switch", "设置页：自动保存"], ["form", "表单：提交才生效"], ["one", "三个短选项"], ["menu", "取值还是动作"]]);
    const fresh = () => ({ desk: false, digest: true, quiet: false, secret: false, mail: false, view: "list", owner: "all", lang: "zh", act: "", open: false, note: "" });
    const views = { list: "列表", board: "看板", cal: "日历" }, acts = { export: "导出数据", copy: "复制报表", remove: "删除报表" };
    const words = { zh: ["收入", "订单", "退款"], en: ["Revenue", "Orders", "Refunds"], ja: ["売上", "注文", "返金"] };
    const names = { desk: "桌面通知", digest: "每周摘要邮件", quiet: "夜间勿扰", secret: "设为私密", mail: "创建后邮件通知我" };
    let state = [fresh(), fresh()];
    const flip = (i, key) => `<button type="button" class="tp-switch" role="switch" aria-checked="${state[i][key]}" data-key="${key}" aria-label="${side(i)} ${names[key]}"><i></i></button>`;
    const check = (i, key, text = "") => `<label class="tp-check"><input type="checkbox" data-key="${key}"${state[i][key] ? " checked" : ""} aria-label="${side(i)} ${names[key]}">${text}</label>`;
    const select = (i, key, label, options) => `<select data-key="${key}" aria-label="${side(i)} ${label}">${options.map(([value, text]) => `<option value="${value}"${state[i][key] === value ? " selected" : ""}>${text}</option>`).join("")}</select>`;
    const foot = (text) => `<p class="tp-foot">${text}</p>`;
    // What each question is, in the tool's own terms. GuideRules.chooseChoice names B's control.
    const asked = { saved: { question: "toggle", effect: "immediate" }, submitted: { question: "toggle", effect: "on-submit" },
      view: { question: "one-of", count: 3, short: true }, act: { question: "action", hasPrimary: false } };
    const chosen = (name) => GuideRules.chooseChoice(asked[name]).kind;
    const scenes = {
      switch: (i, s) => `<div class="ab-bar"><b>通知设置</b><small>自动保存</small></div>${["desk", "digest", "quiet"].map((key, n) => `<div class="tp-set"><span>${names[key]}</span>${
        i ? (chosen("saved") === "switch" ? flip(1, key) : check(1, key)) : n ? check(0, key) : `<span class="tp-radios" role="radiogroup" aria-label="A 桌面通知">${[["true", "开"], ["false", "关"]].map(([value, text]) =>
          `<label><input type="radio" name="tp-desk" data-key="desk" value="${value}"${String(s.desk) === value ? " checked" : ""}>${text}</label>`).join("")}</span>`}</div>`).join("")}${foot(s.note || "改动会自动保存")}`,
      form: (i, s) => `<div class="ab-bar"><b>新建项目</b><small>提交后生效</small></div><div class="tp-set"><span>名称</span><b>结算页改版</b></div>
        ${["secret", "mail"].map((key) => (i && chosen("submitted") === "checkbox" ? `<div class="tp-set">${check(1, key, names[key])}</div>` : `<div class="tp-set"><span>${names[key]}</span>${flip(i, key)}</div>`)).join("")}
        <div class="tp-set"><small>${s.note || "还没有提交"}</small><button type="button" class="tp-btn" data-tone="main" data-key="submit" aria-label="${side(i)} 创建项目">创建</button></div>`,
      one: (i, s) => `<div class="ab-bar"><b>任务</b>${i && chosen("view") === "segmented" ? `<span class="tp-seg" role="radiogroup" aria-label="B 视图">${Object.entries(views).map(([value, text]) =>
          `<button type="button" role="radio" aria-checked="${s.view === value}" tabindex="${s.view === value ? 0 : -1}" data-key="view" data-value="${value}" aria-label="B 视图：${text}">${text}</button>`).join("")}</span>`
        : select(i, "view", "视图", Object.entries(views))}</div>
        <div class="tp-set"><span>负责人</span>${select(i, "owner", "负责人", [["all", "全部成员"], ["chen", "陈雨"], ["zhou", "周宁"], ["lin", "林夏"], ["zhao", "赵青"]])}</div>
        <div class="tp-view" data-view="${s.view}" aria-hidden="true">${"<i></i>".repeat(s.view === "cal" ? 14 : s.view === "board" ? 6 : 4)}</div>`,
      menu: (i, s) => `<div class="ab-bar"><b>12 月报表</b>${i && chosen("act") === "dropdown-menu" ? `<button type="button" class="tp-btn" data-key="open" aria-haspopup="menu" aria-expanded="${s.open}" aria-label="B 更多操作">更多${svg(icons.down, 12)}</button>`
        : select(i, "act", "操作", [["", "操作"], ...Object.entries(acts)])}</div>
        <div class="tp-set"><span>语言</span>${select(i, "lang", "语言", [["zh", "简体中文"], ["en", "English"], ["ja", "日本語"]])}</div>
        ${words[s.lang].map((word, n) => `<div class="ab-line"><span>${word}</span><b>${["¥128,400", "312", "6"][n]}</b></div>`).join("")}${foot(s.note || "&nbsp;")}
        ${i && s.open ? `<div class="tp-menu tp-drop" role="menu" aria-label="B 报表操作">${Object.entries(acts).map(([value, text]) => `<button type="button" role="menuitem" data-key="act" data-value="${value}"${value === "remove" ? ' data-menu="delete"' : ""} aria-label="B ${text}">${text}</button>`).join("")}</div>` : ""}`,
    };
    function paint(i, focus) {
      const panel = stages[i].firstElementChild;
      panel.innerHTML = scenes[pick.value](i, state[i]);
      if (focus) (panel.querySelector(focus) || panel.querySelector("[data-key]"))?.focus({ preventScroll: true });
    }
    // Every control goes through here, from a real press or from the scripted run.
    function set(i, key, value, focus) {
      const s = state[i], kind = pick.value;
      if (key === "submit") s.note = `已创建：${s.secret ? "私密" : "公开"}项目${s.mail ? "，会发邮件" : ""}`;
      else if (key === "open") s.open = value;
      else if (key === "act") {
        // A's select stays on the action it just ran; B's menu button keeps its name.
        s.act = i ? "" : value;
        s.open = false;
        if (value) s.note = "已" + acts[value];
      } else {
        s[key] = value;
        if (kind === "switch") s.note = `已保存：${names[key]}${value ? "已开启" : "已关闭"}`;
        if (kind === "form") s.note = i ? "还没有提交" : "看起来已生效，其实还没提交";
      }
      paint(i, focus);
      live.textContent = `${side(i)}：${s.note || views[s.view] || ""}`;
    }
    stages.forEach((stage, i) => {
      stage.innerHTML = '<div class="ab-app tp-cc"></div>';
      on(stage, "click", (event) => {
        const hit = event.target.closest("button[data-key]");
        if (!hit) return state[i].open && !event.target.closest(".tp-menu") && set(i, "open", false);
        const key = hit.dataset.key, back = `[data-key="${key}"]`;
        if (hit.matches("[role=switch]")) set(i, key, hit.getAttribute("aria-checked") !== "true", back);
        else if (key === "open") set(i, key, !state[i].open, state[i].open ? back : "[role=menuitem]");
        else if (key === "act") set(i, key, hit.dataset.value, "[data-key=open]");
        else set(i, key, hit.dataset.value, `${back}[data-value="${hit.dataset.value}"],${back}`);
      });
      on(stage, "change", (event) => {
        const input = event.target, key = input.dataset.key;
        if (!key) return;
        set(i, key, input.type === "checkbox" ? input.checked : input.type === "radio" ? input.value === "true" : input.value, `${input.tagName}[data-key="${key}"]${input.type === "radio" ? ":checked" : ""}`);
      });
      on(stage, "keydown", (event) => {
        const item = event.target.closest("[role=menuitem],[role=radio]"), step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
        if (event.key === "Escape" && state[i].open) return set(i, "open", false, "[data-key=open]");
        if (!item || !step) return;
        event.preventDefault();
        const all = [...item.parentElement.children], next = all[(all.indexOf(item) + step + all.length) % all.length];
        if (item.matches("[role=radio]")) set(i, "view", next.dataset.value, `[data-value="${next.dataset.value}"]`);
        else next.focus();
      });
    });
    const scripts = {
      switch: [[700, "desk", true], [1700, "quiet", true]],
      form: [[700, "secret", true], [1900, "submit"]],
      one: [[700, "view", "board"], [1900, "view", "cal"]],
      menu: [[600, "open", true], [1700, "act", "export"]],
    };
    const told = {
      switch: ["一对单选加复选框", "开关：拨一下就生效"], form: ["开关：看似已经生效", "复选框：提交时才生效"],
      one: ["下拉框：点两次，只见一项", "分段控件：一次点选"], menu: ["下拉框里装着动作", "菜单装动作，下拉框装取值"],
    };
    function run() {
      after.clear();
      state = [fresh(), fresh()];
      stages.forEach((stage, i) => paint(i));
      [readings[0].textContent, readings[1].textContent] = told[pick.value];
      scripts[pick.value].forEach(([at, key, value]) => after(at, () => stages.forEach((stage, i) => (key !== "open" || i) && set(i, key, value))));
    }
    on(trigger, "click", () => {
      advance(pick);
      run();
    });
    on(pick, "change", run);
    run();
    return after.clear;
  }

  // 022. Five kinds of empty, each with what it needs and no more: first use (a wireframe of this screen and
  // one main action), no results (the search stays, the title names it), all done (no button, no accent),
  // failed (skeleton first, then a two-tone alert and Try again), no access (a lock and Request access).
  // In over 300 ms with a 6px rise, out over 180 ms. The quiet accent is #7a869d (#9aa4b8 on dark).
  function emptyStates({ stages, readings, trigger, live, on }) {
    const after = clock();
    const tasks = ["结算页改版", "发票导出", "深色模式", "搜索重排"];
    const bar = (x, y, w, tone = "b", h = 4) => `<rect class="tp-${tone}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}"/>`;
    const card = (x, y, w, h) => `<rect class="tp-c" x="${x}" y="${y}" width="${w}" height="${h}" rx="10"/>`;
    const art = (box, body) => `<svg class="tp-art" viewBox="0 0 ${box}" aria-hidden="true">${body}</svg>`;
    const listed = card(18, 14, 84, 62) + bar(28, 24, 30, "t", 5) + [38, 50, 62].map((y, n) => `<circle class="tp-s" cx="31" cy="${y + 2}" r="3.5"/>` + bar(40, y, [44, 34, 40][n])).join("");
    const pictures = {
      first: art("120 90", listed + '<circle class="tp-q" cx="98" cy="70" r="9"/><path class="tp-w1" d="M98 66v8M94 70h8"/>'),
      none: art("80 60", `<rect class="tp-c" x="12" y="10" width="50" height="38" rx="8"/>${bar(20, 18, 22, "t", 5)}${bar(20, 29, 32)}${bar(20, 37, 24)}<circle class="tp-ln tp-fill" cx="57" cy="40" r="8"/><path class="tp-ln" d="M63 46l6 6"/>`),
      done: art("120 90", card(22, 16, 76, 58) + bar(32, 26, 26, "t", 5) + '<circle class="tp-ln" cx="60" cy="52" r="11"/><path class="tp-ln" d="M55 52.5l3.5 3.5 7-8"/>'),
      failed: art("48 48", '<path class="tp-q2" d="M21 8.5a3.5 3.5 0 0 1 6 0l15.5 26a3.5 3.5 0 0 1-3 5.5h-31a3.5 3.5 0 0 1-3-5.5z"/><path class="tp-qs" d="M24 18v10M24 33.5h.01"/>'),
      locked: art("120 90", listed + '<rect class="tp-c" x="78" y="52" width="28" height="26" rx="7"/><path class="tp-ln" d="M87 64v-3a5 5 0 0 1 10 0v3"/><rect class="tp-s2" x="84.5" y="64" width="15" height="9.5" rx="2.5"/>'),
    };
    // bar title, title, description, buttons [label, tone], reading
    const kinds = {
      first: ["任务", "还没有任务", "建第一个任务，或者从模板开始。", [["新建任务", "main"], ["用模板", ""]], "首次使用：线框图加一个主操作"],
      none: ["任务", "", "检查一下拼写，或者到全部项目里搜。", [["清除搜索", ""], ["搜全部项目", "ghost"]], "无结果：保留搜索词，标题点名"],
      done: ["待我审核", "都处理完了", "新的审核请求会出现在这里。", [], "全部完成：没有按钮，没有强调色"],
      failed: ["任务", "任务列表没加载出来", "连接断了一下，数据没有丢。", [["重试", ""]], "加载失败：先骨架，再给重试"],
      locked: ["Q4 预算", "你还不能打开「Q4 预算」", "它属于财务组的周宁，申请后由他决定。", [["申请访问", "main"], ["返回", "ghost"]], "无权限：带锁的线框图加申请"],
    };
    const raw = { first: "暂无数据", none: "暂无数据", done: "暂无数据", failed: "Error 500: Internal Server Error", locked: "403 Forbidden" };
    const pick = choice(live, "哪种空", [["first", "首次使用"], ["none", "搜索无结果"], ["done", "全部完成"], ["failed", "加载失败"], ["locked", "没有权限"]]);
    // phase: empty | full | wait (skeleton or retrying) | sent
    let phase = "empty", query = "";
    stages.forEach((stage, i) => {
      stage.innerHTML = `<div class="ab-app tp-es"><div class="ab-bar"><b></b><small></small></div>
        <label class="tp-find">${svg(icons.search, 14)}<input class="tp-input" placeholder="搜索任务" aria-label="${side(i)} 搜索任务" autocomplete="off"></label><div class="tp-es-area"></div></div>`;
    });
    const areas = stages.map((stage) => stage.querySelector(".tp-es-area")), inputs = stages.map((stage) => stage.querySelector("input"));
    const lines = (names, more = "") => names.map((name) => `<div class="ab-line"><span>${name}</span>${more || "<b>进行中</b>"}</div>`).join("");
    const waiting = '<div class="tp-wait"><i class="tp-spinner"></i></div>';
    function content(i) {
      const kind = pick.value, [, title, text, buttons] = kinds[kind], s = side(i);
      const found = tasks.filter((name) => name.includes(query.trim()));
      if (phase === "wait") return i ? `<div class="tp-es-bones" aria-hidden="true">${"<i></i>".repeat(4)}</div>` : waiting;
      if (phase === "full" || (kind === "none" && found.length))
        return kind === "first" ? lines(["未命名任务"]) : kind === "done" ? lines(["周宁请你审核报价单-v3"], `<button type="button" class="tp-btn" data-go aria-label="${s} 处理这条审核">处理</button>`) : lines(kind === "none" ? found : tasks);
      if (!i) return `<p class="tp-nodata">${raw[kind]}</p>`;
      const sent = phase === "sent", name = kind === "none" ? `没有匹配“${query.trim()}”的任务` : title;
      return `<div class="tp-empty" data-kind="${kind}">${pictures[kind]}<strong>${name}</strong><p>${sent ? "周宁通过后，你会收到通知。" : text}</p>
        <div class="tp-acts">${buttons.map(([label, tone], n) => (sent && !n ? `<button type="button" class="tp-btn" disabled aria-label="B 已发送申请">${svg(icons.check, 12)}已发送申请</button>`
          : `<button type="button" class="tp-btn"${tone ? ` data-tone="${tone}"` : ""}${n ? "" : " data-go"} aria-label="B ${label}">${kind === "failed" ? `<span class="tp-ico">${svg(icons.sync, 12)}</span>` : ""}${label}</button>`)).join("")}</div></div>`;
    }
    function paint(i, how) {
      const area = areas[i], kind = pick.value, next = make(`<div class="tp-es-in">${content(i)}</div>`);
      stages[i].querySelector(".ab-bar b").textContent = kinds[kind][0];
      stages[i].querySelector(".ab-bar small").textContent = phase === "full" ? (kind === "first" || kind === "done" ? "1 项" : "4 项") : "";
      if (inputs[i].value !== query) inputs[i].value = query;
      const old = area.firstElementChild, put = () => {
        area.replaceChildren(next);
        // The empty state rises 6px as it fades in over 300 ms.
        if (i && how) anim(next, [{ opacity: 0, transform: next.querySelector(".tp-empty") ? "translateY(6px)" : "none" }, { opacity: 1, transform: "none" }], { duration: 300, easing: "ease-out" });
      };
      if (i && how === "swap" && old) anim(old, [{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: "ease-in", fill: "forwards" }).onfinish = put;
      else put();
    }
    const show = (how) => stages.forEach((stage, i) => paint(i, how));
    // The main action of the current kind: it changes the area in place and nothing else moves.
    function go() {
      const kind = pick.value;
      if (phase === "wait") return;
      if (kind === "failed" && phase === "empty") {
        // Try again: the button's own reload icon turns while it retries, then the rows come in where the state was.
        const icon = areas[1].querySelector(".tp-ico");
        if (icon && !still()) icon.animate([{ rotate: "0deg" }, { rotate: "720deg" }], { duration: 1200, easing: "cubic-bezier(.18,0,.82,1)" });
        phase = "wait";
        areas[0].innerHTML = waiting;
        return after(1200, () => {
          phase = "full";
          show("swap");
          live.textContent = "已加载 4 个任务";
        });
      }
      if (kind === "none") query = "";
      phase = phase !== "empty" ? "empty" : kind === "locked" ? "sent" : "full";
      show(kind === "locked" ? "" : "swap");
    }
    function run() {
      after.clear();
      const kind = pick.value;
      query = kind === "none" ? "发票 q3" : "";
      phase = kind === "failed" ? "wait" : "empty";
      readings[0].textContent = kind === "failed" || kind === "locked" ? "把服务器的原话丢给用户" : "只有一句“暂无数据”";
      readings[1].textContent = kinds[kind][4];
      show("in");
      // A failed load shows the skeleton in the list's own shape first, then the state in the same place.
      if (kind === "failed") after(900, () => ((phase = "empty"), show("swap")));
      live.textContent = kind === "none" ? `没有匹配“${query}”的任务` : kinds[kind][1];
    }
    stages.forEach((stage, i) => {
      on(stage, "click", (event) => {
        const hit = event.target.closest("button");
        if (hit?.hasAttribute("data-go")) go();
        else if (hit) live.textContent = side(i) + "：" + hit.textContent;
      });
      // Typing filters both sides as you type; the no-results title follows the text.
      on(stage, "input", (event) => {
        if (event.target !== inputs[i] || !["none", "first", "failed"].includes(pick.value) || phase === "wait") return;
        query = event.target.value;
        pick.value = "none";
        readings[1].textContent = kinds.none[4];
        phase = "empty";
        show();
        live.textContent = tasks.some((name) => name.includes(query.trim())) ? "" : `没有匹配“${query.trim()}”的任务`;
      });
    });
    // Each press: first the kind's own next step, then on to the next kind.
    on(trigger, "click", () => {
      if (phase === "wait") return;
      if (phase === "empty") return go();
      advance(pick);
      run();
    });
    on(pick, "change", run);
    run();
    return after.clear;
  }

  // 025. The larger the overlay, the longer it waits and the longer it stays: label 500 ms (then at once for
  // 400 ms within the group, moving in place), card 700 ms with 300 ms grace and the gap bridged, preview 900 ms
  // with 400 ms grace. Entering another trigger restarts the wait; an open card or preview swaps in place only
  // after the pointer has been slower than 0.1 px/ms for 60 ms. In 140 / 200 / 250 ms, out 60 / 120 / 140 ms.
  function hoverTiming({ stages, readings, trigger, live, on }) {
    const after = clock();
    // open delay, grace after leaving, fade in, fade out, where it comes from
    // How long each size waits and stays is the tool's own rule (GuideRules.hoverIntent).
    const wait = (size) => GuideRules.hoverIntent({ type: "delay", size });
    const kinds = { label: [wait("label").openMs, wait("label").closeMs, 140, 60, "none"], card: [wait("card").openMs, wait("card").closeMs, 200, 120, "translateY(-4px)"],
      preview: [wait("preview").openMs, wait("preview").closeMs, 250, 140, "translateX(8px)"] };
    const tools = [["<b>B</b>", "加粗 Ctrl+B"], ["<i>I</i>", "斜体 Ctrl+I"], ["<u>U</u>", "下划线 Ctrl+U"], ["<s>S</s>", "删除线"], [svg("M6.5 9.5l3-3M7 4.5l1-1a3 3 0 0 1 4.3 4.3l-1 1M9 11.5l-1 1a3 3 0 0 1-4.3-4.3l1-1", 14), "插入链接 Ctrl+K"]];
    const people = [["周宁", "财务组 · 负责结算"], ["陈雨", "设计组 · 负责界面"], ["林夏", "前端组 · 负责实现"]];
    const files = [["报价单-v3.pdf", "PDF · 2 页 · 周宁"], ["结算页改版.fig", "设计稿 · 14 屏 · 陈雨"], ["周报-12-14.md", "文档 · 昨天 · 林夏"], ["发票导出.csv", "表格 · 312 行"], ["会议纪要.md", "文档 · 周一 · 赵青"]];
    // The scripted pointer: [ms, place]. tN is trigger N, o is where the overlay opens, out is off every trigger.
    const routes = {
      label: [[0, "out"], [250, "t0"], [750, "t4"], [1050, "t2"], [2300, "t2"], [2500, "t3"], [3400, "t3"], [3700, "out"]],
      card: [[0, "out"], [300, "t0"], [1400, "t0"], [1800, "o"], [2500, "o"], [2800, "t2"], [3600, "t2"], [3800, "out"]],
      preview: [[0, "out"], [300, "t0"], [1500, "t0"], [1950, "o"], [2500, "o"], [2800, "t3"], [3600, "t3"], [3800, "out"]],
    };
    const pick = choice(live, "种类", [["label", "标签：工具栏"], ["card", "卡片：人物"], ["preview", "预览：文件"]]);
    const delay = slider(live, "等待", 0, 1200, 50, 500);
    const panel = (i) => stages[i].firstElementChild;
    const scene = (i) => {
      const s = side(i), kind = pick.value, tail = `<div class="tp-over" data-kind="${kind}"${kind === "label" ? ` role="tooltip" id="tp-tip-${s}"` : ""} hidden></div><i class="tp-cursor" aria-hidden="true"></i>`;
      if (kind === "label") return `<div class="ab-bar"><b>周报 · 草稿</b><small>已保存</small></div><div class="tp-tools" role="toolbar" aria-label="${s} 格式">${tools.map(([glyph, text], n) =>
        `<button type="button" class="tp-tool" data-hv="${n}" aria-label="${s} ${text}">${glyph}</button>`).join("")}</div><p class="tp-doc">本周完成结算页改版的评审，发票导出进入联调。下周开始排深色模式。</p>${tail}`;
      if (kind === "card") return `<div class="ab-bar"><b>评论</b><small>2 条</small></div><p class="tp-doc">间距改好了，请${people.map(([name], n) =>
        `<button type="button" class="tp-chip" data-hv="${n}" aria-label="${s} 查看${name}的资料">@${name}</button>`).join("")}看一下第 3 屏。</p><p class="tp-doc tp-faint">陈雨：收到，下午看。</p>${tail}`;
      return `<div class="ab-bar"><b>文件</b><small>5 个</small></div><div class="tp-files">${files.map(([name], n) =>
        `<button type="button" class="tp-file" data-hv="${n}" aria-label="${s} 预览 ${name}">${name}</button>`).join("")}</div>${tail}`;
    };
    const inside = (i, k) => {
      const s = side(i), kind = pick.value;
      if (kind === "label") return tools[k][1];
      if (kind === "card") return `<div class="tp-who"><span class="tp-pic" aria-hidden="true">${people[k][0][0]}</span><span><b>${people[k][0]}</b><small>${people[k][1]}</small></span></div>
        <div class="tp-acts"><button type="button" class="tp-btn" aria-label="${s} 关注${people[k][0]}">关注</button><button type="button" class="tp-btn" data-tone="main" aria-label="${s} 给${people[k][0]}发消息">发消息</button></div>`;
      return `<b>${files[k][0]}</b><small>${files[k][1]}</small><div class="tp-sheet" aria-hidden="true">${"<i></i>".repeat(7)}</div>`;
    };
    function engine(i) {
      let shown = -1, opening = 0, closing = 0, poll = 0, warm = 0, pressed = -1, trail = [], fading = null;
      const over = () => panel(i).querySelector(".tp-over"), stop = () => [opening, closing, poll].forEach(after.cancel);
      const say = (text) => i && (readings[1].textContent = text);
      function show(k) {
        stop();
        if (shown === k) return;
        const el = over(), kind = pick.value, [, , ms, , from] = kinds[kind], fresh = shown < 0 || !i;
        fading?.cancel();
        el.hidden = false;
        el.innerHTML = `<div>${inside(i, k)}</div>`;
        if (fresh) el.style.transition = "none";
        if (kind !== "preview") {
          const at = panel(i).querySelector(`[data-hv="${k}"]`).getBoundingClientRect(), box = panel(i).getBoundingClientRect();
          const x = Math.max(6, Math.min(box.width - el.offsetWidth - 6, at.left - box.left + at.width / 2 - el.offsetWidth / 2));
          el.style.translate = `${x.toFixed(1)}px ${(at.bottom - box.top + (kind === "label" ? 6 : 8)).toFixed(1)}px`;
        }
        // A opens afresh every time; B moves an open overlay to its new trigger and cross-fades the content.
        if (fresh) {
          void el.offsetWidth;
          el.style.transition = "";
          anim(el, [{ opacity: 0, transform: i ? from : "none" }, { opacity: 1, transform: "none" }], { duration: i ? ms : 150, easing: "ease-out" });
        } else if (kind !== "label") anim(el.firstElementChild, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: "ease-out" });
        panel(i).querySelectorAll("[data-hv]").forEach((node, n) => {
          node.classList.toggle("tp-at", n === k);
          if (kind === "label") n === k ? node.setAttribute("aria-describedby", el.id) : node.removeAttribute("aria-describedby");
        });
        say(shown < 0 ? "停够了，打开" : "原地换内容，不关不开");
        shown = k;
      }
      function hide() {
        stop();
        if (shown < 0) return;
        const el = over();
        shown = -1;
        panel(i).querySelector(".tp-at")?.classList.remove("tp-at");
        if (!i) return (el.hidden = true);
        fading = anim(el, [{ opacity: 1 }, { opacity: 0 }], { duration: kinds[pick.value][3], easing: "ease-in", fill: "forwards" });
        fading.onfinish = () => (el.hidden = true);
        say("已关闭");
      }
      const speed = () => {
        const now = performance.now();
        trail = trail.filter((dot) => now - dot[2] <= 90);
        return trail.length < 2 ? 0 : Math.hypot(trail.at(-1)[0] - trail[0][0], trail.at(-1)[1] - trail[0][1]) / Math.max(1, now - trail[0][2]);
      };
      const api = {
        at: -1, onOver: false, inGroup: false,
        move: (x, y) => trail.push([x, y, performance.now()]),
        enter(k, focus) {
          api.at = k;
          stop();
          const kind = pick.value, wait = Number(delay.input.value);
          if (!i) return show(k); // A: at once, every time
          if (kind === "label") {
            if (pressed === k) return;
            if (focus || shown >= 0 || performance.now() < warm) return show(k);
          } else if (shown >= 0) {
            if (shown === k) return;
            // Swap only once the pointer has been slow on this trigger for 60 ms; rows crossed fast are passed over.
            let slow = 0;
            const check = () => {
              slow = speed() < 0.1 ? slow + 30 : 0;
              if (slow >= 60) return show(k);
              poll = after(30, check);
            };
            say("划过不算，停稳才换");
            return (poll = after(30, check));
          }
          say(`等待 ${wait} 毫秒…`);
          opening = after(wait, () => show(k));
        },
        leave() {
          api.at = pressed = -1;
          after.cancel(opening);
          after.cancel(poll);
          const kind = pick.value;
          if (!i) return hide(); // A: gone the moment the pointer leaves the trigger
          if (kind !== "label" && shown >= 0 && !api.onOver) {
            say(`离开，宽限 ${kinds[kind][1]} 毫秒`);
            closing = after(kinds[kind][1], hide);
          } else if (shown < 0) say("没停够，什么也不开");
        },
        // Leaving the toolbar hides the label at once; for 400 ms the next one still shows at once.
        group(isIn) {
          api.inGroup = isIn;
          if (isIn || !i || pick.value !== "label") return;
          if (shown >= 0) warm = performance.now() + wait("label").cooldownMs;
          hide();
        },
        overlay(isIn) {
          api.onOver = isIn;
          if (!i || pick.value === "label") return;
          after.cancel(closing);
          if (isIn && shown >= 0) say("指针在浮层上，保持打开");
          if (!isIn && api.at < 0 && shown >= 0) closing = after(kinds[pick.value][1], hide);
        },
        press(k) {
          if (pick.value !== "label") return show(k);
          pressed = k;
          hide();
        },
        hide,
        reset() {
          stop();
          shown = api.at = pressed = -1;
          api.onOver = api.inGroup = false;
          warm = 0;
          trail = [];
        },
      };
      return api;
    }
    const engines = stages.map((stage, i) => engine(i));
    let frame = 0, began = 0;
    function place(i, name) {
      const box = panel(i).getBoundingClientRect();
      if (name === "out") return [box.width * 0.5, box.height - 12];
      const at = panel(i).querySelector(`[data-hv="${name === "o" ? 0 : name.slice(1)}"]`).getBoundingClientRect(), x = at.left - box.left + at.width / 2, y = at.top - box.top + at.height / 2;
      if (name !== "o") return [x, y];
      return pick.value === "card" ? [x + 26, y + 78] : [box.width * 0.74, box.height * 0.8];
    }
    // The scripted pointer feeds the same enter / leave / move calls a real pointer does.
    function feed(i, x, y) {
      const g = engines[i], hit = (node, pad = 0) => {
        if (!node || node.hidden) return false;
        const r = node.getBoundingClientRect();
        return x >= r.left && x <= r.right && y >= r.top - pad && y <= r.bottom;
      };
      g.move(x, y);
      const on = [...panel(i).querySelectorAll("[data-hv]")].findIndex((node) => hit(node));
      const over = hit(panel(i).querySelector(".tp-over"), 8), group = hit(panel(i).querySelector(".tp-tools"));
      if (over !== g.onOver) g.overlay(over);
      if (on !== g.at) {
        if (g.at >= 0) g.leave();
        if (on >= 0) g.enter(on);
      }
      if (group !== g.inGroup) g.group(group);
    }
    function halt() {
      cancelAnimationFrame(frame);
      frame = 0;
      stages.forEach((stage) => stage.querySelector(".tp-cursor")?.classList.remove("tp-live"));
    }
    function walk(now) {
      const route = routes[pick.value], t = now - began, n = route.findIndex(([at]) => at > t);
      if (n < 0) {
        engines.forEach((g) => (g.at >= 0 && g.leave(), g.group(false)));
        return halt();
      }
      const [t0, from] = route[Math.max(0, n - 1)], [t1, to] = route[n], p = Math.max(0, (t - t0) / (t1 - t0 || 1)), e = p * p * (3 - 2 * p);
      stages.forEach((stage, i) => {
        const a = place(i, from), b = place(i, to), x = a[0] + (b[0] - a[0]) * e, y = a[1] + (b[1] - a[1]) * e, box = panel(i).getBoundingClientRect();
        const cursor = stage.querySelector(".tp-cursor");
        cursor.classList.add("tp-live");
        cursor.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
        feed(i, x + box.left, y + box.top);
      });
      frame = requestAnimationFrame(walk);
    }
    function run(fresh) {
      halt();
      after.clear();
      const kind = pick.value;
      if (fresh) delay.input.value = kinds[kind][0];
      delay.output.textContent = delay.input.value + " 毫秒";
      stages.forEach((stage, i) => {
        panel(i).innerHTML = scene(i);
        engines[i].reset();
      });
      readings[0].textContent = "一碰就开，一离就关";
      readings[1].textContent = { label: "停满才开，相邻的立即换", card: "停满才开，离开有宽限", preview: "停满才开，划过的行不算" }[kind];
      live.textContent = "种类：" + pick.selectedOptions[0].textContent;
      if (still()) return;
      began = performance.now();
      frame = requestAnimationFrame(walk);
    }
    stages.forEach((stage, i) => {
      const g = engines[i], hv = (node) => node?.closest?.("[data-hv]"), mouse = (event) => event.pointerType !== "touch";
      stage.innerHTML = '<div class="ab-app tp-hv"></div>';
      // A real pointer takes over from the scripted one.
      on(stage, "pointerenter", (event) => mouse(event) && frame && (halt(), engines.forEach((each) => (each.hide(), each.reset()))));
      on(stage, "pointermove", (event) => g.move(event.clientX, event.clientY));
      on(stage, "pointerover", (event) => {
        if (!mouse(event)) return;
        const node = hv(event.target);
        if (event.target.closest(".tp-over")) g.overlay(true);
        if (node && !node.contains(event.relatedTarget)) g.enter(Number(node.dataset.hv));
        if (event.target.closest(".tp-tools")) g.group(true);
      });
      on(stage, "pointerout", (event) => {
        if (!mouse(event)) return;
        const node = hv(event.target), to = event.relatedTarget;
        if (event.target.closest(".tp-over") && !to?.closest?.(".tp-over")) g.overlay(false);
        if (node && !node.contains(to)) g.leave();
        if (event.target.closest(".tp-tools") && !to?.closest?.(".tp-tools")) g.group(false);
      });
      // Keyboard and touch reach what hover reaches: focus shows a label at once, Enter or a tap opens a card or preview.
      on(stage, "focusin", (event) => hv(event.target) && event.target.matches(":focus-visible") && g.enter(Number(hv(event.target).dataset.hv), true));
      on(stage, "focusout", (event) => hv(event.target) && !event.relatedTarget?.closest?.(".tp-over") && g.at >= 0 && (g.leave(), g.group(false)));
      on(stage, "click", (event) => {
        if (hv(event.target)) g.press(Number(hv(event.target).dataset.hv));
        else if (!event.target.closest(".tp-over")) g.hide();
        else if (event.target.closest("button")) live.textContent = side(i) + "：" + event.target.closest("button").textContent;
      });
    });
    on(document, "keydown", (event) => event.key === "Escape" && engines.forEach((g) => g.hide()));
    on(trigger, "click", () => {
      advance(pick);
      run(true);
    });
    on(pick, "change", () => run(true));
    on(delay.input, "input", () => (delay.output.textContent = delay.input.value + " 毫秒"));
    on(delay.input, "change", () => run(false));
    run(true);
    return () => {
      halt();
      after.clear();
    };
  }

  add(["overlays","浮层选型","components","按场景做浮层选型，不再一律弹窗","帮我做一遍浮层选型：删除、移除成员、编辑和归档各该用哪种浮层。","四种操作都弹同一个居中确认框，按钮只写“确定”。","可撤销的直接做并给撤销，单项删除用气泡确认，影响他人用对话框，长表单用抽屉。","打开浮层","浮层 弹窗 气泡确认 抽屉 对话框 popconfirm drawer dialog overlays which overlay kubai 009","浮层的种类要跟着后果走。能撤销的操作不用确认，直接执行并留 5 秒撤销；只动自己一项、不可撤销的，在按钮旁边弹气泡确认，路径最短；影响到别人的，用对话框写清谁受影响、什么不能撤销，按钮写动作名而不是“确定”；长表单用抽屉，左边的页面还看得见，改动直接写过去。这个小演示没有做文字提示、跟随指针的提示和整页这三种，也没有做未保存时关闭前的询问。"], overlays);
  add(["message-bubbles","消息气泡","components","给聊天的消息气泡加上材质和跟材质走的动效","给 AI 对话的消息气泡换一种材质，发送、长回复和删除中间一条都要有对应的动效。","新消息直接出现，整列往上跳一下；回复整块替换“正在输入”；删除就是消失。","每条气泡各自用弹簧跟到新位置；发送按材质入场，回复从点阵的角上展开、逐词出现，删除后上面的落下来弹一下。","发送下一条","消息气泡 聊天 气泡 材质 弹簧 发送 删除 message bubbles chat spring kubai 012","整列消息按从下往上排，每条用 translateY 定位，位置一变就各自用弹簧从当前位置跟过去（纯色 0.42 秒、阻尼 0.86），所以谁都不用单独做动画，也不会互相压住。回复先是一个 24 像素的点阵，气泡从它的角上展开到最终大小，文字事先按最终宽度排好，只裁切不重排，词与词相隔 14 到 22 毫秒出现。删掉中间一条后，上面的从最近的开始依次落下，落地时保留 20% 到 45% 的速度弹一下。尺寸是原文的 0.46 倍；六种材质做了纯色、Aqua、拟物、渐变四种，卷云（要渲染天空）和像素（画布点阵）没有做，输入框和菜单也没有换材质。"], bubbles);
  add(["toast-or-notification","提示与通知","toast","分清 toast 与通知各管什么事","帮我判断这些消息该用 toast 还是通知，并按各自的样子做出来。","不管谁触发的，都是底部一条“操作成功”，3 秒后消失，找不回来。","自己刚做的事用顶部 toast，可撤销、可就地变结果；别人发来的进通知堆叠，留到处理为止。","触发事件","toast 通知 提示 撤销 堆叠 notification snackbar undo 铃铛 kubai 016","先问是谁引起的：自己刚做的操作用 toast，40 高、一次一条，500 毫秒落下、220 毫秒离开；归档这类能撤销的直接执行，留 5 秒撤销并显示剩余时间，指针停在上面时计时暂停；上传从进度就地变成结果。别人或系统发来的是通知，叠在右上角，后面的露出 12 像素、缩到 95% 和 90%，悬停展开成列表，留到处理或关闭为止，铃铛上有计数。这个小演示没有做铃铛后面的通知列表、页面标题计数和滑动关闭。"], toastOrNotification);
  add(["loading-states","加载状态","polish","按等待的长短选对加载状态","帮我梳理加载状态：列表用骨架屏，按钮转自己的图标，能撤回的操作先显示结果。","空白里转一个圈，数据回来整块跳出；点按钮整页蒙灰；打勾要等服务器。","300 毫秒内什么都不显示，之后出和真实行一样大的骨架；按钮只转自己的图标；打勾立刻生效，失败再放回。","换一种等待","加载状态 骨架屏 转圈 乐观更新 进度 skeleton spinner loading states optimistic kubai 017","不到 300 毫秒的等待不显示任何加载，否则只是闪一下；超过之后才出现骨架，并且至少留 500 毫秒。骨架的行高、圆点和线条跟真实内容一样大，一道光带每 1.2 秒扫过整张列表，数据到了按 40 毫秒间隔逐行淡入，版面不动。同步这种动作让按钮自己的图标转整圈，文字和宽度不变，结果用一条 3 秒的提示说；打勾这类几乎总成功的操作先显示结果，失败时放回原状、在这一行写明原因并给重试。这个小演示没有做可计数的进度通知和 AI 回答逐字写出这两种。"], loadingStates);
  add(["choice-controls","选择控件","forms","给每个设置选对选择控件","帮我检查这些选择控件：该用开关还是复选框，下拉框还是菜单。","自动保存的设置用单选和复选框，表单里却放开关；三个选项藏在下拉框里；动作装进了下拉框。","立即生效的用开关，提交才生效的用复选框；三个短选项摊开成分段控件；动作放进菜单，按钮名字不变。","换一个场景","选择控件 开关 复选框 单选 分段控件 下拉框 菜单 switch checkbox segmented select choice controls kubai 020","开关和复选框只差一件事：什么时候生效。拨一下就生效的设置用开关，表单里要等提交的用复选框，放反了人会以为已经保存。2 到 5 个短选项用分段控件，一次点选、全部可见；人名这种会变长变多的仍然用下拉框。下拉框装的是取值，选完显示新值；动作放进菜单，按钮保持“更多”，结果在别处显示。这个小演示没有做带说明的单选列表、多选和可搜索的长列表。"], choiceControls);
  add(["empty-states","空状态","polish","给每种空状态配上该说的话和下一步","把这些页面的空状态补全：首次使用、搜索无结果、全部完成、加载失败和没有权限。","五种情况都是一句“暂无数据”，失败时把服务器的原话显示出来。","每种空各有图、标题、一句说明和最多两个按钮：首次使用给主操作，无结果保留搜索词，失败给重试。","下一步","空状态 缺省页 暂无数据 无结果 加载失败 无权限 empty states no results kubai 022","空有五种，要说的话各不相同。首次使用画出这个页面填满后的线框图，只给一个主操作；搜索无结果时搜索词留在原处，标题点名搜的是什么，按钮是次要样式的“清除搜索”；全部完成没有按钮也没有强调色；加载失败先显示骨架，失败后在同一位置换成说明和重试，不把 500 这类原话给用户；没有权限说明归谁管，申请后按钮原地变成“已发送申请”。出现用 300 毫秒淡入加 6 像素上移，内容到来时 180 毫秒淡出。这个小演示只做了整页尺寸，卡片、行内和菜单三种尺寸没有做。"], emptyStates);
  add(["hover-timing","悬停延时","polish","按浮层大小设定悬停延时和离开宽限","帮我调悬停延时：按钮标签、人物卡片和文件预览各等多久才打开，离开后留多久。","指针一碰就打开，一离开就关闭：扫过工具栏一路闪，卡片里的按钮够不着，划过的行把预览换掉。","停留够久才打开，浮层越大等得越久；已打开时相邻的立即原地更换；离开有宽限，快速划过不算。","演示指针","悬停延时 悬停预览 提示 悬浮卡片 hover intent tooltip hover card delay hover timing kubai 025","浮层越大、盖住的越多，打开前等得越久，离开后留得越久：标签 500 毫秒，卡片 700 毫秒加 300 毫秒宽限，预览 900 毫秒加 400 毫秒宽限。指针每进入一个新触发点就重新计时，所以扫过一排按钮什么都不会打开；一旦打开了一个标签，移到相邻的立即显示并原地移动，离开工具栏 400 毫秒内仍然免等。卡片和触发点之间的空隙算作卡片的一部分，所以够得着里面的按钮；已打开时，只有指针在另一个触发点上慢于每毫秒 0.1 像素并持续 60 毫秒才换内容，斜着划过的行不算。这个小演示没有做安全三角区，触屏上的长按显示标签也没有做。"], hoverTiming);
})();
