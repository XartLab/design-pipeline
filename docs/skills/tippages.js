// One page per Vibe Design Tip: the effect playing by itself, then its whole prompt.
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

  function index(view) {
    view.innerHTML = `<div class="command-page tip-index"><a class="cm-back" href="#">← 前端设计技能</a>
      <h1>Vibe Design Tips <span class="c">${TipIndex.length}</span></h1>
      <p class="lead">每一条都是一整段提示词加一个会动的效果。点开看效果自己播放，再把提示词或命令复制给 Claude Code。</p>
      ${categories.map(([key, title]) => `<section><h2>${title}</h2><div class="tip-grid">${TipIndex.filter((tip) => tip.category === key).map((tip) =>
        `<a href="#frontend/${tip.id}" data-tip="${tip.tip}"><small>${number(tip)}</small><b>${tip.zh}</b><span lang="en">${tip.name}</span>${demoOf(tip) ? "" : "<em>演示待补</em>"}</a>`).join("")}</div></section>`).join("")}
    </div>`;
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
      if (!demo || card.querySelector(".tip-thumb")) continue;
      card.insertAdjacentHTML("afterbegin", `<span class="tip-thumb" style="aspect-ratio:${demo.ratio}"><iframe data-src="${demo.src}" tabindex="-1" aria-hidden="true"></iframe></span>`);
      watching.observe(card);
    }
    view.querySelector(".tip-index").classList.add("tip-live");
  }

  function fill(box, tip, esc) {
    const text = window.TipPrompts?.[tip.tip];
    box.innerHTML = text
      ? `<div class="tip-prompt-head"><h2>提示词</h2><span>${tip.words} 词 · ${tip.sections.length} 节</span><button type="button" class="tip-copy" aria-label="复制整段提示词">复制提示词</button></div>
        <pre class="tip-prompt-text" tabindex="0" lang="en">${esc(text)}</pre>`
      : `<div class="tip-prompt-head"><h2>提示词</h2><span>${tip.words} 词 · ${tip.sections.length} 节</span></div>
        <ol class="tip-outline" lang="en">${tip.sections.map((section) => `<li>${esc(section)}</li>`).join("")}</ol>
        <p class="tip-note">全文在已安装的 kubai-design-tips 里：<code>${file(tip)}</code>。装好后运行 <code>node scripts/build-tip-pages.cjs</code>，这里就直接显示整段提示词。</p>`;
    const copy = box.querySelector(".tip-copy");
    if (copy) copy.dataset.copy = text;
  }

  // The tip's own demo page, as its author built it. It plays by itself.
  function original(box, tip) {
    const demo = window.TipDemos?.[tip.tip];
    box.hidden = !demo;
    box.innerHTML = demo
      ? `<h2>原作演示</h2><iframe class="tip-frame" src="${demo.src}" title="${tip.name} 原作演示" style="aspect-ratio:${demo.ratio}"></iframe>
        <p class="tip-note">来自 <a href="${tip.demo}" target="_blank" rel="noreferrer">vibedesign.tips ↗</a> 的原页面，保存在本机。</p>`
      : "";
  }

  function page(view, tip, esc) {
    const demo = demoOf(tip), at = TipIndex.indexOf(tip);
    const category = categories.find(([key]) => key === tip.category)[1];
    const turn = (other, text) => (other ? `<a href="#frontend/${other.id}"><span>${text}</span><b>${other.zh}</b></a>` : "<span></span>");
    const request = demo ? demo.invoke + " " + demo.prompt : "";
    view.innerHTML = `<article class="capability tip-page">
      <header class="skill-intro">
        <div class="crumb"><a href="#tips">Vibe Design Tips</a><span>/</span>${category}</div>
        <h1><small class="tip-no">${number(tip)}</small> ${tip.zh} <span lang="en">${tip.name}</span></h1>
        ${demo ? `<p>${demo.title}。${demo.after}</p>` : ""}
      </header>
      <section class="tip-original" hidden></section>
      <section class="skill-effect">
        ${demo ? `<h2 class="tip-ours">用在我们的界面上</h2>` : ""}
        ${demo ? `<div id="frontend"></div><div class="why"><h3>为什么这样改</h3><p>${demo.why}</p></div>` : `<p class="tip-note">这一条的演示还没有做。</p>`}
      </section>
      <section class="tip-prompt"></section>
      <section class="requests tip-use"><h2>在 Claude Code 里用</h2>
        ${demo ? `<div class="cm-action"><span><small>命令</small><code>${demo.invoke}</code> ${esc(demo.prompt)}</span><button data-copy="${esc(request)}" aria-label="复制完整指令">复制指令</button></div>` : ""}
        <div class="cm-action"><span><small>点名</small>用 kubai-design-tips 的 ${number(tip) === "Note" ? tip.name : tip.number} ${esc(tip.zh)}</span><button data-copy="用 kubai-design-tips 的 ${tip.number || tip.name} ${esc(tip.zh)}" aria-label="复制点名这一条的说法">复制</button></div>
        <p class="tip-note">两种说法都会让 Claude 读完整段提示词再动手：先看你的产品，问清要改哪里，只改你同意的部分。${tip.demo ? `原始演示：<a href="${tip.demo}" target="_blank" rel="noreferrer">vibedesign.tips ↗</a>` : ""}</p>
      </section>
      <nav class="pager" aria-label="Tips 翻页">${turn(TipIndex[at - 1], "← 上一条")}${turn(TipIndex[at + 1], "下一条 →")}</nav>
    </article>`;
    fill(view.querySelector(".tip-prompt"), tip, esc);
    original(view.querySelector(".tip-original"), tip);
    if (demo) Frontend.show(view.querySelector("#frontend"), demo, esc);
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
    const box = shown?.view.querySelector(".tip-original");
    if (box) original(box, shown.tip);
    else if (current) previews(current);
  });
  return { has, render, byId };
})();
