# ui.monitor-analysis-sheets — 分析文件：深底上的橙色文件页

> 屏幕组件（`kind: "component"`），样式 `monitor-graphics`，纯参数：同样的参数、尺寸和种子总是同一张 SVG。参数范围、状态和部件映射以同目录 `manifest.json` 为准。来源是 `examples/monitor-taste-canvas` 的画板件：`sheets`、`cuts`。

画布 1920×1110，可任意比例（宽高比 1.4–2.2，最小 960x555）；列出的尺寸：1920x1110, 960x555, 1920x1080, 3840x2220。

## 什么时候用
仪表屏之间插进来的对比或档案页：存档对实时、前对后。

## 状态（动效关键帧）
| 状态 | 样子 |
|---|---|
| `pair` | 两页并排 |
| `single` | 一页居中 |

## 槽位
| 槽位 | 类型 | 预算 | 默认（占位） |
|---|---|---|---|
| `year_{n}` | lettering · oswald-regular | 10 | A.D.2046 / A.D.2031 |
| `title_{n}` | lettering · oswald-regular | 22 | COMPARATIVE ANALYSIS |
| `tag_{n}` | lettering · oswald-regular | 12 | LIVE DATA / STORED DATA |
| `key_left_{n}` | lettering · oswald-regular | 16 | PHYSICAL SET |
| `key_right_{n}` | lettering · oswald-regular | 16 | DIMENSION SHIFT |

## 量出来的数
- sheets piece (640 x 370): sheets #EB830E, ink #3A1604, bars #7A3C25 at 0.55, years 26 px tracked 0.02 em in #C10F10 over #0A0510, header 21 px, tag 12 px, key row 10 px

## 部件
| 部件 | 参数 |
|---|---|
| sheets | `sheets` |
| row bars | `rows` |
| years | `year_{n}` |
| year colour | `year_role` |
| headers | `title_{n}` |
| tags | `tag_{n}` |
| key row left | `key_left_{n}` |
| key row right | `key_right_{n}` |
| ground | `ground` |

## 和画板不一样的地方
- 年份默认用 alert #E52D27：量到的 #C10F10 在深底上只有 3.2:1，参数 year_role 可切回。
