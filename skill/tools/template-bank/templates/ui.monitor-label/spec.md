# ui.monitor-label — 监视器标签：方框里的窄体大写

> 屏幕组件（`kind: "component"`），样式 `monitor-graphics`，纯参数：同样的参数、尺寸和种子总是同一张 SVG。参数范围、状态和部件映射以同目录 `manifest.json` 为准。来源是 `examples/monitor-taste-canvas` 的画板件：`labels`、`signature`、`blink`。

画布 720×240，可任意比例（宽高比 1.5–8，最小 480x180）；列出的尺寸：720x240, 1440x480, 480x240, 960x240。

## 什么时候用
屏上面板名、跑动的数、状态词或警报。

## 状态（动效关键帧）
| 状态 | 样子 |
|---|---|
| `title` | 标题 + 副行 |
| `counter` | 小字说明 + 计数 |
| `status` | 小字说明 + 薄荷色状态词 |
| `alert` | 红框红字警报 |
| `alert-filled` | 深红填充、黑字（唯一填充的标签） |
| `alert-off` | 闪烁的暗帧：什么都不画 |

## 槽位
| 槽位 | 类型 | 预算 | 默认（占位） |
|---|---|---|---|
| `title` | lettering · oswald-regular | 20 | COOLANT LOOP |
| `sub` | lettering · oswald-regular | 32 | Phase 2 · Relay to Ring C |
| `caption` | lettering · oswald-regular | 28 | TIME REMAINING TO PURGE |
| `value` | lettering · oswald-regular | 14 | 118,406.20 |
| `status_caption` | lettering · oswald-regular | 16 | STATUS |
| `status` | lettering · oswald-regular | 14 | NOMINAL |
| `alert` | lettering · oswald-regular | 18 | PRESSURE HIGH |

## 量出来的数
- label piece (560 x 250): title 32 px caps in a 2.5 px box, padding 3 / 10 / 1 px, sub-line 14 px; counter caption 10 px tracked 0.04 em over a 32 px figure; status in mint #31F7A8; alert filled #C10F10 with black type
- signature piece: labels 34 px at 1.0 line, halo 0.12 em #A44C14, box shadow 6 px
- blink piece: alerts 1 frame on, 1 off at 24 fps, 18 of every 30 frames

## 部件
| 部件 | 参数 |
|---|---|
| title line | `title` |
| sub-line | `sub` |
| counter caption | `caption` |
| counter figure | `value` |
| status caption | `status_caption` |
| status word | `status` |
| alert | `alert` |
| kind | `kind` |
| size | `size` |
| side | `align` |
| halo | `glow` |
| ground | `ground` |

## 和画板不一样的地方
- 字面用 Oswald 轮廓加 0.035 字高描边代替 Antonio 700，计数也用它代替 Barlow Condensed。
- 光晕只加在框线上，不加在字上。
