# Monitor taste canvas

一张原创的 taste canvas：九十年代机甲动画的监视器图形，加上电视版的字卡、计时器和关键帧镜头，共 35 件，每件都是可运行的真实代码。它是研究产物，不是组件库。

## 打开

```bash
cd examples/monitor-taste-canvas
python3 -m http.server 8831
# 浏览器打开 http://127.0.0.1:8831/
```

字体走 jsDelivr 的 Fontsource，需要联网。`?solo=<id>` 单独看一件，`M` 进入批注。

## 怎么做的

用 `extract-taste`（[路线说明](../../skill/references/taste-canvas.md)）从一段约 20 秒的监视器图形剪辑里按 6 fps 读帧，量色板、字体、间距和节奏；第二组从三张电视版静帧量出字卡、七段计时和关键帧镜头，共用同一块画布，各有自己的值。原始帧只留在私下，不进仓库。

## 量出来的值

完整规则在 `index.html` 开头的注释里，要点：

- 色板：底 `#000`（占屏 55% 以上）、信号橙 `#f5991b`、磷光绿 `#77b688`、同步薄荷 `#31f7a8`、警报红 `#e52d27`、血条 `#3b0201`；第二组琥珀 `#f2a21e`。
- 字体：标签 Antonio 700 全大写；数据 Barlow Condensed 600，字号为标签的 0.45 倍；第二组 Shippori Mincho B1 800 与 Archivo wdth 62。
- 网格：十字 14px，步距 132 × 98，底部刻度尺，每 10 一个数字；第二组十字 5 × 4。
- 时间：动效在 2 拍、3 拍上硬切（83 / 125 ms）；警报亮 1 帧灭 1 帧；镜头停 0.7–1.4 秒；无缓动；亮墨每 150 ms 闪 −11%。

## 文件

- `index.html`：画布本体，35 个 `<template>` 件。
- `canvas.js`、`annotate.js`：来自 `skill/vendor/ibelick-skills/upstream/skills/extract-taste/canvas/` 的原样拷贝（`canvas.js` 按页面相对路径加载 `annotate.js`，所以不能直接引用打包目录）。测试校验它们与打包字节一致。`annotate.js` 是 [@neueface/annotate](https://github.com/Neueface/annotate)，MIT，与 ibelick/skills 同一作者；canvas 为 MIT，Copyright (c) 2026 Julien Thibeaut。

## 后续

可复用的部分已做成组件：XartLab/KatanaUI 的 PR #493（`src/motion/instrument/`），以及本仓库素材库（template bank）的样式 `monitor-graphics` 和它的 16 个屏幕组件（`template list --style monitor-graphics`）。这里的画布只是研究记录。

## 来源（只列链接，均未拷贝）

- Ibelick 的帖子：https://x.com/Ibelick/status/2129174397495747053
- scottykwok/eva-timer-analysis：https://github.com/scottykwok/eva-timer-analysis （代码为 GPL，其中的 GIF 取自该剧；都没有拷贝，只读数值）
- Evangelion fandom wiki 静帧（没有拷贝）：https://evangelion.fandom.com/wiki/File:Ramiel_AT_Field.png （推定图叠加层）、https://evangelion.fandom.com/wiki/File:Ireul_Hacking_Magi.png （三方表决屏）
