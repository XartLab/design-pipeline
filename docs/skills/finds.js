// Comparisons rebuilt from reference work the user picked, registered like the tips (GuideTips.add).
// storage-scan follows keshav's storage scanner: https://designeer.xyz/finds/kshvbgde-2120782192385355974
(() => {
  "use strict";
  const { add, slider, side, still } = GuideTips;
  const { requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, performance } = GuideTips.clock;

  // name, size in GB, colour, note shown while the row is pointed at
  const parts = [
    ["应用", 52.6, "#4c8dff", "已安装的应用和它们的支持文件。"],
    ["开发", 36.3, "#34d058", "模拟器、构建产物和工具链。"],
    ["照片", 58.6, "#f0489b", "照片图库里的原片和缩略图。"],
    ["影片", 44.1, "#8f63f5", "影片文件夹和录屏。"],
    ["文稿", 41.7, "#2bcbe0", "文稿和桌面上的文件。"],
    ["音乐", 12.1, "#f5c518", "已下载的音乐和播客。"],
    ["系统数据", 34.2, "#c3c6cf", "日志、本地快照和交换文件，由系统管理。"],
    ["缓存", 46.8, "#ff8a1f", "应用需要时会重建。"],
    ["废纸篓", 31.4, "#f2453d", "已删除、还没清倒的文件。"],
  ];
  const disk = 512, rows = 14, headroom = 30;
  const kept = { 7: 1.2, 8: 0 }; // what is left of a part once it is cleared
  const paths = [
    "~/Library/Developer/CoreSimulator/Devices", "~/Library/Caches/com.apple.Safari", "/Applications/Xcode.app/Contents",
    "~/Pictures/Photos Library.photoslibrary", "~/Movies/录屏 08-14.mov", "~/Documents/报价单/2026", "~/Music/Music/Media",
    "/private/var/vm/swapfile2", "~/Library/Caches/Homebrew/downloads", "~/.Trash/设计稿 v3.fig", "~/Library/Logs/DiagnosticReports",
  ];
  const fill = Array.from({ length: rows }, (_, r) => 0.22 + 0.78 * Math.pow(r / (rows - 1), 2.4)); // fuller toward the bottom
  const mix = (hex, toward, amount) => {
    const n = parseInt(hex.slice(1), 16);
    const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (toward - v) * amount));
    return `${c[0]} ${c[1]} ${c[2]}`;
  };
  const hash = (c, r) => {
    const v = Math.sin(c * 127.1 + r * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
  const gb = (v) => v.toFixed(1) + " GB";

  function storageScan({ stages, readings, trigger, live, on }) {
    const used = parts.reduce((sum, part) => sum + part[1], 0);
    stages.forEach((stage, i) => {
      stage.innerHTML = `<div class="fd-scan" role="group" aria-label="${side(i)} 存储占用">
        <p class="fd-total"><b>—</b><span>/ ${disk} GB 已用</span></p>
        <p class="fd-status"><span></span><code></code></p>
        <div class="fd-bar">${i ? "<canvas></canvas>" : `<div class="fd-flat">${parts.map((part) => `<i style="background:${part[2]}"></i>`).join("")}</div><span class="fd-spin"></span>`}</div>
        <ul class="fd-legend">${parts.map((part, k) => `<li data-k="${k}"${i ? ' tabindex="0"' : ""}><i style="background:${part[2]}"></i><span>${part[0]}</span><b>—</b></li>`).join("")}</ul>
        <div class="fd-foot"><span></span><button type="button" class="fd-clear" aria-label="${side(i)} 清理缓存" hidden>清理缓存</button></div>
      </div>`;
    });
    const view = stages.map((stage) => ({
      total: stage.querySelector(".fd-total b"), status: stage.querySelector(".fd-status span"), path: stage.querySelector(".fd-status code"),
      values: [...stage.querySelectorAll(".fd-legend b")], items: [...stage.querySelectorAll(".fd-legend li")],
      foot: stage.querySelector(".fd-foot span"), clear: stage.querySelector(".fd-clear"), scan: stage.querySelector(".fd-scan"),
    }));
    const flat = [...stages[0].querySelectorAll(".fd-flat i")], spin = stages[0].querySelector(".fd-spin");
    const canvas = stages[1].querySelector("canvas"), ctx = canvas.getContext("2d");
    const time = slider(live, "扫描时长", 1, 6, 0.5, 3);
    const written = new Map();
    const write = (node, text) => { if (written.get(node) !== text) { written.set(node, text); node.textContent = text; } };

    let start = 0, clearAt = [0, 0], pointed = -1, sparks = [], frameId = 0, last = 0, w = 0, pitch = 4, cols = 0;
    const scanMs = () => Number(time.input.value) * 1000;
    const begin = () => {
      start = performance.now();
      clearAt = [0, 0];
      sparks = [];
      if (still()) start -= 1e6;
      wake();
    };
    const clear = (i) => { if (!clearAt[i] && performance.now() - start >= scanMs()) clearAt[i] = performance.now(); wake(); };

    // What one side shows at `now`: how far the scan is, each part's size, and which part is lit.
    function state(i, now) {
      const t = now - start, span = scanMs(), done = t >= span;
      const reach = i ? used * Math.min(1, t / span) : done ? used : 0; // A has nothing to show until it is finished
      if (!clearAt[i] && done && !still() && t >= span + 3800) clearAt[i] = start + span + 3800;
      const sizes = parts.map((part) => part[1]);
      let phase = done ? "done" : "scan", freed = 0;
      if (clearAt[i]) {
        const c = now - clearAt[i];
        const steps = i && !still() ? [[7, 0, 1500], [8, 1500, 900]] : [[7, 0, 0], [8, 0, 0]]; // A just drops them
        phase = "cleared";
        for (const [k, from, ms] of steps) {
          const p = ms ? Math.min(1, Math.max(0, (c - from) / ms)) : 1;
          sizes[k] = parts[k][1] + (kept[k] - parts[k][1]) * ease(p);
          freed += parts[k][1] - sizes[k];
          if (p > 0 && p < 1) phase = "clearing" + k;
        }
      }
      let hot = -1;
      if (i && done && !clearAt[i]) hot = pointed >= 0 ? pointed : still() ? -1 : t > span + 1000 && t < span + 2200 ? 6 : t >= span + 2200 && t < span + 3400 ? 7 : -1;
      return { t, done, reach, sizes, phase, hot, freed };
    }

    function text(i, s) {
      const v = view[i];
      let offset = 0, total = 0;
      parts.forEach((part, k) => {
        const seen = Math.min(s.sizes[k], Math.max(0, s.reach - offset));
        offset += part[1];
        total += seen;
        write(v.values[k], !i && !s.done ? "—" : gb(seen));
        v.items[k].classList.toggle("fd-hot", s.hot === k);
        v.items[k].classList.toggle("fd-dim", s.hot >= 0 && s.hot !== k);
      });
      write(v.total, !i && !s.done ? "—" : gb(total));
      const free = gb(disk - total) + " 可用";
      if (s.phase === "scan") {
        write(v.status, i ? "正在计算" : "正在计算…");
        write(v.path, i ? paths[Math.floor(s.t / 90) % paths.length] : "");
        write(v.foot, "正在找可以清理的内容");
      } else if (s.phase.startsWith("clearing")) {
        write(v.status, s.phase === "clearing7" ? "正在清理缓存" : "正在清倒废纸篓");
        write(v.path, s.phase === "clearing7" ? paths[1 + (Math.floor(s.t / 90) % 2) * 7] : paths[9]);
        write(v.foot, "正在清理…");
      } else if (s.phase === "cleared") {
        write(v.status, `已释放 ${gb(s.freed)} · ${free}`);
        write(v.path, "");
        write(v.foot, "暂时没有别的值得清理。");
      } else if (s.hot >= 0) {
        write(v.status, `${parts[s.hot][0]} ${gb(parts[s.hot][1])}`);
        write(v.path, parts[s.hot][3]);
      } else {
        write(v.status, free);
        write(v.path, "");
      }
      if (s.phase === "done") write(v.foot, `缓存占 ${gb(parts[7][1])}，应用需要时会重建。`);
      v.clear.hidden = !s.done || s.phase === "cleared";
      v.clear.disabled = s.phase !== "done";
      v.scan.classList.toggle("fd-busy", s.phase === "scan");
      if (!i) {
        spin.hidden = s.done;
        flat.forEach((bar, k) => {
          const width = s.done ? ((s.sizes[k] / disk) * 100).toFixed(2) + "%" : "0";
          if (bar.style.width !== width) bar.style.width = width;
        });
      }
    }

    function draw(s, now, dt) {
      const dpr = Math.min(2, devicePixelRatio || 1), h = rows * pitch, dot = pitch - 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h + headroom);
      ctx.translate(0, headroom);
      const edges = [];
      let offset = 0;
      for (const size of s.sizes) edges.push([(offset / disk) * cols, ((offset += size) / disk) * cols]);
      const front = (Math.min(s.reach, offset) / disk) * cols, scanning = s.phase === "scan";
      const moving = !still();
      for (let c = 0; c < cols; c++) {
        const mid = c + 0.5, k = mid < front ? edges.findIndex(([a, b]) => mid >= a && mid < b) : -1;
        const near = scanning ? 1 - (front - mid) / 9 : 0; // the last nine columns behind the front run hot
        for (let r = 0; r < rows; r++) {
          const x = c * pitch + (pitch - dot) / 2, y = r * pitch + (pitch - dot) / 2, n = hash(c, r);
          if (k < 0) {
            ctx.fillStyle = "rgb(255 255 255 / .055)";
          } else {
            const lit = n < fill[r];
            const blink = moving && ((n * 7.3 + (now / 1000) * (0.12 + n * 0.22)) % 1) < 0.035;
            let alpha = lit ? 0.95 : 0.2, white = blink ? 0.8 : 0;
            if (s.hot >= 0) s.hot === k ? (white = Math.max(white, lit ? 0.55 : 0.2), alpha = Math.max(alpha, 0.45)) : (alpha *= 0.28);
            if (near > 0) { white = Math.max(white, near); alpha = Math.max(alpha, near > n * 0.9 ? 1 : alpha); }
            ctx.fillStyle = `rgb(${mix(parts[k][2], 255, white)} / ${alpha})`;
          }
          ctx.fillRect(x, y, dot, dot);
        }
      }
      edges.forEach(([a, b], k) => {
        const right = Math.min(b, front);
        if (right - a < 0.35) return;
        const dim = s.hot >= 0 && s.hot !== k;
        ctx.save();
        ctx.globalAlpha = dim ? 0.3 : 1;
        ctx.strokeStyle = s.hot === k ? "#fff" : parts[k][2];
        ctx.shadowColor = parts[k][2];
        ctx.shadowBlur = dim ? 0 : 9;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(a * pitch + 0.5, 0.5, (right - a) * pitch - 1, h - 1, Math.min(4, ((right - a) * pitch) / 2));
        ctx.stroke();
        ctx.restore();
      });
      if (scanning && moving) {
        ctx.save();
        ctx.shadowColor = "#fff";
        ctx.shadowBlur = 16;
        ctx.fillStyle = "rgb(255 255 255 / .95)";
        ctx.fillRect(front * pitch - 1.5, 0, 2.5, h);
        ctx.restore();
      }
      const burning = s.phase.startsWith("clearing") ? Number(s.phase.slice(-1)) : -1;
      if (burning >= 0) {
        for (let n = 0; n < 4; n++) sparks.push({ x: edges[burning][1] * pitch, y: Math.random() * h, vx: Math.random() * 34 - 8, vy: -(28 + Math.random() * 70), age: 0, life: 0.5 + Math.random() * 0.6, hue: Math.random() < 0.3 ? "#fff" : parts[burning][2] });
        ctx.save();
        ctx.shadowColor = parts[burning][2];
        ctx.shadowBlur = 14;
        ctx.fillStyle = "#fff";
        ctx.fillRect(edges[burning][1] * pitch - 1, 0, 2, h);
        ctx.restore();
      }
      sparks = sparks.filter((spark) => (spark.age += dt) < spark.life);
      for (const spark of sparks) {
        spark.x += spark.vx * dt;
        spark.y += spark.vy * dt;
        ctx.fillStyle = `rgb(${mix(spark.hue, 255, 0)} / ${1 - spark.age / spark.life})`;
        ctx.fillRect(spark.x, spark.y, 2, 2);
      }
    }

    function frame(now) {
      frameId = 0;
      const dt = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      const a = state(0, now), b = state(1, now);
      text(0, a);
      text(1, b);
      draw(b, now, dt);
      write(readings[0], a.done ? (a.phase === "cleared" ? "那一段直接没了" : "算完整块跳出来") : "转圈，等算完");
      write(readings[1], `点阵 ${cols}×${rows} · 扫描 ${time.input.value} 秒`);
      if (!still() && !document.hidden) wake();
    }
    function wake() { if (!frameId) frameId = requestAnimationFrame(frame); }
    function size() {
      const box = canvas.parentElement.clientWidth;
      if (!box || box === w) return;
      const dpr = Math.min(2, devicePixelRatio || 1);
      w = box;
      pitch = w < 300 ? 3 : 4;
      cols = Math.floor(w / pitch);
      canvas.width = w * dpr;
      canvas.height = (rows * pitch + headroom) * dpr;
      canvas.style.height = rows * pitch + headroom + "px";
      canvas.parentElement.style.height = rows * pitch + "px";
      flat[0].parentElement.parentElement.style.height = rows * pitch + "px";
      wake();
    }
    const watch = new ResizeObserver(size);
    watch.observe(canvas.parentElement);
    const sync = () => { time.output.textContent = time.input.value + " 秒"; };
    on(time.input, "input", () => { sync(); begin(); });
    on(trigger, "click", begin);
    view.forEach((v, i) => on(v.clear, "click", () => clear(i)));
    view[1].items.forEach((item, k) => {
      const point = (to) => () => { pointed = to; wake(); };
      on(item, "pointerenter", point(k));
      on(item, "pointerleave", point(-1));
      on(item, "focus", point(k));
      on(item, "blur", point(-1));
    });
    on(document, "visibilitychange", wake);
    sync();
    size();
    begin();
    return () => {
      cancelAnimationFrame(frameId);
      watch.disconnect();
    };
  }

  add(["storage-scan","存储扫描","choreograph","把存储扫描的加载动画做成点阵","存储扫描的加载动画做成点阵：边扫边点亮，清理缓存时那一段烧掉。","转圈等算完，整条一次跳出来；清理后那一段直接消失。","点阵边扫边亮，数字跟着涨；指到哪类哪段变亮，清理时那一段从右往左烧掉。","重新扫描","存储 磁盘 扫描 点阵 进度条 占用 清理 缓存 storage scanner dot matrix 特效 发光","两边是同一份数据、同一块面板。右边把等待变成了内容：扫描前沿是一道发白的光，身后几列还带着余温，数字和路径跟着前沿一起走，所以读者一直知道它在算什么、算到哪。每一段用自己的颜色描边并发光，格子越靠下越满，零星几格在闪。指到某一类时它那一段变白、其余压暗，状态行换成这一类的说明。清理时那一段从右往左收缩，边缘冒火星，后面的段跟着补位，总数同步往下掉。这个对比照着 keshav 的 storage scanner 做，文字和数值换成了中文示例。"], storageScan, 12000);
})();
