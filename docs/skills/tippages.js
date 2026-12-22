// One page per Vibe Design Tip, on the same template as a skill page: when to use it, what it changes
// (the effect playing by itself), its prompt folded, how to ask for it, and the notes column.
// TipIndex (tips.generated.js) holds names and headings; the full text comes from tip-prompts.local.js,
// which exists only where kubai-design-tips is installed and scripts/build-tip-pages.cjs has run.
// tip-demos.local.js (scripts/fetch-tip-demos.cjs) lists the tips whose own demo page is on this machine.
const TipPages = (() => {
  "use strict";
  const byId = new Map(TipIndex.map((tip) => [tip.id, tip]));
  const categories = [["effects", "视觉效果"], ["motion", "动效与转场"], ["components", "组件与材质"], ["feedback", "反馈与状态"], ["type-layout", "排版与布局"]];
  const number = (tip) => tip.number || "Note";
  const file = (tip) => `~/.vibedesign-skills/skills/kubai-design-tips/${tip.number ? "tips/" : ""}${tip.tip}.md`;
  const has = (hash) => hash === "tips" || (hash.startsWith("frontend/") && byId.has(hash.slice(9)));
  const demoOf = (tip) => Frontend.find("frontend/" + tip.id);

  for (const name of ["tip-prompts", "tip-demos"]) {
    const local = document.createElement("script");
    local.src = `./${name}.local.js`;
    local.onerror = () => {};
    document.head.append(local);
  }

  // The index is laid out like a skill page too: the same header, column and notes. From the tips' own site it
  // keeps the category filter and, where the demo pages are on this machine, a card that plays its demo.
  let filter = "all";
  function index(view) {
    const cards = (list) => list.map((tip) =>
      `<a href="#frontend/${tip.id}" data-tip="${tip.tip}"><small>${number(tip)}</small><b>${tip.zh}</b><span lang="en">${tip.name}</span>${demoOf(tip) ? "" : "<em>演示待补</em>"}</a>`).join("");
    const tally = new Map();
    for (const tip of TipIndex) { const skill = CommandGuide.skill(demoOf(tip)?.command); if (skill) tally.set(skill, (tally.get(skill) || 0) + 1); }
    const owners = [...tally].sort((a, b) => b[1] - a[1]).slice(0, 3);
    const whole = "用 kubai-design-tips 检查这个界面";
    view.innerHTML = `<article class="capability tip-index">
      <header class="skill-intro">
        <div class="crumb"><a href="#">技能</a><span>/</span>Vibe Design Tips</div>
        <h1>Vibe Design Tips <span>${TipIndex.length} 条</span></h1>
        <p>每一条是一个会动的效果加一整段提示词。点开看效果自己播放，再把提示词或命令复制给 Claude Code。</p>
      </header>
      <div class="skill-layout">
        <div class="skill-content">
          <section class="skill-effect">
            <h2>全部效果</h2>
            <nav class="cm-demos tip-filter" aria-label="按类别筛选">${[["all", "全部"], ...categories].map(([key, title]) =>
              `<button type="button" data-filter="${key}" aria-pressed="${key === filter}">${title}</button>`).join("")}</nav>
            ${categories.map(([key, title]) => `<section data-category="${key}"${filter === "all" || filter === key ? "" : " hidden"}><h3>${title} <small>${TipIndex.filter((tip) => tip.category === key).length}</small></h3>
              <div class="tip-grid">${cards(TipIndex.filter((tip) => tip.category === key))}</div></section>`).join("")}
          </section>
        </div>
        <aside class="skill-notes">
          <section><h2>整套检查</h2><div class="cm-action"><code>${whole}</code><button data-copy="${whole}" aria-label="复制这句话">${svg("copy", 1.7)}</button></div></section>
          <section><h2>搭配使用</h2>${owners.map(([skill, count]) => `<a href="${skill.href}"><b>${skill.title}</b><span>${count} 条 tip 走这个命令</span></a>`).join("")}</section>
          <section class="sources"><h2>来源与说明</h2><a href="https://vibedesign.tips/" target="_blank" rel="noreferrer">vibedesign.tips ↗</a><a href="https://vibedesign.tips/skills/" target="_blank" rel="noreferrer">安装这套技能 ↗</a></section>
        </aside>
      </div>
    </article>`;
    view.querySelector(".tip-filter").addEventListener("click", (event) => {
      const tab = event.target.closest("[data-filter]");
      if (!tab) return;
      filter = tab.dataset.filter;
      for (const other of tab.parentElement.children) other.setAttribute("aria-pressed", String(other === tab));
      for (const section of view.querySelectorAll("[data-category]")) section.hidden = filter !== "all" && filter !== section.dataset.category;
    });
    previews(view);
  }

  // Where the demo pages are on this machine, each card plays its own while it is on screen.
  let watching;
  function previews(view) {
    watching?.disconnect();
    watching = undefined;
    if (!window.TipDemos || !view.querySelector(".tip-index")) return;
    watching = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        const frame = target.querySelector("iframe");
        if (isIntersecting && !frame.src) frame.src = frame.dataset.src;
        else if (!isIntersecting && frame.src) frame.removeAttribute("src");
      }
    }, { rootMargin: "200px" });
    for (const card of view.querySelectorAll(".tip-grid a")) {
      const demo = window.TipDemos[card.dataset.tip];
      if (card.querySelector(".tip-thumb")) continue;
      // A note has no demo page of its own; its card keeps the same shape so the grid stays even.
      card.insertAdjacentHTML("afterbegin", demo
        ? `<span class="tip-thumb"><iframe data-src="${demo.src}" tabindex="-1" aria-hidden="true"></iframe></span>`
        : `<span class="tip-thumb tip-thumb-none" aria-hidden="true">Note</span>`);
      if (demo) watching.observe(card);
    }
    view.querySelector(".tip-index").classList.add("tip-live");
  }

  // The whole prompt stays folded, as on the tips' own site: a row to copy it, the text one click away.
  function fill(box, tip, esc) {
    const text = window.TipPrompts?.[tip.tip], size = `${tip.words} 词 · ${tip.sections.length} 节`;
    box.innerHTML = text
      ? `<div class="tip-prompt-head"><h2>提示词</h2><button type="button" class="tip-copy" aria-label="复制整段提示词">复制提示词</button></div>
        <details class="tip-fold"><summary><b>整段提示词</b><span>${size}</span></summary><pre class="tip-prompt-text" tabindex="0" lang="en">${esc(text)}</pre></details>`
      : `<div class="tip-prompt-head"><h2>提示词</h2></div><details class="tip-fold"><summary><b>这段提示词讲什么</b><span>${size}</span></summary>
        <ol class="tip-outline" lang="en">${tip.sections.map((section) => `<li>${esc(section)}</li>`).join("")}</ol>
        <p class="tip-note">全文在已安装的 kubai-design-tips 里：<code>${file(tip)}</code>。装好后运行 <code>node scripts/build-tip-pages.cjs</code>，这里就直接显示整段提示词。</p></details>`;
    const copy = box.querySelector(".tip-copy");
    if (copy) copy.dataset.copy = text;
  }

  // One card, two views, like a skill page's examples: the author's own demo page (where it is on this
  // machine) and our comparison. Only the view on screen is loaded, so only one of them ever plays.
  let prefer = "original";
  function views(view, tip, esc, pick) {
    const own = window.TipDemos?.[tip.tip], ours = demoOf(tip);
    const which = own && ours ? pick || prefer : own ? "original" : "ours";
    const tabs = view.querySelector(".tip-views"), frame = view.querySelector(".tip-original"), box = view.querySelector("#frontend");
    tabs.hidden = !(own && ours);
    for (const tab of tabs.children) tab.setAttribute("aria-pressed", String(tab.dataset.view === which));
    frame.hidden = which !== "original";
    box.hidden = which !== "ours";
    if (which === "original") {
      Frontend.stop();
      box.replaceChildren();
      if (!frame.firstChild) frame.innerHTML = `<iframe class="tip-frame" src="${own.src}" title="${tip.name} 原作演示"></iframe>`;
    } else {
      frame.replaceChildren();
      if (ours && !box.firstChild) Frontend.show(box, ours, esc);
      else if (!ours) box.innerHTML = `<p class="tip-note">这一条的演示还没有做。</p>`;
    }
  }

  function page(view, tip, esc) {
    const demo = demoOf(tip), at = TipIndex.indexOf(tip);
    const category = categories.find(([key]) => key === tip.category)[1];
    const turn = (other, text) => (other ? `<a href="#frontend/${other.id}"><span>${text}</span><b>${other.zh}</b></a>` : "<span></span>");
    const request = demo ? demo.invoke + " " + demo.prompt : "";
    const call = `用 kubai-design-tips 的 ${tip.number || tip.name} ${tip.zh}`;
    const skill = demo && CommandGuide.skill(demo.command);
    const near = TipIndex.filter((other) => other.category === tip.category && other !== tip).slice(0, 2);
    view.innerHTML = `<article class="capability tip-page">
      <header class="skill-intro">
        <div class="crumb"><a href="#tips">Vibe Design Tips</a><span>/</span>${category}</div>
        <h1><small class="tip-no">${number(tip)}</small> ${tip.zh} <span lang="en">${tip.name}</span></h1>
        ${demo ? `<p>${demo.title}。${demo.after}</p>` : ""}
      </header>
      <div class="skill-layout">
        <div class="skill-content">
          ${demo ? `<section class="skill-when"><h2>什么时候用</h2><p>${demo.before}</p></section>` : ""}
          <section class="skill-effect">
            <h2>它改了什么</h2>
            <nav class="cm-demos tip-views" aria-label="查看演示" hidden><button type="button" data-view="original">原作演示</button><button type="button" data-view="ours">用在我们的界面上</button></nav>
            <div class="tip-original" hidden></div>
            <div id="frontend"></div>
            ${demo ? `<div class="why"><h3>为什么这样改</h3><p>${demo.why}</p></div>` : ""}
          </section>
          <section class="tip-prompt"></section>
          <section class="requests"><h2>可以这样说</h2>
            ${demo ? `<div class="cm-action"><span><small>命令</small>${esc(demo.prompt)}</span><button data-copy="${esc(request)}" aria-label="复制完整指令">复制指令</button><button data-copy="${esc(demo.prompt)}" aria-label="仅复制需求">复制需求</button></div>` : ""}
            <div class="cm-action"><span><small>点名</small>${esc(call)}</span><button data-copy="${esc(call)}" aria-label="复制点名这一条的说法">复制</button></div>
          </section>
        </div>
        <aside class="skill-notes">
          ${demo ? `<section><h2>Claude Code 命令</h2><div class="cm-action"><code>${demo.invoke}</code><button data-copy="${demo.invoke}" aria-label="复制命令">${svg("copy", 1.7)}</button></div></section>` : ""}
          <section><h2>搭配使用</h2>${skill ? `<a href="${skill.href}"><b>${skill.title}</b><span>${skill.purpose}</span></a>` : ""}${near.map((other) =>
            `<a href="#frontend/${other.id}"><b>${other.zh}</b><span>${number(other)} · ${other.name}</span></a>`).join("")}</section>
          <section class="sources"><h2>来源与说明</h2>${tip.demo ? `<a href="${tip.demo}" target="_blank" rel="noreferrer">vibedesign.tips 原页 ↗</a>` : ""}<a href="https://vibedesign.tips/skills/" target="_blank" rel="noreferrer">安装这套技能 ↗</a><a href="#tips">全部 ${TipIndex.length} 条</a></section>
        </aside>
      </div>
      <nav class="pager" aria-label="Tips 翻页">${turn(TipIndex[at - 1], "← 上一条")}${turn(TipIndex[at + 1], "下一条 →")}</nav>
    </article>`;
    view.querySelector(".tip-views").addEventListener("click", (event) => {
      const tab = event.target.closest("[data-view]");
      if (tab) views(view, tip, esc, (prefer = tab.dataset.view));
    });
    fill(view.querySelector(".tip-prompt"), tip, esc);
    views(view, tip, esc);
  }

  let shown, current;
  function render(view, hash, esc) {
    shown = hash === "tips" ? undefined : { view, tip: byId.get(hash.slice(9)), esc };
    current = view;
    if (shown) page(view, shown.tip, esc);
    else index(view);
  }
  addEventListener("tip-prompts", () => {
    const box = shown?.view.querySelector(".tip-prompt");
    if (box) fill(box, shown.tip, shown.esc);
  });
  addEventListener("tip-demos", () => {
    if (shown?.view.querySelector(".tip-views")) views(shown.view, shown.tip, shown.esc);
    else if (current) previews(current);
  });
  return { has, render, byId };
})();
