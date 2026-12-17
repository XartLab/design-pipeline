# hud.monitor-cross-grid — 十字网格叠加：画面上的 5×4 黑十字、双线框标签、推定轮廓

> 屏幕组件（`kind: "component"`），样式 `monitor-graphics`，纯参数：同样的参数、尺寸和种子总是同一张 SVG。参数范围、状态和部件映射以同目录 `manifest.json` 为准。来源是 `examples/monitor-taste-canvas` 的画板件：`crossgrid`、`tv-signature`、`shot-lock`。

画布 1920×1200，可任意比例（宽高比 0.75–2.4，最小 480x300）；列出的尺寸：1920x1200, 960x600, 1920x1080, 1440x1080。

## 什么时候用
把静帧或画面标成观测图、推定图；ground none 时叠在调用方的画面上。

## 状态（动效关键帧）
| 状态 | 样子 |
|---|---|
| `empty` | 空画面 |
| `crosses-half` | 十字出了一半 |
| `crosses` | 十字齐了（含中心大十字） |
| `tracing` | 推定轮廓画到一半 |
| `reconstruction` | 轮廓闭合、标签盖上 |
| `over-picture` | 透明底，叠在别的画面上 |

## 槽位
| 槽位 | 类型 | 预算 | 默认（占位） |
|---|---|---|---|
| `label` | text · head | 4 | 観測図 |

## 量出来的数
- cross-grid piece (480 x 300): crosses 14 px #0B0B0C 1.2 px on a 93 x 75 step, centre cross 36 px 1.6 px, label 104 x 50 double-ruled (2.2 and 1 px) with 30 px kanji
- reconstruction overlay (960 x 720): crosses 22 px on a 183 x 180 step, outline #F4F1E6 5 px with a 6 px #E5941C halo, label 205 x 96 with 46 px kanji
- lock-on shot: 20 crosses one per 125 ms, outline in 6 steps of 125 ms, label held 1.5 s

## 部件
| 部件 | 参数 |
|---|---|
| picture | `ground` |
| crosses | `arm` |
| crosses drawn | `reveal` |
| reconstruction outline | `trace` |
| outline halo | `halo` |
| label box | `label` |
| label kanji | `label` |

## 和画板不一样的地方
- 画板里叠加下面那块蓝色多面体没有画：画面是调用方的（ground none），默认只放两色天空占位。
