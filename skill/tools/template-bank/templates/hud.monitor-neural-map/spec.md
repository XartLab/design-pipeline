# hud.monitor-neural-map — 神经图：十字场、高线、底尺、四个标签

> 屏幕组件（`kind: "component"`），样式 `monitor-graphics`，纯参数：同样的参数、尺寸和种子总是同一张 SVG。参数范围、状态和部件映射以同目录 `manifest.json` 为准。来源是 `examples/monitor-taste-canvas` 的画板件：`signature`。

画布 1800×1320，可任意比例（宽高比 1.2–2，最小 900x660）；列出的尺寸：1800x1320, 900x660, 1920x1080, 2700x1980。

## 什么时候用
招牌仪表屏：会报警的地图或链路监视。

## 状态（动效关键帧）
| 状态 | 样子 |
|---|---|
| `steady` | 无警报 |
| `alert-on` | 两个红色警报框亮 |
| `alert-off` | 警报闪烁的暗帧 |
| `sweep` | 薄荷色扫描线在 0.4 宽处 |

## 槽位
| 槽位 | 类型 | 预算 | 默认（占位） |
|---|---|---|---|
| `title` | lettering · oswald-regular | 16 | NEURAL MAP |
| `sub` | lettering · oswald-regular | 20 | Phase 3  LINK B |
| `unit` | lettering · oswald-regular | 18 | UNIT-07 OPERATOR |
| `unit_sub` | lettering · oswald-regular | 18 | DATA REVIEW |
| `alert_1` | lettering · oswald-regular | 12 | CONVERGING |
| `alert_2` | lettering · oswald-regular | 12 | DRIFT 03 |

## 量出来的数
- signature piece (900 x 660): crosses 14 px #77B688 1.6 px with a 2.2 px glow; tall-line crosses four 16 px ticks 5 px apart and a 28 px bar
- bottom ruler: 4 px bar #F8A215, ticks every 5 px, numerals every 88 px at 22 px
- labels 34 px #F5991B in 2.5 px boxes, halo 0.12 em; alerts 40 px #E52D27; alert blink 1 frame on, 1 off for 12 of 24 frames; sweep #31F7A8 at 11 px per 83 ms

## 部件
| 部件 | 参数 |
|---|---|
| cross field | `fixed:the measured 132 x 98 step of the piece` |
| bottom ruler | `fixed:the measured bar ruler` |
| title | `title` |
| title sub-line | `sub` |
| unit label | `unit` |
| unit sub-line | `unit_sub` |
| alerts | `alert` |
| alert 1 | `alert_1` |
| alert 2 | `alert_2` |
| sweep line | `sweep_on` |
| sweep position | `sweep` |
| phosphor glow | `glow` |
| ground | `ground` |

## 和画板不一样的地方
- 底尺刻度每 0.5 一格、每 20 格一个数字，与 88 px 的数字间距对齐到刻度上（画板里数字与刻度各走各的）。
