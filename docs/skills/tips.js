// Comparisons built from Vibe Design Tips (kubai-design-tips). Each one registers its row and its
// control together with GuideTips.add(row, control); the values are the tip's defaults, scaled to the stage.
// Every one has the same bar as a skill page's example: 重播, 暂停, 0.25× 慢放. The files that build them
// take requestAnimationFrame, setTimeout and performance from GuideTips.clock, so the bar holds or
// stretches everything they do.
// row = [id, label, command, title, prompt, before, after, action, keywords, why]
const GuideTips = (() => {
  "use strict";
  const rows = [];
  const side = (i) => (i ? "B" : "A");
  const dark = () => document.documentElement.classList.contains("dark");

  // One clock for the comparison on screen. Its time runs at `rate` (1, 0.25, or 0 while paused); frames and
  // timeouts asked of it are served from one real frame loop, which only runs while something is waiting.
  // The card's CSS and Web Animations are held to the same rate.
  const clock = (() => {
    let rate = 1, virtual = 0, last = performance.now(), ids = 0, pump = 0, card = null;
    const frames = new Map(), timers = new Map();
    const now = () => { const t = performance.now(); virtual += (t - last) * rate; last = t; return virtual; };
    const call = (fn, at) => { try { fn(at); } catch (error) { reportError(error); } };
    const pace = () => { if (card) for (const a of card.getAnimations({ subtree: true })) if (a.playbackRate !== rate) a.playbackRate = rate; };
    const wake = () => { if (!pump && rate && (frames.size || timers.size)) pump = requestAnimationFrame(step); };
    function step() {
      pump = 0;
      const at = now(), batch = [...frames.values()], due = [...timers].filter(([, timer]) => timer.at <= at).sort((a, b) => a[1].at - b[1].at);
      frames.clear();
      for (const [key, timer] of due) if (timers.delete(key)) call(timer.fn, at);
      for (const fn of batch) call(fn, at);
      pace();
      wake();
    }
    // A reader's own click or hover can start an animation between frames; it gets the rate on the next one.
    let pacing = 0;
    const soon = () => { if (rate !== 1 && !pacing) pacing = requestAnimationFrame(() => { pacing = 0; pace(); }); };
    return {
      performance: { now },
      requestAnimationFrame(fn) { frames.set(++ids, fn); wake(); return ids; },
      cancelAnimationFrame(key) { frames.delete(key); },
      setTimeout(fn, ms = 0, ...args) { timers.set(++ids, { at: now() + Math.max(0, ms), fn: () => fn(...args) }); wake(); return ids; },
      clearTimeout(key) { timers.delete(key); },
      rate: () => rate,
      // Pausing also drops the frame already asked for, so nothing draws after the press; wake() asks again on resume.
      set(next) { now(); rate = next; if (!rate) { cancelAnimationFrame(pump); pump = 0; } pace(); wake(); },
      // A comparison takes the clock when it mounts and gives it back, emptied, when it leaves.
      bind(node, on) {
        card = node;
        for (const type of ["pointerdown", "pointerup", "pointermove", "keydown", "click", "input", "transitionrun", "animationstart"]) on(node, type, soon, true);
        return () => { frames.clear(); timers.clear(); cancelAnimationFrame(pump); cancelAnimationFrame(pacing); pump = pacing = 0; now(); rate = 1; pace(); card = null; };
      },
    };
  })();
  // Paused: whatever the reader does in the stage applies at once instead of starting a held animation.
  const still = () => clock.rate() === 0;

  // A parameter or a variant of a comparison. It is state, not a control: the bar is the same everywhere.
  // A variant the comparison's own run does not change is stepped once per replay, so every one is shown.
  let variants = [];
  function slider(live, label, min, max, step, value) {
    const wrap = document.createElement("label");
    wrap.innerHTML = `<span>${label}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${value}"><output></output>`;
    return { input: wrap.querySelector("input"), output: wrap.querySelector("output") };
  }
  function choice(live, label, options) {
    const wrap = document.createElement("label");
    wrap.innerHTML = `<span>${label}</span><select>${options.map(([value, text]) => `<option value="${value}">${text}</option>`).join("")}</select>`;
    variants.push(wrap.querySelector("select"));
    return variants.at(-1);
  }

  // Every comparison plays by itself (the loop is in comparisons.js): 重播 again every `period` ms of the clock.
  const period = new Map();
  function add(row, control, ms = 4200) {
    rows.push([...row.slice(0, 7), "重播", ...row.slice(8)]);
    period.set(row[0], ms);
    GuideControls[row[0]] = (context) => {
      const { root, trigger, on } = context;
      const release = clock.bind(root.querySelector(".ab-card"), on);
      const pause = root.querySelector(".ab-pause"), slow = root.querySelector(".ab-slow");
      let speed = 1;
      on(pause, "click", () => {
        clock.set(clock.rate() ? 0 : speed);
        pause.textContent = clock.rate() ? "暂停" : "继续";
      });
      on(slow, "click", () => {
        speed = speed === 1 ? 0.25 : 1;
        slow.setAttribute("aria-pressed", String(speed !== 1));
        slow.textContent = speed === 1 ? "0.25× 慢放" : "1× 正常";
        if (clock.rate()) clock.set(speed);
      });
      // 重播 while paused starts time again: a replay nobody can see is no replay.
      on(trigger, "click", () => { if (!clock.rate()) pause.click(); }, true);

      variants = [];
      const timers = new Set();
      const later = (wait, fn) => { const timer = clock.setTimeout(() => { timers.delete(timer); fn(); }, wait); timers.add(timer); };
      const cancelTasks = () => { timers.forEach(clock.clearTimeout); timers.clear(); };
      const dispose = control({ ...context, later, cancelTasks, extra: (text) => Object.assign(document.createElement("button"), { type: "button", textContent: text }) });
      const mine = variants, own = new Set();
      variants = [];
      // Listeners run in the order they were added, so this one sees what the comparison's own replay did.
      let before = [], left = null, count = 0;
      on(trigger, "click", () => {
        if (left) mine.forEach((select, n) => { if (select.value !== left[n]) own.add(select); });
        before = mine.map((select) => select.value);
        if (count++) for (const select of mine) if (!own.has(select) && select.options.length > 1) {
          select.selectedIndex = (select.selectedIndex + 1) % select.options.length;
          for (const type of ["input", "change"]) select.dispatchEvent(new Event(type, { bubbles: true }));
          before = mine.map((item) => item.value);
        }
      }, true);
      on(trigger, "click", () => {
        mine.forEach((select, n) => { if (select.value !== before[n]) own.add(select); });
        left = mine.map((select) => select.value);
      });
      return () => { dispose?.(); release(); };
    };
  }
  return { rows, period, add, slider, choice, side, still, dark, clock };
})();

