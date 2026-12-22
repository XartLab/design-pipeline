# hud.monitor-sector-dial — 扇区盘：同心绿环、橙色格子扇区、四角标签

> 屏幕组件（`kind: "component"`），样式 `monitor-graphics`，纯参数：同样的参数、尺寸和种子总是同一张 SVG。参数范围、状态和部件映射以同目录 `manifest.json` 为准。来源是 `examples/monitor-taste-canvas` 的画板件：`dial`。

画布 1700×1100，可任意比例（宽高比 1.4–2，最小 960x620）；列出的尺寸：1700x1100, 1020x660, 1920x1080, 3400x2200。

## 什么时候用
扫描或瞄准面板：扇区转，计数跑。

## 状态（动效关键帧）
| 状态 | 样子 |
|---|---|
| `sweep-0` | 转角 0 |
| `sweep-30` | 转角 30° |
| `sweep-60` | 转角 60° |
| `bare` | 不带角标与边缘短划 |

## 槽位
| 槽位 | 类型 | 预算 | 默认（占位） |
|---|---|---|---|
| `sector_{n}` | lettering · oswald-regular | 14 | LATTICE · 03 / CORE · 01 / RELAY · 02 / LATTICE · 03 / VENT · 04 / SPINE · 05 |
| `node` | lettering · oswald-regular | 6 | NODE |
| `scan_title` | lettering · oswald-regular | 14 | RING SCAN |
| `scan_sub` | lettering · oswald-regular | 22 | ON NODE-01 MASTER |
| `counter_caption` | lettering · oswald-regular | 26 | TIME REMAINING TO PURGE |
| `counter` | lettering · oswald-regular | 12 | 118,400.20 |
| `sector_no` | lettering · oswald-regular | 16 | SECTOR NO. 318 |
| `elapsed_caption` | lettering · oswald-regular | 20 | TIME SINCE SCAN |
| `elapsed` | lettering · oswald-regular | 10 | 6.00 |

## 量出来的数
- dial piece (680 x 440): 11 rings #2F6E52 1.4 px, three sectors fill #3B0201 rule #F5991B 2 px, names 14 px, the centre box 56 x 40
- corner tags: 24 px titles, 9 px captions tracked 0.04 em, 26 px figures; the counter falls 0.3 and the elapsed time rises 0.1 per 125 ms frame
- about 90 mint dashes 3 px, 7 x 13 px, outside a 210-350 px ellipse

## 部件
| 部件 | 参数 |
|---|---|
| sectors | `sectors` |
| sweep | `rotation` |
| sector names | `sector_{n}` |
| names shown | `names` |
| centre node | `node` |
| edge dashes | `dashes` |
| scan title | `scan_title` |
| scan sub-line | `scan_sub` |
| counter caption | `counter_caption` |
| counter | `counter` |
| sector number | `sector_no` |
| elapsed caption | `elapsed_caption` |
| elapsed | `elapsed` |
| tags shown | `tags` |
| glow | `glow` |
| ground | `ground` |

## 和画板不一样的地方
- 角标下垫黑底，扇区转到角标下时字仍可读。
