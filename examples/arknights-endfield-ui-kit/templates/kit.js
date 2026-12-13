// Relay Terminal interactions: tabs, the takeover dialog, toasts, and a demo value tick. No library; CSS owns
// every animation, this file only toggles attributes and classes.
"use strict";

document.addEventListener("DOMContentLoaded", () => {
  // Tabs: click and arrow keys (Home / End too), roving tabindex, disabled tabs skipped.
  for (const root of document.querySelectorAll("[data-tabs]")) {
    const tabs = [...root.querySelectorAll('[role="tab"]')];
    const select = (tab) => {
      for (const t of tabs) {
        const on = t === tab;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
      }
      tab.focus();
    };
    root.addEventListener("click", (e) => {
      const tab = e.target.closest('[role="tab"]');
      if (tab && !tab.disabled) select(tab);
    });
    root.addEventListener("keydown", (e) => {
      const live = tabs.filter((t) => !t.disabled);
      const i = live.indexOf(document.activeElement);
      if (i < 0) return;
      const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: live.length - 1 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      select(live[(next + live.length) % live.length]);
    });
  }

  // Toasts.
  const toasts = document.querySelector(".bz-toasts");
  const toast = (title, text, kind = "run") => {
    if (!toasts) return;
    const li = document.createElement("li");
    li.className = `bz-toast bz-toast--${kind === "alert" ? "alert" : "info"}`;
    li.setAttribute("role", "status");
    li.innerHTML = `<span class="bz-lamp bz-lamp--${kind}" aria-hidden="true"></span><div><p class="bz-toast__title body-strong"></p><p class="bz-toast__text body"></p></div><button class="bz-iconbtn" type="button" aria-label="关闭"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18"/></svg></button>`;
    li.querySelector(".bz-toast__title").textContent = title;
    li.querySelector(".bz-toast__text").textContent = text;
    toasts.append(li);
    setTimeout(() => li.remove(), 6000);
  };
  document.addEventListener("click", (e) => {
    const close = e.target.closest(".bz-toast .bz-iconbtn");
    if (close) close.closest(".bz-toast").remove();
    const opener = e.target.closest("[data-open]");
    if (opener) document.getElementById(opener.dataset.open)?.showModal();
  });

  // The takeover dialog reports its result as a toast; the exit is a hard cut (no exit animation).
  for (const dlg of document.querySelectorAll("dialog.bz-dialog")) {
    dlg.addEventListener("close", () => {
      if (dlg.returnValue === "ok") toast("H-03 已停车", "刹车锁定，等待人工复位", "pause");
    });
  }

  // A value change: the H-01 reading moves every few seconds and gets one 300ms underlay (cause 1 in MOTION.md).
  const value = document.querySelector(".bz-row--run .bz-row__value .readout");
  if (value) {
    let v = Number(value.textContent);
    setInterval(() => {
      v = Math.max(0, v + (Math.random() - 0.45) * 6);
      value.textContent = v.toFixed(1);
      value.classList.remove("is-changed");
      void value.offsetWidth;
      value.classList.add("is-changed");
    }, 4000);
  }
});
