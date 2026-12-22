# hud.monitor-tick-ruler — 刻度尺：基线、长短刻度、+10 式数字

> 屏幕组件（`kind: "component"`），样式 `monitor-graphics`，纯参数：同样的参数、尺寸和种子总是同一张 SVG。参数范围、状态和部件映射以同目录 `manifest.json` 为准。来源是 `examples/monitor-taste-canvas` 的画板件：`signature`、`application`。

画布 1920×120，可任意比例（宽高比 0.1–32，最小 120x60）；列出的尺寸：1920x120, 3840x240, 960x60, 120x1080。

## 什么时候用
场边、时间轴或仪表的刻度；数字由数值算出。

## 状态（动效关键帧）
| 状态 | 样子 |
|---|---|
| `large` | 粗尺（4 单位粗条，刻度在条上），每 10 一个数字 |
| `regular` | 细尺（2 单位基线，刻度离线 4 单位） |
| `entering` | 入场关键帧：刻度画了一半 |
| `sweep` | 细尺上一个三角游标 |

## 量出来的数
- bottom ruler of the signature piece: 4 px bar, ticks every 5 px at 5 / 9 px high, numerals +10 ... +100 every 88 px at 22 px, #F8A215
- thin ruler (KatanaUI #493 RULER_SCALES.regular): 2 px line, ticks 4 px off it, numerals 14 px
- the ruler draws in batches over about 12 frames of 83 ms; the cursor steps one tick per frame

## 部件
| 部件 | 参数 |
|---|---|
| edge（画布高大于宽时，top 当 left、bottom 当 right） | `edge` |
| weight | `scale` |
| range | `from` |
| end | `to` |
| tick step | `step` |
| long ticks | `major` |
| numerals | `label` |
| depth | `size` |
| entrance | `reveal` |
| cursor | `cursor` |
| cursor shown | `cursor_on` |
| glow | `glow` |
| ground | `ground` |
