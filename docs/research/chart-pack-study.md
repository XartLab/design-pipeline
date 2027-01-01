# 图表包研究

2027-01-01。对应 [#584](https://github.com/XartLab/design-pipeline/issues/584)，用法见 [chart-pack.md](../../skill/references/chart-pack.md)。

主人的要求：图要能动，拖一处，图和数字一起变；样式要多、要细；把付费的 illos.dev、免费的 lieflat-charts 和 Anthropic 网站上的图放在一起学。

## 看了什么

| 来源 | 看的范围 | 许可与边界 |
| --- | --- | --- |
| Anthropic 公开页面 | 首页、新闻、研究、工程文章，AI Fluency Index、Economic Index、Clio、价值观、单语义性、电路追踪等文章的插图 | 只学观察到的手法；不用名称、标志、插画和字体文件 |
| [illos.dev](https://illos.dev) | 公开列表和预览图 | 付费产品；只取结构，没有取得也没有使用它的代码 |
| lieflat-charts | 目录和说明，见 [lieflat-charts 研究](lieflat-charts-study.md) | PolyForm Noncommercial；只取想法 |

OpenAI 的页面对自动访问返回 403，没有绕过，也没有纳入。

## 取了什么

| 看到的做法 | 来源 | 我们的写法 |
| --- | --- | --- |
| 彩色剪纸上手印黑格，边缘略毛，叠色变深 | Anthropic 插图 | `cutout`：每块颜色一张图案，位移滤镜做毛边，正片叠底 |
| 象牙色纸、衬线标题、很淡的边线、少量强调色 | Anthropic 文章 | `paper` |
| 淡色圆角框加彩色折线，共用的步骤只画一次 | Anthropic 电路追踪 | `paths` |
| 用底色深浅标出每个词的权重 | Anthropic 单语义性 | `tokens` |
| 从分布里圈一段，看背后的原始记录 | Anthropic Clio | `evidence` |
| 两组对比按差距排 | Anthropic AI Fluency Index | `pairs`，例子用它公开的数字 |
| 深色卡片，图形由小格织成，底部一行三个数 | illos.dev | `night` 和各图的 `facts` |
| 漏斗、瀑布、日历、留存、环形、预测 | illos.dev | `funnel` `bridge` `calendar` `matrix` `dial` `forecast` |
| 环形连线、放射刻度、细线条 | lieflat-charts | `links` `clock` `days` |

## 没取什么

| 做法 | 原因 |
| --- | --- |
| 入场动画 | 动效只用来表示数值变了 |
| 悬停才出现的提示框 | 手机和键盘用不了；改成点选后写进主数字 |
| 仿手写字 | 数字不好读 |
| 多个图例 | 名称直接写在图形旁边 |

## 规则

1. 标题是问题，大数字是答案，由数据算出。
2. 每张图只有一个控制量。指针、滑块和方向键改的是同一个值。
3. 缺的记录留空，不写成 0；编的数据标“示例数据”。
4. 交付时写最弱处、放弃了什么、哪里没把握。来源是 AI Fluency Index 的一个结果：成品看起来越完整，人越少去挑它的毛病。
