# banner.monitor-emergency-band — 紧急带：横穿屏幕的红黑斜纹带，中间黑底牌

> 屏幕组件（`kind: "component"`），样式 `monitor-graphics`，纯参数：同样的参数、尺寸和种子总是同一张 SVG。参数范围、状态和部件映射以同目录 `manifest.json` 为准。来源是 `examples/monitor-taste-canvas` 的画板件：`band`。

画布 1920×480，可任意比例（宽高比 2–12，最小 480x160）；列出的尺寸：1920x480, 960x240, 3840x960, 1920x320。

## 什么时候用
紧急、封锁或停止态；横在屏上或段落之间。

## 状态（动效关键帧）
| 状态 | 样子 |
|---|---|
| `on` | 红黑斜纹亮 |
| `off` | 闪烁暗帧：斜纹变暗红，牌子留着 |

## 槽位
| 槽位 | 类型 | 预算 | 默认（占位） |
|---|---|---|---|
| `word_cjk` | text · head | 4 | 緊急 |
| `word` | lettering · oswald-regular | 14 | EMERGENCY |

## 量出来的数
- band piece (640 x 160): stripes #E0302A / #000 22 px at -45 degrees, 80 px band; plate black with a 2 px red rule, padding 4 / 18 px, kanji 44 px Mincho at 0.62, caps 34 px wdth 62 tracked 0.04 em

## 部件
| 部件 | 参数 |
|---|---|
| stripes | `stripe` |
| band | `band` |
| blink | `on` |
| kanji | `word_cjk` |
| caps | `word` |
| plate | `fixed:a black plate with a 2-unit red rule, sized to the words` |
| ground | `ground` |
