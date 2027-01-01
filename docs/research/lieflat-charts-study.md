# lieflat-charts 研究：图表怎么选

- 日期：2026-12-23
- 对象：[larashero3-dotcom/lieflat-charts](https://github.com/larashero3-dotcom/lieflat-charts/tree/4b4e75bde11cbef44263de769f3705db54bbb277)，提交 `4b4e75bd`（2026-11-12）。`2233admin/lieflat-charts` 是它的 fork，内容一致，不作为来源引用。
- 读法：通读 `SKILL.md` 和许可，浏览 README 与文件清单；没有运行它的模板或脚本。
- 许可：PolyForm Noncommercial 1.0.0。只取想法、用自己的话重写，代码、模板、色板、文字和图片都不进仓库。边界见[来源记录](../../skill/references/reference-skill-lieflat-charts.md)。
- 跟踪：[#549](https://github.com/XartLab/design-pipeline/issues/549)

## 它是什么

一个 agent skill：给数据，产出单文件 HTML 图表；用户明确要求时，也做整页报告和 HTML/PDF 演示。公开版有细读型图表 9 款、基础型 17 款、快读型 20 款，另有地图和交互大图。它的做法是先判断数据形状，再从固定模板里选一张改数据。

## 我们原来缺什么

`skill/references/xy-charting.md` 的 Dashboard And Chart Composition 已经规定整页怎么排：一个决策、六种版式、头部数字、标签和状态。缺的是下一层：单张图怎么选、怎么编码。

## 采纳

都写进了同一节下的 Choosing One Chart。

| 想法 | 我们的写法 |
| --- | --- |
| 从数据形状出发选图 | 按“数据和问题”列一张表，给起点和换图条件；图型用通用名称，不用它的编号 |
| 画之前先比较候选 | 有多个可选图型时，比真实单位、标签容纳和阅读时间，并记下理由 |
| 柱状图不断轴，面积按平方根换算 | 保留，并引用仓库里已用过的 Correll 等 2020；补充折线可以不从零开始 |
| 占比拆成可数单位 | 写明一个单位代表什么，舍入误差照实说明 |
| 图数跟着结论走 | 一张图一个结论，重复的删掉；不设固定张数 |
| 没有真实记录的元素不加交互 | 保留，并接上已有的非指针操作要求 |
| 颜色要对应真实维度，强调色只给一个主角 | 保留；类目约超过六个就不靠色相区分 |
| 地图只在位置是问题时才用 | 保留；默认用排序条形图 |

## 不采纳

| 做法 | 原因 |
| --- | --- |
| 固定先用细读型模板，快读型只作降级 | 风格由目标项目的 `DESIGN.md` 和读者场景决定 |
| 必须从它的模板改起 | 许可不允许，也会让不同项目长得一样 |
| 灰阶加三套预设色板 | 颜色来自目标项目的 token |
| SVG 字号下限 5.5–6.5px | 太小，正式界面里难以阅读 |
| 入场动画默认开启 | 图表动效只在承载含义时使用，规则见 `xy-charting.md` 的 Design Contract |
| 从 CDN 加载图表库和在线字体 | 离线和严格 CSP 下会失败 |
| 交付时提示署名 | 与图表质量无关 |

## 后续

柱长、面积和类目色相三条可以计算的规则已接进 `verify interaction` 审计：`audit.chart-scale` 与 `audit.chart-hues`（[#551](https://github.com/XartLab/design-pipeline/issues/551)）。选图是否合适、结论是否清楚仍由人判断。
