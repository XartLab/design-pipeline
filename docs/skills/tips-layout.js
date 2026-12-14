// Vibe Design Tips comparisons: layout.
(() => {
  "use strict";
  const { add, slider, choice, side, still } = GuideTips;
  const { requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, performance } = GuideTips.clock;
  const fill = (stage, markup) => { stage.innerHTML = markup; return stage.firstElementChild; };
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const px = (n) => Math.round(n * 10) / 10 + " px";
  const smooth = () => (still() ? "auto" : "smooth");

  // 007. Rules 1-10 in three groups: wrap (1 balance, 2 pretty, 9 keep-all with <wbr> break points),
  // fit (3 tabular-nums, 4 nowrap, 5 min-width:0 + ellipsis + tooltip only when cut), zh (6 justify on a
  // whole-character measure, 7 text-autospace, 8 text-spacing-trim, 10 no line-break:anywhere).
  function typeSwitches({ stages, readings, trigger, live, on, later, cancelTasks }) {
    const count = { wrap: 3, fit: 3, zh: 4 }, widths = [314, 252, 206];
    const cards = stages.map((stage, i) => fill(stage, `<article class="tl-type" data-on="${i ? "wrap fit zh" : ""}">
      <h4>Vibe Coding<wbr>时代的<wbr>排版：<wbr>十个<wbr>CSS<wbr>开关<wbr>修好<wbr>中英文<wbr>混排</h4>
      <p>「设计工程」不是新词。2026年起，团队把Design Tokens和12项排版规则放进同一条CI流程（每次提交都检查）。</p>
      <div class="tl-type-file"><span>发布说明-2026-Q4-设计系统与排版规范.pdf</span><button type="button" aria-label="${side(i)} 下载 PDF">下载 PDF</button></div>
      <div class="tl-type-stat">阅读 <b>1,118</b> 次 · 用时 <b>01:11</b><i>更新中</i></div></article>`));
    const width = slider(live, "栏宽", 190, 314, 2, 314);
    const pick = choice(live, "B 的开关", [["wrap fit zh", "全部 10 项"], ["wrap", "只开换行 1·2·9"], ["fit", "只开数字与截断 3·4·5"], ["zh", "只开中文 6·7·8·10"], ["", "全部关闭"]]);
    let step = 0;
    function render() {
      cards[1].dataset.on = pick.value;
      width.output.textContent = width.input.value + " px";
      cards.forEach((card) => {
        card.style.setProperty("--tl-w", width.input.value + "px");
        const name = card.querySelector(".tl-type-file span");
        if (name.scrollWidth > name.clientWidth) name.title = name.textContent;
        else name.removeAttribute("title");
      });
      readings[0].textContent = "浏览器默认";
      readings[1].textContent = "已开 " + pick.value.split(" ").reduce((sum, key) => sum + (count[key] || 0), 0) + " / 10 项";
    }
    // The numbers change for two seconds; the reading is how far the text after them really moved.
    function run() {
      cancelTasks();
      const seen = cards.map(() => []);
      for (let n = 0; n <= 18; n++) later(n * 110, () => cards.forEach((card, i) => {
        const [reads, time] = card.querySelectorAll("b"), seconds = 71 + n * 7;
        reads.textContent = (1118 + Math.round(n * 388.7)).toLocaleString("en-US");
        time.textContent = String(Math.floor(seconds / 60)).padStart(2, "0") + ":" + String(seconds % 60).padStart(2, "0");
        seen[i].push(card.querySelector("i").getBoundingClientRect().left - card.getBoundingClientRect().left);
        readings[i].textContent = "数字后的文字晃动 " + px(Math.max(...seen[i]) - Math.min(...seen[i]));
      }));
      later(2100, () => (live.textContent = "数字停了"));
    }
    on(width.input, "input", render);
    on(pick, "change", render);
    on(trigger, "click", () => { width.input.value = widths[++step % widths.length]; render(); run(); });
    const observer = new ResizeObserver(() => cards.forEach((card) => {
      const name = card.querySelector(".tl-type-file span");
      name.title = name.scrollWidth > name.clientWidth ? name.textContent : "";
    }));
    cards.forEach((card) => observer.observe(card));
    render();
    return () => observer.disconnect();
  }

  // 008. Three layers: the page scrolls; the page list and outline are sticky; the header floats only after the
  // hero's bottom edge passes the top (320 ms in, 120 ms out). List fades 40/56 px and arrows scroll 60% (drawn at
  // half scale); the outline marks the last heading above a line 20% down; narrow widths get a bottom bar and sheet.
  function wikiLayout({ stages, readings, trigger, live, on }) {
    const pages = ["快速上手", "账户与团队", "权限与角色", "单点登录", "预算与提醒", "报表", "自动分类", "对账规则", "导入账单", "导出数据", "API 密钥", "Webhook", "账单与发票", "数据安全", "更新日志"];
    const sections = [["开始之前", "准备好近三个月的银行流水，CSV 或 OFX 都可以。一次最多上传 20 个文件。"], ["上传流水", "把文件拖进导入页。系统会先读表头，再让你确认日期、金额和对方户名三列。"], ["核对字段", "金额为负数的行按支出入账。日期格式不一致时，以文件第一行的格式为准。"], ["处理重复", "同一天、同金额、同对方的两笔会被标成疑似重复，由你决定合并还是都保留。"], ["导入之后", "导入完成后可以在 30 天内整批撤销。撤销不会影响你手工补记的账。"]];
    const current = 8;
    const views = stages.map((stage, i) => {
      const root = fill(stage, `<div class="tl-wiki tl-wiki-${i ? "b" : "a"}">
        <div class="tl-wiki-page" tabindex="0" role="region" aria-label="${side(i)} 文档页，可滚动">
          <header class="tl-wiki-top"><b>云账本文档</b><span>v4.2</span></header>
          <div class="tl-wiki-hero"><strong>导入账单</strong><small>把银行流水和发票接进来</small></div>
          <div class="tl-wiki-cols">
            <nav class="tl-wiki-list" aria-label="${side(i)} 页面列表"><div class="tl-wiki-links">${pages.map((name, n) => `<button type="button"${n === current ? ' aria-current="page"' : ""}>${name}</button>`).join("")}</div>
              ${i ? '<button type="button" class="tl-wiki-arrow" data-dir="-1" tabindex="-1" aria-hidden="true">↑</button><button type="button" class="tl-wiki-arrow" data-dir="1" tabindex="-1" aria-hidden="true">↓</button>' : ""}</nav>
            <article>${sections.map(([name, text]) => `<h5>${name}</h5><p>${text}</p>`).join("")}
              ${i ? `<div class="tl-wiki-help"><b>还没解决？</b><span><button type="button">提交工单</button><button type="button">社区提问</button></span></div>
              <div class="tl-wiki-next"><button type="button" aria-label="上一篇：${pages[current - 1]}"><small>上一篇</small>${pages[current - 1]}</button><button type="button" aria-label="下一篇：${pages[current + 1]}"><small>下一篇</small>${pages[current + 1]}</button></div>` : ""}</article>
            <nav class="tl-wiki-toc" aria-label="${side(i)} 本页提纲">${sections.map(([name], n) => `<button type="button" data-n="${n}">${name}</button>`).join("")}</nav>
          </div>
          <footer>云账本 · 文档更新于 2026-12-08</footer>
        </div>
        ${i ? `<div class="tl-wiki-float"><b>云账本文档</b><span>v4.2</span></div>
        <div class="tl-wiki-foot"><button type="button" data-sheet="list" aria-label="打开页面列表">页面</button><button type="button" data-sheet="toc" aria-label="打开本页提纲"></button></div>
        <div class="tl-wiki-sheet" role="dialog" aria-label="列表" hidden></div>` : ""}</div>`);
      const get = (name) => root.querySelector(".tl-wiki-" + name);
      return { root, page: get("page"), heads: [...root.querySelectorAll("h5")], list: get("list"), links: get("links"), float: get("float"), sheet: get("sheet"), foot: get("foot") };
    });
    const [plain, wiki] = views;
    const width = slider(live, "页宽", 150, 314, 2, 314);
    let tick = 0, reading = 0, step = 0, opener = null;
    const jump = (view, n) => view.page.scrollTo({ top: view.heads[n].offsetTop - 42, behavior: smooth() });
    function sync() {
      tick = 0;
      const box = wiki.page.getBoundingClientRect(), line = box.top + wiki.page.clientHeight * 0.2;
      wiki.float.toggleAttribute("data-show", wiki.root.querySelector(".tl-wiki-hero").getBoundingClientRect().bottom <= box.top);
      reading = wiki.heads.reduce((last, head, n) => (head.getBoundingClientRect().top <= line ? n : last), 0);
      wiki.root.querySelectorAll(".tl-wiki-toc button").forEach((link, n) => (n === reading ? link.setAttribute("aria-current", "location") : link.removeAttribute("aria-current")));
      wiki.foot.lastElementChild.textContent = sections[reading][0];
      wiki.list.toggleAttribute("data-more-above", wiki.links.scrollTop > 1);
      wiki.list.toggleAttribute("data-more-below", wiki.links.scrollTop + wiki.links.clientHeight < wiki.links.scrollHeight - 1);
      readings[0].textContent = plain.page.scrollTop > 60 ? "列表和提纲已滚走" : "页眉压在开头";
      readings[1].textContent = "正在读：" + sections[reading][0];
    }
    const queue = () => { tick ||= requestAnimationFrame(sync); };
    function closeSheet() {
      if (wiki.sheet.hidden) return;
      wiki.sheet.hidden = true;
      wiki.sheet.removeAttribute("data-open");
      opener?.focus({ preventScroll: true });
    }
    function openSheet(kind, from) {
      opener = from;
      const names = kind === "list" ? pages : sections.map(([name]) => name), at = kind === "list" ? current : reading;
      wiki.sheet.innerHTML = `<div><b>${kind === "list" ? "页面" : "本页提纲"}</b><button type="button" data-close aria-label="关闭">×</button></div>` +
        names.map((name, n) => `<button type="button" data-kind="${kind}" data-n="${n}"${n === at ? ' aria-current="true"' : ""}>${name}</button>`).join("");
      wiki.sheet.hidden = false;
      void wiki.sheet.offsetWidth;
      wiki.sheet.setAttribute("data-open", "");
      const mark = wiki.sheet.querySelector("[aria-current]");
      wiki.sheet.scrollTop = mark.offsetTop - (wiki.sheet.clientHeight - mark.offsetHeight) / 2;
      mark.focus({ preventScroll: true });
    }
    views.forEach((view) => on(view.root, "click", (event) => {
      const hit = event.target.closest("button");
      if (view === wiki && !event.target.closest(".tl-wiki-sheet, [data-sheet]")) closeSheet();
      if (!hit) return;
      if (hit.dataset.sheet) return wiki.sheet.hidden ? openSheet(hit.dataset.sheet, hit) : closeSheet();
      if (hit.classList.contains("tl-wiki-arrow")) return wiki.links.scrollBy({ top: Number(hit.dataset.dir) * wiki.links.clientHeight * 0.6, behavior: smooth() });
      if (hit.closest(".tl-wiki-sheet")) {
        closeSheet();
        if (hit.dataset.kind === "toc") jump(wiki, Number(hit.dataset.n));
      } else if (hit.closest(".tl-wiki-toc")) jump(view, Number(hit.dataset.n));
    }));
    on(wiki.root, "keydown", (event) => { if (event.key === "Escape") closeSheet(); });
    on(wiki.page, "scroll", queue);
    on(plain.page, "scroll", queue);
    on(wiki.links, "scroll", queue);
    function resize() {
      width.output.textContent = width.input.value + " px";
      views.forEach((view) => view.root.style.setProperty("--tl-w", width.input.value + "px"));
      queue();
    }
    on(width.input, "input", resize);
    // The four states the tip asks to check: top, middle, end (and the narrow width, on the slider).
    on(trigger, "click", () => {
      step = (step + 1) % 3;
      closeSheet();
      views.forEach((view) => view.page.scrollTo({ top: [0, view.heads[2].offsetTop - 42, view.page.scrollHeight][step], behavior: smooth() }));
      live.textContent = ["回到顶部", "滚到中段", "滚到结尾"][step];
    });
    const observer = new ResizeObserver(queue);
    observer.observe(wiki.root);
    resize();
    const mark = wiki.links.querySelector("[aria-current]");
    wiki.links.scrollTop = mark.offsetTop - (wiki.links.clientHeight - mark.offsetHeight) / 2;
    sync();
    return () => { cancelAnimationFrame(tick); observer.disconnect(); };
  }

  // 023. Section 2: no tap highlight, hover only under (hover: hover), :active kept. Section 3: a capsule bar at the
  // foot (12 px inset, 56 px tall, 4 px padding; 21/62 as an app), a block that slides in 320 ms, and a fold after
  // 8 px down / open after 8 px up or within 48 px of the top, 280 ms, held 320 ms, onto a 40 px (44) capsule.
  function mobileWeb({ stages, readings, trigger, live, on, later, extra }) {
    const lessons = ["栅格与留白", "字号阶梯", "颜色角色", "圆角与阴影", "动效曲线"];
    const tabs = [["今日", "M3 7.2 8 3l5 4.2V13H3z", "M3 7.2 8 3l5 4.2V13H3zM6.6 13V9.6h2.8V13"], ["课程", "M3 3.5h10v9H3z", "M3 3.5h10v9H3zM8 3.5v9M5 6.2h1.4M9.8 6.2h1.4"], ["笔记", "M4 2.5h8v11H4z", "M4 2.5h8v11H4zM6 5.5h4M6 8h4M6 10.5h2.4"], ["我的", "M3.2 13.2a4.8 4.8 0 0 1 9.6 0z", "M3.2 13.2a4.8 4.8 0 0 1 9.6 0zM8 7.2a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6z"]];
    const phones = stages.map((stage, i) => fill(stage, `<div class="tl-phone tl-phone-${i ? "b" : "a"}">
      <div class="tl-phone-page" tabindex="0" role="region" aria-label="${side(i)} 手机页面，可滚动">
        <div class="tl-phone-top"></div><h5></h5>
        ${["认识 4 px 网格", "组内与组间", "等宽内边距", "对齐到基线", "留白是内容", "卡片的密度", "练习：重排一页", "小结与自测"].map((name, n) => `<div class="tl-phone-row"><i>${n + 1}</i><span><b>${name}</b><small>${6 + ((n * 5) % 9)} 分钟</small></span></div>`).join("")}
        <div class="tl-phone-pager"></div>
      </div>${i ? '<nav class="tl-foot"></nav>' : ""}</div>`));
    const [plain, phone] = phones, nav = phone.querySelector(".tl-foot"), pages = phones.map((node) => node.firstElementChild);
    const bar = choice(live, "底栏", [["tabs", "标签栏"], ["pager", "上一篇 / 下一篇"]]);
    const app = extra("主屏幕模式");
    app.setAttribute("aria-pressed", "false");
    let tab = 0, lesson = 2, folded = false, want = false, hold = 0, waiting = false, last = 0, travel = 0, step = 0;
    const around = (n) => lessons[(n + lessons.length) % lessons.length];
    function paint() {
      const pager = bar.value === "pager";
      phones.forEach((node, i) => {
        node.querySelector("h5").textContent = pager ? around(lesson) : tabs[tab][0];
        if (i) return;
        node.querySelector(".tl-phone-top").innerHTML = pager ? "" : tabs.map(([name], n) => `<button type="button" data-tab="${n}" aria-label="A ${name}"${n === tab ? ' aria-current="page"' : ""}>${name}</button>`).join("");
        node.querySelector(".tl-phone-pager").innerHTML = pager ? '<button type="button" data-move="-1" aria-label="A 上一篇">‹ 上一篇</button><button type="button" data-move="1" aria-label="A 下一篇">下一篇 ›</button>' : "";
      });
      nav.dataset.bar = bar.value;
      nav.setAttribute("aria-label", pager ? "B 上一篇和下一篇" : "B 底部标签栏");
      nav.style.setProperty("--n", tabs.length);
      nav.style.setProperty("--at", tab);
      nav.innerHTML = pager
        ? `<button type="button" data-move="-1" aria-label="上一篇：${around(lesson - 1)}"><i class="tl-foot-arrow">‹</i><span>${around(lesson - 1)}</span></button><button type="button" data-move="1" aria-label="下一篇：${around(lesson + 1)}"><span>${around(lesson + 1)}</span><i class="tl-foot-arrow">›</i></button>`
        : '<i class="tl-foot-block"></i>' + tabs.map(([name, tone, line], n) => `<button type="button" data-tab="${n}" aria-label="B ${name}"${n === tab ? ' aria-current="page"' : ""}><svg viewBox="0 0 16 16" aria-hidden="true"><path class="tl-tone" d="${tone}"/><path d="${line}"/></svg><span>${name}</span></button>`).join("");
      fold(folded);
    }
    // Folded, the plate closes in from both sides and what stays moves to the middle by transforms.
    function fold(state) {
      folded = state;
      nav.toggleAttribute("data-folded", state);
      const tall = phone.hasAttribute("data-app") ? 44 : 40;
      let wide = nav.offsetWidth, high = nav.offsetHeight;
      nav.querySelectorAll("button, button > *").forEach((node) => (node.style.transform = ""));
      if (state && bar.value === "tabs") {
        const key = nav.querySelector("[aria-current]"), icon = key.querySelector("svg"), label = key.querySelector("span");
        const size = icon.getBoundingClientRect().width, text = label.offsetWidth, row = size + 6 + text * 1.1;
        key.style.transform = `translateX(${nav.offsetWidth / 2 - key.offsetLeft - key.offsetWidth / 2}px)`;
        icon.style.transform = `translate(${(size - row) / 2}px,${(2 + label.offsetHeight) / 2}px)`;
        label.style.transform = `translate(${size + 6 + text * 0.55 - row / 2}px,${-(size + 2) / 2}px) scale(1.1)`;
        wide = row + 28;
      } else if (state) {
        nav.querySelectorAll(".tl-foot-arrow").forEach((arrow, n) => {
          const centre = arrow.parentElement.offsetLeft + arrow.offsetLeft + arrow.offsetWidth / 2;
          arrow.style.transform = `translateX(${nav.offsetWidth / 2 + (n ? 14 : -14) - centre}px)`;
        });
        wide = 80;
      }
      if (state) high = tall;
      nav.style.setProperty("--px", (nav.offsetWidth - wide) / 2 + "px");
      nav.style.setProperty("--py", (nav.offsetHeight - high) / 2 + "px");
      readings[0].textContent = bar.value === "tabs" ? "标签在顶部，点后留着悬停" : "翻页链接在文末";
      readings[1].textContent = state ? `收成 ${tall} px 胶囊` : `底栏 ${nav.offsetHeight} px · 距边 ${parseFloat(getComputedStyle(nav).left)} px`;
    }
    function apply() {
      waiting = false;
      if (want === folded || (want && nav.querySelector(":focus-visible"))) return;
      hold = performance.now() + 320;
      fold(want);
    }
    function ask(state) {
      want = state;
      if (performance.now() >= hold) apply();
      else if (!waiting) { waiting = true; later(hold - performance.now(), apply); }
    }
    on(pages[1], "scroll", () => {
      const page = pages[1], top = page.scrollTop, move = top - last, end = page.scrollHeight - page.clientHeight;
      last = top;
      if (Math.abs(move) > page.clientHeight || top < 0 || top > end) return void (travel = 0);
      travel = Math.sign(move) === Math.sign(travel) ? travel + move : move;
      if (top <= 48 || travel <= -8) ask(false);
      else if (travel >= 8) ask(true);
    });
    // A draws what iOS Safari does: the highlight box covers the padded tap area, and :hover stays after the tap.
    function tapPlain(key) {
      plain.querySelectorAll(".tl-stuck").forEach((node) => node.classList.remove("tl-stuck"));
      if (!key) return;
      key.classList.add("tl-stuck", "tl-tapbox");
      later(280, () => key.classList.remove("tl-tapbox"));
    }
    function go(node, hit) {
      if (hit.dataset.tab) {
        const next = Number(hit.dataset.tab);
        if (node === phone && next === tab) return pages[1].scrollTo({ top: 0, behavior: smooth() });
        tab = next;
      } else lesson = (lesson + Number(hit.dataset.move) + lessons.length) % lessons.length;
      paint();
      if (node === plain) tapPlain(plain.querySelector(`[data-tab="${tab}"]`));
      if (hit.dataset.move) pages.forEach((page) => (page.scrollTop = 0));
    }
    phones.forEach((node, i) => on(node, "click", (event) => {
      const hit = event.target.closest("[data-tab], [data-move]");
      if (i && folded) return ask(false);
      if (hit) go(node, hit);
      else if (!i) tapPlain();
    }));
    on(nav, "focusin", () => { if (folded && nav.querySelector(":focus-visible")) ask(false); });
    on(bar, "change", () => { ask(false); paint(); });
    on(app, "click", () => {
      app.setAttribute("aria-pressed", String(phone.toggleAttribute("data-app")));
      fold(folded);
    });
    // Each press: a tap on the next view, then a swipe down; the next press swipes back up.
    on(trigger, "click", () => {
      step ^= 1;
      if (step) go(plain, bar.value === "tabs" ? { dataset: { tab: String((tab + 1) % tabs.length) } } : { dataset: { move: "1" } });
      later(step ? 420 : 0, () => pages.forEach((page) => page.scrollTo({ top: step ? 170 : 0, behavior: smooth() })));
      live.textContent = step ? "点了下一项，再向下滑" : "向上滑回顶部";
    });
    // Safari applies :active to a touch only when the page listens for touches.
    on(phone, "touchstart", () => {}, { passive: true });
    paint();
  }

  // 026. The room is the window less the header, the bottom bar and a margin (16 px in the tip, 8 here).
  // Menus: 8 px from the trigger, flip, shift, cap the height and scroll inside; close on page scroll.
  // Tooltips: side by room, shift along it, the arrow stays on the trigger. Dialogs: only the content scrolls.
  function overlayAvoidance({ stages, readings, trigger, live, on, later }) {
    const GAP = 8, PAD = 8, spots = [[0.5, 0.6], [0.98, 0.02], [0.98, 0.98], [0.02, 0.98], [0.02, 0.02]];
    const items = ["查看详情", "复制单号", "修改地址", "拆分订单", "标记异常", "催发货", "申请退款", "导出发票", "转交同事", "加入黑名单", "归档", "删除订单"];
    const notes = ["导出当前筛选的 128 条订单", "，含收货地址与发票抬头", "；超过 5000 条时改为邮件发送。"];
    const cities = ["上海仓", "杭州仓", "成都仓", "广州仓"];
    const wins = stages.map((stage, i) => fill(stage, `<div class="tl-win tl-win-${i ? "b" : "a"}">
      <div class="tl-win-head"><b>订单</b><span class="tl-win-slot"><button type="button" data-open="head" aria-label="${side(i)} 账户菜单">陈雨 ▾</button></span></div>
      <div class="tl-win-body" tabindex="0" role="region" aria-label="${side(i)} 订单区，可滚动"></div>
      <div class="tl-win-foot"><span>已选 2 项</span><button type="button" aria-label="${side(i)} 批量导出">批量导出</button></div>
      <div class="tl-win-layer"></div></div>`));
    const mode = choice(live, "浮层", [["menu", "菜单"], ["tip", "提示"], ["dialog", "对话框"]]);
    const amount = slider(live, "内容量", 1, 10, 1, 5);
    let step = 0, spot = spots[0], quiet = 0, drag = null, target = ["row", 9];
    const part = (win, name) => win.querySelector(".tl-win-" + name);
    const box = (win, node) => {
      const base = part(win, "layer").getBoundingClientRect(), rect = node.getBoundingClientRect();
      return { left: rect.left - base.left, top: rect.top - base.top, right: rect.right - base.left, bottom: rect.bottom - base.top, width: rect.width, height: rect.height };
    };
    const room = (win) => ({ left: PAD, right: win.clientWidth - PAD, top: part(win, "head").offsetHeight + PAD, bottom: part(win, "foot").offsetTop - PAD });
    const anchor = (win) => (mode.value === "tip" ? win.querySelector(".tl-chip") : target[0] === "head" ? win.querySelector("[data-open=head]") : win.querySelectorAll(".tl-win-row [data-open]")[target[1]]);
    // The chip's box comes from its target position, so the tooltip can travel with it instead of chasing it.
    function chipBox(win) {
      const field = box(win, part(win, "field")), chip = win.querySelector(".tl-chip");
      const left = field.left + spot[0] * (field.width - chip.offsetWidth), top = field.top + spot[1] * (field.height - chip.offsetHeight);
      return { left, top, right: left + chip.offsetWidth, bottom: top + chip.offsetHeight };
    }
    function moveChips() {
      wins.forEach((win) => {
        const field = part(win, "field"), chip = win.querySelector(".tl-chip"), slot = chip.parentElement;
        slot.style.left = spot[0] * (field.clientWidth - chip.offsetWidth) + "px";
        slot.style.top = spot[1] * (field.clientHeight - chip.offsetHeight) + "px";
      });
    }
    function close(fade, only) {
      wins.forEach((win) => (only && win !== only ? [] : win.querySelectorAll(".tl-pop:not([data-closing])")).forEach((pop) => {
        if (!fade || still()) return pop.remove();
        pop.dataset.closing = "";
        later(130, () => pop.remove());
      }));
    }
    // Both placements are the tool's own rules (GuideRules); this only applies the rect they return.
    function placeMenu(win, pop, at) {
      pop.style.maxHeight = "";
      const foot = part(win, "foot");
      // Flip, then shift, then limit the height, inside the window less the header, the bottom bar and the margin.
      const put = GuideRules.placeOverlay({ x: at.left, y: at.top, width: at.width, height: at.height }, { width: pop.offsetWidth, height: pop.offsetHeight },
        { width: win.clientWidth, height: foot.offsetTop + foot.offsetHeight }, { stickyTop: part(win, "head").offsetHeight, stickyBottom: foot.offsetHeight, gap: GAP, edge: PAD });
      if (!put.rect) return "放不下";
      pop.style.cssText = `left:${put.rect.x}px;top:${put.rect.y}px;max-height:${put.rect.height}px`;
      return (put.side === "top" ? "向上翻" : "向下") + (put.steps.shifted ? " · 平移" : "") + (put.steps.limited ? " · 限高 " + Math.round(put.rect.height) : "");
    }
    function placeTip(win, pop, at, space) {
      const wide = pop.offsetWidth, high = pop.offsetHeight, x = (at.left + at.right) / 2, y = (at.top + at.bottom) / 2;
      // One of eight placements inside the room; the last one is kept until the preferred side has 24 px to spare.
      const put = GuideRules.placeTooltip({ x: at.left - space.left, y: at.top - space.top, width: at.right - at.left, height: at.bottom - at.top }, { width: wide, height: high },
        { width: space.right - space.left, height: space.bottom - space.top }, { gap: GAP, hysteresis: 24, preferred: "top", previous: pop.dataset.place, edge: 0 });
      if (!put.rect) return "放不下";
      const left = put.rect.x + space.left, top = put.rect.y + space.top;
      pop.style.cssText = `left:${left}px;top:${top}px;--ax:${clamp(x - left, 10, wide - 10)}px;--ay:${clamp(y - top, 10, high - 10)}px`;
      pop.dataset.place = put.placement;
      pop.dataset.side = put.placement.split("-")[0];
      return put.placement.split("-").map((part) => ({ top: "上方", bottom: "下方", left: "左侧", right: "右侧" })[part]).join("") + (put.shifted ? " · 平移" : "");
    }
    function place() {
      wins.forEach((win, i) => {
        const pop = win.querySelector(".tl-pop:not([data-closing])"), kind = mode.value, space = room(win);
        if (!pop) return void (readings[i].textContent = "已关闭");
        if (kind === "dialog") {
          const text = pop.querySelector("div"), over = pop.offsetHeight - win.clientHeight;
          pop.toggleAttribute("data-above", text.scrollTop > 0);
          pop.toggleAttribute("data-below", text.scrollTop + text.clientHeight < text.scrollHeight - 1);
          readings[i].textContent = i ? (text.scrollHeight > text.clientHeight ? "标题和按钮不动，中间滚动" : "整个放得下") : over > 0 ? "超出窗口 " + px(over) : "整个放得下";
        } else if (i) {
          readings[i].textContent = kind === "menu" ? placeMenu(win, pop, box(win, anchor(win))) : placeTip(win, pop, chipBox(win), space);
        } else {
          // A is never measured for placement; this only reports how much of it the reader cannot see.
          const seen = kind === "menu" && target[0] === "head" ? { left: 0, top: 0, right: win.clientWidth, bottom: part(win, "foot").offsetTop } : box(win, part(win, "body"));
          const at = box(win, pop), cut = Math.max(seen.left - at.left, at.right - seen.right, seen.top - at.top, at.bottom - seen.bottom);
          readings[i].textContent = cut > 0.5 ? "被裁掉 " + px(cut) : "这次放得下";
        }
      });
    }
    function show() {
      close();
      const kind = mode.value, size = Number(amount.input.value);
      amount.output.textContent = kind === "menu" ? 2 + size + " 项" : kind === "tip" ? Math.ceil(size / 4) + " 句" : size + " 段";
      wins.forEach((win, i) => {
        const pop = document.createElement("div");
        if (kind === "menu") {
          pop.className = "tl-pop tl-menu";
          pop.setAttribute("role", "menu");
          pop.innerHTML = items.slice(0, 2 + size).map((name) => `<button type="button" role="menuitem">${name}</button>`).join("");
        } else if (kind === "tip") {
          pop.className = "tl-pop tl-tip";
          pop.setAttribute("role", "tooltip");
          pop.innerHTML = notes.slice(0, Math.ceil(size / 4)).join("") + "<i></i>";
        } else {
          pop.className = "tl-pop tl-dialog";
          pop.setAttribute("role", "dialog");
          pop.setAttribute("aria-label", side(i) + " 批量导出");
          pop.innerHTML = `<header>批量导出 128 条订单</header><div tabindex="0">${Array.from({ length: size }, (_, n) => `<p>${n + 1}. ${["导出文件为 CSV，编码 UTF-8，可直接用表格软件打开。", "每行包含收货地址、联系电话与发票抬头。", "已退款和已取消的订单单独放在第二张表。", "金额保留两位小数，币种跟随下单时的设置。", "超过 5000 条时改为邮件发送下载链接。"][n % 5]}</p>`).join("")}</div>
            <footer><button type="button" aria-label="${side(i)} 取消">取消</button><button type="button" aria-label="${side(i)} 导出">导出</button></footer>`;
        }
        (i || kind === "dialog" ? part(win, "layer") : anchor(win).parentElement).append(pop);
        if (kind === "dialog") on(pop.querySelector("div"), "scroll", place);
        if (i) sizes.observe(pop);
      });
      place();
    }
    function paint() {
      close();
      wins.forEach((win, i) => {
        part(win, "body").innerHTML = mode.value === "tip"
          ? `<div class="tl-win-field">拖动按钮到任意边缘<span class="tl-win-slot tl-win-drag"><button type="button" class="tl-chip" aria-label="${side(i)} 导出，可拖动，方向键移动">导出</button></span></div>`
          : Array.from({ length: 12 }, (_, n) => `<div class="tl-win-row"><span>#${20418 - n * 7} · ${cities[n % 4]}</span><span class="tl-win-slot"><button type="button" data-open="row" aria-label="${side(i)} 订单 ${20418 - n * 7} 的操作">⋯</button></span></div>`).join("");
      });
    }
    // Each press moves to the next hard place: last row, right end of the header, a row with room; the corners; longer content.
    function scene() {
      const kind = mode.value;
      if (kind === "menu") {
        target = [["row", 9], ["head"], ["row", 1]][step % 3];
        quiet = performance.now() + 250;
        wins.forEach((win) => (part(win, "body").scrollTop = target[1] === 9 ? 1e4 : 0));
      } else if (kind === "tip") {
        spot = spots[step % spots.length];
        moveChips();
        if (wins[1].querySelector(".tl-tip")) return place();
      } else amount.input.value = [6, 10, 2][step % 3];
      show();
    }
    const sizes = new ResizeObserver(place);
    wins.forEach((win, i) => {
      sizes.observe(win);
      on(win, "click", (event) => {
        const opener = event.target.closest("[data-open]");
        if (opener && mode.value === "menu") {
          target = opener.dataset.open === "head" ? ["head"] : ["row", [...win.querySelectorAll(".tl-win-row [data-open]")].indexOf(opener)];
          return show();
        }
        if (event.target.closest(".tl-menu button, .tl-dialog footer button")) { close(true); place(); }
      });
      on(win, "pointerdown", (event) => {
        const chip = event.target.closest(".tl-chip");
        if (mode.value === "menu" && !event.target.closest(".tl-pop, [data-open]")) { close(true); place(); }
        if (!chip) return;
        const rect = chip.getBoundingClientRect();
        chip.setPointerCapture(event.pointerId);
        drag = { win, chip, id: event.pointerId, x: event.clientX - rect.left, y: event.clientY - rect.top };
        wins.forEach((node) => node.setAttribute("data-drag", ""));
      });
      on(win, "pointermove", (event) => {
        if (drag?.win !== win) return;
        const field = part(win, "field").getBoundingClientRect();
        spot = [clamp((event.clientX - drag.x - field.left) / (field.width - drag.chip.offsetWidth), 0, 1), clamp((event.clientY - drag.y - field.top) / (field.height - drag.chip.offsetHeight), 0, 1)];
        moveChips();
        place();
      });
      const drop = () => {
        if (!drag) return;
        drag = null;
        wins.forEach((node) => node.removeAttribute("data-drag"));
      };
      on(win, "pointerup", drop);
      on(win, "pointercancel", drop);
      on(win, "transitionend", (event) => { if (event.target.classList.contains("tl-win-drag")) place(); });
      on(win, "keydown", (event) => {
        const move = { ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] }[event.key];
        if (event.key === "Escape") { close(true); place(); }
        if (!move || !event.target.classList.contains("tl-chip")) return;
        event.preventDefault();
        spot = [clamp(spot[0] + move[0], 0, 1), clamp(spot[1] + move[1], 0, 1)];
        moveChips();
        place();
      });
      on(part(win, "body"), "scroll", () => {
        if (mode.value !== "menu" || performance.now() < quiet) return;
        const menu = win.querySelector(".tl-menu:not([data-closing])");
        if (i && menu && !menu.matches(":hover")) close(true, win);
        place();
      });
    });
    on(trigger, "click", () => { step++; scene(); });
    on(mode, "change", () => { step = 0; paint(); scene(); });
    on(amount.input, "input", show);
    paint();
    scene();
    return () => {
      sizes.disconnect();
      if (drag?.chip.hasPointerCapture(drag.id)) drag.chip.releasePointerCapture(drag.id);
    };
  }

  // 028. 1a ratio box with a sweep and a fade-in; 1b busy holds the pressed width with a spinner, then the width
  // eases 240 ms to the new label with a cross-fade; 1d tabular-nums and min-width 3ch; 1e tabs keep their bold
  // width (hidden ::after); 1g the "new" bar floats. The reading adds up every jump of what was already on screen.
  function layoutShift({ stages, readings, trigger, live, on, later, cancelTasks }) {
    const cover = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 200" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="#aebccb"/><stop offset="1" stop-color="#e9edf0"/></linearGradient></defs><rect width="600" height="200" fill="url(#s)"/><circle cx="452" cy="62" r="26" fill="#f6f4ee"/><path d="M0 150 120 92l90 46 110-70 130 76 150-50v106H0z" fill="#6c7b89"/><path d="M0 172 150 128l130 40 140-52 180 60v24H0z" fill="#2f3a45"/></svg>');
    const copy = {
      zh: { tabs: ["动态", "作品", "关于"], off: "关注", busy: "处理中…", on: "已关注", mail: "私信", saved: ["收藏 ", " 次"], fresh: "3 条新动态", role: "产品设计师 · 杭州" },
      en: { tabs: ["Activity", "Portfolio", "About"], off: "Follow", busy: "Loading…", on: "Following", mail: "Message", saved: ["", " saves"], fresh: "3 new posts", role: "Product designer · Hangzhou" },
    };
    const lang = choice(live, "文案", [["zh", "中文"], ["en", "English（更长）"]]);
    const total = [0, 0], cache = [[], []];
    let cards = [];
    // Compare what is on screen with where it was after the last change; a silent call only records.
    function settle(i, silent) {
      const base = cards[i].getBoundingClientRect();
      const now = [...cards[i].querySelectorAll("[data-probe]")].map((node) => ({ left: node.getBoundingClientRect().left - base.left, top: node.getBoundingClientRect().top - base.top }));
      const moved = Math.max(0, ...now.map((rect, n) => (cache[i][n] ? Math.hypot(rect.left - cache[i][n].left, rect.top - cache[i][n].top) : 0)));
      cache[i] = now;
      if (!silent && moved >= 1) total[i] += moved;
      readings[i].textContent = "已跳动 " + px(total[i]);
    }
    function build() {
      const text = copy[lang.value];
      cards = stages.map((stage, i) => fill(stage, `<div class="tl-shift tl-shift-${i ? "b" : "a"}">
        <div class="tl-shift-new" role="status">${text.fresh}</div>
        <div class="tl-shift-tabs" role="tablist">${text.tabs.map((name, n) => `<button type="button" role="tab" data-label="${name}" aria-selected="${!n}" aria-label="${side(i)} ${name}"${n === 2 ? " data-probe" : ""}>${name}</button>`).join("")}</div>
        <div class="tl-shift-media" data-loading><img alt=""></div>
        <div class="tl-shift-who" data-probe><i>林</i><span><b>林夏</b><small>${text.role}</small></span></div>
        <div class="tl-shift-acts"><button type="button" class="tl-shift-follow" aria-pressed="false" aria-label="${side(i)} ${text.off}"><span>${text.off}</span></button><button type="button" data-probe aria-label="${side(i)} ${text.mail}">${text.mail}</button>
          <span class="tl-shift-count">${text.saved[0]}<b>9</b><span data-probe>${text.saved[1]}</span></span></div></div>`));
      cards.forEach((card, i) => {
        const image = card.querySelector("img");
        image.addEventListener("load", () => {
          image.setAttribute("data-in", "");
          image.parentElement.removeAttribute("data-loading");
          settle(i);
        });
        total[i] = 0;
        cache[i] = [];
        settle(i, true);
      });
    }
    function follow(i) {
      const key = cards[i].querySelector(".tl-shift-follow"), text = copy[lang.value];
      if (key.disabled) return;
      const next = key.getAttribute("aria-pressed") !== "true", label = next ? text.on : text.off;
      const done = () => { key.setAttribute("aria-pressed", next); key.setAttribute("aria-label", side(i) + " " + label); key.disabled = false; };
      key.disabled = true;
      if (!i) {
        key.firstElementChild.textContent = text.busy;
        settle(0);
        return later(800, () => { key.firstElementChild.textContent = label; done(); settle(0); });
      }
      key.style.width = key.offsetWidth + "px";
      key.setAttribute("data-busy", "");
      later(800, () => {
        const old = key.firstElementChild, fresh = document.createElement("span");
        fresh.textContent = label;
        fresh.className = "tl-in";
        old.className = "tl-out";
        key.append(fresh);
        key.removeAttribute("data-busy");
        done();
        key.style.width = Math.ceil(fresh.offsetWidth + key.offsetWidth - key.clientWidth + 2 * parseFloat(getComputedStyle(key).paddingLeft)) + "px";
        settle(1);
        later(still() ? 0 : 260, () => { old.remove(); fresh.className = ""; key.style.width = ""; settle(1, true); });
      });
    }
    const act = (i, change) => { change(cards[i]); settle(i); };
    const choose = (i, n) => act(i, (card) => card.querySelectorAll("[role=tab]").forEach((tab, at) => tab.setAttribute("aria-selected", at === n)));
    const count = (i, value) => act(i, (card) => (card.querySelector(".tl-shift-count b").textContent = value));
    // Reload: the picture, the "new" bar, a tab, the follow button and a counter each change once, in turn.
    function run() {
      cancelTasks();
      build();
      live.textContent = "正在加载…";
      later(600, () => cards.forEach((card) => (card.querySelector("img").src = cover)));
      later(1100, () => cards.forEach((card, i) => act(i, () => card.querySelector(".tl-shift-new").setAttribute("data-on", ""))));
      later(1600, () => cards.forEach((card, i) => choose(i, 1)));
      later(2000, () => cards.forEach((card, i) => follow(i)));
      later(2400, () => cards.forEach((card, i) => count(i, 10)));
      later(3300, () => { cards.forEach((card, i) => count(i, 100)); live.textContent = "可以自己点标签、关注和提示条"; });
    }
    stages.forEach((stage, i) => on(stage, "click", (event) => {
      const tab = event.target.closest("[role=tab]"), card = cards[i];
      if (tab) choose(i, [...tab.parentElement.children].indexOf(tab));
      else if (event.target.closest(".tl-shift-follow")) follow(i);
      else if (event.target.closest(".tl-shift-new")) act(i, () => card.querySelector(".tl-shift-new").removeAttribute("data-on"));
    }));
    on(trigger, "click", run);
    on(lang, "change", run);
    run();
  }

  // 029. 1a names are cut in the middle by measuring with the element's own font (whole graphemes, whole groups
  // for codes); 1b the tab row scrolls as one and fades only the edge with more; 1c a tooltip only on cut text,
  // 400 ms the first time; 1d pills and notes give way in the container query; 1e figures shrink to 85%, then
  // lose decimals, then go compact, together.
  function textOverflow({ stages, readings, trigger, live, on, later, cancelTasks }) {
    const rows = [["设计系统季度报告-v2-final.pdf", "v2-final.pdf", "paid", "已付款", 48200], ["设计系统季度报告-v3-final.pdf", "v3-final.pdf", "due", "待付款", 51800], ["INV-2026-10-0425-华东区续费", "0425-华东区续费", "late", "已逾期", 9680], ["6222 0212 3456 7890 0431", "", "paid", "已付款", 128000]];
    const tabs = ["全部", "待付款", "已付款", "已逾期", "已退款", "草稿箱", "已归档"], sum = 1284560, widths = [314, 236, 172];
    const money = (value, digits, compact) => new Intl.NumberFormat("zh-CN", { style: "currency", currency: "CNY", minimumFractionDigits: compact ? 0 : digits, maximumFractionDigits: compact ? 1 : digits, notation: compact ? "compact" : "standard" }).format(value);
    const panels = stages.map((stage, i) => fill(stage, `<div class="tl-over tl-over-${i ? "b" : "a"}">
      <div class="tl-over-tabs"><div class="tl-over-strip" role="tablist" aria-label="${side(i)} 发票筛选">${tabs.map((name, n) => `<button type="button" role="tab" aria-selected="${n === 2}">${name}</button>`).join("")}</div>
        ${i ? '<button type="button" class="tl-over-arrow" data-dir="-1" tabindex="-1" aria-hidden="true">‹</button><button type="button" class="tl-over-arrow" data-dir="1" tabindex="-1" aria-hidden="true">›</button>' : ""}</div>
      <div class="tl-over-kpi"><small>本月应收</small><strong aria-label="${money(sum, 2)}">${money(sum, 2)}</strong><em>较上月 +12.4%</em></div>
      <ul>${rows.map(([name, , state, label, value]) => `<li><span class="tl-over-name"${i ? ' tabindex="0"' : ""} aria-label="${name}">${name}</span><i class="tl-over-pill" data-s="${state}"><u>${label}</u></i><b class="tl-over-amt" aria-label="${money(value, 2)}">${money(value, 2)}</b></li>`).join("")}</ul>
      ${i ? '<div class="tl-over-tip" role="tooltip" hidden></div>' : ""}</div>`));
    const [plain, panel] = panels, strip = panel.querySelector(".tl-over-strip"), tip = panel.querySelector(".tl-over-tip");
    const width = slider(live, "宽度", 150, 314, 2, 314);
    const pen = document.createElement("canvas").getContext("2d"), graphemes = new Intl.Segmenter("zh", { granularity: "grapheme" });
    let step = 0, shownAt = -1e4, measured = -1;
    function middle(node, full, tail) {
      const style = getComputedStyle(node), space = node.clientWidth - 1;
      pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const fits = (text) => pen.measureText(text).width <= space;
      if (fits(full)) return full;
      if (!tail) {
        // A code people check by eye: both ends stay, whole groups leave the middle.
        const groups = full.split(" ");
        for (let keep = groups.length - 1; keep >= 2; keep--) {
          const text = groups.slice(0, Math.ceil(keep / 2)).join(" ") + " … " + groups.slice(groups.length - Math.floor(keep / 2)).join(" ");
          if (fits(text)) return text;
        }
        return "… " + groups.at(-1);
      }
      const units = [...graphemes.segment(full)].map((part) => part.segment), end = [...graphemes.segment(tail)].map((part) => part.segment);
      for (let head = units.length - end.length - 1; head >= 1; head--) if (fits(units.slice(0, head).join("") + "…" + tail)) return units.slice(0, head).join("") + "…" + tail;
      for (let from = 1; from < end.length; from++) if (fits("…" + end.slice(from).join(""))) return "…" + end.slice(from).join("");
      return "…";
    }
    // The chosen tab stays whole, clear of the 30 px fade.
    const keep = (tab, behavior) => strip.scrollTo({ left: clamp(strip.scrollLeft, tab.offsetLeft + tab.offsetWidth + 34 - strip.clientWidth, Math.max(0, tab.offsetLeft - 34)), behavior });
    function edges() {
      strip.parentElement.toggleAttribute("data-more-start", strip.scrollLeft > 1);
      strip.parentElement.toggleAttribute("data-more-end", strip.scrollLeft + strip.clientWidth < strip.scrollWidth - 1);
    }
    function fit() {
      const wide = panel.clientWidth;
      if (wide !== measured) {
        measured = wide;
        const total = panel.querySelector("strong"), short = wide < 200 ? [0, true] : wide < 262 ? [0, false] : [2, false];
        total.className = "";
        total.textContent = money(sum, 2);
        if (total.scrollWidth > total.clientWidth) total.className = "tl-small";
        if (total.scrollWidth > total.clientWidth) total.textContent = money(sum, 0);
        if (total.scrollWidth > total.clientWidth) total.textContent = money(sum, 0, true);
        panel.querySelectorAll(".tl-over-amt").forEach((node, n) => (node.textContent = money(rows[n][4], ...short)));
        panel.querySelectorAll(".tl-over-name").forEach((node, n) => (node.textContent = middle(node, rows[n][0], rows[n][1])));
        tip.hidden = true;
        keep(strip.querySelector("[aria-selected=true]"), "auto");
      }
      edges();
      const cut = [...plain.querySelectorAll(".tl-over-name, strong, .tl-over-amt, [role=tab]")].filter((node) => node.scrollWidth > node.clientWidth).length;
      const mid = [...panel.querySelectorAll(".tl-over-name")].filter((node, n) => node.textContent !== rows[n][0]).length;
      readings[0].textContent = cut ? cut + " 处被切掉结尾" : "这个宽度都放得下";
      readings[1].textContent = mid ? mid + " 处从中间切，数字完整" : "这个宽度都放得下";
    }
    // 1c: only on text that was cut, just above it, its start on the text's start.
    function hint(node, wait) {
      cancelTasks();
      const n = [...panel.querySelectorAll(".tl-over-name")].indexOf(node);
      if (node.textContent === rows[n][0]) return void (tip.hidden = true);
      later(wait && performance.now() - shownAt > 600 ? 400 : 0, () => {
        tip.textContent = rows[n][0];
        tip.hidden = false;
        tip.style.left = clamp(node.offsetLeft - 7, 6, panel.clientWidth - tip.offsetWidth - 6) + "px";
        tip.style.top = node.offsetTop - tip.offsetHeight - 5 + "px";
        shownAt = performance.now();
      });
    }
    const hush = () => { cancelTasks(); if (!tip.hidden) shownAt = performance.now(); tip.hidden = true; };
    panel.querySelectorAll(".tl-over-name").forEach((node) => {
      on(node, "pointerenter", () => hint(node, true));
      on(node, "pointerleave", hush);
      on(node, "focus", () => hint(node, false));
      on(node, "blur", hush);
    });
    panels.forEach((node, i) => on(node, "click", (event) => {
      const tab = event.target.closest("[role=tab]"), arrow = event.target.closest(".tl-over-arrow");
      if (arrow) strip.scrollBy({ left: Number(arrow.dataset.dir) * strip.clientWidth * 0.6, behavior: smooth() });
      if (!tab) return;
      node.querySelectorAll("[role=tab]").forEach((other) => other.setAttribute("aria-selected", other === tab));
      if (i) keep(tab, smooth());
    }));
    on(strip, "scroll", edges);
    function resize() {
      width.output.textContent = width.input.value + " px";
      panels.forEach((node) => node.style.setProperty("--tl-w", width.input.value + "px"));
    }
    on(width.input, "input", resize);
    on(trigger, "click", () => {
      width.input.value = widths[++step % widths.length];
      resize();
      live.textContent = "容器宽 " + width.input.value + " px";
    });
    const observer = new ResizeObserver(fit);
    panels.forEach((node) => observer.observe(node));
    resize();
    fit();
    return () => observer.disconnect();
  }

  // Note "Design system pass". Layer 1 roles instead of raw colours; layer 2 a 4 px grid, group gaps larger than
  // item gaps, equal padding, radii nested by inner = outer - padding; layer 3 one button; layer 5 copy that only
  // says what the screen does not. The readings count the distinct values the browser actually computed.
  function designSystemPass({ stages, readings, trigger, live, on, extra }) {
    const cards = stages.map((stage, i) => fill(stage, `<section class="tl-sys tl-sys-${i ? "b" : "a"}" aria-label="${side(i)} 团队设置">
      <header><b>团队设置</b><p>在这里你可以轻松管理团队设置，下方表单用于修改团队名称。</p></header>
      <label class="tl-sys-field"><span>团队名称</span><input value="增长设计组" aria-label="${side(i)} 团队名称"><small>请输入团队名称</small></label>
      <div class="tl-sys-plan"><span><b>专业版</b><small>已用 12 / 20 个席位</small></span><button type="button" aria-label="${side(i)} 升级套餐">升级</button></div>
      <div class="tl-sys-acts"><button type="button" aria-label="${side(i)} 取消">取消</button><button type="button" aria-label="${side(i)} 保存">保存</button></div></section>`));
    const radius = slider(live, "外圆角", 12, 28, 2, 20);
    const pad = choice(live, "内边距", [["12", "12 px"], ["8", "8 px"], ["16", "16 px"]]);
    const xray = extra("标出数值");
    const presets = [[20, 12, false], [20, 12, true], [28, 12, true], [28, 16, true], [12, 8, true]];
    let step = 0;
    xray.setAttribute("aria-pressed", "false");
    function audit() {
      cards.forEach((card, i) => {
        const radii = new Set(), spaces = new Set(), colours = new Set();
        [card, ...card.querySelectorAll("*")].forEach((node) => {
          const style = getComputedStyle(node);
          if (style.display === "none") return;
          const round = parseFloat(style.borderTopLeftRadius), edge = parseFloat(style.borderTopWidth);
          if (round) radii.add(round);
          ["paddingTop", "paddingRight", "paddingBottom", "paddingLeft", "rowGap", "columnGap", "marginTop", "marginBottom"].forEach((key) => { if (parseFloat(style[key]) > 0) spaces.add(parseFloat(style[key])); });
          [style.color, style.backgroundColor, edge ? style.borderTopColor : ""].forEach((value) => { if (value && value !== "rgba(0, 0, 0, 0)") colours.add(value); });
          if (node.matches(".tl-sys, .tl-sys-field, .tl-sys-plan, button")) {
            const inner = node.matches(".tl-sys-field") ? getComputedStyle(node.querySelector("input")) : style;
            node.dataset.spec = "r" + parseFloat(inner.borderTopLeftRadius) + (node.matches("button, .tl-sys-field") ? "" : " p" + [...new Set([style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft].map(parseFloat))].join("/"));
          }
        });
        const off = [...spaces].filter((value) => value % 4).length;
        readings[i].textContent = `圆角 ${radii.size} 种 · 间距 ${spaces.size} 种${off ? "，" + off + " 种不在 4 px 网格" : ""} · 颜色 ${colours.size} 种`;
      });
    }
    function render() {
      radius.output.textContent = radius.input.value + " px";
      cards[1].style.setProperty("--r", radius.input.value + "px");
      cards[1].style.setProperty("--pad", pad.value + "px");
      cards.forEach((card) => card.toggleAttribute("data-xray", xray.getAttribute("aria-pressed") === "true"));
      audit();
      live.textContent = `B：外圆角 ${radius.input.value} − 内边距 ${pad.value} = 内圆角 ${Math.max(4, radius.input.value - pad.value)} px`;
    }
    on(radius.input, "input", render);
    on(pad, "change", render);
    on(xray, "click", () => { xray.setAttribute("aria-pressed", String(xray.getAttribute("aria-pressed") !== "true")); render(); });
    on(cards[1], "transitionend", audit);
    // Each press changes one token; B follows everywhere, A has nothing to change.
    on(trigger, "click", () => {
      const [round, inset, marks] = presets[++step % presets.length];
      radius.input.value = round;
      pad.value = inset;
      xray.setAttribute("aria-pressed", String(marks));
      render();
    });
    render();
  }

  add(["type-switches","排版开关","type","用十个 CSS 开关修好中英文排版","帮我调一下中英文排版：标题断行、数字跳动、标点挤压和长文件名。","默认换行：标题拆词，段落参差，数字一变后面就晃，按钮被挤成两行。","标题均衡断在词间，段落两端对齐，数字等宽，文件名省略，按钮不换行。","换宽并跳数","排版 开关 中英文 混排 标点挤压 避头尾 断行 等宽数字 text-wrap balance pretty tabular-nums text-autospace typography kubai 007","右边只加了 CSS 声明，没有改字体和文案：标题用 text-wrap: balance 加 keep-all，只在词间断；段落按整数个字宽两端对齐，中英文之间由 text-autospace 留缝，栏宽不足 15 个字时不再两端对齐；会变的数字用 tabular-nums，读数是数字后面那段文字真实移动的距离。A 为了防溢出写了 line-break: anywhere，所以标点会跑到行首。标题的断点是手工标的 wbr，原文用 BudouX 在构建时生成；行首「去掉半格（text-spacing-trim）已经写上，但要字体带标点挤压特性，微软雅黑下看不出来；画在 canvas 上的文字不在这个演示里。"], typeSwitches, 5200);
  add(["wiki-layout","文档布局","structure","把文档页排成三层的 wiki 布局","按 wiki 布局打磨帮助文档：页眉、页面列表、提纲和文末。","页眉一直压在顶上，页面列表和提纲跟着正文滚走，读到中段就不知道在哪。","页眉滚走后再浮回来，列表和提纲吸住，提纲标出正在读的小节，变窄后收进底栏。","滚到下一段","wiki 布局 帮助中心 文档 侧栏 目录 提纲 sticky 页眉 docs layout table of contents kubai 008","页面分三层：正文和页脚跟着滚，页面列表和提纲用 sticky 停在原地，页眉等开头整个离开屏幕后才变成浮条，320 毫秒进、120 毫秒出。列表只在还有内容的那一边渐隐并出现箭头，一次滚 60%；提纲标出的是屏幕 20% 高度那条线以上的最后一个标题。把页宽拖到 260 以下提纲收进底栏，210 以下页面列表也收进去，点开是从底边升起的面板。渐隐和间距按舞台缩到原文的一半；面板没有用 showModal，列表位置没有存进 sessionStorage，也没有做按 / 聚焦搜索。"], wikiLayout);
  add(["mobile-web","手机底栏","mobile","把标签移到拇指够得着的底部 tab 栏","让网页在手机上更好用：标签改成底部 tab 栏，滚动时收起，去掉点击高亮。","标签在页面顶部，点一下留下一块深色高亮，悬停样式一直不退。","标签在底部的胶囊栏里，选中块滑过去；向下滑收成小胶囊，向上滑展开。","点一下再滑动","手机 移动端 底栏 标签栏 tab bar 点击高亮 tap highlight hover 悬停 上一篇 下一篇 PWA 主屏幕 kubai 023","拇指够得着的是屏幕底部。底栏距两边和底边各 12 像素、高 56 像素，选中块 320 毫秒滑到新位置；页面连续向下滚 8 像素就收成 40 像素高的胶囊，向上 8 像素或离顶部 48 像素以内再展开，每次 280 毫秒。右边的悬停样式只写在 (hover: hover) 里，并关掉了点击高亮，按下时仍有反馈。左边那块深色高亮和不退的悬停是按 iOS Safari 的表现画出来的，桌面浏览器本身不会这样；原文里的离线缓存、图标清单和 Safari 状态栏取色都没有做，翻页栏前面的圆形键也没有做，主屏幕模式只换了 21 和 62 这组尺寸。"], mobileWeb);
  add(["overlay-avoidance","浮层避让","components","让菜单、提示和对话框做好浮层避让","最后几行的菜单在视窗边缘被裁掉了，帮我做浮层避让。","菜单固定向下、提示固定在上方居中，靠边就被裁掉，长内容把按钮顶出窗口。","先量可用空间：放不下就翻面，再平移，还不够就限高滚动；箭头始终指着触发点。","换个位置","浮层 避让 菜单 下拉 提示 tooltip 对话框 翻转 flip shift 视窗边缘 弹窗 popover kubai 026","右边每次打开、滚动、改变尺寸时都重新量一次：可用空间是窗口减去页眉、底栏和四周的边距，菜单离触发点 8 像素，下面放不下就翻到上面，再沿边平移进来，仍然太高就限高并在里面滚。提示按四边的空间选位置，平移后箭头还指着按钮，可以直接拖按钮去试。对话框不超过窗口高度，标题和按钮不动，只有中间滚动。四周边距原文是 16 像素，这里按舞台缩成 8；跟随指针的提示、通知避开底栏、触发点滚到页眉下时一起隐藏，这三条没有做。"], overlayAvoidance);
  add(["layout-shift","内容跳动","shift","让晚到的图片和换字的按钮不再引起内容跳动","图片晚到、按钮换字、标签加粗时页面有内容跳动，帮我修掉。","图片到了把下面全部推走，新动态条插进顶部，标签加粗、按钮换字都挤动旁边。","每个部件在所有状态下占同样的位置：图片先留比例，提示条浮在上面，按钮的宽度缓缓过渡。","重新加载","布局偏移 内容跳动 界面跳动 加载跳动 CLS 占位 骨架 aspect-ratio 关注按钮 tabular-nums layout shift kubai 028","读数是已经在屏幕上的东西被挤走的距离之和，右边应该一直是 0。图片的盒子先按 3:1 留好，到了再淡入；标签用一个看不见的粗体副本占住宽度；数字等宽并留 3 个字符；新动态条浮在内容上面。关注按钮在处理中保持按下时的宽度，只显示转圈，结束后量出新文字，用 240 毫秒把宽度过渡过去，旁边的按钮是滑过去的。表单错误行、字体替换、滚动条占位和骨架屏这几条不在这个演示里。"], layoutShift, 5000);
  add(["text-overflow","文字溢出","break","文字溢出时先让版面让位，再从中间截断","文件名和编号都被省略号切掉了结尾，改成中间截断，标签行加渐隐遮罩。","所有地方都是结尾省略号：两个版本的文件名变得一样，金额和标签也被切。","版面先让位，名称从中间切并保住版本和尾号，标签行整体滚动，数字只换写法不被切。","收窄一档","文字溢出 文字截断 中间截断 渐隐遮罩 省略号 ellipsis truncate tooltip 容器查询 紧凑数字 text overflow kubai 029","结尾省略号切掉的正好是用来区分的那一段。右边按元素自己的字体量宽度，从中间切，保住文件的版本和扩展名、编号的尾号，银行账号成组去掉中间；全文只在真的被切时才出提示，停 400 毫秒出现，之后相邻的立即出现。标签行整体横向滚动，只有还有内容的那一边渐隐。变窄时先去掉环比说明，状态标签缩成圆点，金额先去小数再换成万为单位，总额先缩到 85%。面包屑折叠、头像堆叠、更多菜单和多行截断没有做。"], textOverflow);
  add(["design-system-pass","系统检查","foundations","做一遍设计系统检查，把零散的取值收成变量","帮我做一次设计系统检查，把各处零散的取值收成一套变量。","每个元素各写各的：四种圆角、十来种间距、三个长得不一样的按钮，深色模式漏了输入框。","颜色走角色变量，间距落在 4 像素网格，内圆角 = 外圆角 − 内边距，按钮只有一种。","改一个变量","设计系统 检查 间距体系 圆角 变量 token 一致性 4px 网格 嵌套圆角 design system pass tokens kubai","读数是浏览器实际算出来的不同取值的个数。左边每个值单看都不算错，合在一起就是漂移：5、7、9、18 四种圆角，间距大多不在 4 像素网格上，深色模式是后补的，输入框还是浅色。右边所有值都从外圆角、内边距和 4 像素这三个变量推出来，组内间距小于组间间距，所以拖一下滑块整张卡片一起变，左边没有可以改的地方。文案也按原文删掉了重复界面的说明。原文第 3、4 层里易混组件的 Do / Don't 和整页模式的合并没有演示。"], designSystemPass);
})();