(() => {
  "use strict";
  const { add, slider, choice, side, still } = GuideTips;
  const { requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, performance } = GuideTips.clock;

  // 010. Tint, filter, edge and ink are the four declarations a surface changes.
  // Ink flips to light text when the backdrop's luminance is under 0.5.
  // Rim lens: a displacement map per surface (red sideways, green vertical, 128 none); a point d from the
  // edge looks inward by 1.1 * rim * (1 - d / rim)^2.6, rim = min(44, short side / 3.5); red bends 15% further, blue 15% less.
  let lensId = 0;
  function liquidGlass({ stages, readings, trigger, live, on, extra }) {
    // name, luminance, density (0 thin, 1 dense: a busier or closer-to-ink backdrop needs more tint)
    const walls = [["晴空", 0.71, 0.35], ["霓虹", 0.46, 0.95], ["夜海", 0.17, 0.4]];
    let wall = 0;
    stages.forEach((stage, i) => {
      stage.innerHTML = `<div class="tip-wall"><div class="tip-player ${i ? "tip-glass" : "tip-frost"}" role="group" aria-label="${side(i)} 播放器">
        <b>有声书 · 第 3 章</b><small>正在播放 · 12:40 / 38:05</small><span class="tip-progress"><i></i></span>
        <span class="tip-keys"><button type="button" aria-label="${side(i)} 上一章">‹</button><button type="button" aria-label="${side(i)} 暂停">Ⅱ</button><button type="button" aria-label="${side(i)} 下一章">›</button></span>
      </div></div>`;
    });
    const tint = slider(live, "着色", 0, 1.5, 0.05, 1);
    const glass = stages[1].querySelector(".tip-glass");
    const lensOK = CSS.supports("backdrop-filter", "url(#a)") && !/firefox/i.test(navigator.userAgent);
    const toggle = extra("折射");
    toggle.setAttribute("aria-pressed", String(lensOK));
    toggle.disabled = !lensOK;
    const id = "tip-lens-" + ++lensId;
    const holder = document.createElement("div");
    holder.className = "tip-lens";
    stages[1].firstElementChild.append(holder);
    let built = "";
    function lens() {
      const w = Math.round(glass.offsetWidth), h = Math.round(glass.offsetHeight), r = 16;
      if (!lensOK || !w || built === w + "x" + h) return;
      built = w + "x" + h;
      const rim = Math.max(4, Math.min(44, Math.min(w, h) / 3.5)), most = 1.1 * rim, scale = 2 * most;
      const round = Math.min(r + rim, Math.min(w, h) / 2);
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d"), image = ctx.createImageData(w, h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const px = x + 0.5 - w / 2, py = y + 0.5 - h / 2;
        const qx = Math.abs(px) - (w / 2 - r), qy = Math.abs(py) - (h / 2 - r);
        // distance inside the real edge; the normal comes from a box rounded by r + rim, so it turns smoothly at corners
        const d = qx > 0 && qy > 0 ? r - Math.hypot(qx, qy) : r - Math.max(qx, qy);
        const ox = Math.max(0, Math.abs(px) - (w / 2 - round)), oy = Math.max(0, Math.abs(py) - (h / 2 - round)), length = Math.hypot(ox, oy) || 1;
        const nx = (ox / length) * Math.sign(px), ny = (oy / length) * Math.sign(py);
        const bend = d >= 0 && d < rim ? most * (1 - d / rim) ** 2.6 : 0, at = (y * w + x) * 4;
        image.data[at] = 128 - (255 * nx * bend) / scale;
        image.data[at + 1] = 128 - (255 * ny * bend) / scale;
        image.data[at + 2] = 128;
        image.data[at + 3] = 255;
      }
      ctx.putImageData(image, 0, 0);
      const map = canvas.toDataURL(), size = `x="0" y="0" width="${w}" height="${h}"`;
      const pass = (name, by, matrix) => `<feDisplacementMap in="SourceGraphic" in2="map" scale="${(scale * by).toFixed(1)}" xChannelSelector="R" yChannelSelector="G" result="${name}0"/>
        <feColorMatrix in="${name}0" type="matrix" values="${matrix}" result="${name}"/>`;
      const picture = new Image();
      picture.src = map;
      picture.decode().then(() => {
        if (built !== w + "x" + h) return;
        holder.innerHTML = `<svg width="0" height="0" aria-hidden="true"><filter id="${id}" ${size} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
          <feImage href="${map}" ${size} preserveAspectRatio="none" result="map"/>
          ${pass("r", 1.15, "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0")}${pass("g", 1, "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0")}${pass("b", 0.85, "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0")}
          <feBlend in="r" in2="g" mode="screen" result="rg"/><feBlend in="rg" in2="b" mode="screen"/></filter></svg>`;
        render();
      }, () => {});
    }
    function render() {
      const [name, luminance, density] = walls[wall];
      const light = luminance < 0.5, bent = toggle.getAttribute("aria-pressed") === "true" && holder.childElementCount;
      stages.forEach((stage, i) => {
        const scene = stage.firstElementChild;
        scene.dataset.wall = wall;
        if (i) {
          scene.dataset.ink = light ? "light" : "dark";
          scene.style.setProperty("--tint", tint.input.value);
          scene.style.setProperty("--density", density);
          if (bent) scene.style.setProperty("--lens", `url(#${id})`);
          else scene.style.removeProperty("--lens");
        }
      });
      tint.output.textContent = Math.round(tint.input.value * 100) + "%";
      toggle.textContent = !lensOK ? "折射：此浏览器不支持" : bent ? "折射：开" : "折射：关";
      readings[0].textContent = "固定白雾 · 深色字";
      readings[1].textContent = (light ? "浅色字" : "深色字") + " · 亮度 " + luminance.toFixed(2);
      live.textContent = "背景：" + name;
    }
    const watch = new ResizeObserver(lens);
    watch.observe(glass);
    on(tint.input, "input", render);
    on(toggle, "click", () => { toggle.setAttribute("aria-pressed", String(toggle.getAttribute("aria-pressed") !== "true")); render(); });
    on(trigger, "click", () => { wall = (wall + 1) % walls.length; render(); });
    render();
    lens();
    return () => watch.disconnect();
  }

  // 013. One circle whose centre sits below the area, four colour rings across its width.
  // radius = 650 + 800 * (1 - 2^(-9t)) / (1 - 2^(-9)), strength = min(1, t / 0.03) * (1 - t^2.2), 1000 ms.
  // Bend, as the tip's DOM retrofit: with x the distance to the front in ring widths and z = 0.75x, each row is
  // pushed 7px * 2.33 * z * exp(-z^2) away from the centre, and its border glints by strength * exp(-1.4 (x/2)^2).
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
    const bend = slider(live, "弯折", 0, 2, 0.1, 1);
    let frame = 0;
    const rows = [...stages[1].querySelectorAll(".ab-bar, .ab-line, .tip-ask")];
    const rest = () => rows.forEach((row) => { row.style.translate = ""; row.style.borderColor = ""; });
    function halo(panel, node, start) {
      const dark = GuideTips.dark();
      const rings = palettes[pick.value][dark ? 1 : 2];
      const scale = panel.clientHeight / 800;
      const width = 110 * scale, reduced = still(), length = reduced ? 600 : 1000;
      const cx = panel.clientWidth / 2, cy = panel.clientHeight + 650 * scale, amount = Number(bend.input.value);
      const places = rows.map((row) => [row.offsetLeft + row.offsetWidth / 2 - cx, row.offsetTop + row.offsetHeight / 2 - cy]);
      const [r, g, b] = rings[1].map((v) => Math.round(v + (255 - v) * 0.2));
      node.style.mixBlendMode = dark ? "screen" : "normal";
      const draw = (now) => {
        const t = Math.max(0, Math.min(1, (now - start) / length));
        const grow = reduced ? 0.6 : (1 - 2 ** (-9 * t)) / (1 - 2 ** -9);
        const radius = (650 + 800 * grow) * scale;
        const strength = reduced ? Math.sin(Math.PI * t) * 0.5 : Math.min(1, t / 0.03) * (1 - t ** 2.2);
        const stops = rings.map(([r, g, b], n) => {
          const x = n - 1.5;
          const alpha = strength * Math.exp(-1.1 * (x / 2) ** 2) * (dark ? 0.45 : 0.34);
          return `rgb(${r} ${g} ${b} / ${alpha.toFixed(3)}) ${(radius + x * width).toFixed(1)}px`;
        });
        node.style.background = `radial-gradient(circle at 50% calc(100% + ${(650 * scale).toFixed(1)}px), transparent ${(radius - 3 * width).toFixed(1)}px, ${stops.join(", ")}, transparent ${(radius + 3 * width).toFixed(1)}px)`;
        if (!reduced) rows.forEach((row, n) => {
          const [dx, dy] = places[n], far = Math.hypot(dx, dy), x = (far - radius) / width, z = x * 0.75;
          const push = 7 * 2.33 * z * Math.exp(-z * z) * strength * amount * 0.5;
          const glint = strength * Math.exp(-1.4 * (x / 2) ** 2) * (dark ? 0.14 : 0.3) * 2;
          row.style.translate = `${((dx / far) * push).toFixed(2)}px ${((dy / far) * push).toFixed(2)}px`;
          row.style.borderColor = `color-mix(in srgb, rgb(${r} ${g} ${b}) ${(glint * 100).toFixed(1)}%, var(--line-2))`;
        });
        if (t < 1) frame = requestAnimationFrame(draw);
        else { node.style.background = ""; rest(); }
      };
      frame = requestAnimationFrame(draw);
    }
    function run() {
      cancelAnimationFrame(frame);
      rest();
      bend.output.textContent = Number(bend.input.value).toFixed(1) + "×";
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
    on(bend.input, "change", run);
    run();
    return () => cancelAnimationFrame(frame);
  }

  // 030. Chunks land in a buffer; each frame moves whole units to the screen at a rate that follows the
  // backlog: target = max(0.4 * speed, backlog / 0.4 s), rate += (target - rate) * min(1, dt * 5).
  // Soft edge: opacity = distance / 18, colour oklch(0.62 0.21 h), h = 300 + 140 (0.5 - u), u = distance / 43.2.
  // Decode: the last 7 letters show stand-ins that change every 55 ms. Rise: a phrase at a time, 0.13em, 500 ms.
  // The wait: r = cos 3θ, a point tracing it at 2 rad/s with a 1.6 rad trail of opacity s^1.8 and width 0.4 + 7 s^0.9.
  function streaming({ stages, readings, trigger, live, on }) {
    const text = "那座灯塔已经四十年没有亮过。今晚九点，守塔人的孙女沿着生锈的楼梯往上走，手里只有一盒火柴，和一张写着频率的纸条。她在塔顶停下，听见海面上有船在用同一个频率呼叫，一遍又一遍，像是等了很久。";
    const cuts = [[900, 3], [1040, 14], [1800, 41], [1950, 44], [3000, 73], [3800, 80], [3950, text.length]];
    const marks = "，。；：！？、", ends = [...text].flatMap((letter, n) => (marks.includes(letter) ? [n + 1] : []));
    const standIns = "的一是不了人在有这中大来上个到说们为子和你地出道也时年得就那要下以生会自着去之过家学对可里后小么心多天而能好都然没日于起还发成事只作当想看文无开手十用主行方又如前所本见经头面";
    const effects = { blur: ["模糊淡入", 0], soft: ["柔边", 43.2], decode: ["解码", 7], rise: ["上浮 · 按短语", 0] };
    stages.forEach((stage, i) => {
      stage.innerHTML = `<div class="ab-app tip-chat"><div class="ab-bar"><b>助手</b><small>本地模拟</small></div>
        <p class="tip-ask-line"><span>写一段灯塔故事的开头。</span></p>
        <div class="tip-reply"><span class="tip-wait" aria-hidden="true">${i ? '<canvas class="tip-rose"></canvas><b class="tip-think">思考中</b>' : '<i class="tip-spin"></i>'}</span>
        <p class="tip-answer" aria-label="${side(i)} 回答"></p></div></div>`;
    });
    const pick = choice(live, "效果", Object.entries(effects).map(([key, [name]]) => [key, name]));
    const speed = slider(live, "速度", 40, 200, 10, 110);
    const [raw, paced] = stages.map((stage) => stage.querySelector(".tip-answer"));
    const waits = stages.map((stage) => stage.querySelector(".tip-wait")), canvas = waits[1].querySelector("canvas");
    const hash = (a, b) => {
      let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263)) | 0;
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      return (h ^ (h >>> 16)) >>> 0;
    };
    function rose(seconds) {
      const ratio = Math.min(3, devicePixelRatio || 1) * 20;
      if (canvas.width !== ratio) canvas.width = canvas.height = ratio;
      const ctx = canvas.getContext("2d"), point = (a) => [26 * Math.cos(3 * a) * Math.cos(a), 26 * Math.cos(3 * a) * Math.sin(a)];
      ctx.setTransform(ratio / 64, 0, 0, ratio / 64, ratio / 2, ratio / 2);
      ctx.clearRect(-32, -32, 64, 64);
      ctx.strokeStyle = getComputedStyle(canvas).color;
      ctx.lineCap = "round";
      ctx.globalAlpha = 0.18;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let n = 0; n <= 90; n++) ctx.lineTo(...point((Math.PI * n) / 90));
      ctx.stroke();
      const head = 2 * seconds;
      for (let n = 0; n < 28; n++) {
        const s = (n + 1) / 28;
        ctx.globalAlpha = s ** 1.8;
        ctx.lineWidth = 0.4 + 7 * s ** 0.9;
        ctx.beginPath();
        ctx.moveTo(...point(head - 1.6 * (1 - n / 28)));
        ctx.lineTo(...point(head - 1.6 * (1 - s)));
        ctx.stroke();
      }
    }
    let frame = 0;
    function run() {
      cancelAnimationFrame(frame);
      raw.textContent = "";
      paced.replaceChildren();
      waits.forEach((wait) => wait.classList.remove("tip-wait-out"));
      speed.output.textContent = speed.input.value + " 字/秒";
      const effect = pick.value, reach = effects[effect][1], cps = Number(speed.input.value);
      const start = performance.now(), reduced = still(), ink = GuideTips.dark() ? "0.8 0.15" : "0.62 0.21";
      const spans = [];
      let shown = 0, cleared = 0, rate = 0, last = start, front = 0, waiting = true;
      rose(0);
      const step = (now) => {
        const arrived = cuts.reduce((end, [at, to]) => (now - start >= at ? to : end), 0);
        if (waiting && arrived) {
          waiting = false;
          waits.forEach((wait) => wait.classList.add("tip-wait-out"));
        }
        if (waiting && !reduced) rose((now - start) / 1000);
        // A: every chunk is drawn the moment it lands.
        if (raw.textContent.length !== arrived) raw.textContent = text.slice(0, arrived);
        // B: steady pace from the buffer; a phrase counts only once all of it has arrived.
        const dt = Math.min(0.25, (now - last) / 1000);
        last = now;
        const ready = effect === "rise" ? ends.filter((end) => end <= arrived).pop() || 0 : arrived;
        rate += (Math.max(0.4 * cps, (arrived - shown) / 0.4) - rate) * Math.min(1, dt * 5);
        front = shown < text.length ? Math.min(front + rate * dt, ready) : front + Math.max(rate, 0.4 * cps) * dt;
        const upTo = effect === "rise" ? ends.filter((end) => end <= front + 1e-6).pop() || 0 : Math.min(text.length, Math.floor(front));
        while (shown < upTo) {
          const unit = document.createElement("span");
          unit.textContent = text[shown++];
          if (!reduced && (effect === "blur" || effect === "rise")) {
            unit.className = effect === "blur" ? "tip-blur-in" : "tip-rise";
            unit.addEventListener("animationend", () => unit.removeAttribute("class"), { once: true });
          }
          spans.push(unit);
          paced.append(unit);
        }
        if (reach && !reduced) {
          const tick = Math.floor(now / 55);
          for (let n = cleared; n < shown; n++) {
            const unit = spans[n], distance = front - n;
            if (distance >= reach) {
              unit.removeAttribute("class");
              unit.removeAttribute("style");
              unit.removeAttribute("data-s");
              cleared = n + 1;
            } else if (effect === "soft") {
              const u = distance / reach;
              unit.style.opacity = Math.min(1, distance / 18).toFixed(3);
              unit.style.color = `color-mix(in oklab, oklch(${ink} ${(300 + 140 * (0.5 - u)).toFixed(0)}) ${(85 * (1 - u * u)).toFixed(1)}%, currentColor)`;
            } else {
              const t = distance / reach, letter = text[n];
              unit.className = "tip-decode";
              unit.dataset.s = marks.includes(letter) ? letter : standIns[hash(n, tick) % standIns.length];
              unit.style.setProperty("--c", `oklch(${ink} ${(300 + 120 * (0.5 - t)).toFixed(0)})`);
              unit.style.setProperty("--o", (0.55 * (0.55 + 0.45 * t)).toFixed(3));
            }
          }
        } else cleared = shown;
        const done = shown >= text.length && cleared >= text.length;
        readings[0].textContent = arrived < text.length ? (arrived ? "到一块，跳一块" : "转圈等待") : "已写完";
        readings[1].textContent = done ? "已写完" : shown ? effects[effect][0] + "，积压 " + Math.max(0, arrived - shown) + " 字" : "思考中";
        if (!done) frame = requestAnimationFrame(step);
        else live.textContent = "两侧收到的是同一串分块";
      };
      live.textContent = "正在生成…";
      frame = requestAnimationFrame(step);
    }
    on(trigger, "click", run);
    on(pick, "change", run);
    on(speed.input, "change", run);
    run();
    return () => cancelAnimationFrame(frame);
  }

  add(["liquid-glass","液态玻璃","surfaces","把悬浮播放器做成液态玻璃","给悬浮播放器做液态玻璃材质。","一层固定的白雾，换到深色画面就发灰，字也看不清。","着色来自背后的画面，边缘像厚玻璃一样折射，字色随明暗切换。","切换背景","液态玻璃 毛玻璃 材质 折射 色散 liquid glass 浮层 透明 背景 kubai 010","清玻璃的颜色应该来自它背后的东西。模糊只留 2 像素，再提饱和度，画面才透得过来；边缘 44 像素以内的画面向内弯折，越靠边弯得越狠，红蓝两色各偏 15%，所以它读成一块有厚度的板。背景变暗时换成浅色字，而不是把字调得更不透明。折射只有 Chromium 画得出来，其他浏览器保留不带折射的玻璃；按背景取样自动算亮度的那一步，这里用三张背景的固定数值代替。"], liquidGlass, 3200);
  add(["shockwave-glow","冲击波光环","effects","唤起时扫过一道冲击波光环","唤起助手时加一个冲击波光环，扫过面板后淡出。","输入框闪一下，面板其余部分没有回应。","四色光环从底部升起，经过的每一行被推开几像素、边线亮一下，一秒内淡出。","再次唤起","冲击波 光环 shockwave glow halo 弯折 唤起 特效 kubai 013","光环是一个圆心在面板下方的大圆，露出来的是一道上升的弧。半径开头极快、接近远端时变慢，强度在最后一段慢速里淡掉，所以它像一次扩散而不是一条扫描线。光环经过时整块内容像隔着一片透镜：前沿外侧被推开，内侧被挤回，边线朝光环的颜色亮一下，输入框的金属边转一圈高光。原文的弯折是把页面当图像逐像素采样，还带一点色散；这里按行位移，没有色散。"], shockwave, 2800);
  add(["streaming-text","流式文字","motion","让流式文字匀速出现","回答的流式文字一块一块蹦出来，改成匀速出现。","转圈等待，到一块就显示一块，中间卡住，新字直接跳出来。","等待时是一朵描线的玫瑰，文字从缓冲区匀速放出，带四种入场效果。","重新生成","流式 输出 打字机 逐字 streaming text blur in decode 柔边 解码 回答 kubai 030","两侧收到的是同一串分块。右边把它们放进缓冲区，每帧按积压量决定放多少：积压多就稍快，始终落后约 0.4 秒，所以网络的顿挫不会变成画面的顿挫。模糊淡入适合日常对话，柔边和解码按字推进、能看出正在写，上浮一次出一个短语、等整句到齐才出现。原文的第五种效果像素拖尾没有做。"], streaming, 8500);
})();
