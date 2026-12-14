// Interactive examples for Design Engineering and Choreograph.
const DesignStudies = (() => {
  // One clock for both sides. Pausing, seeking and tab visibility never
  // advance a second, independent animation behind the visible drawing.
  function playback(ctx, duration, still, draw, beforePlay = () => {}) {
    const { root, trigger, live, on } = ctx;
    const pause = root.querySelector(".ab-pause");
    const slow = root.querySelector(".ab-slow");
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const track = document.createElement("input");
    track.type = "range";
    track.min = 0;
    track.max = duration;
    track.step = 10;
    track.className = "study-time";
    track.setAttribute("aria-label", "同步查看两侧的动画进度");
    slow.after(track);
    let position = 0, speed = 1, frame = 0, previous, endpoint, visible = false, paused = false;
    function paint(time) {
      position = time;
      track.value = Math.round(time / 10) * 10;
      track.style.setProperty("--progress", (100 * time / duration) + "%");
      track.setAttribute("aria-valuetext", Math.round(time) + " 毫秒");
      draw(time, reduce.matches);
    }
    function tick(now) {
      if (previous !== undefined) {
        const next = position + (now - previous) * speed;
        if (endpoint !== undefined && next >= endpoint) {
          paint(endpoint);
          endpoint = undefined;
          setPaused(true);
          return;
        }
        paint(next % duration);
      }
      previous = now;
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(frame);
      previous = undefined;
      if (!paused && !reduce.matches && visible && !document.hidden) frame = requestAnimationFrame(tick);
      pause.textContent = paused ? "继续" : "暂停";
    }
    function setPaused(value) {
      paused = value;
      sync();
    }
    function reset() {
      endpoint = undefined;
      beforePlay();
    }
    function adapt() {
      reset();
      pause.hidden = slow.hidden = trigger.hidden = reduce.matches;
      live.textContent = reduce.matches ? "静态对比，可拖动查看关键帧" : "";
      paint(reduce.matches ? still : 0);
      setPaused(false);
    }
    on(reduce, "change", adapt);
    on(document, "visibilitychange", sync);
    on(trigger, "click", () => {
      reset();
      paint(0);
      setPaused(false);
    });
    on(pause, "click", () => {
      if (paused) {
        beforePlay();
        paint(position);
      }
      setPaused(!paused);
    });
    on(track, "input", () => {
      reset();
      setPaused(true);
      paint(Number(track.value));
    });
    on(slow, "click", () => {
      speed = speed === 1 ? .25 : 1;
      slow.setAttribute("aria-pressed", String(speed !== 1));
    });
    const observer = new IntersectionObserver(entries => {
      visible = entries[entries.length - 1].isIntersecting;
      sync();
    });
    observer.observe(root);
    adapt();
    return {
      pause: () => setPaused(true),
      playSegment(from, to) {
        endpoint = to;
        paint(reduce.matches ? to : from);
        setPaused(reduce.matches);
      },
      stop: () => {
        observer.disconnect();
        cancelAnimationFrame(frame);
      },
    };
  }

  const clamp = x => Math.max(0, Math.min(x, 1));
  function smooth(x) {
    const t = clamp(x);
    return t * t * (3 - 2 * t);
  }

  // Identical contours, guides and loop length. Only the timing changes.
  function geometry(ctx) {
    const { stages, readings } = ctx;
    const paths = [
      "M98 92 H48 V142 H98 Z",
      "M64 94 A26 26 0 1 1 116 94 A26 26 0 1 1 64 94 Z",
      "M88 92 L118 42 L148 92 Z",
    ];
    const outlines = stages.map((stage, side) => {
      readings[side].textContent = side ? "交叠编排" : "同起同落";
      stage.innerHTML = `<div class="geometry-study">
        <svg viewBox="0 0 196 184" fill="none" aria-hidden="true">
          <g class="drawing-guides">
            <rect x="48" y="42" width="100" height="100" stroke-dasharray="2.5 4"/>
            <path d="M98 9V175M15 92H181" stroke-dasharray="5 5"/>
            <path d="M45 42h6m-3 -3v6m97 97h6m-3 -3v6M95 92h6m-3 -3v6"/>
          </g>
          ${paths.map(d => `<path class="drawing-line" d="${d}" pathLength="1" stroke-dasharray="1 1"/>`).join("")}
        </svg>
        <span>正在载入工作区</span>
      </div>`;
      return Array.from(stage.querySelectorAll(".drawing-line"));
    });
    const start = [0, 255, 445];
    const end = [0, 145, 235];
    function draw(t) {
      outlines.forEach((lines, side) => lines.forEach((line, i) => {
        const enter = smooth((t - 90 - (side ? start[i] : 0)) / (side ? [760, 675, 580][i] : 780));
        const exit = smooth((t - 1950 - (side ? end[i] : 0)) / 730);
        const length = enter - exit;
        line.style.strokeDashoffset = String(1 - enter - exit);
        line.style.strokeOpacity = String(clamp(length * 16));
        line.style.fillOpacity = String(smooth((length - .55) / .45));
      }));
    }
    return playback(ctx, 3180, 1550, draw).stop;
  }

  function tooltip(ctx) {
    const { stages, readings, on, later, cancelTasks, live } = ctx;
    const names = ["加粗", "斜体", "下划线", "删除线", "行内代码"];
    const icons = [
      "M7 4h6a4 4 0 0 1 0 8H7zm0 8h7a4 4 0 0 1 0 8H7z",
      "M10 4h9M5 20h9M14.5 4l-5 16",
      "M6 4v7a6 6 0 0 0 12 0V4M5 21h14",
      "M17 6c-2-4-10-3-10 1 0 2 1 3 4 4m3 2c2 .5 3 1.5 3 3 0 5-9 5-11 1M3 12h18",
      "M8 7l-5 5 5 5m8-10 5 5-5 5m-3-13-2 16",
    ];
    const groups = stages.map((stage, side) => {
      stage.innerHTML = `<div class="hint-tools" role="group" aria-label="${side ? "B" : "A"} 格式工具">
        ${names.map((name, i) => `<button type="button" data-index="${i}" aria-label="${name}" aria-pressed="false">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[i]}"/></svg>
          <span role="tooltip" id="hint-${side}-${i}" hidden>${name}</span>
        </button>`).join("")}
        <svg class="hint-pointer" viewBox="0 0 24 28" aria-hidden="true"><path d="M3 2l17 14-8 .4L7 24z"/></svg>
      </div>`;
      return stage.firstElementChild;
    });
    const buttons = groups.map(group => Array.from(group.querySelectorAll("button")));
    const hints = buttons.map(row => row.map(button => button.querySelector("span")));
    const pointers = groups.map(group => group.querySelector(".hint-pointer"));
    const delay = 500;
    let current = -1, warm = false, manual = false, closed = false;
    function show(i, openA, openB, instant = false, elapsed) {
      buttons.forEach((row, side) => {
        const open = side ? openB : openA;
        row.forEach((button, index) => {
          const tip = hints[side][index];
          const active = index === i;
          const shown = active && open;
          button.classList.toggle("hint-over", active);
          if (shown) {
            const skip = instant === "both" || (side === 1 && instant);
            tip.classList.toggle("instant", skip);
            tip.classList.toggle("seek", elapsed !== undefined);
            if (!skip && elapsed !== undefined) tip.style.animationDelay = -Math.min(elapsed, 125) + "ms";
            else tip.style.removeProperty("animation-delay");
          }
          if (tip.hidden === shown) {
            tip.hidden = !shown;
            if (shown) button.setAttribute("aria-describedby", tip.id);
            else button.removeAttribute("aria-describedby");
          }
        });
        const label = i < 0 ? "" : open ? names[i] : "等待中";
        if (readings[side].textContent !== label) readings[side].textContent = label;
      });
    }
    // The preview shares its exact behavior with manual hover. Both controls
    // wait until the first hint was actually shown. A sweep alone stays cold.
    const arrivals = [420, 1550, 2020, 2420, 2840];
    function draw(t, reduced) {
      const i = arrivals.findLastIndex(time => t >= time);
      const active = i >= 0 && t < 4030;
      let x = smooth(t / arrivals[0]) - 1;
      if (active) {
        const next = arrivals[i + 1] ?? 4030;
        x = i + smooth((t - next + 150) / 150);
      } else if (t >= 4030) x = 5 + smooth((t - 4030) / 350);
      pointers.forEach(pointer => {
        pointer.toggleAttribute("hidden", reduced || t > 4320);
        pointer.style.setProperty("--pos", x);
      });
      const due = active && t - arrivals[i] >= delay;
      show(active ? i : -1, due, due || (active && i > 0), i > 0, due ? t - arrivals[i] - delay : 0);
    }
    function clear() {
      cancelTasks();
      current = -1;
      warm = false;
      manual = false;
      closed = false;
      show(-1, false, false);
    }
    const clock = playback(ctx, 4740, 1820, draw, clear);
    function enter(i, focus = false) {
      if (manual && i === current && !focus) return;
      if (!manual) {
        clear();
        manual = true;
        clock.pause();
        pointers.forEach(p => { p.setAttribute("hidden", ""); });
      }
      cancelTasks();
      closed = false;
      current = i;
      if (focus) {
        show(i, true, true, "both");
        return;
      }
      show(i, false, warm, warm);
      later(delay, () => {
        if (closed || !manual || current !== i) return;
        show(i, true, true, warm);
        warm = true;
      });
    }
    groups.forEach((group, side) => {
      buttons[side].forEach((button, i) => {
        on(button, "pointerenter", event => { if (event.pointerType !== "touch") enter(i); });
        on(button, "focus", () => { if (button.matches(":focus-visible")) enter(i, true); });
        on(button, "click", () => {
          const pressed = button.getAttribute("aria-pressed") !== "true";
          buttons.forEach(row => row[i].setAttribute("aria-pressed", String(pressed)));
          live.textContent = (pressed ? "启用" : "取消") + names[i];
        });
      });
      on(group, "pointerleave", () => { if (manual && !group.querySelector(":focus-visible")) clear(); });
      on(group, "focusout", event => {
        if (!group.contains(event.relatedTarget) && manual) clear();
      });
    });
    on(document, "keydown", event => {
      if (event.key === "Escape" && manual) {
        cancelTasks();
        closed = true;
        warm = false;
        show(-1, false, false);
      }
    });
    return clock.stop;
  }

  function press({ stages, readings, trigger, live, on, later, cancelTasks }) {
    const buttons = stages.map(stage => {
      stage.innerHTML = `<button type="button" class="press-save"><span>保存</span></button>`;
      return stage.firstElementChild;
    });
    let held = false, count = 0, pending = false;
    function paint(label) {
      buttons.forEach((button, side) => {
        button.classList.toggle("is-down", held && side === 1);
        button.firstElementChild.textContent = label;
        button.setAttribute("aria-disabled", String(pending));
        readings[side].textContent = held && side ? "已按下" : `已保存 ${count} 次`;
      });
      trigger.disabled = pending;
    }
    function contact() {
      if (pending) return;
      cancelTasks();
      held = true;
      paint("保存");
    }
    function cancel() {
      if (!held) return;
      cancelTasks();
      held = false;
      paint("保存");
    }
    function save() {
      if (pending) return;
      cancelTasks();
      held = false;
      pending = true;
      paint("保存中…");
      later(550, () => {
        count++;
        pending = false;
        paint("已保存");
        live.textContent = `已保存 ${count} 次`;
        later(950, () => paint("保存"));
      });
    }
    buttons.forEach(button => {
      on(button, "pointerdown", event => { if (event.isPrimary && event.button === 0) contact(); });
      on(button, "pointercancel", cancel);
      on(button, "pointerleave", cancel);
      on(button, "blur", cancel);
      on(button, "keydown", event => {
        if (event.key === " " && !event.repeat) contact();
        if (event.key === "Enter" && event.repeat) event.preventDefault();
      });
      on(button, "click", save);
    });
    on(document, "pointerup", cancel);
    on(window, "blur", cancel);
    on(trigger, "click", () => {
      contact();
      later(720, save);
    });
    paint("保存");
  }

  function upload(ctx) {
    const { stages, readings, on } = ctx;
    const shapes = stages.map(stage => {
      stage.innerHTML = `<button type="button" class="transfer" aria-label="展开上传详情">
        <span class="transfer-short"><i></i>上传中<span>42%</span></span>
        <span class="transfer-details"><span><b>资源包.zip</b><span>42%</span></span>
          <span class="transfer-bar"></span><small>8.4 MB / 20 MB</small></span>
      </button>`;
      return stage.firstElementChild;
    });
    const openAt = 570, closeAt = 2240, span = 360;
    const finish = closeAt + span;
    let progress = 0, opening = true;
    function draw(t) {
      progress = clamp(Math.min(t - openAt, finish - t) / span);
      opening = t < closeAt;
      const size = smooth(progress);
      shapes.forEach((shape, i) => {
        const old = 1 - (i ? smooth(progress * 4) : size);
        const next = i ? smooth((progress - .25) / .65) : size;
        shape.style.setProperty("--size", size);
        shape.style.setProperty("--out", old);
        shape.style.setProperty("--in", next);
        const expanded = progress === 1 || (progress > 0 && opening);
        shape.setAttribute("aria-expanded", String(expanded));
        shape.setAttribute("aria-label", expanded ? "收起上传详情" : "展开上传详情");
        const label = old > 0 && next > 0 ? "两层文字" : next > 0 ? "上传详情" : "上传中";
        if (readings[i].textContent !== label) readings[i].textContent = label;
      });
    }
    const clock = playback(ctx, 3270, 1380, draw);
    shapes.forEach(shape => on(shape, "click", () => {
      // Reflect the current time into the other direction, preserving the frame.
      if (progress === 1 || (progress > 0 && opening)) clock.playSegment(finish - progress * span, finish);
      else clock.playSegment(openAt + progress * span, openAt + span);
    }));
    return clock.stop;
  }

  function livePrices({ stages, readings, trigger, on, live }) {
    const names = ["ETH", "BTC", "SOL"];
    const quotes = [[321085, 6743010, 14236], [321092, 6742980, 14238], [321074, 6743120, 14231]];
    let index = 0;
    const rows = stages.map((stage, side) => {
      stage.innerHTML = `<div class="tick-table">${names.map(name =>
        `<div><b>${name}</b><span><i></i><strong></strong></span></div>`).join("")}</div>`;
      readings[side].textContent = side ? "标记价格" : "整行变色";
      return Array.from(stage.firstElementChild.children);
    });
    function update() {
      const previous = quotes[(index + quotes.length - 1) % quotes.length];
      rows.forEach(group => group.forEach((row, i) => {
        const price = quotes[index][i];
        const rising = price > previous[i];
        row.classList.toggle("up", rising);
        row.querySelector("i").textContent = rising ? "↑" : "↓";
        row.querySelector("strong").textContent = (price / 100).toFixed(2);
      }));
    }
    on(trigger, "click", () => {
      index = (index + 1) % quotes.length;
      update();
      live.textContent = "已更新第 " + (index + 1) + " 组报价";
    });
    update();
  }
  return { tooltip, press, geometry, upload, "live-prices": livePrices };
})();
