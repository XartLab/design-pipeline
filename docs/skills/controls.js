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
  return { market, sort, retry, "ime-commit": compose, "submit-once": submit, "latest-result": search };
})();
