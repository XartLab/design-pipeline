# texture.monitor-distortion-contours — 畸变等值线：绕着坑弯曲的横向等值线，角上跑八位计数

> 屏幕组件（`kind: "component"`），样式 `monitor-graphics`，纯参数：同样的参数、尺寸和种子总是同一张 SVG。参数范围、状态和部件映射以同目录 `manifest.json` 为准。来源是 `examples/monitor-taste-canvas` 的画板件：`contours`。

画布 1920×1200，可任意比例（宽高比 0.8–3，最小 480x320）；列出的尺寸：1920x1200, 960x600, 1920x1080, 2560x1600。

## 什么时候用
场畸变或压力监视；弯曲呼吸，计数在跑。

## 状态（动效关键帧）
| 状态 | 样子 |
|---|---|
| `breath-in` | 坑最深（相位 0.25） |
| `breath-out` | 坑换边（相位 0.75） |
| `calm` | 弯曲 0.4，无计数 |

## 槽位
| 槽位 | 类型 | 预算 | 默认（占位） |
|---|---|---|---|
| `counter_{n}` | lettering · oswald-regular | 12 | + 00958791 / + 03420788 / - 02195643 / - 01842386 |

## 量出来的数
- contours piece (680 x 420): 37 lines 1.3 px, pits at (0.52, 0.41), (0.78, 0.6), (0.3, 0.58) of the frame with amplitudes 70-120, 40-80, 0-30 px
- axis #E8E8E8 1.5 px at x 46 with ticks 6 px and numerals 10 px every 10
- counters 28 px #F2F2F2, eight digits after + or -, re-drawn every 5 frames

## 部件
| 部件 | 参数 |
|---|---|
| contour lines | `lines` |
| pits | `pits` |
| warp | `depth` |
| breath | `phase` |
| axis | `axis` |
| counters | `counter_{n}` |
| counters shown | `counters` |
| ground | `ground` |

## 和画板不一样的地方
- 计数下面垫了一块黑底，等值线从字下穿过时字仍可读（检查要求）。
- 负号用 ASCII 的 -（字面是拉丁子集）。
