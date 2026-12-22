# 设计信息源：关注的 10 个人，和 Ian 的补充

- 日期：2026-12-14
- 来源：10 个人和各自身份是 owner 给的；内容来自 12-14 在 owner 的 Chrome 里逐个翻完各人 X 主页时间线（约 80–140 条/人）和他们免费公开的链接页。全部转述，不抄原文。
- 不研究任何人卖的课（aiforui.dev 课程、Rauno 的 Devouring Details、Interface Craft 会员内容）。

## 一、10 个人

| 人 | 身份（owner 给） | 读到的有用内容 | 仓库现状 |
| --- | --- | --- | --- |
| @emilkowalski | 前 Linear、Vercel，教用 AI 做 UI | 见第二节，最重要 | skill 已登记（`emil-skills-parity.md`）；提示词和心智模型**未登记** |
| @raunofreiberg | Vercel，设计，抠细节 | 见第三节 | Web Interface Guidelines 已登记；其余未登记 |
| @shadcn | shadcn/ui 作者，Vercel | UI SDK：行为约定而非外观约定 | 已登记为参考提供方 |
| @joshpuckett | 界面设计，设计师兼投资人 | Interface Craft（会员库，未研究）；转引“找出所有隐式状态机”提示 | Interface Craft **未登记**，见 #518 |
| @raphaelsalaja | Warp 设计工程师 | userinterface.wiki 的 119 条规则蒸成单个 skill；Laws of UX 互动教程；“品味靠每天 30 分钟有意识地看和问为什么” | 已登记 |
| @keviduk | Profound 软件设计师 | 长文“没灵魂”+ 一批可量的小规则，见第四节 | **未登记**，见 #519 |
| @Gavmn | OpenAI，ChatGPT 设计 | 原生 iOS/Metal 原型、图标；Web 前端规则很少 | 无可收 |
| @pablostanley | Anthropic，设计 | Claude Duet 设计细节展示（设置页分组加图标等），没有可复用规则 | 无可收 |
| @FonsMans | offgrid 工作室 | 立场：不一口气让 AI 做整套设计，用工具在既定视觉方向里逐元素迭代；品牌里放可交互的约束；Catalog 参考合集 | 无可收（立场与“方向先定、再逐件做”一致） |
| @vanschneider | 设计师兼创作者，mymind | 立场：设计流程是私人的，AI 用来替自己做事而非做设计 | 无可收 |

## 二、Emil Kowalski（重点）

读了：112 条时间线、aiforui.dev 免费的 skills 页、prompts 页、mental-models 页。

### 提示词：可以量、可以验证的

他公开的提示词里，六成不到 80 个字符，核心习惯是“每次改 UI 都要前后截图对比”。对 pipeline 最有用的几条（均转述）：

- 抓布局抖动：用慢网络、无缓存，在桌面和手机宽度各跑一遍，记录每一次位移（包括交互之后的），修原因不修症状：预留空间、给尺寸、数字用等宽、骨架屏与真实 UI 同尺寸。
- 骨架屏尺寸：用 Playwright 量出加载完成后的真实 UI 再给骨架定尺寸。
- 只用键盘走一遍：找焦点丢失、被困、不可见；用真按钮和标签、保留焦点环、不靠 tabindex 补丁。
- 重建到“刻度”上：间距刻度、字号刻度、颜色令牌不超过 5 个、不用渐变，截 1440 和 390 两张图，先列最重的 5 个层级/密度问题。
- 精简：砍掉 agent 灌水的文字（他称约四分之三）。
- 找隐式状态机；复盘上周的 bug 问“什么架构能让这类 bug 不可能出现”；问“怎么让这次改动可完全验证”；每次新模型发布后让它“把坏的全找出来”。
- 首屏体积：报 gzip 后初始 JS 和 LCP，前后表格对比；字体：按用到的字符和字重子集化、核心文件预加载、扩展文件按 unicode-range，前后像素对比并报字节数。
- 视频录屏交付（`package-my-work`）：录在合适的分辨率，显示光标/触点，放大关键细节。

### Skills 结构

21 个免费 skill 按阶段分：构建前（动效词汇、选 UI 库、原型、问 Emil）、构建（设计工程、动画、编排、Apple 设计、手势、移动原生）、评审（动画性能、break-ui、修布局抖动、可打断性、动画评审）、整应用（找动效机会、改进、移除动效）、其他（`learn-taste`：把你的纠正写成带理由的规则，避免下个 agent 重犯）。另有 4 条串联工作流，例如“新做”= 原型 → 动画 → break-ui → 动画评审 → learn-taste；“修老应用”= 移除动效 → 改进 → 找机会 → 动画 → 动画性能。他 12-10 说新模型需要的指导更少，用 /doctor 式审计修剪自己的 skill。

### 心智模型页（三条）

