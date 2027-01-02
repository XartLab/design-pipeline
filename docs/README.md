# 文档

- [从功能入口发现交互规则](research/interaction-exploration.md)记录有界探索、回放与跨产品对照的边界。
- [参考产品读成功能树](research/reference-feature-tree.md)：给一个官网，列出产品、小节、能力和官网写明的关系，再生成待审的规则草稿。附三个网站的实测。
- [我们怎么做：命令层的设计依据](research/how-we-do-it.md)：十条做法，命令按我们的工作阶段分。
- [从 Emil 的公开示例到一次前端修改](research/emil-skills-parity.md)区分公开原件、按题名推导的前端功能和项目实测，附盘口案例。
- [代理为什么不用我们的技能](research/command-routing-2026-12-31.md)：触发与命令路由的消融，关键词、命令菜单和技能描述各自的效果。
- [ignoredone's space 材料索引](research/ignoredone-index.md)：2026-11 对该站的调研、官方图测量研究、模板库与消融评测各在哪里，哪些没进仓库。
- [设计信息源](research/design-feed-sources.md)：主人关注的十位设计师公开内容里能落成检查的规则、已有覆盖和候选名单。
- [A 股看盘：每个问题用什么数据回答](research/a-share-data-questions.md)：把 288 个看盘组件归成 9 个问题，写明要的数据、看完决定什么和还缺什么，附可打开的样例。
- [lieflat-charts 研究](research/lieflat-charts-study.md)：图表按数据形状选、诚实编码、图数与交互取舍，采纳和不采纳的逐项说明。
- [图表包研究](research/chart-pack-study.md)：19 种能动的图和 6 种样式从哪里学来，取了什么结构，没取什么。
- [品味记忆研究](research/taste-memory-study.md)：怎么让主人纠正过的问题跨项目不再犯，AgentFigureGallery 与 Emil 文章的取舍。
- [品味的计算理论（研究项目 G）](research/computational-theory-of-taste/paper.md)（[目录导航与复现说明](research/computational-theory-of-taste/README.md)）：对 `design-pipeline` 进行四轮实证与理论拆解，提出 `AVRD-FG` v2.1、`GDS-RD`、`F-HLCP` 与 `AD-CTE`，给出 11 步保留/修改/删除方案、可复现代码、可拖动离线 `KATANAview` 样张与按 ROI 排序的产品改造路线。
- [前端 A/B 对比](https://xartlab.github.io/design-pipeline/#frontend/market) · [全部命令](https://xartlab.github.io/design-pipeline/#commands) · [本地源码](skills/index.html)。直接点选报价、切换排序或让一次保存失败。每个例子都能复制指令。演示数据和请求都留在页面内。
- [安装与第一次运行](install.md)、[功能详解](features.md)：从 README 移来的详细说明。
- [项目视觉规范](../DESIGN.md)：遵循 [Google DESIGN.md](https://github.com/google-labs-code/design.md/blob/main/docs/spec.md)，描述视觉语言与设计理由。
- [项目动效规范](../MOTION.md)：本仓库的静态呈现，以及目标项目的动效边界。
- [安装与升级](../skill/references/installation.md)、[工具索引](../skill/tools/README.md)：安装 skill 后按需阅读。
- [Prompt Motion 模板库维护](prompt-motion-template-maintenance.md)：案例索引、配方整理、候选更新和重复/下架处理。
- [品味与体验](taste-and-experience.md)：所有产品共用的体验原则：物理、心理、人机交互与好奇心四个角度，冲突时的先后，能算的硬线与交给判断的部分。当作一次实验写，试验场是 KatanaUI；首要读者是造产品的模型。
- [术语表](GLOSSARY.md)：项目术语及其含义。
- `cases/`：项目 README 案例用的图片（JPG 不超过 350 KB，GIF 不超过 4 MB）。
- [OpenSpec 配置](../openspec/config.yaml)、[贡献流程](../.github/CONTRIBUTING.md)：项目上下文、行为规范和变更验收。
- [历史文档](archive/README.md)：保留旧稿，仅供追溯。

维护中的指南、研究和合同放在 `docs/` 对应子目录；每次变更的文档放在
`openspec/changes/<change-id>/`；本机截图、渲染输出、日志和临时验证文件放在已忽略的
`.design-pipeline/`。根目录只保留项目入口、DESIGN/MOTION、许可与发布文件；贡献、安全与行为准则放在 `.github/`。

BMAD 安装及输出、本机 agent skills、工具状态和根目录 `skills-lock.json` 只留本地。
根目录隐藏路径默认不入库；公开例外为 `.github/`、`.gitignore` 和 `.gitattributes`。
共享的 agent 入口使用根目录 `AGENTS.md` 与 `skill/SKILL.md`，不依赖本机安装目录。

## 目录职责

| 目录 | 内容 |
| --- | --- |
| `skill/references/` | 按任务读取的方法和工作流；现有 schema、目录数据保留兼容路径 |
| `skill/tools/` | 已适配的小工具、使用说明和可运行示例 |
| `skill/vendor/` | 原始上游快照、版本、许可和完整性清单；经能力指南选择后读取 |
| `skill/scripts/` | 随 skill 安装的 CLI、执行与检查实现 |
| 根目录 `scripts/`、`tools/` | 维护仓库、打包和开发验证用的工具，不随 skill 安装 |
| 根目录 `package.json`、`package-lock.json` | Node.js 22+ private npm workspace 与维护工具锁文件；不随 skill 或下游项目安装 |
| `tests/`、`evals/` | 程序回归，以及作品/模型比较；分别报告技术结果和创作评价 |
| `examples/` | 已入库的作品与实验案例；新的临时截图和运行输出进入 `.design-pipeline/` |
| `openspec/specs/`、`openspec/changes/` | 当前行为规范与逐次变更；勾完任务不等于已审阅或已归档 |

装到其他项目的是 `skill/`。维护者通过根目录 `npm ci` 安装仓库 workspace，再用 `npm test` 跑仓库 QA 与浏览器工具自测；这些维护依赖不进入 skill 或目标项目。维护者的 OpenSpec、仓库工具和本地 agent 配置不是使用单个工具的前置条件。
