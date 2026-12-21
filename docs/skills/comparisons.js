// Small local examples. Both sides share input data and a single event clock.
const Comparisons = (() => {
  "use strict";
  const book = [
    ["100.03", "18.42"],
    ["100.02", "32.70"],
    ["100.01", "10.12"],
    ["99.99", "42.64"],
    ["99.98", "16.08"],
    ["99.97", "27.33"],
  ];
  const quotes = [
    ["ETH", "3,210", 126],
    ["BTC", "67,430", 348],
    ["SOL", "142", 91],
  ];
  const line = (a, b) => `<div class="ab-line"><span>${a}</span><b>${b}</b></div>`;
  const bar = (label) => `<button type="button" class="ab-cta">${label}</button>`;
  const panel = (title, body, meta = "") =>
    `<div class="ab-app"><div class="ab-bar"><b>${title}</b><small>${meta}</small></div>${body}</div>`;
  const grid = (rows) =>
    rows.map((row) => `<div class="ab-row">${row.map((value) => `<span>${value}</span>`).join("")}</div>`).join("");
  const city = { 上海: ["静安寺", "徐家汇", "人民广场"], 深圳: ["福田中心", "南山科技园", "深圳湾"] };
  const chartData = [
    [44, 42, 51, 48, 53, 62, 57, 60, 55, 57, 66, 68, 74, 64, 58, 61, 65, 60, 68, 72, 78, 76, 83, 78, 88, 84, 91],
    [82, 88, 76, 74, 80, 72, 67, 69, 64, 67, 55, 59, 52, 47, 50, 60, 49, 52, 43, 49, 47, 53, 60, 58, 69, 66, 72],
  ];
  function chart(after, alternate) {
    const path = (values) => values.map((v, i) => `${i ? "L" : "M"}${i * 10 + 6},${108 - v}`).join(" ");
    const values = chartData[Number(alternate)];
    const grid =
      Array.from({ length: 12 }, (_, i) => `M${i * 24 + 6},8v90`).join(" ") +
      " M6,18h264 M6,38h264 M6,58h264 M6,78h264 M6,98h264";
    return `<div class="ab-graph">
      <div>${values.at(-1)}.00 <small>USD</small></div>
      <svg viewBox="0 0 276 124" role="img" aria-label="今日与昨日价格走势">
        <path d="${grid}" stroke="currentColor" opacity="${after ? 0.12 : 0.58}" stroke-width="${after ? 1 : 1.5}"/>
        <path d="${path(chartData[Number(!alternate)])}" fill="none" stroke="currentColor" opacity="${after ? 0.28 : 0.8}" stroke-width="${after ? 1.3 : 2}"/>
        <path d="${path(values)}" fill="none" stroke="var(--ab-up)" stroke-width="${after ? 2.5 : 2}" stroke-linejoin="round"/>
        ${after ? `<circle cx="266" cy="${108 - values.at(-1)}" r="4" fill="var(--ab-up)" stroke="var(--card)" stroke-width="2"/>` : ""}
        <g fill="currentColor" font-size="12"><text x="6" y="119">09:30</text><text x="115" y="119">12:00</text><text x="235" y="119">15:00</text></g>
      </svg></div>`;
  }

  const scenes = {
    "live-values"(after, s) {
      return panel(
        "价格提醒",
        `<div class="ab-value"><strong>${s.flip ? "99.99" : "100.00"}</strong>${bar("提醒")}<i class="ab-baseline"></i></div>`,
        "原位 ┆"
      );
    },
    loading(after, s) {
      return panel(
        "订单详情",
        `<div class="ab-summary-host"><div class="ab-summary">${s.busy ? "" : line("云端存储 · 1 年", "¥ 99.00")}</div>${bar("确认订单")}<i class="ab-baseline"></i></div>`,
        "本地模拟"
      );
    },
    "long-content"(after, s) {
      const name = s.flip ? "quotes" : "market-depth_snapshot_2026-12-14_090000";
      const csv = [
        "symbol,price,volume",
        ...quotes.map(([code, price, volume]) => `${code},${price.replaceAll(",", "")},${volume}`),
      ].join("\r\n");
      return panel(
        "导出记录",
        `<div class="ab-file"><span data-name="${name}" title="${name}.csv">${name}</span><span>.csv</span><a class="ab-cta" download="${name}.csv" href="data:text/csv;charset=utf-8,${encodeURIComponent(csv)}">下载</a></div>`,
        "CSV"
      );
    },
    "decimal-alignment"(after, s) {
      const values = s.flip ? ["+8.9", "−350.883", "47.01", "+2.1234"] : ["99.99", "100.0", "−4.1250", "12.875"];
      return panel(
        "成交明细",
        `<div class="ab-decimals">${values
          .map((v, i) => {
            const [integer, fraction] = v.split(".");
            return `<div><small>09:4${i}</small><span>${integer}<i>.</i><span>${fraction}</span></span></div>`;
          })
          .join("")}</div>`,
        "价格 / USD"
      );
    },
    "first-read"(after, s) {
      return panel("实时价格", chart(after, s.flip), "今日 · 昨日");
    },
    color(after, s) {
      const rows = [
        ["ETH", true, "2.31"],
        ["BTC", false, "0.67"],
        ["SOL", false, "1.28"],
        ["AVAX", true, "1.05"],
      ];
      return panel(
        "今日涨跌",
        `<div class="${s.flip ? "ab-gray" : ""}">${rows
          .map(([ticker, up, n]) =>
            line(ticker, `<span class="${up ? "bid" : "ask"}">${after ? (up ? "↑ +" : "↓ −") : ""}${n}%</span>`)
          )
          .join("")}</div>`,
        s.flip ? "灰度" : "彩色"
      );
    },
    "popup-origin"(after) {
      const id = after ? "menu-b" : "menu-a";
      return `<div class="ab-menu"><div class="ab-popup" id="${id}">${["全部文件", "仅看收藏", "最近打开"].map((name) => `<button>${name}</button>`).join("")}</div><button class="ab-cta" data-toggle aria-controls="${id}">筛选 ···</button></div>`;
    },
    "dialog-motion"(after) {
      const id = after ? "dialog-b" : "dialog-a";
      return `<div class="ab-menu ab-detail">
        <button class="ab-small" data-toggle aria-controls="${id}" aria-haspopup="dialog">报价详情</button>
        <div class="ab-popup" id="${id}" role="dialog" aria-label="ETH 行情详情">
          <strong>ETH / USD</strong><span>${quotes[0][1]}</span>
          <button class="ab-cta">关闭</button>
        </div></div>`;
    },
    interrupt(after) {
      const id = after ? "sheet-b" : "sheet-a";
      return `<div class="ab-drawer"><button class="ab-small" data-toggle aria-controls="${id}">收起筛选</button><div class="ab-sheet" id="${id}"><strong>按类型筛选</strong>
        ${["全部", "已收藏"].map((name, n) => `<button class="ab-line" aria-pressed="${!n}" data-filter="${name}">${name}</button>`).join("")}</div></div>`;
    },
    stagger() {
      return panel(
        "选择工具",
        `<div class="ab-stack">${["新建文件", "导入数据", "共享链接"].map((text) => `<button class="ab-line" aria-pressed="false"><span>${text}</span><b>＋</b></button>`).join("")}</div>`
      );
    },
    "neighbor-targets"(after, s) {
      return panel(
        "播放列表",
        `<div class="ab-target"><button class="ab-hit" aria-label="添加一项" data-delta="1">＋</button><button class="ab-hit" aria-label="移除一项" data-delta="-1">−</button><span class="ab-tap" style="--dx:${s.flip ? 4 : 18}px"></span></div>`,
        `${s.items[+after]} 项`
      );
    },
    "keyboard-occlusion"(after, s) {
      return `<div class="ab-phone ${s.flip ? "" : "typing"}"><b>个人资料</b><input class="ab-field" maxlength="15" aria-label="${after ? "B" : "A"} 昵称">${bar("保存")}<div class="ab-keys">模拟键盘</div></div>`;
    },
    toast() {
      return panel("上传文件", '<div class="ab-toasts" role="status"></div>', "本地模拟");
    },
  };

  // Re-read actual positions after rendering and resizing. No hard-coded pixel results.
  function measure(id, stage, reading) {
    const get = (sel) => stage.querySelector(sel);
    const bounds = (el) => el.getBoundingClientRect();
    const px = (n) => Math.abs(n).toFixed(1).replace(/\.0$/, "") + " px";
    if (id === "live-values" || id === "loading") {
      const horizontal = id === "live-values";
      const el = get(horizontal ? ".ab-value strong" : ".ab-summary");
      const button = get(".ab-cta");
      const original = el.textContent;
      const field = horizontal ? "left" : "top";
      const position = bounds(button)[field];
      if (horizontal) el.textContent = "99.99";
      else el.classList.add("unloaded");
      const rest = bounds(button)[field];
      const marker = get(".ab-baseline");
      marker.style.setProperty("--start", rest - bounds(marker.parentElement)[field] + "px");
      if (horizontal) el.textContent = original;
      else el.classList.remove("unloaded");
      reading.textContent = "位移 " + px(position - rest);
    } else if (id === "decimal-alignment") {
      const lefts = [...stage.querySelectorAll(".ab-decimals i")].map((el) => bounds(el).left);
      reading.textContent = "偏差 " + px(Math.max(...lefts) - Math.min(...lefts));
    } else if (id === "long-content") {
      const row = get(".ab-file");
      // Fit only the base name. The extension and the download action keep their full width.
      if (stage.closest(".after")) {
        const label = get("[data-name]"),
          name = label.dataset.name;
        label.textContent = name;
        let end = name.length;
        while (end > 0 && label.scrollWidth > label.clientWidth) {
          label.textContent = name.slice(0, --end) + "…";
        }
      }
      reading.textContent = bounds(get(".ab-cta")).right > bounds(row).right + 0.5 ? "下载被遮挡" : "下载可见";
    } else if (id === "neighbor-targets") {
      const target = bounds(get(".ab-hit")),
        tap = bounds(get(".ab-tap"));
      const x = tap.x + tap.width / 2,
        y = tap.y + tap.height / 2;
      const hit = x >= target.left && x < target.right && y >= target.top && y < target.bottom;
      reading.textContent = Math.round(target.width) + " px · " + (hit ? "命中" : "未命中");
    } else if (id === "keyboard-occlusion") {
      const keys = get(".ab-keys");
      reading.textContent = keys.offsetHeight && bounds(get(".ab-cta")).bottom > bounds(keys).top ? "保存被遮挡" : "保存可见";
    }
  }

  function playExample({ id, stages, readings, trigger, root, on, live }) {
    const pause = root.querySelector(".ab-pause"),
      slow = root.querySelector(".ab-slow");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let rate = 1,
      animations = [],
      frame,
      open = true;
    const sheets = stages.map((stage) => stage.querySelector(".ab-sheet"));
    const menus = stages.map((stage) => stage.querySelector(".ab-popup"));
    const toggles = stages.map((stage) => stage.querySelector("[data-toggle]"));
    const cancel = () => {
      cancelAnimationFrame(frame);
      animations.forEach((a) => a.cancel());
      animations = [];
    };
    function update(value) {
      open = value;
      for (const toggle of toggles) {
        if (!toggle) continue;
        toggle.setAttribute("aria-expanded", String(open));
        if (id === "interrupt") toggle.textContent = open ? "收起筛选" : "打开筛选";
      }
    }
    function track() {
      const batch = animations;
      batch.forEach((a) => {
        a.playbackRate = rate;
      });
      pause.disabled = !batch.length;
      pause.textContent = "暂停";
      Promise.allSettled(batch.map((a) => a.finished)).then(() => {
        if (batch === animations) pause.disabled = true;
      });
    }
    function move(value, steps = 0, reset = false) {
      const tops = sheets.map((el) => el.getBoundingClientRect().top);
      const offsets = sheets.map((el) => {
        const matrix = getComputedStyle(el).transform;
        return matrix === "none" ? 0 : new DOMMatrixReadOnly(matrix).m42;
      });
      cancel();
      update(value);
      sheets.forEach((el, i) => {
        const out = el.offsetHeight + 6,
          end = open ? 0 : out;
        const start = i && !reset ? offsets[i] : open ? out : 0;
        el.style.transform = `translateY(${end}px)`;
        el.setAttribute("aria-hidden", String(!open));
        el.inert = !open;
        if (reduced.matches) {
          readings[i].textContent = "";
          return;
        }
        const animation = el.animate([{ transform: `translateY(${start}px)` }, { transform: `translateY(${end}px)` }], {
          duration: 540,
          easing: "ease-out",
        });
        animation.currentTime = 0;
        animations.push(animation);
        if (!reset) readings[i].textContent = `跳变 ${+Math.abs(el.getBoundingClientRect().top - tops[i]).toFixed(1)} px`;
        else readings[i].textContent = "";
      });
      track();
      if (steps && animations.length) {
        // Interrupt the running animations. Slow playback and pause also affect the reversal.
        const watch = () => {
          if (animations[0].currentTime >= 225) move(!open, steps - 1);
          else frame = requestAnimationFrame(watch);
        };
        frame = requestAnimationFrame(watch);
      }
    }
    function menu(value) {
      cancel();
      update(value);
      menus.forEach((el, i) => {
        el.hidden = !open;
        const dialog = id === "dialog-motion";
        if (dialog) readings[i].textContent = "";
        if (!open || reduced.matches) return;
        el.style.transformOrigin = i && !dialog ? "bottom right" : "center";
        animations.push(
          el.animate(
            [
              { transform: i ? (dialog ? "scale(.96)" : "scale(.92)") : "scale(.1)", opacity: 0 },
              { transform: "scale(1)", opacity: 1 },
            ],
            { duration: i ? 190 : 480, easing: i ? "cubic-bezier(.2,.9,.3,1)" : "ease-in" }
          )
        );
        if (dialog) readings[i].textContent = "原速 " + animations.at(-1).effect.getTiming().duration + " ms";
      });
      track();
    }
    function stack() {
      cancel();
      if (!reduced.matches)
        stages.forEach((stage, i) =>
          stage.querySelectorAll(".ab-line").forEach((el, n) => {
            animations.push(
              el.animate(
                [
                  { opacity: 0, transform: "translateY(12px)" },
                  { opacity: 1, transform: "translateY(0)" },
                ],
                { duration: 240, delay: n * (i ? 55 : 270), fill: "backwards", easing: "ease-out" }
              )
            );
          })
        );
      track();
    }
    function replay() {
      trigger.hidden = slow.hidden = pause.hidden = reduced.matches;
      live.textContent = reduced.matches ? "已减少动态效果，显示最终状态" : "";
      if (id === "interrupt") move(true, 2, true);
      else if (id === "popup-origin" || id === "dialog-motion") menu(true);
      else stack();
    }
    stages.forEach((stage, i) => {
      if (id === "stagger") {
        on(stage, "click", (e) => {
          const row = e.target.closest(".ab-line");
          if (!row) return;
          const next = row.getAttribute("aria-pressed") !== "true";
          row.setAttribute("aria-pressed", String(next));
          row.querySelector("b").textContent = next ? "✓" : "＋";
          readings[i].textContent = "已选 " + stage.querySelectorAll('[aria-pressed="true"]').length + " 项";
        });
        return;
      }
      if (sheets[i])
        on(sheets[i], "click", (e) => {
          const option = e.target.closest("[data-filter]");
          if (!option) return;
          for (const choice of root.querySelectorAll("[data-filter]")) {
            choice.setAttribute("aria-pressed", String(choice.dataset.filter === option.dataset.filter));
          }
          live.textContent = "已选择" + option.dataset.filter;
        });
      on(toggles[i], "click", (event) => {
        if (id === "interrupt") return move(!open);
        menu(!open);
        if (open && event.detail === 0) menus[i].querySelector("button").focus({ preventScroll: true });
      });
      on(stage, "keydown", (e) => {
        if (e.key === "Escape" && open) {
          if (id === "interrupt") move(false);
          else menu(false);
          toggles[i].focus({ preventScroll: true });
        }
      });
      if (menus[i])
        on(menus[i], "click", (e) => {
          const option = e.target.closest("button");
          if (!option) return;
          if (id === "popup-origin") readings[i].textContent = option.textContent;
          menu(false);
          toggles[i].focus({ preventScroll: true });
        });
    });
    on(pause, "click", () => {
      const resume = animations.some((a) => a.playState === "paused");
      animations.forEach((a) => {
        if (a.playState !== "finished") resume ? a.play() : a.pause();
      });
      pause.textContent = resume ? "暂停" : "继续";
    });
    on(slow, "click", () => {
      rate = rate === 1 ? 0.25 : 1;
      slow.setAttribute("aria-pressed", String(rate !== 1));
      slow.textContent = rate === 1 ? "0.25× 慢放" : "1× 正常";
      animations.forEach((a) => (a.playbackRate = rate));
      if (pause.disabled) replay();
    });
    on(trigger, "click", replay);
    on(reduced, "change", () => {
      if (id === "stagger" || open) return replay();
      trigger.hidden = slow.hidden = pause.hidden = reduced.matches;
      live.textContent = reduced.matches ? "已减少动态效果，显示最终状态" : "";
      if (id === "interrupt") move(false, 0, true);
      else menu(false);
    });
    replay();
    return cancel;
  }

  function mount(root, item) {
    const id = item.id;
    const abort = new AbortController(),
      timers = new Set();
    const stages = [...root.querySelectorAll(".ab-stage")];
    const readings = [...root.querySelectorAll(".ab-reading")];
    const trigger = root.querySelector(".ab-trigger"),
      live = root.querySelector(".ab-live");
    const on = (target, type, fn, capture = false) => target.addEventListener(type, fn, { signal: abort.signal, capture });
    const extra = (text) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = text;
      button.className = "ab-secondary";
      live.before(button);
      return button;
    };
    const later = (ms, fn) => {
      const timer = setTimeout(() => {
        timers.delete(timer);
        fn();
      }, ms);
      timers.add(timer);
    };
    const cancelTasks = () => {
      timers.forEach(clearTimeout);
      timers.clear();
    };
    const context = {
      root,
      id,
      stages,
      readings,
      trigger,
      live,
      on,
      later,
      cancelTasks,
      extra,
      panel,
      line,
      grid,
      book,
      quotes,
      city,
    };
    let dispose;
    const state = { flip: false, busy: false, items: [3, 3], names: ["陈雨", "陈雨"], reminders: [false, false] };
    const resize = () => stages.forEach((stage, i) => measure(id, stage, readings[i]));
    const paint = () => {
      stages.forEach((stage, i) => {
        stage.innerHTML = scenes[id](Boolean(i), state);
        const action = stage.querySelector(".ab-cta");
        if (id === "keyboard-occlusion") stage.querySelector("input").value = state.names[i];
        if (id === "live-values") {
          action.setAttribute("aria-pressed", state.reminders[i]);
          action.textContent = state.reminders[i] ? "取消" : "提醒";
        }
        if (id === "loading") action.disabled = state.busy;
      });
      resize();
    };
    function activate(stage, i, e) {
      const hit = e.target.closest("[data-delta]");
      if (hit) {
        state.items[i] = Math.max(0, state.items[i] + Number(hit.dataset.delta));
        stage.querySelector(".ab-bar small").textContent = state.items[i] + " 项";
      }
      const action = e.target.closest("button.ab-cta");
      if (!action) return;
      if (id === "live-values") {
        state.reminders[i] = !state.reminders[i];
        action.textContent = state.reminders[i] ? "取消" : "提醒";
        action.setAttribute("aria-pressed", state.reminders[i]);
        live.textContent = state.reminders[i] ? "已设置本地提醒" : "已取消本地提醒";
        resize();
      } else if (id === "loading") {
        action.textContent = "已确认";
        action.disabled = true;
      } else if (id === "keyboard-occlusion") {
        action.textContent = "已保存";
      }
    }
    function notify(failed) {
      stages.forEach((stage, i) => {
        const host = stage.querySelector(".ab-toasts");
        host.replaceChildren();
        ["正在上传", "已上传 70%", failed ? "上传失败" : "上传完成"].forEach((message, n) => {
          const update = () => {
            const node = (i && host.lastElementChild) || host.appendChild(document.createElement("div"));
            node.textContent = message;
            readings[i].textContent = host.childElementCount + " 条通知";
            if (n === 2) trigger.textContent = failed ? "重试上传" : item.action;
          };
          if (n) later(n * 460, update);
          else update();
        });
      });
    }
    function run() {
      cancelTasks();
      if (id === "toast") return notify(false);
      state.flip = !state.flip;
      state.busy = id === "loading";
      paint();
      if (state.busy) {
        live.textContent = "正在加载摘要…";
        later(650, () => {
          state.busy = false;
          paint();
          live.textContent = "摘要已载入";
        });
      }
    }
    if (Object.hasOwn(GuideControls, id)) {
      dispose = GuideControls[id](context);
    } else {
      paint();
      if (root.querySelector(".ab-pause")) {
        dispose = playExample(context);
      } else {
        stages.forEach((stage, i) => {
          on(stage, "click", (event) => activate(stage, i, event));
          if (id === "keyboard-occlusion")
            on(stage, "input", (e) => {
              state.names[i] = e.target.value;
              stage.querySelector(".ab-cta").textContent = "保存";
            });
        });
        on(trigger, "click", run);
        if (id === "toast") {
          on(extra("模拟失败"), "click", () => {
            cancelTasks();
            notify(true);
          });
          notify(false);
        }
      }
    }
    const observer = new ResizeObserver(resize);
    stages.forEach((stage) => observer.observe(stage));
    // Every comparison plays by itself: the loop presses the main button while the card is on
    // screen and nobody is using it, and stands back for a few seconds after any input. It counts the
    // comparison clock's time, so a paused comparison is left alone and a slowed one gets its full run.
    const card = root.querySelector(".ab-card");
    let seen = true, quietUntil = 0, own = false;
    const busy = () => { if (!own) quietUntil = performance.now() + 6000; };
    for (const type of ["pointerdown", "pointermove", "keydown", "input", "wheel", "click"]) on(card, type, busy);
    const watch = new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; });
    watch.observe(card);
    const clock = GuideTips.clock, every = GuideTips.period.get(id) || 4200;
    let pressed = clock.performance.now();
    on(trigger, "click", () => { pressed = clock.performance.now(); });
    const loop = setInterval(() => {
      if (!seen || document.hidden || !clock.rate() || trigger.disabled || performance.now() < quietUntil) return;
      if (clock.performance.now() - pressed < every) return;
      own = true;
      trigger.click();
      own = false;
    }, 200);
    return () => {
      clearInterval(loop);
      watch.disconnect();
      abort.abort();
      cancelTasks();
      dispose?.();
      observer.disconnect();
    };
  }

  return { mount };
})();
