// Comparisons built from Vibe Design Tips (kubai-design-tips): 010 liquid glass,
// 013 shockwave glow, 030 streaming text. Values are the tips' defaults, scaled to the stage.
Object.assign(GuideControls, (() => {
  "use strict";
  const side = (i) => (i ? "B" : "A");
  const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  function slider(live, label, min, max, step, value) {
    const wrap = document.createElement("label");
    wrap.className = "tip-tune";
    wrap.innerHTML = `<span>${label}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${value}"><output></output>`;
    live.before(wrap);
    return { input: wrap.querySelector("input"), output: wrap.querySelector("output") };
  }
  function choice(live, label, options) {
    const wrap = document.createElement("label");
    wrap.className = "tip-tune";
    wrap.innerHTML = `<span>${label}</span><select>${options.map(([value, text]) => `<option value="${value}">${text}</option>`).join("")}</select>`;
    live.before(wrap);
    return wrap.querySelector("select");
  }

  // 010. Tint, filter, edge and ink are the four declarations a surface changes.
  // Ink flips to light text when the backdrop's luminance is under 0.5.
  function liquidGlass({ stages, readings, trigger, live, on }) {
    // name, luminance, density (0 thin, 1 dense: a busier or closer-to-ink backdrop needs more tint)
    const walls = [["晴空", 0.71, 0.35], ["霓虹", 0.46, 0.95], ["夜海", 0.17, 0.4]];
    let wall = 0;
    stages.forEach((stage, i) => {
      stage.innerHTML = `<div class="tip-wall"><div class="tip-player ${i ? "tip-glass" : "tip-frost"}" role="group" aria-label="${side(i)} 播放器">
        <b>夜航 · 第 3 章</b><small>正在播放 · 12:40 / 38:05</small><span class="tip-progress"><i></i></span>
        <span class="tip-keys"><button type="button" aria-label="${side(i)} 上一章">‹</button><button type="button" aria-label="${side(i)} 暂停">Ⅱ</button><button type="button" aria-label="${side(i)} 下一章">›</button></span>
      </div></div>`;
    });
    const tint = slider(live, "着色", 0, 1.5, 0.05, 1);
    function render() {
      const [name, luminance, density] = walls[wall];
      const light = luminance < 0.5;
      stages.forEach((stage, i) => {
        const scene = stage.firstElementChild;
        scene.dataset.wall = wall;
        if (i) {
          scene.dataset.ink = light ? "light" : "dark";
          scene.style.setProperty("--tint", tint.input.value);
          scene.style.setProperty("--density", density);
        }
      });
      tint.output.textContent = Math.round(tint.input.value * 100) + "%";
      readings[0].textContent = "固定白雾 · 深色字";
      readings[1].textContent = (light ? "浅色字" : "深色字") + " · 亮度 " + luminance.toFixed(2);
      live.textContent = "背景：" + name;
    }
    on(tint.input, "input", render);
    on(trigger, "click", () => { wall = (wall + 1) % walls.length; render(); });
    render();
  }

  // 013. One circle whose centre sits below the area, four colour rings across its width.
  // radius = 650 + 800 * (1 - 2^(-9t)) / (1 - 2^(-9)), strength = min(1, t / 0.03) * (1 - t^2.2), 1000 ms.
  function shockwave({ stages, readings, trigger, live, on }) {
    const palettes = {
      aurora: ["极光", [[80, 140, 255], [160, 110, 255], [255, 110, 180], [255, 190, 140]], [[110, 150, 255], [180, 130, 255], [255, 130, 190], [255, 180, 120]]],
      halo: ["日晕", [[255, 150, 60], [255, 190, 70], [255, 225, 120], [255, 245, 210]], [[255, 140, 50], [255, 175, 60], [245, 200, 80], [255, 225, 150]]],
      frost: ["霜", [[80, 220, 175], [70, 195, 225], [180, 240, 150], [235, 255, 245]], [[40, 190, 150], [50, 170, 210], [140, 210, 90], [180, 235, 215]]],
      spark: ["火花", [[140, 100, 255], [200, 130, 255], [255, 200, 110], [255, 235, 170]], [[130, 95, 240], [185, 125, 245], [245, 185, 80], [250, 215, 120]]],
    };
    stages.forEach((stage, i) => {
      stage.innerHTML = `<div class="ab-app tip-wave"><div class="ab-bar"><b>发布说明</b><small>本地模拟</small></div>
        <div class="ab-line"><span>结算页改版</span><b>已合并</b></div><div class="ab-line"><span>发票导出</span><b>评审中</b></div>
        <div class="ab-line"><span>深色模式</span><b>排期</b></div>
        <button type="button" class="tip-ask" aria-label="${side(i)} 问问 AI">✦ 问问 AI，总结这周的变化</button><i class="tip-halo" aria-hidden="true"></i></div>`;
    });
    const pick = choice(live, "配色", Object.entries(palettes).map(([key, [name]]) => [key, name]));
    let frame = 0;
    function halo(panel, node, start) {
      const dark = document.documentElement.classList.contains("dark");
      const rings = palettes[pick.value][dark ? 1 : 2];
      const scale = panel.clientHeight / 800;
      const width = 110 * scale, reduced = still(), length = reduced ? 600 : 1000;
      node.style.mixBlendMode = dark ? "screen" : "normal";
      const draw = (now) => {
        const t = Math.min(1, (now - start) / length);
        const grow = reduced ? 0.6 : (1 - 2 ** (-9 * t)) / (1 - 2 ** -9);
        const radius = (650 + 800 * grow) * scale;
        const strength = reduced ? Math.sin(Math.PI * t) * 0.5 : Math.min(1, t / 0.03) * (1 - t ** 2.2);
        const stops = rings.map(([r, g, b], n) => {
          const x = n - 1.5;
          const alpha = strength * Math.exp(-1.1 * (x / 2) ** 2) * (dark ? 0.45 : 0.34);
          return `rgb(${r} ${g} ${b} / ${alpha.toFixed(3)}) ${(radius + x * width).toFixed(1)}px`;
        });
        node.style.background = `radial-gradient(circle at 50% calc(100% + ${(650 * scale).toFixed(1)}px), transparent ${(radius - 3 * width).toFixed(1)}px, ${stops.join(", ")}, transparent ${(radius + 3 * width).toFixed(1)}px)`;
        if (t < 1) frame = requestAnimationFrame(draw);
        else node.style.background = "";
      };
      frame = requestAnimationFrame(draw);
    }
    function run() {
      cancelAnimationFrame(frame);
      stages.forEach((stage, i) => {
        const panel = stage.firstElementChild, ask = panel.querySelector(".tip-ask");
        ask.classList.remove("tip-flash", "tip-dip");
        void ask.offsetWidth;
        ask.classList.add(i ? "tip-dip" : "tip-flash");
        if (i) halo(panel, panel.querySelector(".tip-halo"), performance.now() + 40);
      });
      readings[0].textContent = "只有输入框闪一下";
      readings[1].textContent = "光环 1000 毫秒 · " + palettes[pick.value][0];
      live.textContent = "已唤起";
    }
    stages.forEach((stage) => on(stage.querySelector(".tip-ask"), "click", run));
    on(trigger, "click", run);
    on(pick, "change", run);
    run();
    return () => cancelAnimationFrame(frame);
  }

  // 030. Chunks land in a buffer; each frame moves whole units to the screen at a rate that
  // follows the backlog: target = max(0.4 * speed, backlog / 0.4 s), rate += (target - rate) * min(1, dt * 5).
  function streaming({ stages, readings, trigger, live, on }) {
    const text = "那座灯塔已经四十年没有亮过。今晚九点，守塔人的孙女沿着生锈的楼梯往上走，手里只有一盒火柴，和一张写着频率的纸条。她在塔顶停下，听见海面上有船在用同一个频率呼叫，一遍又一遍，像是等了很久。";
    const cuts = [[0, 3], [140, 14], [900, 41], [1050, 44], [2100, 73], [2900, 80], [3050, text.length]];
    stages.forEach((stage, i) => {
      stage.innerHTML = `<div class="ab-app tip-chat"><div class="ab-bar"><b>助手</b><small>本地模拟</small></div>
        <p class="tip-ask-line"><span>写一段灯塔故事的开头。</span></p><p class="tip-answer" aria-label="${side(i)} 回答"></p></div>`;
    });
    const speed = slider(live, "速度", 40, 200, 10, 110);
    const [raw, paced] = stages.map((stage) => stage.querySelector(".tip-answer"));
    let frame = 0;
    function run() {
      cancelAnimationFrame(frame);
      raw.textContent = "";
      paced.replaceChildren();
      speed.output.textContent = speed.input.value + " 字/秒";
      const start = performance.now(), reduced = still();
      let shown = 0, rate = 0, last = start, carry = 0;
      const step = (now) => {
        const arrived = cuts.reduce((end, [at, to]) => (now - start >= at ? to : end), 0);
        // A: every chunk is drawn the moment it lands.
        if (raw.textContent.length !== arrived) raw.textContent = text.slice(0, arrived);
        // B: steady pace from the buffer, one character at a time for CJK.
        const dt = Math.min(0.25, (now - last) / 1000);
        last = now;
        const backlog = arrived - shown, cps = Number(speed.input.value);
        rate += (Math.max(0.4 * cps, backlog / 0.4) - rate) * Math.min(1, dt * 5);
        carry += rate * dt;
        while (carry >= 1 && shown < arrived) {
          carry -= 1;
          const unit = document.createElement("span");
          unit.textContent = text[shown++];
          if (!reduced) unit.className = "tip-blur-in";
          unit.addEventListener("animationend", () => unit.removeAttribute("class"), { once: true });
          paced.append(unit);
        }
        if (shown >= arrived) carry = 0;
        readings[0].textContent = arrived < text.length ? "到一块，跳一块" : "已写完";
        readings[1].textContent = shown < text.length ? "匀速，积压 " + (arrived - shown) + " 字" : "已写完";
        if (shown < text.length) frame = requestAnimationFrame(step);
        else live.textContent = "两侧收到的是同一串分块";
      };
      live.textContent = "正在生成…";
      frame = requestAnimationFrame(step);
    }
    on(trigger, "click", run);
    on(speed.input, "change", run);
    run();
    return () => cancelAnimationFrame(frame);
  }

  return { "liquid-glass": liquidGlass, shockwave, streaming };
})());
