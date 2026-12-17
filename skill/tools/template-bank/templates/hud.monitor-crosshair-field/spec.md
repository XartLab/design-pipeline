# hud.monitor-crosshair-field — 十字场：两条刻度尺之间的十字

> 屏幕组件（`kind: "component"`），样式 `monitor-graphics`，纯参数：同样的参数、尺寸和种子总是同一张 SVG。参数范围、状态和部件映射以同目录 `manifest.json` 为准。来源是 `examples/monitor-taste-canvas` 的画板件：`signature`。

画布 1920×720，可任意比例（宽高比 1–4，最小 480x270）；列出的尺寸：1920x720, 960x360, 1920x1080, 3840x1440。

## 什么时候用
读数、地图或等待态背后的量测底；只画场，不带文字。

## 状态（动效关键帧）
| 状态 | 样子 |
|---|---|
| `double` | 交错双线十字（中空），上下两条细尺，带行列编号 |
| `double-entering` | 入场关键帧：尺已画完，十字出了一半 |
| `grid` | 小十字网格，隔列一条贯穿高线，底部带数字的粗尺 |
| `grid-entering` | 入场关键帧：高线画完，十字出了约四成 |

## 量出来的数
- grid crosses 14 px on a 132 x 98 step, a tall line every other column (signature piece, 900 x 660)
- double crosses: column pitch 170, horizontal arm 41; row pitch 59, vertical arm 35; stroke gap 5 (KatanaUI #493 frame 028)
- bottom ruler: 4 px bar, ticks every 5 px at 5 / 9 px, numerals +10 ... +100 at 22 px in #F8A215
- crosses appear one per 3 frames (125 ms), tall lines in 8 frames

## 部件
| 部件 | 参数 |
|---|---|
| crosses | `variant` |
| rows | `rows` |
| columns | `cols` |
| stagger | `stagger` |
| tick rulers | `rulers` |
| cross codes | `codes` |
| entrance | `reveal` |
| phosphor glow | `glow` |
| ground | `ground` |

## 和画板不一样的地方
- 编号的行用拉丁字母（A-01），不用希腊字母：标签字面是 Oswald 拉丁子集。
- 双线十字默认 5 行 8 列，以适合 1920×720 的条带。