1. 别被炒作牵着走：换 Codex/Claude Code 或换模型只带来边际差别；并行跑大量 agent、每天几百个 PR 不是成功的度量，推这套叙事的多是卖 token 的公司。
2. 要选择：信息过载，筛选可信来源的能力会复利。
3. 主动加摩擦：摩擦消失后，我们会把思考也外包，产出变浅；需要选择性地保留“和问题搏斗、能向别人解释决定”的部分。

对我们：第 3 条与 owner 的“软件工厂只是参考、核心是思考方式”一致；摩擦应留在判断（定方向、取舍）而不是执行。

### 对照仓库的缺口

- 订正：布局位移（`verify shift`，CLS）、等宽数字、嵌套圆角、间距和字号刻度、tooltip 预热、键盘与焦点要求、弹层原点（UC-05）仓库里**早已有**。真正缺的已落成检查表行 UC-59 至 UC-62（骨架屏按实测尺寸、菜单宽度、通知合并、网格层），见 `skill/references/ui-craft-sources.md`。
- 未采纳：颜色令牌不超过 5 个（是 Emil 的个人启发式，项目调色已由 DESIGN.md 决定）。
- `learn-taste`（纠正 → 带理由规则）与现有 taste 工作对应，待比对。
- 修剪 skill：与 `evals/ablation` 的消融思路相同，可做成定期“这条规则还有用吗”的跑法。

## 三、Rauno Freiberg

- 滚动条：`scrollbar-width: thin; scrollbar-color` 两行即可去掉粗滚动条（他此条是全站最高互动）。
- 动效编排的四级：重叠乱 → 靠延迟避开重叠 → 用模糊融合图层 → 交错模糊淡入；可作为动效评审的成熟度刻度。
- “滚动地标”原型概念（未展开）。
- 反面清单（`gobacktobasics.com`）：不做渐进式模糊、不造成布局位移、不把玻璃做成液体、不漏测手机、不发布垃圾等；与已有的布局稳定和移动端检查对得上。
- 观点：对网站本质有独特见解，比十个拼凑的副业项目更让人想雇；知识缺口多源于不能直接拨动变量并实时看反馈，所以学习靠“玩”。
- 不研究：Devouring Details（付费）。

## 四、Kevin（@keviduk）：能不能量

长文主张（转述）：产品“能用但没灵魂”，多半是默认 shadcn 外观；根因是没人决定过手感。症状：圆角、间距没定过；该用柔和阴影处用了实心灰边框；菜单从中间长出而不是从触发按钮长出。流程：先在 Figma 出两三个方向，再让 agent 补缺；组件第一套亲手做；自己的 PR 与别人同样评审。

时间线里的小规则，几乎都可检查：

| 规则 | 判据 |
| --- | --- |
| 弹层从触发点长出 | transform-origin 与触发元素锚点一致 |
| 垂直堆叠的数字 | 使用等宽数字（tabular-nums） |
| 工具提示 | 首次出现有约 400ms 延迟，已激活后相邻提示不再延迟 |
| 下拉宽度 | 贴最长标签再加 16px；短标签 min-width，超长 max-width 截断 |
| 多个后台任务 | 合并成一条带计数的通知，进度可折叠，错误不可折叠且带重试 |
| 范围选择 | 按住 Shift 时，点击前预览会被选中的行 |
| 对比度 | 可考虑让用户自己调，全局实时生效 |

无法计算的：默认外观是否“有灵魂”，只能人看。

资源清单里值得登记的：tinyui.org、recent.design、are.na、systomic.dev（从设计系统生成 lint 规则）、aicss.dev，以及他推荐关注的 Karri Saarinen 等人。

## 五、shadcn

近期在做 Vercel 的 UI SDK：主张“不同人的 agent 可以生成不同界面，但行为保证应相同”，抽象放在 Select 这类的弹层、选择逻辑、键盘导航、焦点管理上。另有 `/improve`（让模型审自己的代码，换更强模型会找到之前漏的），以及“AI 会吃掉依赖，用得越来越少外部代码”的判断。对我们：行为契约（键盘、焦点）比外观更该做成可测的约定，与 Emil 的键盘通路提示词呼应。

## 六、Ian（@ianneo_ai）

先看已有整理：`docs/research/ianneo-decomposition.md`（219 条帖子里的 24 条规则）。补充：

- 10-31 长文主张：AI 做的界面总差一点，卡在判断而不是执行；主次、取舍、两版选哪版 AI 替不了，没人定就走最常见做法，所以大家都像。判断归人，执行归 AI。
- 开源 skill `ian-xhs-carousel`：先出分镜表给人确认再出图；可借的是“先分镜、人确认、再出图”。
- 配图类 skill（xiaohei、handdrawn）与前端无关，不收。
- 没取到：个人站 ianneo.xyz（抓取工具不放行）。需要 owner 给可访问地址或存档。

