# 设计信息源：关注的 10 个人，和 Ian 的补充

- 日期：2026-12-14
- 来源：10 个人和各自身份是 owner 给的；仓库对照和作品说明来自当天的公开搜索，没取到的标“未核实”。
- 不研究任何人卖的课，只看能进前端 designer pipeline 的东西。

## 一、10 个人

| 人 | 身份（owner 给） | 找到的公开作品 | 仓库现状 |
| --- | --- | --- | --- |
| @Gavmn | OpenAI，负责 ChatGPT 的设计 | 本轮没搜到可用的公开规则 | 未核实 |
| @pablostanley | Anthropic，负责设计 | 搜索只返回了同公司另一位设计师写的 Claude Design 用法，不能算他的 | 未核实 |
| @raunofreiberg | Vercel，设计，抠细节 | Web Interface Guidelines（vercel-labs，MIT），并带 `web-design-guidelines` 评审 skill 和可下载的 AGENTS.md | 已登记：`skill/references/companion-skills.md` 等 |
| @shadcn | shadcn/ui 作者，Vercel | shadcn/ui | 已作为参考提供方登记：`docs/cli-and-reference-providers.md` |
| @emilkowalski | 前 Linear、Vercel，教用 AI 做 UI | 动效与细节类 skill | 已登记：`docs/research/emil-skills-parity.md` |
| @joshpuckett | 界面设计，设计师兼投资人 | Interface Craft：分镜式动画描述、现场调参面板（DialKit）、截图式设计评审 | **未登记** |
| @raphaelsalaja | Warp 设计工程师，在做 pond | userinterface-wiki：152 条规则、12 类，按 file:line 输出 | 已登记：`skill/references/userinterface-wiki-rules.md` |
| @keviduk | Profound 软件设计师 | 本轮没搜 | 未核实 |
| @FonsMans | offgrid 工作室 | 本轮没搜 | 未核实 |
| @vanschneider | 设计师兼创作者，在做 mymind | 本轮没搜 | 未核实 |

结论：10 人里已经进了仓库的是 Rauno、shadcn、Emil、Raphael 四位的公开作品；缺口是 Josh Puckett 的 Interface Craft，其余五位还没查。

### 值得接的缺口：Interface Craft

三件事，对应 pipeline 里现成的位置：

- 把多段动画先写成人能读的分镜描述，再落代码；可对照现有动效评审指南。
- 调参面板：动效和样式数值做成现场可拖的控件，owner 看着调，再把定下的数写回 token；可对照 `verify interaction` 之后的人工验收环节。
- 对截图或组件做系统性评审。

登记前要按仓库规则走来源登记和许可核对，本次未做。

## 二、Ian（@ianneo_ai）

先看已有的整理：`docs/research/ianneo-decomposition.md`（他 219 条帖子里的 24 条可用规则，已按落点分好）。这次只补长文和开源 skill 里新出现的东西。

- 10-31 的长文主张：AI 做的界面总差一点，卡在判断而不是执行；哪样放最前、哪些不要、两版选哪版，AI 替不了，没人定它就走最常见的做法，所以大家做出来都像。分工是判断归人、执行归 AI。对我们的含义：这和“检查放在生成之后”一致，另外说明评审项里“主次是否被人定过”比“有没有装饰”更要紧。
- 他的开源 skill `ian-xhs-carousel`：先出分镜表给人确认，再排版出图；1080×1440、20 个母版、浅深两套。可借的只有“先分镜、人确认、再出图”这一步，和我们的多方案先选再做同构。
- `ian-xiaohei-illustrations`、`ian-handdrawn-ppt` 是配图风格 skill，和前端界面无关，不收。
- 课程目录和价格不研究。

没取到：个人站 ianneo.xyz（抓取工具不放行，搜索也没返回）。他“还没卖课时”的内容若在那里，需要 owner 给可访问的地址或存档。
