# hud.monitor-aiming-reticle — 瞄准环：绿色准星、琥珀角括号一步步收拢锁定

> 屏幕组件（`kind: "component"`），样式 `monitor-graphics`，纯参数：同样的参数、尺寸和种子总是同一张 SVG。参数范围、状态和部件映射以同目录 `manifest.json` 为准。来源是 `examples/monitor-taste-canvas` 的画板件：`scope`。

画布 1260×1260，可任意比例（宽高比 0.75–1.8，最小 480x480）；列出的尺寸：1260x1260, 630x630, 1920x1080, 840x840。

## 什么时候用
瞄准、对焦或选中：收拢、锁定。

## 状态（动效关键帧）
| 状态 | 样子 |
|---|---|
| `acquire` | 括号在 150 |
| `closing` | 收到 92 |
| `near` | 收到 52 |
| `locked` | 收到 40，红色锁定标签亮 |
| `lock-off` | 锁定标签闪烁的暗帧 |

## 槽位
| 槽位 | 类型 | 预算 | 默认（占位） |
|---|---|---|---|
| `range` | lettering · oswald-regular | 16 | RANGE 8,400 M |
| `elev` | lettering · oswald-regular | 16 | ELEV +04.20 |
| `lock_cjk` | text · head | 4 | 照準固定 |
| `lock_latin` | lettering · oswald-regular | 14 | TARGET LOCKED |

## 量出来的数
- scope piece (420 x 420): rings and axes #3F7A1E 1 px, crosses #58F0A0 1.5 px, brackets #F2A21E 4 px stepping 150-120-92-70-52-40 at 240 ms, lock label #E0302A 34 px Mincho and 14 px caps

## 部件
| 部件 | 参数 |
|---|---|
| reticle | `fixed:the measured three rings and axes` |
| crosses | `ticks` |
| brackets | `bracket` |
| range readout | `range` |
| elevation readout | `elev` |
| lock kanji | `lock_cjk` |
| lock caps | `lock_latin` |
| lock shown | `lock` |
| glow | `glow` |
| ground | `ground` |

## 和画板不一样的地方
- 锁定标签下垫一块黑底，避开外环的线。