## 七、已落进项目的部分

检查表行 UC-59 至 UC-62，以及 UC-05 的出处和测量指引（变更 `design-feed-craft-rows`），来源键 `DF`。

## 八、后续

- #518 登记 Interface Craft（未读会员内容，登记前需核对许可）。
- #519 可量“没灵魂”检查项；本文第二、四节的新增判据应并入。
- 待开：Emil 提示词落成检查项的清单、`learn-taste` 与 taste 工作的比对。

## 九、还有谁：从他们关注的人里找候选

做法：看 Emil 和 Rauno 的 X“正在关注”（页面只渲染可见的一屏，各约 15 人，不是完整名单），再与上面各人推荐的名字交叉。只记名字、身份和被谁提到，没有读过他们的内容，下面都是候选，不是结论。

| 候选 | 身份（主页自述） | 出现位置 |
| --- | --- | --- |
| @MSchwaibold（Marvin Schwaibold） | Shopify 设计总监 | Kevin 推荐 + Emil 关注 |
| @jamesm（James McDonald） | Shopify 设计，studio wireframe | Kevin 推荐 + Rauno 关注 |
| @steveruizok（Steve Ruiz） | tldraw CEO，设计兼开发 | Rauno 关注；Josh 引用过他的“找隐式状态机”提示 |
| @shuding（Shu） | Vercel | Rauno 关注；shadcn 转发过他的 UI SDK 示例 |
| @jsngr（Jordan Singer） | mainframe 联合创始人，前 Figma | Rauno 关注 |
| @rsms（Rasmus Andersson） | Inter 字体作者，前 Figma/Spotify | Rauno 关注 |
| @brian_lovin | Notion | Rauno 关注 |
| @peduarte（Pedro Duarte） | Raycast | Rauno 关注 |
| @Jaytel | Kevin 提到的网站点击换字体换配色的创意来源 | Kevin |
| @karrisaarinen | Kevin 引用其“产出不等于设计”的观点 | Kevin |
| @agusegui（Agu Seguí） | paper 创始人，前 Daylight、basement studio | Emil 关注 |
| @jennywen | 设计负责人 | Emil 关注 |
| @Mappletons（Maggie Appleton） | GitHub Next 研究工程师，写设计与开发 | Emil 关注 |
| @anshuc（Anshu） | 讲如何用 AI 做精美产品，前 Apple UI/UX | Emil 关注 |
| @kedia_naman | OpenAI 设计工程师 | Emil 关注 |

优先读的三类：被两处以上提到的（Marvin、James、Steve、Shu）；字体和排版方向的 Rasmus；设计工程方向的 Naman、Agu。下一步按这个顺序读时间线，规则化的并入前面各节。

### 已读的候选（12-14，时间线热门约 8 条/人，转述）

- **Marvin Schwaibold（Shopify 设计总监）**：最有用。他的网格体系是分层的：8px 基础网格，尽量压到最小以保留灵活性；组件的圆角和内边距同取 24px；再分“安全空间（padding）”和“内容区”两层。他 9-29 的置顶原型把“结构化随机化”（他 2019 年的论文）交给模型：先给定列网格、padding、安全空间和像素网格，模型只能在这些边界内生成布局。另一习惯：做搜索框这类组件时剥掉周围 UI，在隔离环境里切状态做实验。对我们：网格和令牌阶梯是**可计算**的前置约束，可以做成“模型只能在规则内排版 + 事后校验取值是否落在网格上”，与 #519 的令牌阶梯检查合并。
- **Steve Ruiz（tldraw）**：11-26 的想法：为原生应用先做一个无数据、无后端的 React 原型，作为设计的“决策环境”和 agent 的交互参考，因为原生迭代太慢。对我们：与 pipeline 的“先出可交互原型再定稿”同向，未新增规则。
- **James McDonald（Shopify，studio wireframe）**：10-06 长文“things are weird”讲 AI 时代做网站的变化，其余多为产品发布和动态；没有可量规则，未深读长文。
- **Shu（Vercel）**：实验性内容（把组件编译成数学函数、零 JS 的 HTML/CSS 程序、UI SDK 示例），观点是 AI 泛滥时要有更强的专注；无规则。
- **Rasmus Andersson（Inter 作者）**：立场为主：“快速设计”把拼凑界面和设计混为一谈；质疑 AI 是否让产品更深而不只是更快；无规则。
- **Naman Kedia（OpenAI 设计工程师）**：iOS 原生动效（长按加号拖选照片、发送动画从输入框形变进聊天），Web 可借的只有“附件菜单到相机是一个连续动作”的编排思路；无新规则。
- **Karri Saarinen（Linear）**：产品发布和品牌观点；无规则。
- 尚未读：Jordan Singer、Agu Seguí、Brian Lovin、Pedro Duarte、Jaytel、jenny wen、Maggie Appleton、Anshu。
