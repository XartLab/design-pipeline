# ui.monitor-sync-bars — 同步条：一列列斜条按步往上叠，薄荷色

> 屏幕组件（`kind: "component"`），样式 `monitor-graphics`，纯参数：同样的参数、尺寸和种子总是同一张 SVG。参数范围、状态和部件映射以同目录 `manifest.json` 为准。来源是 `examples/monitor-taste-canvas` 的画板件：`sync`。

画布 1680×1260，可任意比例（宽高比 1–2，最小 560x420）；列出的尺寸：1680x1260, 840x630, 1920x1080, 2240x1680。

## 什么时候用
逐步建立的同步、连接或充能态；它是该屏唯一的薄荷色元素。

## 状态（动效关键帧）
| 状态 | 样子 |
|---|---|
| `empty` | 一条没亮（只有线路和标签） |
| `building` | 亮了四成 |
| `full` | 全亮 |

## 槽位
| 槽位 | 类型 | 预算 | 默认（占位） |
|---|---|---|---|
| `tag_{n}` | lettering · oswald-regular | 6 | SYNC |

## 量出来的数
- sync piece (560 x 420): bars #31F7A8 with a 2.5 px glow, two per 83 ms frame, a 16-frame hold when full; circuit lines #6F390D 2 px; SYNC tags 15 px caps in a 1.5 px box

## 部件
| 部件 | 参数 |
|---|---|
| bars | `lit` |
| sync tags | `tag_{n}` |
| tags shown | `tags` |
| circuit lines | `circuit` |
| glow | `glow` |
| ground | `ground` |

## 和画板不一样的地方
- 下排两个 SYNC 标签挪到第三列右边、两条线路之间：画板里它们压在斜条上，检查测到字底不平。
- 前三列最上面一格会被画面上沿切掉约 11 个单位：与主人认可的画板件几何一致，是有意保留的出血。
