# 品味记忆研究：怎么让纠正过的问题不再犯

- 日期：2027-01-01
- 跟踪：[#450](https://github.com/XartLab/design-pipeline/issues/450)
- 变更：[learn-taste-from-corrections](../../openspec/changes/learn-taste-from-corrections/proposal.md)
- 读法：读了下列来源的文字和代码，没有运行 AgentFigureGallery。

## AgentFigureGallery 的偏好记忆

对象：[Dsadd4/AgentFigureGallery](https://github.com/Dsadd4/AgentFigureGallery/tree/53fbfa2c566bcf577fc7944184709a0f8b798e71) 的 `agentfiguregallery/evolution.py`，MIT。

选中加 2.4 分，喜欢加 1.4，拒绝减 1.4，全局喜欢和拒绝各 2.2、2.4。分数按来源仓库、绘图库和图型特征累加，再加上图片特征与喜欢、拒绝两组中心的距离，用来给候选图排序。拒绝时写的理由原样存成反例；认可的成品连图带代码复制到个人图库。“代数”每 5 次互动加一，认可或返工一张图也各加一。

| 做法 | 取舍 |
| --- | --- |
| 偏好存在用户名下，跨项目生效 | 采纳：用户级存储 |
| 认可的成品留下来当参照 | 采纳：`--keep-sample` 样例 |
| 当场记录反馈 | 采纳：纠正的同一轮就记 |
| 权重和图片相似度 | 不采纳：说不清为什么，也没法写成检查或让主人改 |
| 代数 | 不采纳：只数互动次数，不说明有没有变好 |

## Agents with Taste

[Emil Kowalski 的文章](https://aiforui.dev/agents-with-taste)（页面标注更新于 2026-12-12）主张把每个设计决定的理由写下来，用严格的表格、决策图和编号规则打包成 skill。文章没有讲怎么验证规则有用，也没有讲规则怎么更新。仓库里的 `learn-taste` 补了从纠正提炼规则这一步。

## 我们的缺口

- 规则只在一个项目里有效；在主人的项目目录里没有找到 `verdicts.json`。
- `decide` 把交付物（`web`、`ui`）记成 `command`，规则按它限定时，`build`、`polish` 匹配不到。在 `d5efbc22` 上复现。
- 匹配发生在交付前，不在动手前。
- 规则没有例外字段。[2026-12-10 的对照实验](taste-ablation-2026-12-10/README.md)里，带原则的 4 次都把买卖红绿改成了蓝橙。
- 那次盲评 8 胜 4 负（p = 0.39），没有定论。这次改用真实纠正当考题，数同样的问题回来几次。
