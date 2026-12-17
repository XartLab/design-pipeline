# ui.monitor-voice-monoliths — 仅语音石碑：暗处一排暗红石板

> 屏幕组件（`kind: "component"`），样式 `monitor-graphics`，纯参数：同样的参数、尺寸和种子总是同一张 SVG。参数范围、状态和部件映射以同目录 `manifest.json` 为准。来源是 `examples/monitor-taste-canvas` 的画板件：`voice-only`。

画布 1680×1020，可任意比例（宽高比 1–3.2，最小 540x340）；列出的尺寸：1680x1020, 840x510, 1920x1080, 2240x1360。

## 什么时候用
议会、远程席位，或只以声音在场的参与者。

## 状态（动效关键帧）
| 状态 | 样子 |
|---|---|
| `council` | 三块 |
| `single` | 一块 |
| `full` | 五块 |

## 槽位
| 槽位 | 类型 | 预算 | 默认（占位） |
|---|---|---|---|
| `number_{n}` | lettering · oswald-regular | 3 | 09 / 03 / 07 / 11 / 05 |
| `voice_{n}` | lettering · oswald-regular | 12 | VOICE ONLY |
| `caption_{n}` | text · head | 4 | 音声のみ |

## 量出来的数
- voice-only piece (560 x 340): slabs 120 x 270 #0A0000, 2 px #A30606 rim, 22 px outer and 30 px inner glow; ink #E0302A; number 64 px, VOICE ONLY 18 px in two lines, caption 22 px Mincho at 0.62

## 部件
| 部件 | 参数 |
|---|---|
| monoliths | `count` |
| seat numbers | `number_{n}` |
| voice line | `voice_{n}` |
| kanji caption | `caption_{n}` |
| rim glow | `glow` |
| ground | `ground` |

## 和画板不一样的地方
- VOICE ONLY 排成一行（画板是两行）：一个槽位只画一次。
