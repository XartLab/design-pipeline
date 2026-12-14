// Vibe Design Tips comparisons: material.
(() => {
  "use strict";
  const { add, slider, choice, side, still, dark } = GuideTips;
  const { requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, performance } = GuideTips.clock;

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const range = (v, a, b) => a + ((b - a) * v) / 100;
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  function noise(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    return mix(mix(hash(ix, iy), hash(ix + 1, iy), ux), mix(hash(ix, iy + 1), hash(ix + 1, iy + 1), ux), uy);
  }
  function fbm(x, y, octaves = 4) {
    let sum = 0, amp = 0.5;
    for (let i = 0; i < octaves; i++, amp /= 2, x = x * 2 + 17.1, y = y * 2 + 17.1) sum += amp * noise(x, y);
    return sum / (1 - 0.5 ** octaves);
  }
  // Sizes a canvas to its CSS box at a capped pixel density; returns [width, height, density].
  function fit(canvas, cap = 2) {
    const ratio = Math.min(devicePixelRatio || 1, cap), w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
    }
    return [w, h, ratio];
  }
  // The stand-in photograph: every picture in this file is drawn here, nothing is fetched.
  function scene(ctx, w, h, look = 0) {
    const [top, mid, low, sun, far, near] = [
      ["#1d2b64", "#c4536b", "#ffc98b", "#fff1c9", "#4a3f78", "#191b3a"],
      ["#0b1d3a", "#1f6f8b", "#bfe9d6", "#f4fff3", "#1d5670", "#0a2233"],
      ["#3a1c4a", "#e0703c", "#ffe2a6", "#fff7dc", "#7d3558", "#2a1230"],
      ["#12324a", "#4f9bb8", "#f3e3c0", "#ffffff", "#2f6a63", "#10302e"],
    ][look % 4];
    const horizon = h * 0.64, sx = w * (0.62 - 0.1 * (look % 3)), sy = h * 0.46;
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, top); sky.addColorStop(0.62, mid); sky.addColorStop(1, low);
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, h * 0.55);
    glow.addColorStop(0, sun); glow.addColorStop(0.12, sun); glow.addColorStop(0.16, low + "cc"); glow.addColorStop(1, low + "00");
    ctx.fillStyle = glow; ctx.fillRect(0, 0, w, horizon);
    for (let y = 0; y < horizon * 0.8; y += 2) for (let x = 0; x < w; x += 4) { // cloud streaks
      const cover = smooth(0.5, 0.78, fbm(x / w * 5 + look * 3, y / h * 16 + 4, 3));
      if (cover > 0.02) { ctx.globalAlpha = cover * 0.55; ctx.fillStyle = y / horizon > 0.45 ? sun : low; ctx.fillRect(x, y, 4, 2); }
    }
    ctx.globalAlpha = 1;
    [[far, 0.24, 0.5, 0], [near, 0.16, 0.3, 3]].forEach(([fill, amp, lift, seed], layer) => {
      ctx.beginPath(); ctx.moveTo(0, horizon);
      for (let x = 0; x <= w; x += 2) {
        const u = x / w * (3 + layer * 2) + seed + look;
        const ridge = noise(u, seed) * 0.7 + noise(u * 3.1, seed + 9) * 0.3;
        ctx.lineTo(x, horizon - h * (lift * ridge + amp * (layer ? 1 - Math.abs(x / w - 0.22) : Math.abs(x / w - 0.6))));
      }
      ctx.lineTo(w, horizon); ctx.fillStyle = fill; ctx.fill();
    });
    const water = ctx.createLinearGradient(0, horizon, 0, h);
    water.addColorStop(0, mid); water.addColorStop(1, top);
    ctx.fillStyle = water; ctx.fillRect(0, horizon, w, h - horizon);
    for (let y = horizon + 2, n = 0; y < h; y += 2 + n * 0.5, n++) {
      const half = w * (0.05 + 0.2 * hash(n, look)) * (1 + n * 0.08);
      ctx.fillStyle = sun; ctx.globalAlpha = 0.5 * (1 - (y - horizon) / (h - horizon));
      ctx.fillRect(sx - half + (hash(n, 7) - 0.5) * 12, y, half * 2, 1);
    }
    ctx.globalAlpha = 1;
  }
  const paint = (w, h, look) => { const c = document.createElement("canvas"); c.width = w; c.height = h; scene(c.getContext("2d"), w, h, look); return c; };
  const rgb = (hex) => [1, 3, 5].map((n) => parseInt(hex.slice(n, n + 2), 16));

  function bezier(x1, y1, x2, y2) {
    const at = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
    return (x) => {
      let lo = 0, hi = 1;
      for (let n = 0; n < 22; n++) { const m = (lo + hi) / 2; if (at(x1, x2, m) < x) lo = m; else hi = m; }
      return at(y1, y2, (lo + hi) / 2);
    };
  }
  // WebGL 2 plumbing shared by the shader comparisons. Uniform keys starting with "$" are integers (samplers).
  const QUAD = "#version 300 es\nin vec2 a;out vec2 uv;void main(){uv=a*.5+.5;gl_Position=vec4(a,0.,1.);}";
  const NOISE = `float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);}`;
  function program(gl, vertex, fragment) {
    const prog = gl.createProgram(), where = {};
    [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, "#version 300 es\nprecision highp float;\n" + fragment]].forEach(([type, text]) => {
      const part = gl.createShader(type);
      gl.shaderSource(part, text); gl.compileShader(part);
      if (!gl.getShaderParameter(part, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(part));
      gl.attachShader(prog, part);
    });
    gl.bindAttribLocation(prog, 0, "a");
    gl.linkProgram(prog);
    return (values) => {
      gl.useProgram(prog);
      for (const [key, v] of Object.entries(values)) {
        const int = key[0] === "$", name = int ? key.slice(1) : key, at = (where[name] ??= gl.getUniformLocation(prog, name));
        if (int) gl.uniform1i(at, v);
        else if (typeof v === "number") gl.uniform1f(at, v);
        else gl[`uniform${v.length}fv`](at, v);
      }
    };
  }
  function context(canvas) {
    const gl = canvas.getContext("webgl2", { antialias: false, premultipliedAlpha: true });
    if (!gl) return null;
    gl.$quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.$quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    return gl;
  }
  function texture(gl, unit, source, mip) {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex);
    if (source) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }
  const release = (gl) => gl?.getExtension("WEBGL_lose_context")?.loseContext();

  // 001. Five material layers in one box-shadow, every length a multiple of u = label size / 14.
  // Rest: inset 0 1u 0 highlight, inset 0 -1u 0 shade, 0 1u 2u contact, 0 4u 10u -3u lift.
  // Pressed: translateY(1u), gradient flipped, inset 0 1u 2u dark, contact 0 1u 1u; 120 / 140 / 160 ms.
  function keys({ stages, readings, trigger, live, on, later }) {
    stages.forEach((stage, i) => {
      const s = side(i), kind = i ? "tm-key" : "tm-flat";
      stage.innerHTML = `<div class="ab-app tm-keys"><div class="ab-bar"><b>发布 2.4.1</b><small>3 项改动待确认</small></div>
        <div class="tm-keyrow"><button type="button" class="${kind}" data-v="primary" aria-label="${s} 发布">发布</button><button type="button" class="${kind}" data-v="secondary" aria-label="${s} 存为草稿">存为草稿</button></div>
        <div class="tm-keyrow"><button type="button" class="${kind}" data-v="tertiary" aria-label="${s} 预览">预览</button><button type="button" class="${kind}" data-v="ghost" aria-label="${s} 取消">取消</button>
        <button type="button" class="${kind}" data-v="text" aria-label="${s} 查看变更记录">变更记录<i aria-hidden="true">→</i></button></div></div>`;
    });
    const size = slider(live, "字号", 12, 18, 1, 14);
    function render() {
      const px = Number(size.input.value);
      stages.forEach((stage) => stage.firstElementChild.style.setProperty("--u", px / 14 + "px"));
      size.output.textContent = px + "px";
      readings[0].textContent = "高 40px · 圆角 6px 不变";
      readings[1].textContent = `高 ${(40 * px / 14).toFixed(1)}px · 圆角 ${(10 * px / 14).toFixed(1)}px`;
    }
    function press() {
      const all = stages.flatMap((stage) => [...stage.querySelectorAll("button")]);
      all.forEach((b) => b.classList.add("is-down"));
      later(520, () => all.forEach((b) => b.classList.remove("is-down")));
      live.textContent = "五个按钮同时按下 520 毫秒";
    }
    on(size.input, "input", render);
    on(trigger, "click", press);
    render();
    press();
  }

  // 004. Inner radius = outer radius - padding, never under 4, then corner-shape: superellipse(1.25)
  // where the browser has it (Chrome and Edge 139+); pills stay round.
  function corners({ stages, readings, trigger, live, on }) {
    const pads = [16, 12, 8, 20];
    let pad = 0;
    stages.forEach((stage, i) => {
      const s = side(i);
      stage.innerHTML = `<div class="tm-dialog ${i ? "tm-nested" : "tm-mixed"}" role="group" aria-label="${s} 邀请协作者">
        <div class="tm-dialog-head"><b>邀请协作者</b><span class="tm-pill">2 人</span></div>
        <div class="tm-inset"><div><span>lin@studio.cn</span><em>可编辑</em></div><div><span>zhou@studio.cn</span><em>仅查看</em></div></div>
        <div class="tm-dialog-foot"><button type="button" aria-label="${s} 取消邀请">取消</button><button type="button" class="tm-go" aria-label="${s} 发送邀请">发送邀请</button></div></div>`;
    });
    const outer = slider(live, "外圆角", 16, 40, 4, 32);
    const curve = choice(live, "曲线", [["1", "superellipse(1.25)"], ["0", "round"]]);
    const able = CSS.supports("corner-shape", "superellipse(1.25)");
    function render() {
      const R = Number(outer.input.value), p = pads[pad], panel = GuideRules.nestedRadius(R, p, 0, 4), chip = GuideRules.nestedRadius(panel, 8, 0, 4);
      stages.forEach((stage, i) => {
        const box = stage.firstElementChild.style;
        box.setProperty("--R", R + "px"); box.setProperty("--p", p + "px");
        if (i) { box.setProperty("--r1", panel + "px"); box.setProperty("--r2", chip + "px"); stage.firstElementChild.dataset.curve = curve.value; }
      });
      outer.output.textContent = R + "px";
      readings[0].textContent = `面板 ${R} · 按钮 6 · 标签 12`;
      readings[1].textContent = `面板 ${panel} · 按钮 ${panel} · 标签 ${chip}`;
      live.textContent = `内边距 ${p}px：面板 ${R} → ${panel}，按钮 6 → ${panel}，标签 12 → ${chip}` + (able ? "" : "；此浏览器没有 corner-shape，显示普通圆弧");
    }
    on(outer.input, "input", render);
    on(curve, "change", render);
    on(trigger, "click", () => { pad = (pad + 1) % pads.length; render(); });
    curve.disabled = !able;
    render();
  }

  // 003. ASCII: tone = raw * (1 - mix) + normalized * mix, mix = 0.72 + 0.14 s, curve black 0.22 s, white 1 - 0.08 s,
  // chars[round(tone * 16)]. Dither: Bayer 4x4, threshold (m + 0.5) / 16, levels 8 -> 2, blend 0.32 -> 1.
  // Mask stops at 0 / 42% / 100%: v <= 50 ? base * (v / 50)^1.08 : base + (100 - base) * ((v - 50) / 50)^1.08.
  function asciiDither({ stages, readings, trigger, live, on, later, cancelTasks }) {
    const palettes = [["原图"], ["草甸", "#2B361F", "#677D45", "#AEBA78", "#E5E1BD"], ["蓝", "#192A4D", "#326AC5", "#A2C2F1", "#EDF3FC"],
      ["琥珀", "#3C200F", "#A74C15", "#EF9A46", "#F7E7CA"], ["薰衣草", "#292144", "#6552AB", "#B3A5E4", "#F0ECFB"], ["黑白", "#151515", "#575757", "#A6A6A6", "#ECECEC"]];
    const chars = "  .,:;-=+xX08S#&@", bayer = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
    const keep = { ascii: { size: 37, mask: 90 }, dither: { size: 15, mask: 88 } };
    const strength = 100, s = strength / 100, spacing = 0, scale = 0.6; // the tip's pixel sizes assume a box near 520px; this one is 314
    let palette = 0;
    stages.forEach((stage, i) => {
      stage.innerHTML = `<figure class="tm-shot" role="img" aria-label="${side(i)} 封面图：暮色山脊"><canvas aria-hidden="true"></canvas><canvas class="tm-ghost" aria-hidden="true"></canvas>
        <figcaption><b>暮色山脊</b><small>专辑封面</small></figcaption></figure>`;
    });
    const filter = choice(live, "滤镜", [["ascii", "ASCII"], ["dither", "抖色"]]);
    const size = slider(live, "尺寸", 0, 100, 1, 37), veil = slider(live, "遮罩", 0, 100, 1, 90);
    const SW = 480, SH = 300, source = paint(SW, SH, 0), work = paint(SW, SH, 0), small = document.createElement("canvas");
    let pixels;
    function recolor() {
      const ctx = work.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(source, 0, 0);
      pixels = ctx.getImageData(0, 0, SW, SH);
      if (!palette) return;
      const stops = palettes[palette].slice(1).map(rgb), at = [0, 0.4, 0.74, 1], lut = [];
      for (let n = 0; n < 256; n++) {
        const L = n / 255, k = L < 0.4 ? 0 : L < 0.74 ? 1 : 2, t = (L - at[k]) / (at[k + 1] - at[k]);
        lut.push(stops[k].map((c, j) => mix(c, stops[k + 1][j], t)));
      }
      const d = pixels.data;
      for (let n = 0; n < d.length; n += 4) [d[n], d[n + 1], d[n + 2]] = lut[Math.round(0.299 * d[n] + 0.587 * d[n + 1] + 0.114 * d[n + 2])];
      ctx.putImageData(pixels, 0, 0);
    }
    const sample = (x, y, w, h) => { const n = 4 * (clamp(Math.floor(y / h * SH), 0, SH - 1) * SW + clamp(Math.floor(x / w * SW), 0, SW - 1)); return [pixels.data[n], pixels.data[n + 1], pixels.data[n + 2]]; };
    const luma = ([r, g, b]) => (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    function mask(ctx, w, h, v) {
      const g = ctx.createLinearGradient(0, 0, 0, h), ink = dark() ? "0 0 0" : "255 255 255";
      (dark() ? [44, 20, 50] : [54, 20, 38]).forEach((base, n) => {
        const stop = v <= 50 ? base * (v / 50) ** 1.08 : base + (100 - base) * ((v - 50) / 50) ** 1.08;
        g.addColorStop([0, 0.42, 1][n], `rgb(${ink} / ${stop / 100})`);
      });
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
    function draw(i) {
      const canvas = stages[i].querySelector("canvas"), [w, h, ratio] = fit(canvas, 1.6), ctx = canvas.getContext("2d");
      const mode = filter.value, set = keep[mode];
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.imageSmoothingEnabled = true;
      if (!i) return plain(ctx, w, h, mode);
      if (mode === "ascii") {
        const tones = [];
        for (let n = 0; n < 12000; n++) tones.push(luma(sample((n % 120 + 0.5) / 120 * w, (Math.floor(n / 120) + 0.5) / 100 * h, w, h)));
        tones.sort((a, b) => a - b);
        const low = tones[960], high = tones[11040], font = Math.round(range(set.size, 7, 22) * scale);
        ctx.drawImage(work, 0, 0, w, h);
        mask(ctx, w, h, set.mask);
        ctx.font = `${font}px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace`;
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        const at = ctx.measureText("@"), tall = (at.actualBoundingBoxAscent || font * 0.7) + (at.actualBoundingBoxDescent || 0);
        const dx = Math.max(range(spacing, 8, 24) * scale, at.width * 1.08), dy = Math.max(range(spacing, 9, 26) * scale, tall * 1.12, font * 1.04);
        const blend = 0.72 + 0.14 * s, black = 0.22 * s, white = 1 - 0.08 * s, night = dark();
        for (let y = dy / 2; y < h; y += dy) for (let x = dx / 2; x < w; x += dx) {
          const c = sample(x, y, w, h), L = luma(c), raw = 1 - L; // Shadows: the dark end becomes dense characters
          const t = high - low < 0.025 ? raw : raw * (1 - blend) + clamp((high - L) / (high - low)) * blend;
          const lev = clamp((t - black) / (white - black)), tone = lev * (1 - s) + lev * lev * (3 - 2 * lev) * s;
          const glyph = chars[Math.round(tone * 16)];
          if (tone <= 0.02 || glyph === " ") continue;
          const max = Math.max(...c) / 255, min = Math.min(...c) / 255, lift = 0.24 + 0.18 * s + 0.24 * tone;
          // lifted toward white over the dark veil; the light page's white veil needs the same step toward black
          const value = night ? max + (1 - max) * lift : max * (1 - lift), sat = clamp((max ? (max - min) / max : 0) * (1.16 + 0.2 * s));
          const ink = c.map((v) => Math.round(255 * value * (1 - sat * (max > min ? 1 - (v / 255 - min) / (max - min) : 0))));
          ctx.fillStyle = `rgb(${ink.join(" ")} / ${clamp((0.12 + 0.7 * tone) * (0.72 + 0.28 * s), 0.06, 0.94)})`;
          ctx.fillText(glyph, x, y);
        }
        readings[1].textContent = `${font}px 字 · ${Math.floor(w / dx)} 列 · ${palettes[palette][0]}`;
      } else {
        const block = Math.max(2, Math.round(range(set.size, 2, 7))), pattern = Math.max(1, Math.round(range(spacing, 1, 4)));
        const levels = Math.max(2, Math.round(range(strength, 8, 2))), blend = range(strength, 0.32, 1), push = 1.06 + 0.18 * s;
        const cols = Math.ceil(w / block), rows = Math.ceil(h / block);
        small.width = cols; small.height = rows;
        const sctx = small.getContext("2d"), out = sctx.createImageData(cols, rows);
        for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
          const c = sample((x + 0.5) * block, (y + 0.5) * block, w, h), grey = luma(c) * 255;
          const threshold = (bayer[Math.floor(y / pattern) % 4][Math.floor(x / pattern) % 4] + 0.5) / 16;
          c.forEach((v, j) => {
            const pushed = clamp(grey + (v - grey) * push, 0, 255), scaled = pushed / 255 * (levels - 1);
            const q = Math.floor(scaled) + (scaled % 1 > threshold ? 1 : 0);
            out.data[4 * (y * cols + x) + j] = pushed + (q / (levels - 1) * 255 - pushed) * blend;
          });
          out.data[4 * (y * cols + x) + 3] = 255;
        }
        sctx.putImageData(out, 0, 0);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(small, 0, 0, cols * block, rows * block);
        mask(ctx, w, h, set.mask);
        readings[1].textContent = `${block}px 块 · 每通道 ${levels} 级 · ${palettes[palette][0]}`;
      }
    }
    // A: what a first attempt looks like. Raw brightness picks the character, one colour, no veil;
    // "dither" is a plain 1-bit threshold with no pattern.
    function plain(ctx, w, h, mode) {
      if (mode === "ascii") {
        const ramp = " .:-=+*#%@";
        ctx.fillStyle = "#000"; ctx.fillRect(0, 0, w, h);
        ctx.font = "8px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace";
        ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#e6e6e6";
        for (let y = 5; y < h; y += 10) for (let x = 3; x < w; x += 6) ctx.fillText(ramp[Math.round(luma(sample(x, y, w, h)) * 9)], x, y);
        readings[0].textContent = "8px 字 · 亮度直接换字符";
      } else {
        const cols = Math.ceil(w / 3), rows = Math.ceil(h / 3);
        small.width = cols; small.height = rows;
        const sctx = small.getContext("2d"), out = sctx.createImageData(cols, rows);
        for (let n = 0; n < cols * rows; n++) {
          const c = sample((n % cols + 0.5) * 3, (Math.floor(n / cols) + 0.5) * 3, w, h);
          c.forEach((v, j) => (out.data[4 * n + j] = v > 127 ? 255 : 0));
          out.data[4 * n + 3] = 255;
        }
        sctx.putImageData(out, 0, 0);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(small, 0, 0, cols * 3, rows * 3);
        readings[0].textContent = "3px 块 · 每通道一刀切成 2 级";
      }
    }
    // Filter and palette changes cross-fade from the last frame over 150 ms; slider drags redraw after 72 ms.
    function render(fade) {
      const set = keep[filter.value];
      size.output.textContent = set.size; veil.output.textContent = set.mask;
      stages.forEach((stage, i) => {
        const [canvas, ghost] = stage.querySelectorAll("canvas");
        if (fade && !still() && canvas.width) {
          ghost.width = canvas.width; ghost.height = canvas.height;
          ghost.getContext("2d").drawImage(canvas, 0, 0);
          ghost.style.transition = "none"; ghost.style.opacity = 1;
          void ghost.offsetWidth;
          ghost.style.transition = "opacity 150ms linear"; ghost.style.opacity = 0;
        }
        draw(i);
      });
      live.textContent = `${filter.value === "ascii" ? "ASCII" : "抖色"} · 配色 ${palettes[palette][0]}`;
    }
    const soon = () => { cancelTasks(); later(72, () => render(false)); };
    on(size.input, "input", () => { keep[filter.value].size = Number(size.input.value); size.output.textContent = size.input.value; soon(); });
    on(veil.input, "input", () => { keep[filter.value].mask = Number(veil.input.value); veil.output.textContent = veil.input.value; soon(); });
    on(filter, "change", () => { size.input.value = keep[filter.value].size; veil.input.value = keep[filter.value].mask; render(true); });
    on(trigger, "click", () => { palette = (palette + 1) % palettes.length; recolor(); render(true); });
    const observer = new ResizeObserver(soon);
    observer.observe(stages[1].firstElementChild);
    recolor();
    render(false);
    return () => observer.disconnect();
  }

  // 018. Tilt spring a = 140 (target - angle) - 15 v toward rotateY = nx * 12deg, rotateX = -ny * 12deg; light spring 160,
  // damping 2 sqrt(160); hover strength eases at 1 - exp(-7 dt); idle sway rx = 2.2 sin(0.9t + 0.6) + 0.8 sin(2.3t),
  // ry = 3.2 sin(0.7t) + 0.9 sin(1.9t + 1.2); flip spring 70 / 11 with lift |sin| * 40; depth layers move by d * sin(angle).
  // Lengths are the tip's 440 x 616 card scaled by 150 / 440.
  function holo({ stages, readings, trigger, live, on }) {
    const K = 150 / 440, finishes = [["prism", "棱镜"], ["rainbow", "彩虹"], ["pearl", "珠光"], ["sparkle", "闪粉"], ["chrome", "镀铬"], ["etched", "蚀刻"]];
    const tile = document.createElement("canvas"), tctx = tile.getContext("2d");
    tile.width = tile.height = 240; // 240px tile, about 950 dots, drawn at half size by the mask
    for (let n = 0; n < 950; n++) {
      tctx.globalAlpha = 0.35 + 0.65 * hash(n, 3); tctx.beginPath();
      tctx.arc(hash(n, 1) * 240, hash(n, 2) * 240, 0.9 + 2.8 * hash(n, 4) ** 3, 0, 7); tctx.fill();
    }
    const glitter = `url(${tile.toDataURL()})`;
    const code = Array.from({ length: 81 }, (_, n) => (hash(n, 11) > 0.5 || [0, 1, 2, 9, 10, 11, 18, 19, 20].includes(n) ? `<rect x="${n % 9}" y="${Math.floor(n / 9)}" width="1" height="1"/>` : "")).join("");
    const layers = `<span class="tm-art"></span><span class="tm-foil"></span>`, top = `<span class="tm-glare"></span><span class="tm-rim"></span>`;
    stages.forEach((stage, i) => {
      stage.innerHTML = `<div class="tm-holo-scene ${i ? "" : "tm-holo-plain"}"><i class="tm-holo-shadow" aria-hidden="true"></i>
        <button type="button" class="tm-holo" data-finish="prism" aria-pressed="false" aria-label="${side(i)} 会员卡，按下翻到背面">
          <span class="tm-face tm-front">${layers}<span class="tm-win" aria-hidden="true"><i data-d="90"></i><i data-d="50"></i><i data-d="34"></i><i data-d="20"></i><i data-d="-12"></i></span>
            <span class="tm-print"><b>会员卡</b><em>林澈</em><small>黑金 · No. 0218</small><i class="tm-seal"></i></span>${top}</span>
          <span class="tm-edges" aria-hidden="true">${"<i></i>".repeat(5)}</span>
          <span class="tm-face tm-back">${layers}<span class="tm-print"><b>会员权益</b><small>每月 2 张贵宾厅券</small><small>里程 1.5 倍累积</small><small>有效期至 2027 / 06</small>
            <svg viewBox="0 0 9 9" aria-hidden="true">${code}</svg><small>出示此码核验</small></span>${top}</span>
        </button></div>`;
      stage.firstElementChild.style.setProperty("--glitter", glitter);
    });
    const pick = choice(live, "材质", finishes), tilt = slider(live, "倾角", 0, 16, 1, 12);
    const flat = stages[0].querySelector(".tm-holo"), scene = stages[1].firstElementChild, card = scene.querySelector(".tm-holo");
    const faces = [...card.querySelectorAll(".tm-face")], parts = [...card.querySelectorAll(".tm-win i")], seal = card.querySelector(".tm-seal");
    const shadow = scene.querySelector(".tm-holo-shadow"), edges = card.querySelector(".tm-edges");
    const s = { rx: 0, ry: 0, vx: 0, vy: 0, lx: 34, ly: 22, lvx: 0, lvy: 0, on: 0, turn: 0, vt: 0, goal: 0, needle: 0, vn: 0 };
    let frame = 0, last = 0, clock = 0, pointer = null, poked = 0, pending = null, flipped = false, finish = 0;
    function swap() { card.dataset.finish = pending; pending = null; }
    function step(now) {
      const dt = Math.min(0.032, (now - last) / 1000 || 0.016), max = Number(tilt.input.value), reduced = still();
      last = now; clock += dt;
      const idle = 1 - smooth(9000, 10500, now - poked); // the sway fades out when nobody has touched it for a while
      let tx = (2.2 * Math.sin(0.9 * clock + 0.6) + 0.8 * Math.sin(2.3 * clock)) * idle * max / 12, ty = (3.2 * Math.sin(0.7 * clock) + 0.9 * Math.sin(1.9 * clock + 1.2)) * idle * max / 12;
      if (pointer) ({ rotateX: tx, rotateY: ty } = GuideRules.tilt({ x: pointer[0], y: pointer[1] }, { x: 0, y: 0, width: 1, height: 1 }, max));
      if (reduced) tx = ty = 0;
      s.vx += (140 * (tx - s.rx) - 15 * s.vx) * dt; s.rx += s.vx * dt;
      s.vy += (140 * (ty - s.ry) - 15 * s.vy) * dt; s.ry += s.vy * dt;
      const gx = pointer ? pointer[0] * 100 : 34 + s.ry * 3, gy = pointer ? pointer[1] * 100 : 22 - s.rx * 3, damp = 2 * Math.sqrt(160);
      s.lvx += (160 * (gx - s.lx) - damp * s.lvx) * dt; s.lx += s.lvx * dt;
      s.lvy += (160 * (gy - s.ly) - damp * s.lvy) * dt; s.ly += s.lvy * dt;
      s.on += ((pointer ? 1 : 0) - s.on) * (1 - Math.exp(-7 * dt));
      const before = Math.cos(s.turn * Math.PI / 180);
      if (reduced) { s.turn = s.goal; s.vt = 0; } else { s.vt += (70 * (s.goal - s.turn) - 11 * s.vt) * dt; s.turn += s.vt * dt; }
      const facing = Math.cos(s.turn * Math.PI / 180), side = Math.abs(Math.sin(s.turn * Math.PI / 180));
      if (pending && (reduced || before * facing <= 0)) swap(); // a new finish arrives while the card is edge-on
      const aim = pointer ? Math.atan2(pointer[0] - 0.5, 0.36 - pointer[1]) * 180 / Math.PI : 12 * Math.sin(0.77 * clock) + 6 * Math.sin(2.16 * clock);
      s.vn += (60 * ((((aim - s.needle) % 360) + 540) % 360 - 180) - 5.5 * s.vn) * dt; s.needle += s.vn * dt;
      card.style.transform = `translateZ(${(side * 40 * K).toFixed(2)}px) rotateX(${s.rx.toFixed(2)}deg) rotateY(${(s.ry + s.turn).toFixed(2)}deg)`;
      faces.forEach((face, n) => {
        face.style.setProperty("--lx", (n ? 100 - s.lx : s.lx).toFixed(1) + "%");
        face.style.setProperty("--ly", s.ly.toFixed(1) + "%");
        face.style.setProperty("--on", s.on.toFixed(3));
      });
      const sy = Math.sin((s.ry + s.turn) * Math.PI / 180), sx = Math.sin(s.rx * Math.PI / 180);
      parts.forEach((part, n) => {
        const d = Number(part.dataset.d) * K, spin = n === 1 ? 9 * clock : n === 3 ? -18 * clock : n === 4 ? s.needle : 0;
        part.style.transform = `translate(${(-d * sy).toFixed(2)}px, ${(d * sx).toFixed(2)}px) rotate(${spin.toFixed(1)}deg)`;
      });
      seal.style.setProperty("--turn", (Math.atan2(s.ly - 50, s.lx - 50) * 1.5 * 180 / Math.PI + s.ry * 6).toFixed(1) + "deg");
      shadow.style.transform = `translate(${(-s.ry * 1.8 * K).toFixed(2)}px, ${(s.rx * 1.2 * K + side * 14 * K).toFixed(2)}px) scaleX(${(1 - 0.45 * side).toFixed(3)})`;
      edges.hidden = side < 0.05;
      const settled = !pointer && idle === 0 && !pending && Math.abs(s.vx) + Math.abs(s.vy) + Math.abs(s.vt) + Math.abs(s.lvx) + Math.abs(s.lvy) < 0.05 && Math.abs(s.goal - s.turn) < 0.05 && s.on < 0.01;
      frame = settled ? 0 : requestAnimationFrame(step);
    }
    function wake() { poked = performance.now(); if (!frame) { last = poked; frame = requestAnimationFrame(step); } }
    function label() {
      const name = finishes[finish][1];
      readings[0].textContent = "悬停放大 1.03 · 斜向扫光";
      readings[1].textContent = `${name} · 倾角 ${tilt.input.value}° · ${flipped ? "背面" : "正面"}`;
      tilt.output.textContent = tilt.input.value + "°";
      live.textContent = `${name}，${flipped ? "背面" : "正面"}`;
    }
    function setFinish(n, turning) {
      finish = n; pick.value = finishes[n][0]; pending = finishes[n][0];
      flat.dataset.finish = pending;
      if (!turning) s.goal += 360; // one full turn hides the change at its edge-on moment
      label(); wake();
    }
    function flip() {
      flipped = !flipped; s.goal += 180;
      [flat, card].forEach((node) => { node.setAttribute("aria-pressed", flipped); node.classList.toggle("is-back", flipped); });
      if (!flipped) setFinish((finish + 1) % finishes.length, true); // coming back to the front brings the next finish
      label(); wake();
    }
    const track = (e) => { const box = scene.getBoundingClientRect(); pointer = [clamp((e.clientX - box.left) / box.width), clamp((e.clientY - box.top) / box.height)]; wake(); };
    on(scene, "pointermove", track);
    on(scene, "pointerdown", track);
    on(scene, "pointerleave", () => { pointer = null; wake(); });
    on(scene, "pointercancel", () => { pointer = null; wake(); });
    on(card, "click", flip); on(flat, "click", flip); on(trigger, "click", flip);
    on(pick, "change", () => setFinish(finishes.findIndex(([key]) => key === pick.value), false));
    on(tilt.input, "input", () => { label(); wake(); });
    label(); wake();
    return () => cancelAnimationFrame(frame);
  }

  // 024. Dots: radius 0.55px -> 15% of the pitch and opacity 0.1 -> 1 with v, vignette 0.45 + 0.55 smoothstep(8, 72, edge).
  // Reveal: 1400 ms cubic-bezier(0.16, 1, 0.3, 1); zoom 1 + 0.10 (1 - R); blur 3 (1 - R)^0.8 mip levels;
  // edge bend 6 * 2 (1 - R)^0.7 (1 - d / 26)^2; red and blue read 30% further and nearer along every move.
  // The tip's pixel distances assume a 20px pitch; S = pitch / 20 scales them to this box.
  const IMAGE_FS = `in vec2 uv;out vec4 o;uniform sampler2D dots,pic;uniform vec2 res,grid;
    uniform float pitch,size,R,t,fade,night,kind,S,lod0,zoom,bend,disp,wave;
    ${NOISE}
    float dotv(vec2 c){return (c.x<0.||c.y<0.||c.x>=grid.x||c.y>=grid.y)?0.:texelFetch(dots,ivec2(c),0).r;}
    float box(vec2 p){float r=13.;vec2 d=abs(p-res*.5)-res*.5+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
    vec3 read(vec2 p,vec2 D,float lod){vec2 c=res*.5;float z=1.+zoom*(1.-R);
      return vec3(textureLod(pic,((p+D*(1.+disp)-c)/z+c)/res,lod).r,textureLod(pic,((p+D-c)/z+c)/res,lod).g,textureLod(pic,((p+D*(1.-disp)-c)/z+c)/res,lod).b);}
    float plasma(vec2 p){vec2 q=p/(200.*S);float r=length(p-res*.5)/(200.*S);return .5+.125*(sin(2.6*q.x+.9*t)+sin(3.1*q.y-1.1*t)+sin(2.2*(q.x+q.y)+.7*t)+sin(4.4*r-1.5*t));}
    void main(){
      vec2 p=vec2(uv.x,1.-uv.y)*res,c=res*.5,q=p-c;float hd=length(c),dist=length(q),de=-box(p);vec2 rdir=dist>0.?q/dist:vec2(0.);
      vec3 paper=night>.5?vec3(.055,.055,.059):vec3(.957),ink=night>.5?vec3(.949):vec3(.11);
      vec2 origin=(res-grid*pitch)*.5,cell=floor((p-origin)/pitch),dc=origin+(cell+.5)*pitch;
      float v=dotv(cell),vig=.45+.55*smoothstep(8.*S,72.*S,de),rad=mix(.55,size*pitch,v),alpha=mix(.1,1.,v)*vig*fade;
      vec3 dotc=ink;float open=0.,fd=1e3,lod=lod0+3.*pow(1.-R,.8),still=1.-smoothstep(.85,1.,R);vec2 D=vec2(0.),at=p,into=-rdir;
      float h=0.,k=0.;
      if(kind==0.){h=smoothstep(0.,.5,R);k=smoothstep(.5,1.,R);
        rad=mix(rad,pitch*.5,h)+k*pitch*.3;alpha=mix(alpha,1.,h);
        dotc=mix(ink,textureLod(pic,((dc-c)/(1.+zoom*(1.-R))+c)/res,lod0+log2(pitch*1.6)).rgb,smoothstep(0.,.2,R));
        lod=lod0+4.5*(1.-k);open=smoothstep(0.,.6,k);}
      else if(kind==1.){float front=(1.3*R-.1)*hd,u=clamp(dist/max(front,1.),0.,1.),kk=.5*(1.-R);fd=front-dist;open=smoothstep(-1.,1.,fd);
        D+=q*kk*(u*u-1.)+rdir*sin((1.-u)*20.)*exp(-(1.-u)*6.)*5.*S*(1.-R);}
      else if(kind==2.){open=smoothstep(0.,.12,R);lod=lod0+6.*pow(1.-R,1.4);}
      else if(kind==3.){float key=.72*dist/hd+.28*fract(atan(q.y,q.x)/6.2832+.25);fd=(1.12*R-.06-key)*hd/.72;open=smoothstep(-1.,1.,fd);}
      else if(kind==4.){float n=noise(p/(64.*S))*.67+noise(p/(32.*S)+7.)*.33,th=1.3*R-.15;open=smoothstep(-.03,.03,th-n);fd=(th-n)*90.*S;}
      else if(kind==5.){float front=(1.22*R-.06)*res.y,band=.16*res.y;fd=front-p.y;open=step(0.,fd);into=vec2(0.,-1.);
        if(fd<band){float b=max(1.,mix(16.,2.,clamp(fd/band,0.,1.))*S);at=(floor(p/b)+.5)*b;}}
      else if(kind==6.){float th=1.25*R-.1,sv=plasma(p);open=smoothstep(-.02,.02,th-sv);fd=(th-sv)*140.*S;}
      else{open=R;}
      vec3 col=mix(paper,dotc,smoothstep(rad+.6,rad-.6,length(p-dc))*alpha);
      if(night>.5){float glow=0.,ang=atan(q.y,q.x);
        for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 n=cell+vec2(i,j);float vv=dotv(n),dd=length(p-(origin+(n+.5)*pitch));glow+=vv*vv*exp(-dd*dd/(2.*.09*pitch*pitch));}
        col+=ink*glow*.4*.4*vig*fade*(1.-h);
        float outer=(exp(-de/(12.*S))*.45+exp(-de/(2.5*S)))*(.65+.35*sin(t*2.618))*(1.+pow(.5+.5*cos(2.*(ang-t*.785)),6.));
        float inner=(exp(-pow((de-6.*S)/(3.5*S),2.))*.7+exp(-de/(22.*S))*.12)*(.65-.35*sin(t*1.698))*(1.+pow(.5+.5*cos(3.*(ang+t*.571)),6.));
        col+=vec3(outer+inner)*.3*.4*fade*(1.-smoothstep(0.,.33,R));}
      if(R>0.){
        float edge=max(0.,1.-de/(26.*S));
        vec2 e=vec2(.5,0.),inward=-normalize(vec2(box(p+e.xy)-box(p-e.xy),box(p+e.yx)-box(p-e.yx))+1e-5);
        D+=inward*bend*2.*pow(1.-R,.7)*edge*edge;
        if(kind!=0.&&kind!=2.&&kind!=7.)D+=into*bend*exp(-pow(fd/(14.*S),2.))*(1.+1.34*(noise(p/(40.*S)+t*.3)-.5))*still*step(0.,fd);
        float A=0.,x=0.;
        if(kind==0.||kind==2.){A=smoothstep(0.,.08,R)*(1.-smoothstep(.55,1.,R))*wave;x=(dist-1.25*hd*R)/(.12*hd);float z=.75*x;D-=rdir*bend*1.6*2.33*z*exp(-z*z)*A;}
        vec3 im=read(at,D,lod);
        if(kind==2.)im*=1.+(hash(floor(p/1.5)+floor(t*24.))-.5)*.9*pow(1.-R,2.);
        col=mix(col,im,open);
        if(fd<1e2)col+=(night>.5?.55:.22)*exp(-pow(fd/1.2,2.))*still*step(.001,R);
        if(A>0.){float m=clamp(x/3.+.5,0.,1.)*3.;vec3 ring=m<1.?mix(vec3(.314,.549,1.),vec3(.627,.431,1.),m):m<2.?mix(vec3(.627,.431,1.),vec3(1.,.431,.706),m-1.):mix(vec3(1.,.431,.706),vec3(1.,.745,.549),m-2.);
          float g=A*exp(-.5*x*x)*open;col=night>.5?col+ring*g*.16:mix(col,ring,g*.12);}
      }
      o=vec4(col,1.);}`;
  function imageLoading({ stages, readings, trigger, live, on, later, cancelTasks }) {
    const pairs = [["fBm 呼吸 + 半调生长", "fbm", 0], ["涟漪 + 鱼眼", "ripple", 1], ["静态颗粒 + 去噪", "grain", 2], ["旋臂 + 螺旋擦除", "spiral", 3],
      ["域扭曲 + 噪声溶解", "warp", 4], ["光带 + 自上而下", "band", 5], ["正弦等离子 + 干涉擦除", "plasma", 6]];
    const LOAD = 2300, ease = bezier(0.16, 1, 0.3, 1);
    stages.forEach((stage, i) => {
      stage.innerHTML = `<div class="ab-app tm-gen"><div class="ab-bar"><b>海报生成</b><small>封面</small></div>
        <p class="tm-status"><span></span><i aria-hidden="true"><b></b></i></p>
        <button type="button" class="tm-gen-box" aria-label="${side(i)} 再生成一张"><canvas aria-hidden="true"></canvas>${i ? "" : `<i class="tm-spin" aria-hidden="true"></i>`}</button></div>`;
    });
    const pick = choice(live, "组合", pairs.map(([name], n) => [n, name]));
    const time = slider(live, "出图", 400, 3000, 100, 1400), gap = slider(live, "点距", 8, 22, 1, 12);
    const [plainBox, box] = stages.map((stage) => stage.querySelector(".tm-gen-box")), canvas = box.querySelector("canvas");
    const gl = context(canvas), draw = gl && program(gl, QUAD, IMAGE_FS);
    const dotTex = gl && texture(gl, 0, null, false), picTex = gl && texture(gl, 1, null, false);
    let frame = 0, start = 0, look = -1, pair = 0, picture, cells = new Uint8Array(0);
    if (gl) { gl.activeTexture(gl.TEXTURE0); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); }
    const say = (text, busy) => stages.forEach((stage) => {
      const line = stage.querySelector(".tm-status");
      line.querySelector("span").textContent = line.querySelector("b").textContent = text;
      line.classList.toggle("is-busy", busy && !still());
    });
    // n is fBm of four octaves read at p / scale; time is its third axis, taken as a blend of two slices.
    function value(kind, x, y, t, cx, cy, col, row) {
      const z = t * 0.32, zi = Math.floor(z), zf = z - zi, sx = x / 180, sy = y / 180;
      const n = mix(fbm(sx + zi * 31.7, sy + zi * 11.3), fbm(sx + (zi + 1) * 31.7, sy + (zi + 1) * 11.3), zf * zf * (3 - 2 * zf));
      const r = Math.hypot(x - cx, y - cy) / 180;
      if (kind === "ripple") return smooth(0.15, 0.85, mix(n, 0.5 + 0.5 * Math.sin(r * 5.2 * Math.PI / 2 - 2.6 * t), 0.6) * (0.55 + 0.6 * n));
      if (kind === "grain") { const k = t * 2.5 + hash(col, row) * 9, f = k % 1; return mix(n, mix(hash(col + Math.floor(k), row * 1.7), hash(col + Math.floor(k) + 1, row * 1.7), f * f * (3 - 2 * f)), 0.42); }
      if (kind === "spiral") return smooth(0.12, 0.85, mix(n, 0.5 + 0.5 * Math.sin(3 * Math.atan2(y - cy, x - cx) + 5.5 * r - 2.2 * t), 0.55) * (0.6 + 0.5 * n));
      if (kind === "warp") { const qx = x / 220, qy = y / 220, dx = 0.22 * t * 1.2, dy = -0.1 * t * 1.2, wx = fbm(qx * 1.1 + dx, qy * 1.1 + dy), wy = fbm(qx * 1.1 + dx + 5.2, qy * 1.1 + dy + 5.2);
        return smooth(0.34, 0.7, fbm(qx + 4 * (wx - 0.5) + 1.6 * dx, qy + 4 * (wy - 0.5) + 1.6 * dy)); }
      if (kind === "plasma") { const qx = x / 200, qy = y / 200, rr = Math.hypot(x - cx, y - cy) / 200;
        return smooth(0.2, 0.8, mix(0.5 + 0.125 * (Math.sin(2.6 * qx + 0.9 * t) + Math.sin(3.1 * qy - 1.1 * t) + Math.sin(2.2 * (qx + qy) + 0.7 * t) + Math.sin(4.4 * rr - 1.5 * t)), n, 0.35)); }
      if (kind === "band") { const u = (x / cx + y / cy) / 4, at = (t / 3.3 % 1) * 1.6 - 0.3; return clamp(Math.exp(-(((u - at) / 0.15) ** 2)) + 0.5 * n); }
      return smooth(0.28, 0.74, n);
    }
    function tick(now) {
      const [w, h, ratio] = fit(canvas), reduced = still(), pitch = Number(gap.input.value), S = pitch / 20;
      const elapsed = now - start, length = reduced ? 200 : Number(time.input.value), raw = clamp((elapsed - LOAD) / length);
      const t = reduced ? 0 : elapsed / 1000, cols = Math.floor(w / pitch), rows = Math.floor(h / pitch);
      if (cells.length !== cols * rows) cells = new Uint8Array(cols * rows);
      for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++)
        cells[row * cols + col] = 255 * value(pairs[pair][1], (col + 0.5) * pitch / S, (row + 0.5) * pitch / S, t, w / 2 / S, h / 2 / S, col, row);
      gl.activeTexture(gl.TEXTURE0);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, cols, rows, 0, gl.RED, gl.UNSIGNED_BYTE, cells);
      gl.viewport(0, 0, canvas.width, canvas.height);
      draw({ $dots: 0, $pic: 1, res: [w, h], grid: [cols, rows], pitch, size: 0.15, R: reduced ? raw : ease(raw), t, fade: clamp(elapsed / 500), night: dark() ? 1 : 0,
        kind: reduced ? 7 : pairs[pair][2], S, lod0: Math.max(0, Math.log2(512 / (w * ratio))), zoom: reduced ? 0 : 0.1, bend: reduced ? 0 : 6 * S, disp: 0.3, wave: 1 });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (elapsed > LOAD && box.dataset.state !== "in") { box.dataset.state = "in"; readings[1].textContent = `${pairs[pair][0].split(" + ")[1]} · ${length} 毫秒`; }
      frame = raw < 1 ? requestAnimationFrame(tick) : 0;
    }
    function run(next) {
      cancelTasks(); cancelAnimationFrame(frame);
      if (next) pair = (pair + 1) % pairs.length;
      pick.value = pair; look = (look + 1) % 4;
      picture = paint(512, 326, look);
      time.output.textContent = time.input.value + " 毫秒"; gap.output.textContent = gap.input.value + "px";
      const flat = plainBox.querySelector("canvas");
      flat.width = 512; flat.height = 326; plainBox.dataset.state = box.dataset.state = "wait";
      say("正在生成初稿…", true);
      readings[0].textContent = "转圈，然后整张跳出来";
      readings[1].textContent = pairs[pair][0].split(" + ")[0] + " · 点阵呼吸";
      live.textContent = "正在生成：" + pairs[pair][0];
      later(1300, () => say("正在细化细节…", true));
      later(LOAD, () => { // the picture is "decoded" here: A shows it at once, B starts its reveal
        flat.getContext("2d").drawImage(picture, 0, 0); plainBox.dataset.state = "in";
        say("完成", false); live.textContent = "图片已生成";
        if (!gl) { canvas.width = 512; canvas.height = 326; canvas.getContext("2d").drawImage(picture, 0, 0); }
      });
      if (!gl) return (readings[1].textContent = "此浏览器没有 WebGL 2");
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, picTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, dotTex);
      start = performance.now();
      frame = requestAnimationFrame(tick);
    }
    on(trigger, "click", () => run(true));
    on(box, "click", () => run(true)); on(plainBox, "click", () => run(true));
    on(pick, "change", () => { pair = Number(pick.value); run(false); });
    on(time.input, "change", () => run(false)); on(gap.input, "change", () => run(false));
    on(time.input, "input", () => (time.output.textContent = time.input.value + " 毫秒"));
    on(gap.input, "input", () => (gap.output.textContent = gap.input.value + "px"));
    run(false);
    return () => { cancelAnimationFrame(frame); release(gl); };
  }

  // 021. Card i sits at s = wrap(i * step - offset); with c = bend / R: a = s c, x = sin(a) / c, z = (1 - cos(a)) / c;
  // screen = (x, y) * P / (P - z), P = mix(860, 1500, (1 - bend) / 2). N = 22, 180 x 300, gap 18, R = N * step / 2 PI.
  // Glass rim: k = (1 - d / rim)^2.4, offset 0.4 rim k toward the eye point, seven samples at 1 + spread (1 - 2t).
  // Outside: blur = max(b smoothstep(110, half width, |x|)^1.4, b smoothstep(0.25, 0.8, back)^1.2), far fade 50%.
  const RING_VS = `#version 300 es
    in vec2 a;out vec2 p;uniform vec4 card;uniform vec2 size,margin,frame;uniform float c,P;
    void main(){float ang=card.x*c;vec2 ctr=abs(c)<1e-5?vec2(card.x,0.):vec2(sin(ang),1.-cos(ang))/c;float aa=ang+card.y;
      p=(a-.5)*(size+2.*margin);vec2 q=p*card.z;
      gl_Position=vec4((ctr.x+cos(aa)*q.x)*P/frame.x,q.y*P/frame.y,0.,P-(ctr.y+sin(aa)*q.x));}`;
  const RING_FS = `in vec2 p;out vec4 o;uniform vec2 size,fb;uniform vec3 c0,c1,c2,c3,page;uniform sampler2D pics;
    uniform float corner,seed,phi,face,layer,blur,outside,back,fade,unit;
    ${NOISE}
    float fbm(vec2 q,float soft){float s=0.,a=.5,f=1.;for(int i=0;i<3;i++){s+=a*mix(noise(q),.5,smoothstep(.35,1.4,soft*f));q=mat2(.8,-.6,.6,.8)*q*2.02+vec2(1.7,9.2);a*=.5;f*=2.02;}return s/.875;}
    void main(){
      float gx=length(vec2(dFdx(p.x),dFdy(p.x))),gy=length(vec2(dFdx(p.y),dFdy(p.y))),g=max(gx,gy);
      float b=outside*blur*max(pow(smoothstep(110.*unit,fb.x*.5,abs(gl_FragCoord.x-fb.x*.5)),1.4),pow(smoothstep(.25,.8,back),1.2)),bb=max(b,.7);
      vec2 hs=size*.5,d=abs(p)-hs+corner,m=max(d,0.);
      float dist=pow(pow(m.x,4.)+pow(m.y,4.),.25)+min(max(d.x,d.y),0.)-corner;
      float across=clamp((min((p.x+hs.x)/gx,bb)+min((hs.x-p.x)/gx,bb))/(2.*bb),0.,1.),down=clamp((min((p.y+hs.y)/gy,bb)+min((hs.y-p.y)/gy,bb))/(2.*bb),0.,1.);
      float alpha=min(smoothstep(0.,1.,across)*smoothstep(0.,1.,down),smoothstep(bb,-bb,dist/g));
      vec3 col;
      if(face>.5){float soft=b*g/size.x*.9;vec2 q=p/size.x*.9+seed,o1=.543*vec2(cos(phi),sin(phi)),o2=.543*vec2(cos(phi+2.1),sin(phi+2.1));
        vec2 w1=vec2(fbm(q+o1,soft),fbm(q+vec2(5.2,1.3)-o1,soft)),w2=vec2(fbm(q+1.5*w1+vec2(1.7,9.2)+o2,soft),fbm(q+1.5*w1+vec2(8.3,2.8)-o2,soft));
        float f=fbm(q*.9+1.7*w2,soft);
        col=mix(c0,c1,smoothstep(.3,.7,f));col=mix(col,c2,smoothstep(.42,.72,w2.x)*.9);col=mix(col,c3,smoothstep(.5,.8,w1.y)*.7);
        col=mix(col,vec3(1.),smoothstep(.1,-.6,-p.y/size.y)*.12);
        col+=(hash(gl_FragCoord.xy)-.5)*.035*(1.-smoothstep(0.,2.,b));}
      else{vec2 t=vec2(.5-p.x/size.x,.5-p.y/size.y);col=textureLod(pics,vec2((layer+clamp(t.x,.01,.99))*.25,t.y),log2(max(1.,b*256.*gx/size.x))).rgb;}
      col=mix(col,page,fade*smoothstep(.3,1.,back)*outside);
      o=vec4(col*alpha,alpha);}`;
  const GLASS_FS = `in vec2 uv;out vec4 o;uniform sampler2D view;uniform vec2 fb;uniform float rim,spread;
    void main(){vec2 px=uv*fb,ctr=fb*.5;float d=min(px.x,fb.x-px.x);
      if(rim<1.||d>=rim){o=texture(view,uv);return;}
      float k=pow(1.-d/rim,2.4);vec2 off=(ctr-px)*(.4*rim*k/max(abs(ctr.x-px.x),1.));vec4 sum=vec4(0.);vec3 ws=vec3(0.);
      for(int i=0;i<7;i++){float t=float(i)/6.;vec3 w=clamp(vec3(1.5-3.*t,1.-1.5*abs(2.*t-1.),3.*t-1.5),0.,1.);
        vec4 s=texture(view,(px+off*(1.+spread*k*(1.-2.*t)))/fb);sum.rgb+=s.rgb*w;sum.a+=s.a*dot(w,vec3(1.));ws+=w;}
      o=vec4(sum.rgb/ws,sum.a/dot(ws,vec3(1.)));o=mix(o,vec4(1.),k*k*k*.12*o.a);}`;
  function ringCards({ stages, readings, trigger, live, on }) {
    const N = 22, W = 180, H = 300, STEP = 198, RADIUS = N * STEP / (2 * Math.PI), FRAME = 900, COLS = 24;
    const palettes = [["橘", "#ff7a3d", "#ff3d77", "#ffc46b", "#7a2cff"], ["泻湖", "#00c2c7", "#2f6bff", "#9ff3e0", "#0b2a6f"], ["牡丹", "#ff8fb1", "#ffd1dc", "#b84dff", "#ff5a5f"],
      ["柑橘", "#ffe14d", "#7ee081", "#ff9f1c", "#2ec4b6"], ["鸢尾", "#6a5cff", "#b18cff", "#ff7ad9", "#1b1464"], ["极光", "#2af598", "#009efd", "#b3ffab", "#12123a"]];
    const tones = palettes.map((row) => row.slice(1).map((hex) => rgb(hex).map((v) => v / 255)));
    stages.forEach((stage, i) => {
      const s = side(i);
      stage.innerHTML = `<div class="tm-ring" role="group" aria-label="${s} 专辑卡片">${i ? `<canvas aria-hidden="true"></canvas>`
        : `<div class="tm-row">${Array.from({ length: N }, (_, n) => `<i style="background:linear-gradient(160deg,${palettes[n % 6].slice(1).join(",")})"></i>`).join("")}</div>`}
        <div class="tm-ring-bar"><button type="button" aria-label="${s} 上一张">‹</button><span></span><button type="button" aria-label="${s} 下一张">›</button></div></div>`;
    });
    const spread = slider(live, "色散", 0, 60, 1, 25), depth = slider(live, "景深", 0, 30, 1, 14);
    const row = stages[0].querySelector(".tm-row"), canvas = stages[1].querySelector("canvas"), names = stages.map((stage) => stage.querySelector(".tm-ring-bar span"));
    const gl = context(canvas);
    let cards, glass, strip, target, shown = [], frame = 0, last = 0, phi = 0, poked = 0, plainAt = 0, drag = null, pressed = -1;
    const v = { bend: 1, flip: 0, offset: 0, press: 1 }, moves = {};
    if (gl) {
      cards = program(gl, RING_VS, RING_FS); glass = program(gl, QUAD, GLASS_FS);
      const points = [];
      for (let n = 0; n <= COLS; n++) points.push(n / COLS, 0, n / COLS, 1);
      strip = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, strip); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
      const sheet = document.createElement("canvas"), sctx = sheet.getContext("2d"); // four pictures side by side
      sheet.width = 1024; sheet.height = 426;
      for (let n = 0; n < 4; n++) sctx.drawImage(paint(256, 426, n), n * 256, 0);
      texture(gl, 1, sheet, true);
      target = { tex: texture(gl, 0, null, false), fbo: gl.createFramebuffer(), w: 0, h: 0 };
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    // Any new motion on a value replaces the one before it.
    function move(key, to, ms, curve) { moves[key] = { from: v[key], to, start: performance.now(), ms: still() ? Math.min(ms, key === "offset" ? 200 : 0) : ms, curve }; wake(); }
    const front = () => ((Math.round(v.offset / STEP) % N) + N) % N;
    function label() {
      const inside = (moves.bend ? moves.bend.to : v.bend) > 0, n = front();
      names[1].textContent = `第 ${n + 1} / ${N} 张 · ${palettes[n % 6][0]}`;
      names[0].textContent = `第 ${plainAt + 1} / ${N} 张 · ${palettes[plainAt % 6][0]}`;
      readings[0].textContent = "平铺一排 · 横向滚动";
      readings[1].textContent = inside ? `环内 · 玻璃边 160 · 色散 ${spread.input.value}%` : `环外 · 景深 ${depth.input.value}px · 远端淡出 50%`;
      spread.output.textContent = spread.input.value + "%"; depth.output.textContent = depth.input.value + "px";
    }
    function draw(now) {
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016), reduced = still();
      last = now;
      let moving = false;
      for (const [key, m] of Object.entries(moves)) {
        const t = m.ms ? clamp((now - m.start) / m.ms) : 1;
        v[key] = mix(m.from, m.to, m.curve(t));
        if (t >= 1) delete moves[key]; else moving = true;
      }
      const flowing = !reduced && now - poked < 10000;
      if (flowing) phi += 2 * Math.PI / 17.07 * dt; // 0.2 noise cells a second round a circle of radius 0.543
      const [w, h, ratio] = fit(canvas), unit = w / FRAME * ratio, c = v.bend * GuideRules.reverseCurvature(RADIUS, true), P = mix(860, 1500, (1 - v.bend) / 2), blur = Number(depth.input.value) * unit;
      if (target.w !== canvas.width || target.h !== canvas.height) {
        target.w = canvas.width; target.h = canvas.height;
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, target.tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, target.w, target.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target.tex, 0);
      }
      shown = [];
      for (let i = 0; i < N; i++) {
        const span = N * STEP, s = ((((i * STEP - v.offset) + span / 2) % span) + span) % span - span / 2, a = s * c;
        const x = Math.abs(c) < 1e-5 ? s : Math.sin(a) / c, z = Math.abs(c) < 1e-5 ? 0 : (1 - Math.cos(a)) / c;
        const turn = Math.PI * smooth(0, 1, v.flip * 1.55 - Math.min(Math.abs(s) / (6 * STEP), 1) * 0.55), aa = a + turn, scale = P / (P - z);
        if (P - (z + Math.abs(Math.sin(aa)) * W / 2) < 140 || Math.abs(x * scale) - W * scale > FRAME / 2) continue;
        shown.push({ i, s, x: x * scale, half: W / 2 * Math.max(0.1, Math.abs(Math.cos(aa))) * scale, z, turn, scale, aa,
          face: -Math.sin(aa) * -x + Math.cos(aa) * (P - z) > 0 ? 1 : 0, back: clamp(-z / (2 * RADIUS)) });
      }
      shown.sort((p, q) => p.z - q.z);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo); gl.viewport(0, 0, target.w, target.h);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND);
      gl.bindBuffer(gl.ARRAY_BUFFER, strip); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      const outside = clamp(-v.bend), page = dark() ? [0.086, 0.086, 0.082] : [0.949, 0.949, 0.941];
      for (const card of shown) {
        const tone = tones[card.i % 6], pad = (blur * outside + 4) / (unit * card.scale);
        cards({ card: [card.s, card.turn, card.i === pressed ? v.press : 1, 0], size: [W, H], margin: [pad / Math.max(0.12, Math.abs(Math.cos(card.aa))), pad], frame: [FRAME / 2, FRAME / 2 * h / w], c, P,
          fb: [target.w, target.h], c0: tone[0], c1: tone[1], c2: tone[2], c3: tone[3], page, $pics: 1, corner: 32, seed: card.i * 3.7 + 0.43, phi, face: card.face, layer: card.i % 4,
          blur, outside, back: card.back, fade: 0.5, unit });
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, (COLS + 1) * 2);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.BLEND);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.$quad); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      glass({ $view: 0, fb: [target.w, target.h], rim: 160 * unit * clamp(v.bend), spread: Number(spread.input.value) / 100 });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      label();
      frame = moving || drag || flowing ? requestAnimationFrame(draw) : 0;
    }
    function wake() { poked = performance.now(); if (gl && !frame) { last = poked; frame = requestAnimationFrame(draw); } }
    const glide = bezier(0.25, 0.6, 0.2, 1);
    function slide(to, ms) { move("offset", to, ms ?? clamp(Math.abs(to - v.offset) * 1.6, 420, 1100), glide); }
    function plainTo(n) { plainAt = ((n % N) + N) % N; row.scrollTo({ left: row.children[plainAt].offsetLeft - (row.clientWidth - row.children[plainAt].offsetWidth) / 2, behavior: still() ? "auto" : "smooth" }); label(); }
    function switchView() {
      const inside = (moves.bend ? moves.bend.to : v.bend) < 0; // the view we are going to
      move("bend", inside ? 1 : -1, 1100, bezier(0.65, 0, 0.35, 1));
      move("flip", inside ? 0 : 1, 1800, bezier(0.3, 0, 0.6, 1));
      if (inside) move("offset", (Math.round(v.offset / STEP) + 5) * STEP, 1800, bezier(0.4, 0, 0.12, 1)); // the hard flick, shortened from 16 cards in 2800 ms
      plainTo(plainAt + 1);
      live.textContent = inside ? "环内视角" : "环外视角，卡片翻到图片面";
    }
    const where = (e) => { const box = canvas.getBoundingClientRect(); return (e.clientX - box.left - box.width / 2) * FRAME / box.width; };
    on(canvas, "pointerdown", (e) => {
      const x = where(e), hit = shown.filter((card) => Math.abs(x - card.x) < card.half).pop();
      delete moves.offset;
      drag = { id: e.pointerId, x, from: v.offset, moved: false, speed: 0, at: e.timeStamp, last: x, hit };
      canvas.setPointerCapture(e.pointerId);
      if (hit) { pressed = hit.i; move("press", 0.95, 140, glide); }
      wake();
    });
    on(canvas, "pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return wake();
      const x = where(e);
      if (Math.abs(x - drag.x) > 6) drag.moved = true;
      if (e.timeStamp > drag.at) drag.speed = mix(drag.speed, (x - drag.last) / (e.timeStamp - drag.at), 0.5);
      drag.at = e.timeStamp; drag.last = x;
      if (drag.moved) v.offset = drag.from - (x - drag.x);
    });
    const drop = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const { moved, speed, hit } = drag;
      drag = null;
      move("press", 1, 320, glide);
      if (moved) slide(Math.round((v.offset - speed * 260) / STEP) * STEP);
      else if (hit) slide(v.offset + hit.s, 760);
    };
    on(canvas, "pointerup", drop); on(canvas, "pointercancel", drop);
    stages.forEach((stage, i) => stage.querySelectorAll(".tm-ring-bar button").forEach((button, n) => on(button, "click", () => {
      if (i) slide((Math.round((moves.offset ? moves.offset.to : v.offset) / STEP) + (n ? 1 : -1)) * STEP, 760); else plainTo(plainAt + (n ? 1 : -1));
    })));
    on(trigger, "click", switchView);
    on(spread.input, "input", wake); on(depth.input, "input", wake);
    label();
    if (!gl) readings[1].textContent = "此浏览器没有 WebGL 2";
    wake();
    return () => { cancelAnimationFrame(frame); release(gl); };
  }

  // 014. k = clamp(sqrt(w h / (432 * 130)), 0.6, 1.4) scales every distance. The gap closes on transforms with
  // progress = 1 - exp(-7t) cos(6t) over 520 ms, starting 900 ms into Burn, 240 ms into Blocks, 640 ms into Peel.
  // Burn: f(p) = |(p - click) * (1, 1.15)| / maxD + (fbm(0.018 p) - 0.5) * 0.42 + (fbm(0.085 p) - 0.5) * 0.05 - pocket,
  // level = t / 1.15 * 1.4 - 0.1, d = f - level. Peel: line = reach * p^2 (1.6 - 0.6 p), cylinder r = 20, then an arc of 420.
  const BURN_FS = `in vec2 uv;out vec4 o;uniform sampler2D snap;uniform vec2 res,click;uniform vec4 rect;uniform float t,k,maxD,night,radius;
    ${NOISE}
    float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*noise(p);p=p*2.03+17.1;a*=.5;}return s/.96875;}
    float coarse(vec2 p){return length((p-click)*vec2(1.,1.15))/maxD+(fbm(p*.018/k)-.5)*.42;}
    float edge(vec2 p){vec2 d=abs(p-rect.xy-rect.zw*.5)-rect.zw*.5+radius;return length(max(d,0.))+min(max(d.x,d.y),0.)-radius;}
    void main(){
      vec2 p=vec2(uv.x,1.-uv.y)*res;float level=t/1.15*1.4-.1,sd=edge(p),cf=coarse(p);
      float f=cf+(fbm(p*.085/k)-.5)*.05-smoothstep(.6,.78,fbm(p*.03/k+40.))*.12,d=f-level;
      vec4 c=vec4(0.);
      float near=sd<0.?1.:exp(-sd/(26.*k));
      c+=vec4(1.,.62,.22,1.)*exp(-abs(d)/.07)*near*.3*(1.-smoothstep(1.1,1.3,level));
      if(sd<0.){
        float lift=pow(clamp(1.-(f-level)/.1,0.,1.),2.);
        vec2 src=p-normalize(p-click+1e-4)*9.*k*lift+vec2(0.,12.*k*lift*lift);
        vec4 tex=texture(snap,(src-rect.xy)/rect.zw);vec3 col=tex.a>0.?tex.rgb/tex.a:vec3(0.);
        col=mix(col,vec3(.82,.76,.68),lift*.35);
        col=mix(col,vec3(.969,.761,.4),.55*smoothstep(.17,.05,d));col=mix(col,vec3(.42,.2,.07),smoothstep(.06,.008,d));
        vec3 dark=night>.5?vec3(.227,.196,.18):vec3(.051,.035,.031);
        col=mix(col,dark,smoothstep(.012,-.006,d));
        float charD=d+(noise(p*.05/k)-.5)*.014,heat=.72+.28*noise(p*.02/k+t*1.5);
        col=mix(col,mix(dark,vec3(.169,.122,.102),noise(p*.09/k)),step(charD,0.));
        col=mix(col,vec3(.741,.702,.659),.85*step(abs(charD+.05),.0035));
        col=mix(col,vec3(1.,.44,.05),.92*heat*exp(-pow(d/(d>0.?.05:.012),2.)));
        col=mix(col,vec3(1.,.8,.26),.95*heat*exp(-pow(d/(d>0.?.024:.006),2.)));
        col=mix(col,vec3(1.,.98,.84),heat*exp(-pow(d/.008,2.)));
        col=mix(col,vec3(1.,.72,.25),smoothstep(.78,.84,noise(p*.17/k))*step(.02,d)*step(d,.15)*(.6+.4*sin(18.*t+noise(p*.05/k)*30.)));
        float paper=tex.a*step(-.0535,charD)*smoothstep(0.,-1.,sd);
        c=mix(c,vec4(col,1.),paper);}
      float n1=noise(vec2(p.x*.045/k+.6*t,p.y*.02/k+6.*t)),n2=noise(vec2(p.x*.11/k+5.,p.y*.05/k+9.*t)),tall=(16.+72.*smoothstep(.32,.8,n1))*k,flame=0.;
      for(int i=0;i<5;i++){float s=tall*float(i)/4.;vec2 q=p+vec2(0.,s);flame+=exp(-pow((coarse(q)-level)/.042,2.))*(1.-smoothstep(0.,tall,s))*.5*smoothstep(2.,-6.,edge(q));}
      flame=min(flame,1.)*smoothstep(.2,.62,n1*.7+n2*.3);
      vec3 fc=mix(mix(vec3(1.,.42,.07),vec3(1.,.76,.2),smoothstep(.2,.55,flame)),vec3(1.,.98,.84),smoothstep(.55,.9,flame));
      float fa=smoothstep(.03,.62,flame)*.95;c=c*(1.-fa)+vec4(fc*fa,fa);
      for(int i=0;i<64;i++){float n=float(i);vec2 home=rect.xy+vec2(hash(vec2(n,1.)),hash(vec2(n,2.)))*rect.zw;
        float born=(length((home-click)*vec2(1.,1.15))/maxD+.1)/1.4*1.15,life=.5+.7*hash(vec2(n,3.)),age=t-born;
        if(age<0.||age>life)continue;
        float spark=step(hash(vec2(n,4.)),.8),a=age/life,size=(spark>.5?mix(2.5,4.5,hash(vec2(n,5.))):mix(3.,8.,hash(vec2(n,5.))))*k*.5;
        vec2 at=home+vec2(sin(6.*age)*12.*age+(hash(vec2(n,6.))-.5)*40.*a,-(60.+180.*hash(vec2(n,7.)))*(spark>.5?1.2:.8)*(1.-pow(1.-a,2.)))*k;
        float m=smoothstep(size,size*.3,length(p-at)*(1.+(1.-spark)*.5*noise(p*.9+n)))*(1.-smoothstep(.45,1.,a));
        vec3 pc=spark>.5?mix(vec3(1.,.62,.16),vec3(1.,.95,.8),smoothstep(size*.6,0.,length(p-at))):vec3(.78,.76,.74);
        m*=spark>.5?1.:.6;c=c*(1.-m)+vec4(pc*m,m);}
      o=c;}`;
  function cardDelete({ stages, readings, trigger, live, on }) {
    const pool = [["给供应商回电", "今天 15:00 · 采购"], ["核对 3 月发票", "明天 · 财务"], ["预订周五会议室", "周四前 · 行政"], ["更新报价单 v3", "本周 · 销售"], ["确认物流单号", "今天 · 仓储"], ["续签域名", "4 月 2 日 · 运维"]];
    const kinds = [["burn", "燃烧", 2000, 900], ["blocks", "方块", 1500, 240], ["peel", "撕贴纸", 1200, 640]];
    const next = [3, 3];
    const item = (n, s) => `<li class="tm-card" data-tone="${n % 3}"><i aria-hidden="true"></i><span><b>${pool[n][0]}</b><small>${pool[n][1]}</small></span><button type="button" class="tm-del" aria-label="${s} 删除：${pool[n][0]}">×</button></li>`;
    stages.forEach((stage, i) => {
      stage.innerHTML = `<div class="ab-app tm-list"><div class="ab-bar"><b>待办</b><small>今天 3 项</small></div><ul class="tm-cards">${[0, 1, 2].map((n) => item(n, side(i))).join("")}</ul>
        ${i ? `<canvas class="tm-fx" aria-hidden="true"></canvas><canvas class="tm-fx" aria-hidden="true"></canvas>` : ""}</div>`;
    });
    const pick = choice(live, "效果", kinds.map(([key, name]) => [key, name]));
    const panel = stages[1].firstElementChild, list = panel.querySelector("ul"), [glCanvas, flat] = panel.querySelectorAll("canvas");
    const gl = context(glCanvas), burn = gl && program(gl, QUAD, BURN_FS), snapTex = gl && texture(gl, 0, null, false);
    let frame = 0, fx = null, springs = [];
    function append(i) {
      const host = stages[i].querySelector("ul");
      host.insertAdjacentHTML("beforeend", item(next[i]++ % pool.length, side(i)));
      return host.lastElementChild;
    }
    // The picture of the item: its box, then every text run where Range says it sits.
    function snapshot(li) {
      const box = li.getBoundingClientRect(), style = getComputedStyle(li), shot = document.createElement("canvas"), ctx = shot.getContext("2d");
      shot.width = Math.round(box.width * 2); shot.height = Math.round(box.height * 2);
      ctx.scale(2, 2);
      const round = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
      round(0, 0, box.width, box.height, parseFloat(style.borderRadius)); ctx.fillStyle = style.borderColor; ctx.fill();
      round(1, 1, box.width - 2, box.height - 2, parseFloat(style.borderRadius) - 1); ctx.fillStyle = style.backgroundColor; ctx.fill();
      const tag = li.querySelector("i"), tb = tag.getBoundingClientRect(), tone = getComputedStyle(tag).backgroundColor;
      round(tb.left - box.left, tb.top - box.top, tb.width, tb.height, 3); ctx.fillStyle = tone; ctx.fill();
      const walk = document.createTreeWalker(li, NodeFilter.SHOW_TEXT), spot = document.createRange();
      for (let node = walk.nextNode(); node; node = walk.nextNode()) {
        const css = getComputedStyle(node.parentElement);
        spot.selectNodeContents(node);
        const at = spot.getBoundingClientRect();
        ctx.font = `${css.fontStyle} ${css.fontWeight} ${css.fontSize} ${css.fontFamily}`; ctx.fillStyle = css.color; ctx.textBaseline = "middle"; // the font shorthand is empty under tabular-nums
        ctx.fillText(node.data, at.left - box.left, at.top - box.top + at.height / 2 + 0.5);
      }
      return { shot, tone, radius: parseFloat(style.borderRadius) };
    }
    const setMove = (li) => { li.style.transform = `translate(${(li.$x || 0).toFixed(2)}px, ${((li.$gap || 0) + (li.$y || 0)).toFixed(2)}px) rotate(${(li.$tilt || 0).toFixed(3)}deg) scale(${(li.$scale || 1).toFixed(4)})`; };
    function closeGap(li) {
      const height = li.offsetHeight + 8, after = [...list.children].slice([...list.children].indexOf(li) + 1), focus = li.contains(document.activeElement);
      li.remove();
      const fresh = append(1), now = performance.now();
      after.forEach((node) => springs.push({ node, from: height, start: now }));
      springs.push({ node: fresh, from: height + 60 * fx.k, start: now, fade: true });
      if (focus) (after[0] || fresh).querySelector("button").focus();
    }
    function neighbours(t) { // falls off as 1 / |distance in the list|
      const rows = [...list.children], here = rows.indexOf(fx.li), s = t / 1000;
      rows.forEach((node, n) => {
        if (node === fx.li) return;
        const away = n - here, fall = 1 / Math.abs(away), dir = Math.sign(away), k = fx.k;
        node.$x = node.$y = node.$tilt = 0; node.$scale = 1; node.style.backgroundImage = "";
        if (fx.kind === "burn" && t < 1400) {
          const on = Math.min(1, t / 150, (1400 - t) / 350), level = clamp(s / 1.15 * 1.4 - 0.1), flick = 0.8 + 0.2 * Math.sin(31 * s) * Math.sin(13 * s);
          const x = fx.click[0] - fx.rect.x + (fx.click[0] > fx.rect.x + fx.rect.w / 2 ? -1 : 1) * fx.rect.w * level, alpha = (Math.abs(away) === 1 ? 0.42 : 0.1) * on * flick * (dark() ? 0.5 : 1);
          node.style.backgroundImage = `radial-gradient(${230 * k}px circle at ${x.toFixed(1)}px ${dir > 0 ? "0%" : "100%"}, rgb(255 176 96 / ${alpha.toFixed(3)}), transparent 72%)`;
          node.$y = dir * 3 * k * fall * on; node.$scale = 1 - 0.006 * fall * on;
        } else if (fx.kind === "blocks" && t > 70) {
          const u = (t - 70) / 1000;
          node.$y = dir * 18 * k * fall * Math.exp(-6.5 * u) * Math.sin(24 * u); node.$tilt = dir * 1.1 * fall * Math.exp(-6.5 * u) * Math.sin(20 * u); node.$scale = 1 - 0.018 * fall * Math.exp(-9 * u);
        } else if (fx.kind === "peel") {
          node.$y = -dir * 6 * k * fall * (t < 620 ? smooth(0, 620, t) : Math.exp(-7 * (s - 0.62)) * Math.cos(26 * (s - 0.62)));
        }
      });
    }
    function chunks() {
      const { rect, k } = fx, G = 24, out = [], cx = rect.w / 2, cy = rect.h / 2, far = Math.hypot(cx, cy);
      for (let y = 0; y < rect.h; y += G) for (let x = 0; x < rect.w; x += G) {
        const r = hash(x + 3, y + 7), size = r < 0.35 ? G : r < 0.8 ? G / 2 : G / 4;
        for (let v = y; v < Math.min(y + G, rect.h); v += size) for (let u = x; u < Math.min(x + G, rect.w); u += size) {
          const w = Math.min(size, rect.w - u), h = Math.min(size, rect.h - v), px = u + w / 2, py = v + h / 2, seed = out.length;
          const dx = (px - cx) + (hash(seed, 1) - 0.5) * 40 * k, dy = (py - cy - 14 * k) * 2.2 + (hash(seed, 2) - 0.5) * 40 * k, len = Math.hypot(dx, dy) || 1;
          const speed = (200 + hash(seed, 3) * 400 + 220 * (1 - Math.hypot(px - cx, py - cy) / far)) * (1.25 - size / 48) * k;
          out.push({ u, v, w, h, x: rect.x + px, y: rect.y + py, vx: dx / len * speed, vy: dy / len * speed - 430 * k, spin: (hash(seed, 4) - 0.5) * 12, turn: 0, shade: 0.92 + 0.08 * hash(seed, 5),
            wait: hash(seed, 6) * 0.03, life: 0.95 + 0.3 * hash(seed, 7), floor: fx.floor - hash(seed, 8) * 26 * k - h / 2, hits: 0 });
        }
      }
      return out;
    }
    function blocks(ctx, t, dt) {
      const { rect, shot, k } = fx, s = t / 1000;
      if (t < 70) {
        const hit = Math.sin(Math.PI * t / 70), grow = 1 + 0.04 * hit;
        ctx.save(); ctx.translate(rect.x + rect.w / 2, rect.y + rect.h / 2); ctx.scale(grow, grow);
        ctx.drawImage(shot, -rect.w / 2, -rect.h / 2, rect.w, rect.h);
        ctx.globalAlpha = 0.55 * hit; ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.roundRect(-rect.w / 2, -rect.h / 2, rect.w, rect.h, fx.radius); ctx.fill();
        return ctx.restore();
      }
      fx.parts ??= chunks();
      for (const c of fx.parts) {
        const age = s - 0.07 - c.wait;
        if (age > 0 && c.hits < 2) {
          c.vy += 2300 * k * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.turn += c.spin * dt;
          if (c.y > c.floor) { c.y = c.floor; c.hits++; c.vy *= -0.42; c.vx *= 0.6; c.spin *= 0.4; if (c.hits === 2) c.vx = c.vy = c.spin = 0; }
        }
        const gone = clamp((age - c.life) / 0.25), size = 1 - 0.8 * gone;
        if (gone >= 1) continue;
        ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.turn); ctx.scale(size, size); ctx.globalAlpha = 1 - gone;
        ctx.drawImage(shot, c.u * 2, c.v * 2, c.w * 2, c.h * 2, -c.w / 2, -c.h / 2, c.w, c.h);
        const lip = ctx.createLinearGradient(c.w / 2 - 3, c.h / 2 - 3, c.w / 2, c.h / 2);
        lip.addColorStop(0, "rgb(0 0 0 / 0)"); lip.addColorStop(1, "rgb(0 0 0 / .36)");
        ctx.fillStyle = lip; ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
        ctx.fillStyle = `rgb(0 0 0 / ${1 - c.shade})`; ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
        ctx.strokeStyle = "rgb(0 0 0 / .2)"; ctx.lineWidth = 1; ctx.strokeRect(-c.w / 2 + 0.5, -c.h / 2 + 0.5, c.w - 1, c.h - 1);
        ctx.restore();
      }
    }
    // The sheet is cut into strips parallel to the fold; each strip is one affine map of the item's picture.
    function flap(ctx, P, ratio, withShadow) {
      const { rect, k, shot, backing } = fx, norm = Math.hypot(0.55, 1), dir = [-0.55 / norm, 1 / norm], C = [rect.x + rect.w, rect.y], reach = rect.w * 0.55 / norm + rect.h / norm;
      const line = reach * P * P * (1.6 - 0.6 * P), r = 20 * k, big = 420 * k, bend = mix(1.3, 1.8, P), focal = 1400 * k, mid = [fx.size[0] / 2, fx.size[1] / 2];
      const pose = (e) => { // distance past the bend -> [along, height, angle]; arc length is kept on both parts
        if (e <= r * bend) return [line - r * Math.sin(e / r), r * (1 - Math.cos(e / r)), e / r];
        const th = bend + (e - r * bend) / big;
        return [line - r * Math.sin(bend) - big * (Math.sin(th) - Math.sin(bend)), r * (1 - Math.cos(bend)) + big * (Math.cos(bend) - Math.cos(th)), th];
      };
      const band = (u0, u1, on = ctx) => { on.beginPath(); [[u0, -400], [u1, -400], [u1, 400], [u0, 400]].forEach(([u, v], n) => on[n ? "lineTo" : "moveTo"](C[0] + dir[0] * u + dir[1] * v, C[1] + dir[1] * u - dir[0] * v)); on.closePath(); };
      const strips = [];
      for (let e = 0; e < line; e += 2.5) { const m = Math.min(e + 1.25, line), [along, z, th] = pose(m); strips.push({ u0: line - Math.min(e + 2.5, line), u1: line - e, um: line - m, along, z, th }); }
      const place = (st) => { const kk = Math.cos(st.th), s = focal / (focal - st.z), shift = st.along - st.um - (kk - 1) * st.um, a = 1 + (kk - 1) * dir[0] * dir[0], b = (kk - 1) * dir[0] * dir[1], d = 1 + (kk - 1) * dir[1] * dir[1];
        const tx = C[0] - a * C[0] - b * C[1] + dir[0] * shift, ty = C[1] - b * C[0] - d * C[1] + dir[1] * shift;
        ctx.setTransform(ratio * s * a, ratio * s * b, ratio * s * b, ratio * s * d, ratio * (mid[0] + s * (tx - mid[0])), ratio * (mid[1] + s * (ty - mid[1]))); };
      let sumX = 0, sumY = 0;
      if (withShadow && strips.length) { // drawn flat on the screen, offset (0.14, 0.22) * height, then blurred once
        const sheet = (fx.shade ??= document.createElement("canvas")), sctx = sheet.getContext("2d"), top = strips[strips.length - 1].z;
        sheet.width = fx.size[0]; sheet.height = fx.size[1];
        for (const st of strips) {
          const [a0, z0] = pose(line - st.u1), [a1, z1] = pose(line - st.u0), wide = rect.w;
          sctx.fillStyle = `rgb(0 0 0 / ${((dark() ? 0.5 : 0.34) / (1 + st.z / 170) * Math.min(1, st.z / 14)).toFixed(3)})`;
          sctx.beginPath();
          [[a0, z0, -1], [a1, z1, -1], [a1, z1, 1], [a0, z0, 1]].forEach(([al, z, sd], n) => sctx[n ? "lineTo" : "moveTo"](C[0] + dir[0] * al + dir[1] * sd * wide + 0.14 * z, C[1] + dir[1] * al - dir[0] * sd * wide + 0.22 * z));
          sctx.fill();
        }
        sctx.globalCompositeOperation = "destination-in"; // only as wide as the sheet itself
        sctx.beginPath(); sctx.roundRect(rect.x - 0.14 * top - 8, rect.y - 8, rect.w + 0.28 * top + 16, rect.h + 0.22 * top + 16, 8); sctx.fill();
        ctx.save(); ctx.filter = `blur(${((8 + 0.24 * top) * 0.4 * k).toFixed(1)}px)`; ctx.drawImage(sheet, 0, 0); ctx.restore();
      }
      for (const st of strips) {
        const back = Math.cos(st.th) < 0, nz = Math.abs(Math.cos(st.th)), light = 0.74 + 0.26 * Math.max(0, (back ? -1 : 1) * (dir[0] * Math.sin(st.th) * -0.35 + dir[1] * Math.sin(st.th) * -0.55) + nz * 0.76) / 0.76;
        ctx.save(); place(st); band(st.u0 - 0.6, st.u1 + 0.6); ctx.clip();
        ctx.drawImage(back ? backing : shot, rect.x, rect.y, rect.w, rect.h);
        ctx.globalCompositeOperation = "source-atop";
        ctx.fillStyle = light < 1 ? `rgb(0 0 0 / ${(1 - light).toFixed(3)})` : `rgb(255 255 255 / ${Math.min(0.3, light - 1).toFixed(3)})`; ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
        ctx.fillStyle = `rgb(255 255 255 / ${((1 - nz) ** 5 * 0.5 + (st.th < 0.5 ? 0 : 0.14 * nz ** 24)).toFixed(3)})`; ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
        ctx.restore();
        const s = focal / (focal - st.z); sumX += mid[0] + s * (C[0] + dir[0] * st.along - mid[0]); sumY += mid[1] + s * (C[1] + dir[1] * st.along - mid[1]);
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      return { line, dir, C, band, centre: strips.length ? [sumX / strips.length, sumY / strips.length] : [C[0], C[1]] };
    }
    function peel(ctx, t, ratio) {
      const { rect, shot, k } = fx, s = t / 1000, P = clamp(s / 0.62);
      if (s < 0.64) { // adhesive left behind; gone before the gap closes at 640 ms (the tip keeps it 0.3 s past release)
        ctx.save(); ctx.beginPath(); ctx.roundRect(rect.x, rect.y, rect.w, rect.h, fx.radius); ctx.clip();
        ctx.fillStyle = `rgb(255 255 255 / ${((dark() ? 0.12 : 0.34) * (1 - clamp((s - 0.45) / 0.19))).toFixed(3)})`;
        for (let y = rect.y; y < rect.y + rect.h; y += 2) for (let x = rect.x; x < rect.x + rect.w; x += 2) if (hash(x, y) > 0.35) ctx.fillRect(x, y, 1, 1);
        ctx.restore();
      }
      if (P < 1) {
        const probe = flap(fx.probe, P, 1, false); // geometry only, drawn to a scratch canvas
        ctx.save(); probe.band(probe.line, 900, ctx); ctx.clip(); ctx.drawImage(shot, rect.x, rect.y, rect.w, rect.h);
        const crease = ctx.createLinearGradient(probe.C[0] + probe.dir[0] * probe.line, probe.C[1] + probe.dir[1] * probe.line, probe.C[0] + probe.dir[0] * (probe.line + 16 * k), probe.C[1] + probe.dir[1] * (probe.line + 16 * k));
        crease.addColorStop(0, "rgb(0 0 0 / .16)"); crease.addColorStop(1, "rgb(0 0 0 / 0)");
        ctx.globalCompositeOperation = "source-atop"; ctx.fillStyle = crease; ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
        ctx.restore();
        flap(ctx, P, ratio, true);
        return;
      }
      if (!fx.sprite) { // released: keep the centre of mass and its velocity over the last moments of the pull
        fx.sprite = document.createElement("canvas"); fx.sprite.width = flat.width; fx.sprite.height = flat.height;
        const sctx = fx.sprite.getContext("2d"), was = flap(fx.probe, 0.97, 1, false).centre;
        fx.probe.setTransform(1, 0, 0, 1, 0, 0);
        fx.home = flap(sctx, 1, ratio, false).centre;
        fx.speed = [(fx.home[0] - was[0]) / (0.03 * 0.62), (fx.home[1] - was[1]) / (0.03 * 0.62)];
      }
      const u = s - 0.62, g = (1 - Math.exp(-5 * u)) / 5;
      ctx.save(); ctx.globalAlpha = 1 - smooth(0.3, 0.55, u);
      ctx.translate(fx.home[0] + fx.speed[0] * g, fx.home[1] + fx.speed[1] * g + 300 * k * (u - g)); ctx.rotate(-2.4 * g); ctx.translate(-fx.home[0], -fx.home[1]);
      ctx.drawImage(fx.sprite, 0, 0, fx.size[0], fx.size[1]); ctx.restore();
    }
    function tick(now) {
      const [w, h, ratio] = fit(flat), ctx = flat.getContext("2d");
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0); ctx.clearRect(0, 0, w, h);
      if (fx) {
        const t = now - fx.start, dt = Math.min(0.033, (now - fx.last) / 1000);
        fx.last = now; fx.size = [w, h];
        if (fx.kind === "burn" && gl) {
          const [, , scale] = fit(glCanvas), reach = 150 * fx.k; // only the item and the room its flames and sparks need
          gl.viewport(0, 0, glCanvas.width, glCanvas.height); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.SCISSOR_TEST);
          gl.scissor((fx.rect.x - 30) * scale, (h - fx.rect.y - fx.rect.h - 30) * scale, (fx.rect.w + 60) * scale, (fx.rect.h + 30 + reach) * scale);
          burn({ $snap: 0, res: [w, h], click: fx.click, rect: [fx.rect.x, fx.rect.y, fx.rect.w, fx.rect.h], t: t / 1000, k: fx.k, maxD: fx.maxD, night: dark() ? 1 : 0, radius: fx.radius });
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        } else if (fx.kind === "blocks") blocks(ctx, t, dt);
        else if (fx.kind === "peel") peel(ctx, t, ratio);
        else if (fx.kind === "fade") { fx.li.style.opacity = 1 - clamp(t / 220); fx.li.$scale = 1 - 0.04 * clamp(t / 220); setMove(fx.li); }
        if (fx.kind !== "fade") neighbours(t);
        if (!fx.closed && t >= fx.gapAt) { fx.closed = true; closeGap(fx.li); }
        if (t >= fx.length) {
          [...list.children].forEach((node) => { node.$x = node.$y = node.$tilt = 0; node.$scale = 1; node.style.backgroundImage = ""; });
          if (gl) { gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
          ctx.clearRect(0, 0, w, h); fx = null;
        }
      }
      springs = springs.filter((sp) => {
        const u = clamp((now - sp.start) / 520), done = u >= 1;
        sp.node.$gap = done ? 0 : sp.from * Math.exp(-7 * u) * Math.cos(6 * u);
        if (sp.fade) sp.node.style.opacity = done ? "" : clamp(u / 0.4);
        return !done;
      });
      [...list.children].forEach((node) => { if (fx || node.$gap) setMove(node); else node.style.transform = ""; });
      frame = fx || springs.length ? requestAnimationFrame(tick) : 0;
    }
    function remove(i, li, kind) {
      const title = li.querySelector("b").textContent;
      if (!i) { li.remove(); append(0); readings[0].textContent = "直接消失，下面的顶上来"; return; }
      if (li === fx?.li) return;
      const now = performance.now(), box = li.getBoundingClientRect(), base = (kind === "burn" ? glCanvas : flat).getBoundingClientRect(), del = li.querySelector("button").getBoundingClientRect();
      const rect = { x: box.left - base.left, y: box.top - base.top, w: box.width, h: box.height }, click = [del.left + del.width / 2 - base.left, del.top + del.height / 2 - base.top];
      const busy = Boolean(fx), spec = kinds.find(([key]) => key === kind), plain = busy || still() || (kind === "burn" && !gl);
      if (busy && !fx.closed) { fx.li.remove(); append(1); } // a second delete while one is running: the first one finishes at once
      const k = clamp(Math.sqrt(rect.w * rect.h / (432 * 130)), 0.6, 1.4), picture = snapshot(li);
      fx = { kind: plain ? "fade" : kind, li, rect, click, k, start: now, last: now, length: plain ? 221 : spec[2], gapAt: plain ? 220 : spec[3], ...picture, closed: false, size: [base.width, base.height], floor: panel.getBoundingClientRect().bottom - base.top - 6,
        maxD: Math.max(...[[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => Math.hypot(rect.x + a * rect.w - click[0], (rect.y + b * rect.h - click[1]) * 1.15))) };
      if (!plain) {
        li.style.visibility = "hidden";
        if (kind === "burn") { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, snapTex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, fx.shot); }
        if (kind === "peel") { // the back: the item's colour made livelier inside a white die-cut edge 6 * k wide
          const back = document.createElement("canvas"), bctx = back.getContext("2d"), [r, g, b] = fx.tone.match(/[\d.]+/g).map(Number), grey = (r + g + b) / 3;
          back.width = fx.shot.width; back.height = fx.shot.height; bctx.scale(2, 2);
          bctx.fillStyle = "#fff"; bctx.beginPath(); bctx.roundRect(0, 0, rect.w, rect.h, fx.radius); bctx.fill();
          bctx.fillStyle = `rgb(${[r, g, b].map((v) => Math.round(clamp((mix(grey + (v - grey) * 1.5, 255, 0.12)) * 1.06, 0, 255))).join(" ")})`;
          bctx.beginPath(); bctx.roundRect(6 * k, 6 * k, rect.w - 12 * k, rect.h - 12 * k, Math.max(2, fx.radius - 6 * k)); bctx.fill();
          fx.backing = back; fx.probe = document.createElement("canvas").getContext("2d");
        }
      }
      readings[1].textContent = plain ? "220 毫秒淡出 · 缩小 4%" : `${spec[1]} · ${spec[2] / 1000} 秒 · 第 ${spec[3]} 毫秒补位`;
      live.textContent = "已删除：" + title;
      if (!frame) frame = requestAnimationFrame(tick);
    }
    stages.forEach((stage, i) => on(stage, "click", (e) => { const hit = e.target.closest(".tm-del"); if (hit) remove(i, hit.closest("li"), pick.value); }));
    on(trigger, "click", () => {
      stages.forEach((stage, i) => remove(i, stage.querySelectorAll("li")[1], pick.value));
      pick.selectedIndex = (pick.selectedIndex + 1) % kinds.length; // the next press shows the next effect
    });
    readings[0].textContent = "直接消失，下面的顶上来";
    readings[1].textContent = "点右侧的 × 或下面的按钮";
    stages.forEach((stage, i) => remove(i, stage.querySelectorAll("li")[1], pick.value));
    pick.selectedIndex = 1;
    return () => { cancelAnimationFrame(frame); release(gl); };
  }

  add(["holo-card","镭射卡片","effects","把会员卡做成会跟着光走的镭射卡片","把这张会员卡做成镭射卡片，鼠标移上去能倾斜、反光，点一下翻面。","悬停放大 3%，一道固定的斜向扫光，翻面是匀速转过去。","弹簧倾斜，箔面、眩光和描边跟着光源走，画面分层有纵深，翻面带厚度和抬升。","翻面","镭射 闪卡 全息 会员卡 holo card foil tilt glare 倾斜 翻面 kubai 018","卡片朝指针最多倾斜 12 度，用刚度 140、阻尼 15 的弹簧跟随，所以松手时会略微回弹；光源停在指针处，箔面、眩光和 1.5px 的描边都以它为中心，没人碰时光停在左上方并随 2 到 3 度的轻晃移动。罗盘各层按 深度 × sin(角度) 平移，这是真实三维会发生的位移。翻面用刚度 70、阻尼 11 的弹簧，约 0.8 秒落定，中途抬起 40px 并露出 10 层侧边，新材质在侧对镜头的一刻换上。原文可选的流体背景、手机陀螺仪倾斜和三档手感预设没有做。"], holo);
  add(["image-loading","生图加载","effects","给生成图片做生图加载的点阵和出图动画","给图片生成加上生图加载：等待时是点阵 loading，图好了穿过点阵显出来。","一个转圈，图到了整张直接跳出来。","点阵按噪声呼吸，图片放大 10% 并从模糊落定，边缘像玻璃一样弯折并分色。","再生成一张","生图 加载 点阵 loading 出图 揭示 image loading halftone dots reveal 生成 kubai 024","等待时每个点的半径从 0.55px 到点距的 15%、不透明度从 0.1 到 1，数值来自四层 fBm 噪声，每个点只算一次再写进一张小纹理。图片解码后才开始出现，1400 毫秒、先快后慢：整体放大 10% 落回原大，从 3 级 mip 的模糊变清楚，边缘 26px 内向里取样所以像玻璃斜边，红蓝各多读、少读 30%，只在画面被移动的地方分色。半调生长和去噪还带一圈四色冲击波。原文九种点阵和九种揭示这里各做了七种，双螺旋配拉链、雪花配细胞绽放没有做，设置面板只留了出图时长和点距两项。"], imageLoading, 6000);
  add(["ring-cards","环形卡片","effects","把一排专辑做成带景深的环形卡片","把这排专辑做成环形卡片，站在环里看，边缘从玻璃下面穿过，还能切到环外。","平铺一排的横向滚动，每张卡是一条静态渐变。","22 张卡围成一圈，环内两侧被玻璃边弯折并分色，环外按距离虚化，渐变缓慢流动。","切换视角","环形 卡片 景深 流体渐变 玻璃 色散 ring cards carousel 3d depth of field 轮播 kubai 021","22 张 180 × 300 的卡沿半径约 693 的圆排开，一个带符号的曲率同时管环内和环外，切换时这排卡用 1100 毫秒从一个环弯成另一个环，并从正中往两边依次翻到图片面。环内两侧各有 160 宽的玻璃带，把画面按 (1 - d / 160)^2.4 向中间取样，七次采样里红光偏得最多、蓝光最少，所以边缘有一圈柔和的色边而不会折叠。环外的虚化是逐像素算出来的覆盖率，中间 220 宽保持清晰，往两侧和远端渐渐变软，远端再向页面底色淡出 50%。每张卡的渐变是三层 fBm 噪声经过两次域扭曲。可以拖动这一圈，松手后带惯性吸附到最近一张。原文的设置面板只放了色散和景深两项，透视、玻璃边宽度、流速和圆角用的是默认值。"], ringCards);
  add(["card-delete","卡片删除","motion","让删掉的待办以燃烧消失或撕贴纸的方式离开","删除一条待办时加上删除卡片的消失效果，比如燃烧消失或者撕贴纸，旁边的条目要有反应。","条目瞬间不见，下面的直接顶上来。","条目烧掉、碎成方块或像贴纸一样被撕走，邻居被照亮或被震开，空位用弹簧补上。","删除一条","删除 卡片 燃烧 消失 撕贴纸 方块 card delete burn peel blocks 列表 kubai 014","数据照常立即删除，效果只是它离开的画面：先给条目拍一张图，把真的藏起来，在列表上方的一层画布里处理这张图。燃烧用一个从删除按钮出发、带噪声的距离场，火线 1.15 秒走完，纸依次变黄、变褐、成炭，再留一条灰线；方块先胀 4% 闪一下，再按 2300 的重力落到列表底部弹一次；撕贴纸把图绕半径 20 的圆柱卷起，0.62 秒脱胶后带着速度飞走。空位在效果进行中就用 1 - exp(-7t)·cos(6t) 的弹簧补上，新条目从下方 60px 处淡入。原文四种效果里的火苗（Plume）没有做，热浪扭曲也没有做；同时只跑一个效果，前一个没结束时再删会让前一个立刻收尾。"], cardDelete);
  add(["skeuomorphic-buttons","拟物按钮","surfaces","把一组操作做成有键程的拟物按钮","把发布面板里的按钮改成拟物按钮，像真实的按键。","纯色平面按钮，按下只变透明度，字号变了外形不跟着变。","渐变面、描边、高光、暗边和两层投影，按下时整体下沉 1 个单位。","全部按下","拟物 按钮 质感 按压 skeuomorphic button tactile 投影 高光 kubai 001","每个按钮都是同样的五层：上亮下暗 6% 到 8% 的面、深一级的 1px 边、顶部白高光、底部暗线，以及一层贴地投影加一层 0 4px 10px -3px 的抬升投影。按下时渐变翻转、高光变成内阴影、外投影收到 0 1px 1px，所以读成一颗被按进去的键。所有长度都乘以 字号 / 14，拖动字号时高度、圆角和投影一起变。深色主题下三种面色是把原文的两种面对调得到的，原文只给了浅色页的值。"], keys);
  add(["continuous-corners","连续圆角","surfaces","把对话框改成递进式圆角和连续曲率圆角","把这个对话框的圆角改成递进式圆角，再换成连续曲率圆角。","外框、面板、按钮、标签各写各的圆角，拐角处的间距忽宽忽窄。","内圆角等于外圆角减内边距，同级同值，曲线换成 superellipse(1.25)。","换内边距","圆角 连续曲率 递进 同心 continuous corners superellipse squircle corner-shape radius kubai 004","里面一层的圆角等于外面一层减去内边距，两条弧就共用一个圆心，拐角处的留白和直边处一样宽；最小不低于 4，药丸和圆形保持全圆。曲线用 corner-shape: superellipse(1.25) 做渐进增强，Chrome 和 Edge 139 以上能看到，其它浏览器照常显示普通圆弧。这里只演示了一个对话框，原文要求的 4px 网格检查和逐项改动清单没有做成界面。"], corners);
  add(["ascii-dither","字符画抖色","effects","给题图加 ascii 字符画和像素抖色滤镜","给这张题图加一层 ascii 字符画效果，还要能切到像素抖色。","亮度直接换字符，黑底白字；抖色只是一刀切的阈值，层次全丢。","按第 8 到 92 百分位归一再过色调曲线，字符带原图颜色；抖色用 4×4 Bayer 矩阵。","换配色","ascii 字符画 抖色 像素 dither bayer 滤镜 图片 复古 kubai 003","左边用原始亮度选字符，暗部和亮部各挤成一团；右边先取第 8 和第 92 百分位做归一，再过一条色调曲线，17 级字符才用得满，字色取自采样点并提亮 24% 以上。抖色用 4×4 Bayer 阈值把每通道压到 2 级，靠图案保住过渡，而不是直接截断。上面那层纵向遮罩（默认 90 和 88）让效果读成纹理。原文的间距、采样强度、取样明暗三个控件和视频逐帧重绘没有放进来，字号和间距按 0.6 缩到了这个小画幅。"], asciiDither);
})();
