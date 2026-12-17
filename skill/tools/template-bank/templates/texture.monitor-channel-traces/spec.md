# texture.monitor-channel-traces — 通道迹线：黑列里的绿色信号线、血红竖条、红色游标线

> 屏幕组件（`kind: "component"`），样式 `monitor-graphics`，纯参数：同样的参数、尺寸和种子总是同一张 SVG。参数范围、状态和部件映射以同目录 `manifest.json` 为准。来源是 `examples/monitor-taste-canvas` 的画板件：`traces`。

画布 1920×1260，可任意比例（宽高比 0.6–3，最小 480x320）；列出的尺寸：1920x1260, 960x630, 1920x1080, 2560x1680。

## 什么时候用
多通道并排读的实时信号屏，其中一道有突发。

## 状态（动效关键帧）
| 状态 | 样子 |
|---|---|
| `running` | 迹线起点 |
| `scrolled` | 迹线下移 0.35 个高度（跑动中的一帧） |
| `two-channel` | 两通道，游标线在 0.4 高 |

## 槽位
| 槽位 | 类型 | 预算 | 默认（占位） |
|---|---|---|---|
| `name_{n}` | lettering · oswald-regular | 10 | BYPASS / INTAKE / CORE / RELAY / OUTFLOW / RETURN |

## 量出来的数
- traces piece (640 x 420): four channels, pitch W / 4.2, blood bars #3B0201 0.22 of the pitch wide, traces #77B688 1.6 px with a 5 px glow, cursor line #E52D27 2.5 px at 0.28 of the height
- side ruler #C34E24 4 px, ticks every 9 px 7 / 13 px long
- one trace a smooth sine, the others jittered, one with bursts (KatanaUI traceKinds)

## 部件
| 部件 | 参数 |
|---|---|
| channels | `channels` |
| traces | `phase` |
| cursor line | `cursor` |
| blood bars | `bars` |
| side ruler | `ruler` |
| channel names | `name_{n}` |
| names shown | `names` |
| phosphor glow | `glow` |
| ground | `ground` |

## 和画板不一样的地方
- 通道名下垫一条黑底：迹线从名字下穿过时检查测到对比不够。
- 迹线形状用 KatanaUI 的 traceOffset（种子决定），不是画板里的正弦哈希。
