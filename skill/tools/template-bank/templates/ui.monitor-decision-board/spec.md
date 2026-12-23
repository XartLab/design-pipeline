# ui.monitor-decision-board — 三方表决板：三块折角面板投票

> 屏幕组件（`kind: "component"`），样式 `monitor-graphics`，纯参数：同样的参数、尺寸和种子总是同一张 SVG。参数范围、状态和部件映射以同目录 `manifest.json` 为准。来源是 `examples/monitor-taste-canvas` 的画板件：`board`。

画布 1680×1260，可任意比例（宽高比 1–1.8，最小 560x420）；列出的尺寸：1680x1260, 1120x840, 1920x1080, 2240x1680。

## 什么时候用
三方表决、评审或共识态；否决的那块会闪。

## 状态（动效关键帧）
| 状态 | 样子 |
|---|---|
| `deliberating` | 两票赞成（蓝）一票否决（红） |
| `flash` | 否决面板闪成深红 #A30606，标签变浅色 |
| `unanimous` | 三票赞成 |
| `rejected` | 两票否决 |

## 槽位
| 槽位 | 类型 | 预算 | 默认（占位） |
|---|---|---|---|
| `item_cjk` | text · head | 4 | 案件 |
| `item_line` | lettering · oswald-regular | 14 | ITEM: 0412 |
| `quorum` | lettering · oswald-regular | 16 | QUORUM: 2 OF 3 |
| `unit_a` | lettering · oswald-regular | 8 | UNIT·A1 |
| `unit_b` | lettering · oswald-regular | 8 | UNIT·B2 |
| `unit_c` | lettering · oswald-regular | 8 | UNIT·C3 |
| `verdict` | text · head | 4 | 審議中 |

## 量出来的数
- board piece (560 x 420): approve #5699D1, reject #E0302A, blink #A30606 at a 1.2 s cycle with steps(1); frame and labels #D65C16; verdict #F2A21E
- TV still: three panels, two approving and one rejecting, verdict pending

## 部件
| 部件 | 参数 |
|---|---|
| panel A | `vote_a` |
| panel B | `vote_b` |
| panel C | `vote_c` |
| panel labels | `unit_a` |
| panel B label | `unit_b` |
| panel C label | `unit_c` |
| item kanji | `item_cjk` |
| item line | `item_line` |
| quorum | `quorum` |
| verdict | `verdict` |
| blink | `flash` |
| board size | `scale` |
| frame | `fixed:the measured 3-unit board frame` |
| ground | `ground` |

## 和画板不一样的地方
- 闪烁帧里否决面板的标签改成浅色 #F4F1E6：黑字在 #A30606 上只有 2.6:1。
