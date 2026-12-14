// Event-driven components and forms. Each instance belongs to one comparison.
const GuideControls = (function () {
  "use strict";
  const side = (i) => (i ? "B" : "A");
  const tableHead = ["名称", "最新价", "成交量"];
  const input = (i, label, options = "") => `<input class="ab-field" aria-label="${side(i)} ${label}" ${options}>`;

  function market({ stages, book, panel, on, trigger, live }) {
    let level = 2;
    const max = Math.max(...book.map(([, size]) => Number(size)));
    stages.forEach((stage, i) => {
      const rows = book
        .map(([price, size], n) => {
          const plain = `<span>${price}</span><span>${size}</span>`;
          if (!i) return `<div class="ab-quote">${plain}</div>`;
          const name = n < 3 ? "卖" : "买";
          return `<button class="ab-quote ${n < 3 ? "ask" : "bid"}" data-level="${n}" aria-pressed="${n === level}" aria-label="选择${name}价 ${price} 数量 ${size}">
          <span>${name} ${price}</span><i class="ab-depth"><i style="width:${(100 * size) / max}%"></i></i><span>${size}</span></button>`;
        })
        .join("");
      stage.innerHTML = panel(
        "ETH / USD",
        `<div class="ab-book"><div class="ab-quote ab-col"><span>价格</span><span>数量</span></div>${rows}</div>
        <label class="ab-order">限价 ${input(i, "限价", `inputmode="decimal" maxlength="16" placeholder="手动填写" value="${i ? book[level][0] : ""}"`)}</label>`,
        "六档盘口"
      );
    });
    const field = stages[1].querySelector("input");
    const buttons = [...stages[1].querySelectorAll("[data-level]")];
    const highlight = () => buttons.forEach((button, i) => button.setAttribute("aria-pressed", field.value === book[i][0]));
    function choose(n) {
      level = n;
      field.value = book[n][0];
      highlight();
      live.textContent = "B 已填入 " + field.value;
    }
    buttons.forEach((button, n) => on(button, "click", () => choose(n)));
    on(field, "input", highlight);
    on(trigger, "click", () => choose((level + 1) % book.length));
  }

  function sort({ stages, quotes, panel, on, trigger, readings }) {
    const directions = ["原始顺序", "从高到低", "从低到高"];
    const arrows = ["↕", "↓", "↑"];
    let order = 1,
      selected = "ETH";
    const tables = stages.map((stage, i) => {
      stage.innerHTML = panel(
        "自选行情",
        `<table class="ab-table"><thead><tr><th>名称</th><th>最新价</th>
        <th>${i ? "<button data-sort>成交量</button>" : "成交量"}</th></tr></thead><tbody></tbody></table>
        <div class="ab-current"></div>`,
        "3 项"
      );
      const body = stage.querySelector("tbody");
      const rows = quotes.map(([code, price, volume]) => {
        const row = body.insertRow();
        row.innerHTML = `<td><button aria-label="${side(i)} 选择 ${code}">${code}</button></td><td>${price}</td><td>${volume}</td>`;
        on(row, "click", () => {
          selected = code;
          select();
        });
        return { code, volume, row };
      });
      return { rows, body, display: stage.querySelector(".ab-current") };
    });
    function select() {
      for (const { rows, display } of tables) {
        for (const { code, row } of rows) row.querySelector("button").setAttribute("aria-pressed", code === selected);
        display.textContent = "已选 " + selected;
      }
    }
    const header = stages[1].querySelector("[data-sort]");
    function render() {
      const rows = [...tables[1].rows];
      if (order) rows.sort((a, b) => (order === 1 ? -1 : 1) * (a.volume - b.volume));
      tables[1].body.append(...rows.map((entry) => entry.row));
      header.textContent = "成交量 " + arrows[order];
      header.parentElement.setAttribute("aria-sort", ["none", "descending", "ascending"][order]);
      readings[0].textContent = directions[0];
      readings[1].textContent = directions[order];
      trigger.textContent = order === 2 ? "还原顺序" : "切换排序";
    }
    const toggle = () => {
      order = (order + 1) % 3;
      render();
    };
    on(header, "click", toggle);
    on(trigger, "click", toggle);
    select();
    render();
  }

  function retry({ stages, quotes, panel, grid, on, trigger, readings, later }) {
    let pending = false,
      failed = true,
      revision = 0;
    const active = ["", "BTC"];
    const filters = stages.map((stage, i) => {
      stage.innerHTML = panel(
        "自选行情",
        `<div class="ab-filter"><select aria-label="${side(i)} 行情筛选">
        <option value="">全部</option>${[...quotes.map((row) => row[0]), "XRP"].map((code) => `<option>${code}</option>`).join("")}
        </select><button class="ab-small">刷新</button></div><div class="ab-results"></div><div class="ab-alert" role="status"></div>`,
        "本地模拟"
      );
      const select = stage.querySelector("select");
      on(select, "change", () => {
        active[1] = select.value;
        if (!failed) active[0] = select.value;
        render();
      });
      on(stage.querySelector("button"), "click", run);
      return select;
    });
    function render() {
      trigger.textContent = pending ? "更新中…" : failed ? "重试更新" : "模拟更新失败";
      trigger.setAttribute("aria-disabled", String(pending));
      stages.forEach((stage, i) => {
        const stale = failed && i;
        const lost = failed && !i;
        const filter = filters[i];
        filter.value = active[i];
        filter.disabled = Boolean(lost);
        const rows = quotes
          .filter(([code]) => !filter.value || code === filter.value)
          .map(([code, price, volume]) => [code, price, volume + revision]);
        stage.querySelector(".ab-results").innerHTML = lost
          ? '<div class="ab-empty">请求失败</div>'
          : rows.length
            ? grid([tableHead, ...rows])
            : '<div class="ab-empty">没有匹配项</div>';
        const action = stage.querySelector("button");
        action.textContent = pending ? "更新中" : failed ? "重试" : "刷新";
        action.setAttribute("aria-disabled", String(pending));
        stage.querySelector(".ab-alert").textContent = pending
          ? "正在更新行情…"
          : stale
            ? "更新失败 · 显示上次结果"
            : lost
              ? "已清空筛选和结果"
              : rows.length
                ? "已更新 · 第 " + (revision + 1) + " 版"
                : "切换到全部查看行情";
        readings[i].textContent = lost ? "无数据" : (filter.value || "全部") + " · " + rows.length + " 项";
      });
    }
    function run() {
      if (pending) return;
      pending = true;
      render();
      later(520, () => {
        pending = false;
        failed = !failed;
        if (failed) active[0] = "";
        else revision++;
        render();
      });
    }
    on(trigger, "click", run);
    render();
  }

  function compose({ stages, panel, on, trigger, readings, live }) {
    let confirming = true;
    const fields = stages.map((stage, i) => {
      stage.innerHTML = panel(
        "消息",
        `<div class="ab-chat"><div class="ab-bubble">会议在哪儿？</div><div class="ab-sent"></div></div>
        ${input(i, "消息草稿", 'maxlength="40" placeholder="输入后回车"')}`,
        "本地模拟"
      );
      const field = stage.querySelector("input");
      const sent = stage.querySelector(".ab-sent");
      let composing = false,
        count = 0;
      const report = () => (readings[i].textContent = `已发送 ${count} 条`);
      on(field, "compositionstart", () => {
        composing = true;
      });
      on(field, "compositionend", () => {
        composing = false;
      });
      on(field, "keydown", (e) => {
        if (e.key !== "Enter" || !field.value.trim()) return;
        if (i && (composing || e.isComposing || e.keyCode === 229 || e.repeat)) return;
        e.preventDefault();
        sent.textContent = field.value;
        field.value = "";
        count++;
        report();
      });
      return (confirm) => {
        if (confirm) {
          count = 0;
          sent.textContent = "";
          field.value = "上海";
          field.dispatchEvent(new CompositionEvent("compositionstart"));
        }
        field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", isComposing: confirm, cancelable: true }));
        if (confirm) field.dispatchEvent(new CompositionEvent("compositionend", { data: "上海" }));
        report();
      };
    });
    function advance() {
      fields.forEach((send) => send(confirming));
      trigger.textContent = confirming ? "再次回车发送" : "回车选词";
      live.textContent = confirming ? "第一次回车 · 选词" : "第二次回车 · 发送";
      confirming = !confirming;
    }
    on(trigger, "click", advance);
    advance();
  }

  function submit({ stages, panel, on, trigger, readings, later, extra }) {
    const fail = extra("模拟保存失败");
    const forms = stages.map((stage, i) => {
      stage.innerHTML = panel(
        "保存偏好",
        `<form class="ab-save">
        <label>提醒名称${input(i, "提醒名称", 'required value="价格提醒" maxlength="24"')}</label>
        <button class="ab-cta" type="submit">保存设置</button>
        <div class="ab-alert" role="status"></div></form>`,
        "本地模拟"
      );
      const form = stage.querySelector("form"),
        field = form.querySelector("input");
      const status = form.querySelector(".ab-alert"),
        button = form.querySelector("button");
      let count = 0,
        pending = 0,
        reject = false;
      on(form, "submit", (e) => {
        e.preventDefault();
        if (i && pending) return;
        const value = field.value;
        const failed = reject;
        count++;
        pending++;
        form.setAttribute("aria-busy", "true");
        if (i) button.setAttribute("aria-disabled", "true");
        trigger.disabled = fail.disabled = true;
        button.textContent = "保存中…";
        readings[i].textContent = `发起 ${count} 次`;
        status.textContent = "等待响应";
        later(850, () => {
          pending--;
          if (pending) return;
          if (!forms.some((f) => f.busy())) trigger.disabled = fail.disabled = false;
          form.setAttribute("aria-busy", "false");
          button.removeAttribute("aria-disabled");
          reject = false;
          button.textContent = failed ? "重试" : "保存设置";
          if (failed && !i) field.value = "";
          status.textContent = failed ? (i ? "保存失败 · 草稿已保留" : "保存失败 · 草稿已清空") : "已保存 · " + value;
        });
      });
      return {
        busy: () => pending > 0,
        start(error) {
          reject = error;
          count = 0;
          if (!field.value) field.value = "价格提醒";
          button.click();
          form.requestSubmit();
        },
      };
    });
    function simulate(error) {
      if (forms.some((f) => f.busy())) return;
      trigger.disabled = fail.disabled = true;
      forms.forEach((f) => f.start(error));
    }
    on(trigger, "click", () => simulate(false));
    on(fail, "click", () => simulate(true));
    simulate(false);
  }

  function search({ stages, panel, line, city, on, trigger, extra, later, live, readings }) {
    const previousError = extra("旧请求失败");
    let sequence = 0,
      batch = 0;
    const panels = stages.map((stage, i) => {
      stage.innerHTML = panel(
        "搜索站点",
        `${input(i, "搜索站点", 'type="search" placeholder="上海或深圳" maxlength="16"')}<div class="ab-list" role="status"></div>`,
        "本地模拟"
      );
      const field = stage.querySelector("input");
      on(field, "input", () => {
        batch++;
        request(field.value);
      });
      return { field, list: stage.querySelector(".ab-list") };
    });
    function request(value, fail = false) {
      const key = ++sequence,
        query = value.trim();
      const rows = Object.hasOwn(city, query) ? city[query] : [];
      panels.forEach(({ field, list }, i) => {
        if (field.value !== value) field.value = value;
        list.textContent = query ? "搜索中…" : "请输入城市";
        readings[i].textContent = query ? "等待响应" : "已清空";
      });
      if (!query) return;
      later(query === "上海" ? 1250 : 330, () => {
        panels.forEach(({ list }, i) => {
          if (i && key !== sequence) return;
          if (fail || !rows.length) list.textContent = fail ? "未能更新站点" : "没有匹配的站点";
          else list.innerHTML = rows.map((name) => line(name, query)).join("");
          readings[i].textContent = fail ? "请求失败" : rows.length ? query + "的结果" : "没有结果";
        });
      });
    }
    function run(error = false) {
      const current = ++batch;
      request("上海", error);
      later(180, () => {
        if (current === batch) request("深圳");
      });
      live.textContent = error ? "上海 → 深圳 · 上海的请求最后失败" : "上海 → 深圳 · 上海的结果晚到";
    }
    on(trigger, "click", () => run());
    on(previousError, "click", () => run(true));
    run();
  }

  function keyRepeat({ stages, panel, on, trigger, readings, later, cancelTasks, quotes }) {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const rows = [...quotes, ["AVAX", "38.56"]];
    let current = 0;
    const lists = stages.map((stage, i) => {
      stage.innerHTML = panel(
        "选择行情",
        `<div role="listbox" aria-label="${side(i)} 选择行情" tabindex="0" class="ab-keys-list">
         <i aria-hidden="true"></i>
         ${rows.map(([code, price], j) => `<div role="option" id="quote-${i}-${j}" class="ab-line"><span>${code}</span><b>${price}</b></div>`).join("")}</div>`,
        "↑ ↓"
      );
      const list = stage.querySelector("[role=listbox]");
      const options = [...list.querySelectorAll("[role=option]")];
      on(list, "keydown", (e) => {
        const keys = { ArrowDown: current + 1, ArrowUp: current - 1, Home: 0, End: rows.length - 1 };
        if (!Object.hasOwn(keys, e.key) || e.altKey || e.ctrlKey || e.metaKey) return;
        e.preventDefault();
        cancelTasks();
        choose(Math.max(0, Math.min(keys[e.key], rows.length - 1)));
      });
      on(list, "click", (e) => {
        const index = options.indexOf(e.target.closest("[role=option]"));
        if (index < 0) return;
        cancelTasks();
        list.focus({ preventScroll: true });
        choose(index);
      });
      return { list, options, mark: list.querySelector("i") };
    });
    function choose(index, instant = false) {
      current = index;
      lists.forEach(({ list, options, mark }, i) => {
        const from = getComputedStyle(mark).transform;
        const to = `translateY(${options[index].offsetTop}px)`;
        mark.getAnimations().forEach((a) => a.cancel());
        mark.style.transform = to;
        if (!i && !instant && !reduced.matches)
          mark.animate([{ transform: from }, { transform: to }], { duration: 300, easing: "ease-out" });
        options.forEach((option, j) => option.setAttribute("aria-selected", String(j === index)));
        list.setAttribute("aria-activedescendant", options[index].id);
        const gap = Math.abs(mark.getBoundingClientRect().top - options[index].getBoundingClientRect().top);
        readings[i].textContent = instant ? "选中 " + rows[index][0] : `${rows[index][0]} · 初始偏移 ${Math.round(gap)} px`;
      });
    }
    on(reduced, "change", () => choose(current, true));
    on(trigger, "click", () => {
      cancelTasks();
      choose(0, true);
      for (let j = 1; j < rows.length; j++) later(85 * j, () => choose(j));
    });
    choose(0, true);
  }

  function confirmCopy({ stages, quotes, panel, on, trigger, readings, live }) {
    let current = 0;
    const forms = stages.map((stage, i) => {
      stage.innerHTML = panel(
        "编辑自选",
        `<div class="ab-confirm"><strong></strong><p></p><div><button class="ab-small">取消</button><button class="ab-cta"></button></div></div>`,
        "本地模拟"
      );
      const cancel = stage.querySelector(".ab-small");
      const confirm = stage.querySelector(".ab-cta");
      on(cancel, "click", () => show("kept", i));
      on(confirm, "click", () => show(confirm.dataset.next, i));
      on(stage, "keydown", (e) => {
        if (e.key === "Escape" && !cancel.hidden) show("kept", i);
      });
      return { cancel, confirm, title: stage.querySelector("strong"), description: stage.querySelector("p") };
    });
    function show(state, source) {
      const code = quotes[current][0];
      const removed = state === "removed";
      const ready = state === "ask";
      const remaining = quotes.filter(([symbol]) => !removed || code !== symbol).map(([symbol]) => symbol);
      forms.forEach(({ cancel, confirm, title, description }, i) => {
        title.textContent = ready ? (i ? `从自选移除 ${code}？` : "确认操作？") : removed ? `已移除 ${code}` : `已保留 ${code}`;
        description.textContent = ready
          ? i
            ? "只更改这份列表，移除后可以撤销。"
            : "是否要继续当前操作？"
          : remaining.join(" · ");
        cancel.hidden = !ready;
        confirm.dataset.next = ready ? "removed" : "ask";
        confirm.textContent = ready ? (i ? `移除 ${code}` : "确定") : removed ? "撤销" : "再次编辑";
        readings[i].textContent = "自选 " + remaining.length + " 项";
      });
      if (source !== undefined) {
        forms[source].confirm.focus({ preventScroll: true });
        live.textContent = forms[1].title.textContent;
      }
    }
    on(trigger, "click", () => {
      current = (current + 1) % quotes.length;
      show("ask");
    });
    show("ask");
  }

  function nestedRadius({ stages, on, trigger, readings }) {
    const panels = stages.map((stage, i) => {
      stage.innerHTML = `<div class="ab-radius">
        <div class="ab-frame"><div class="ab-inset" aria-hidden="true">
          ${[27, 42, 38, 51, 67, 48, 61, 53, 74, 88, 69, 84].map((n) => `<i style="height:${n}%"></i>`).join("")}
        </div></div>
        <label>间距 <output></output><input type="range" min="4" max="20" step="1" aria-label="${side(i)} 卡片内边距"></label>
      </div>`;
      const slider = stage.querySelector("input");
      on(slider, "input", () => setInset(slider.valueAsNumber));
      return {
        slider,
        frame: stage.querySelector(".ab-frame"),
        inset: stage.querySelector(".ab-inset"),
        value: stage.querySelector("output"),
      };
    });
    function setInset(px) {
      panels.forEach(({ slider, frame, inset, value }, i) => {
        slider.value = px;
        slider.setAttribute("aria-valuetext", px + " 像素");
        frame.style.setProperty("--gap", px + "px");
        value.value = px + " px";
        readings[i].textContent = "内圆角 " + getComputedStyle(inset).borderTopLeftRadius;
      });
    }
    on(trigger, "click", () => setInset(panels[0].slider.valueAsNumber >= 12 ? 6 : 18));
    setInset(14);
  }

  function swipe({ stages, on, trigger, readings, live, extra, later, cancelTasks }) {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const undo = extra("还原");
    let drag = null;
    const cards = stages.map((stage, i) => {
      stage.innerHTML = `<div class="ab-swipe"><div><button type="button"></button></div><small>向右拖动，或按回车</small></div>`;
      const card = stage.querySelector("button");
      let dragged = false;
      on(card, "pointerdown", (e) => {
        if (drag || e.button !== 0 || !e.isPrimary) return;
        dragged = card.dataset.state !== "archived";
        if (!dragged) return;
        cancelTasks();
        const origin = new DOMMatrixReadOnly(
          getComputedStyle(card).transform === "none" ? undefined : getComputedStyle(card).transform
        ).m41;
        drag = { id: e.pointerId, card, start: e.clientX, origin, history: [], distance: 0 };
        card.setPointerCapture(e.pointerId);
        cards.forEach((c, j) => {
          stop(c);
          paint(j, false);
        });
        track(e);
      });
      on(card, "pointermove", track);
      on(card, "pointerup", (e) => {
        if (drag?.id !== e.pointerId) return;
        track(e);
        const { distance, origin, history } = drag;
        const [first] = history,
          last = history.at(-1);
        // A coarse event clock can give several samples the same time. In that case use distance alone.
        const elapsed = last.t - first.t;
        const velocity = elapsed > 0 ? (last.x - first.x) / elapsed : 0;
        drag = null;
        if (Math.abs(distance) < 4 && origin < 1) {
          dragged = false;
          return reset();
        }
        release(origin + distance, velocity);
      });
      for (const event of ["lostpointercapture", "pointercancel"])
        on(card, event, (e) => {
          if (drag?.id === e.pointerId) reset();
        });
      on(card, "keydown", (e) => {
        if (e.key === "Escape") reset();
      });
      on(card, "click", (e) => {
        // A completed or cancelled drag may also produce a click, including with reduced motion.
        if (drag || (e.detail && dragged)) return;
        if (card.dataset.state === "archived") reset();
        else {
          reset();
          release(card.offsetWidth, 0);
        }
      });
      return card;
    });
    function stop(card) {
      card.getAnimations().forEach((a) => {
        a.onfinish = null;
        a.cancel();
      });
      card.style.transform = "";
    }
    function paint(i, archived) {
      const card = cards[i];
      card.dataset.state = archived ? "archived" : "ready";
      card.setAttribute("aria-label", side(i) + (archived ? " 撤销归档" : " 归档 ETH 提醒"));
      stages[i].querySelector("small").textContent = archived ? "点击或按回车撤销" : "向右拖动，或按回车";
      card.innerHTML = archived ? "<b>已归档</b><span>撤销</span>" : "<b>ETH 价格提醒</b><span>3,210 →</span>";
      readings[i].textContent = archived ? "已归档" : "待处理";
    }
    function reset() {
      cancelTasks();
      const held = drag;
      drag = null;
      if (held?.card.hasPointerCapture(held.id)) held.card.releasePointerCapture(held.id);
      cards.forEach((c, i) => {
        stop(c);
        paint(i, false);
      });
      live.textContent = "提醒已还原";
    }
    function track(e) {
      if (drag?.id !== e.pointerId) return;
      drag.distance = e.clientX - drag.start;
      const x = drag.origin + drag.distance;
      // Old movement must not turn a pause before release into a flick.
      drag.history = drag.history.filter((p) => e.timeStamp - p.t <= 100);
      drag.history.push({ x, t: e.timeStamp });
      cards.forEach((c, i) => {
        const width = c.offsetWidth;
        const dx = x < 0 ? x * 0.12 : x > width ? width + (x - width) * 0.12 : x;
        c.style.transform = `translateX(${dx}px)`;
        readings[i].textContent = Math.max(0, Math.min(100, Math.round((100 * dx) / width))) + "%";
      });
    }
    function release(x, speed) {
      const results = cards.map((card, i) => {
        const width = card.offsetWidth;
        const archived = x >= width * 0.45 || Boolean(i && x >= 10 && speed > 0.5 && x + speed * 150 >= width * 0.45);
        const from = card.style.transform || "none";
        stop(card);
        const complete = () => paint(i, archived);
        if (reduced.matches) complete();
        else {
          const end = archived ? width : 0;
          const ms = archived ? Math.max(95, Math.min(210, (width - x) / Math.max(0.1, speed))) : 170;
          const animation = card.animate([{ transform: from }, { transform: `translateX(${end}px)` }], {
            duration: ms,
            easing: "ease-out",
          });
          animation.onfinish = () => {
            if (card.isConnected && !drag) complete();
          };
        }
        return archived ? "已归档" : "回位";
      });
      live.textContent = "A " + results[0] + "，B " + results[1];
    }
    on(undo, "click", reset);
    on(trigger, "click", () => {
      reset();
      const x = cards[0].offsetWidth * 0.25;
      const ms = 70;
      cards.forEach((c) => {
        c.style.transform = `translateX(${x}px)`;
        if (!reduced.matches) c.animate([{ transform: "none" }, { transform: c.style.transform }], { duration: ms });
      });
      later(ms, () => release(x, x / ms));
    });
    on(reduced, "change", () => {
      if (reduced.matches) cards.forEach((c) => c.getAnimations().forEach((a) => a.finish()));
    });
    reset();
    return () => cards.forEach(stop);
  }

  return {
    ...DesignStudies,
    market,
    sort,
    retry,
    swipe,
    "ime-commit": compose,
    "submit-once": submit,
    "latest-result": search,
    "key-repeat": keyRepeat,
    "confirm-copy": confirmCopy,
    "nested-radius": nestedRadius,
  };
})();
