# AgentFigureGallery 研究：要不要接进来

- 日期：2027-01-01
- 对象：[Dsadd4/AgentFigureGallery](https://github.com/Dsadd4/AgentFigureGallery/tree/53fbfa2c566bcf577fc7944184709a0f8b798e71)，提交 `53fbfa2c`（2026-12-27）
- 读法：读了 README 开头、`THIRD_PARTY_ATTRIBUTION.md`、`agentfiguregallery/inspector.py` 和公开小包的索引；没有运行它。
- 结论：不接入。

## 它是什么

给科研论文画图用的参考图库和命令行工具：agent 检索参考图，写 Python/Matplotlib，再用 `inspect` 检查渲染出的图片，并把使用者的喜好记下来供下次使用。

- README 称完整库有 16,341 张参考图；仓库自带的小包是 284 张，10 个图型，都是科研图型（热图、嵌入图、显微照片、空间图等），其中 168 张来自同一个仓库 `berenslab/mini-atlas`。
- 小包的条目记了来源仓库，没有许可字段；它自己的来源说明要求使用者回原仓库看许可。
- `inspect` 是像素级启发式：分辨率、内容贴边、网格占用率、平均饱和度，外加四角放大裁图。

## 为什么不接

| 点 | 判断 |
| --- | --- |
| 场景 | 它服务 300 DPI 论文图；本仓库做界面、网页动效和视频 |
| 参考图 | 科研图型为主，许可要逐个回查 |
| 检查器 | 按整张位图猜；网页图表能直接量 DOM，见 #551 |
| 选图 | [xy-charting.md](../../skill/references/xy-charting.md) 的 Choosing One Chart 已覆盖（[lieflat-charts 研究](lieflat-charts-study.md)） |

用户真的要做论文配图时，可以在目标项目里单独安装它，本仓库不用改。

## 下一步

图表方面缺的是自动检查，跟踪在 [#551](https://github.com/XartLab/design-pipeline/issues/551)。
