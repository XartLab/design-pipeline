# texture.monitor-hex-fill — 蜂窝填充：尖顶六边形逐格点亮

> 屏幕组件（`kind: "component"`），样式 `monitor-graphics`，纯参数：同样的参数、尺寸和种子总是同一张 SVG。参数范围、状态和部件映射以同目录 `manifest.json` 为准。来源是 `examples/monitor-taste-canvas` 的画板件：`hex`、`shot-spread`、`hex-wall`。

画布 1440×900，可任意比例（宽高比 0.5–4，最小 480x300）；列出的尺寸：1440x900, 720x450, 1920x1080, 2880x1800。

## 什么时候用
填充、加载或污染态；alarm 模式就是会扩散、整片闪的六边形警报墙。

## 状态（动效关键帧）
| 状态 | 样子 |
|---|---|
| `filling` | 橙色格从左推进到一半，前沿参差 |
| `full` | 填满 |
| `spread` | 警报：由中心一圈圈变红，到二成半 |
| `alarm-on` | 警报墙亮（大格） |
| `alarm-off` | 警报墙灭（闪烁暗帧） |

## 槽位
| 槽位 | 类型 | 预算 | 默认（占位） |
|---|---|---|---|
| `stamp` | text · head | 4 | （不画，调用方设了才画） |
| `stamp_latin` | lettering · oswald-regular | 14 | （不画，调用方设了才画） |

## 量出来的数
- hex piece (480 x 300): R 14, cells #C77F42 with #E4771D 0.8 px rims, inset 1.6 px, a column per 125 ms with a 4-cell ragged front
- alarm spread (640 x 360): R 30, unlit #1A0202, lit #E0302A rims 1.5 px, a ring per 83 ms, then the whole wall blinks 3 frames on, 3 off
- hexagon wall (640 x 360): R 52, on 5 of 8 frames at 90 ms

## 部件
| 部件 | 参数 |
|---|---|
| cells | `radius` |
| lighting | `fill` |
| start | `origin` |
| colouring | `mode` |
| stamp kanji | `stamp` |
| stamp caps | `stamp_latin` |
| ground | `ground` |

## 和画板不一样的地方
- 画板的六边形警报墙每格写「警告 / WARNING」；这里只在中心一块黑底牌上写一次（槽位 stamp、stamp_latin，设了才画）。带印章的长六边形警报墙是已有的 `ui.crisis-alert-wall`。
