# 设计信息源：关注的 10 个人，和 Ian 的补充

- 日期：2026-12-14
- 来源：10 个人和各自身份是 owner 给的；仓库对照和作品说明来自当天的公开搜索，没取到的标“未核实”。
- 不研究任何人卖的课，只看能进前端 designer pipeline 的东西。

## 一、10 个人

| 人 | 身份（owner 给） | 找到的公开作品 | 仓库现状 |
| --- | --- | --- | --- |
| @Gavmn | OpenAI，负责 ChatGPT 的设计 | X 主页：转发了一条讲对细节近乎偏执的帖子，没有自己的规则 | 无可收 |
| @pablostanley | Anthropic，负责设计 | X 主页：12-11 在转 Claude Duet 上线，没有设计规则 | 无可收 |
| @raunofreiberg | Vercel，设计，抠细节 | Web Interface Guidelines（vercel-labs，MIT），并带 `web-design-guidelines` 评审 skill 和可下载的 AGENTS.md | 已登记：`skill/references/companion-skills.md` 等 |
| @shadcn | shadcn/ui 作者，Vercel | shadcn/ui | 已作为参考提供方登记：`docs/cli-and-reference-providers.md` |
| @emilkowalski | 前 Linear、Vercel，教用 AI 做 UI | 动效与细节类 skill | 已登记：`docs/research/emil-skills-parity.md` |
| @joshpuckett | 界面设计，设计师兼投资人 | Interface Craft：分镜式动画描述、现场调参面板（DialKit）、截图式设计评审 | **未登记** |
| @raphaelsalaja | Warp 设计工程师，在做 pond | userinterface-wiki：152 条规则、12 类，按 file:line 输出 | 已登记：`skill/references/userinterface-wiki-rules.md` |
| @keviduk | Profound 软件设计师 | 12-12 置顶长文“it works, but it has no soul”，见下一节 | **未登记，最有用** |
| @FonsMans | offgrid 工作室 | X 主页：12-02 是团队致谢，没有规则 | 无可收 |
| @vanschneider | 设计师兼创作者，在做 mymind | X 主页：12-12 是转发 mymind 的 API/MCP 用法，没有规则 | 无可收 |

结论（12-14 直接看了 10 个人的 X 主页）：Rauno、shadcn、Emil、Raphael 四位的公开作品已在仓库；缺口是 Josh Puckett 的 Interface Craft 和 Kevin 的长文；Gavin、Pablo、Fons、van Schneider 当前时间线上没有可收的规则。主页只显示最新一两条，更早的帖子没翻。

另外两条动向：Emil 12-10 说新模型需要的手把手指导更少，他用 Claude 的 /doctor 提示词审计把自己的 UI skill 检查了一遍，准备精简，建议别人也查；Rauno 置顶的是他的付费交互设计手册（23 章、23 个组件），不研究。

### 值得接的缺口：Interface Craft

三件事，对应 pipeline 里现成的位置：

- 把多段动画先写成人能读的分镜描述，再落代码；可对照现有动效评审指南。
- 调参面板：动效和样式数值做成现场可拖的控件，owner 看着调，再把定下的数写回 token；可对照 `verify interaction` 之后的人工验收环节。
- 对截图或组件做系统性评审。

登记前要按仓库规则走来源登记和许可核对，本次未做。

## 二、Kevin 的长文：能不能量

主张（转述）：产品“能用但没灵魂”，多半是默认的 shadcn 外观，根因是没有人决定过它该是什么手感。他列的症状：圆角、间距、该用柔和阴影的地方用了实心灰边框、菜单从中间长出来而不是从被点的按钮长出来。流程：先在 Figma 里出两三个方向和团队过，再让 agent 补缺；组件先亲手做第一套，agent 补其余状态；他自己的前端 PR 走和别人一样的评审。

对我们能量的部分：

| 症状 | 判据 | 仓库现状 |
| --- | --- | --- |
| 菜单从按钮长出来 | 弹层的 transform-origin 与触发元素锚点一致 | `transform-origin` 只在动效参考里出现，没有作为检查项 |
| 圆角、间距没定过 | 圆角和间距取值是否落在 token 阶梯上 | 待核对 |
| 该用阴影用了实心灰边 | 卡片类容器的边框与阴影组合 | 待核对 |
| 默认 shadcn 外观 | 无法计算，只能人看 | — |

他的资源清单里值得登记的：tinyui.org（界面档案）、recent.design、are.na（按主题收集参考）、systomic.dev（从设计系统生成 lint 规则）、aicss.dev，另有他推荐关注的人名单。

## 三、Ian（@ianneo_ai）

先看已有的整理：`docs/research/ianneo-decomposition.md`（他 219 条帖子里的 24 条可用规则，已按落点分好）。这次只补长文和开源 skill 里新出现的东西。

- 10-31 的长文主张：AI 做的界面总差一点，卡在判断而不是执行；哪样放最前、哪些不要、两版选哪版，AI 替不了，没人定它就走最常见的做法，所以大家做出来都像。分工是判断归人、执行归 AI。对我们的含义：这和“检查放在生成之后”一致，另外说明评审项里“主次是否被人定过”比“有没有装饰”更要紧。
- 他的开源 skill `ian-xhs-carousel`：先出分镜表给人确认，再排版出图；1080×1440、20 个母版、浅深两套。可借的只有“先分镜、人确认、再出图”这一步，和我们的多方案先选再做同构。
- `ian-xiaohei-illustrations`、`ian-handdrawn-ppt` 是配图风格 skill，和前端界面无关，不收。
- 课程目录和价格不研究。

没取到：个人站 ianneo.xyz（抓取工具不放行，搜索也没返回）。他“还没卖课时”的内容若在那里，需要 owner 给可访问的地址或存档。
