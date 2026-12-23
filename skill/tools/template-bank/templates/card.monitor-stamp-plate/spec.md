# card.monitor-stamp-plate — 双语印牌：压扁的粗明朝字压窄体大写，细线框

> 屏幕组件（`kind: "component"`），样式 `monitor-graphics`，纯参数：同样的参数、尺寸和种子总是同一张 SVG。参数范围、状态和部件映射以同目录 `manifest.json` 为准。来源是 `examples/monitor-taste-canvas` 的画板件：`stamp`、`tv-type-scale`、`countdown`。

画布 960×480，可任意比例（宽高比 1.5–4，最小 360x170）；列出的尺寸：960x480, 480x240, 1920x960, 1280x480。

## 什么时候用
屏上的区段、回路或状态名；琥珀色是地点，红色是极限或警告。

## 状态（动效关键帧）
| 状态 | 样子 |
|---|---|
| `amber` | 琥珀色，右上带红色斜纹警示牌 |
| `red` | 红色，不带警示牌 |

## 槽位
| 槽位 | 类型 | 预算 | 默认（占位） |
|---|---|---|---|
| `stamp` | text · head | 4 | 外周 |
| `latin` | lettering · oswald-regular | 18 | OUTER RING |

## 量出来的数
- stamp piece (560 x 170): kanji 64 px Mincho 800 at scaleX 0.62, caps 20 px wdth 62, frame 1.5 px, padding 10 / 12 px; hazard 46 x 70 px, stripes -45 degrees 9 px #E0302A
- amber #F2A21E with a #D06912 halo; red #E0302A with #8A1208

## 部件
| 部件 | 参数 |
|---|---|
| kanji | `stamp` |
| caps | `latin` |
| ink | `tone` |
| hazard tag | `hazard` |
| size | `size` |
| halo | `glow` |
| ground | `ground` |
