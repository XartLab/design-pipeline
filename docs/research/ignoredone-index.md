# ignoredone's space 材料索引

- 日期：2026-12-14
- 范围：只管 ignoredone.space（同人/委托设计师 ignoredone 的设计教程与作品站）的那一批工作。denotes.dev 是另一个站，见文末。
- 为什么有这份索引：2026-11-04 到 05 的调研、测量和落地在 #260、#261 里完成并合并，工作分支合并后已删除，所以在分支列表里找不到。材料都在 main 上，只是没有入口。

## 一句话

11-04 读了站上的教程、作品、资源页和工具页（WordPress 里 29 篇文章、85 个页面），写成调研；同一天从站内画廊转存的官方宣传图里抽 119 张做量化测量。结果落成三块：测量研究与模板库（#261）、分层消融评测（#260）、字体与来源登记。

## 文件在哪里

| 要找什么 | 位置 |
| --- | --- |
| 调研原文：站点地图、逐篇规格、模板候选 T1–T7、可消融规则 R1–R19、出处清单 | `docs/research/ignoredone-arknights-design.md` |
| 官方宣传图的测量研究：方法、语料统计、发现、9 个 SVG 模板、自绘字形、局限 | `docs/research/arknights-endfield-template-study.md` |
| 119 张样本清单：编号、来源 URL、尺寸、人工分类、是否标注过版式 | `docs/research/arknights-endfield-provenance.csv` |
| 研究落成的模板、风格包、字形 | `skill/tools/template-bank/`：风格包 `styles/arknights-endfield/`；提到这批研究的模板 15 个（`kv.ef-operator-plate`、`kv.ef-narrative-lowerleft`、`kv.operator-nameplate-ll`、`kv.outfit-title-left`、`kv.vertical-title-column`、`cover.pv-lowerthird`、`banner.event-strip`、`card.dossier-portrait`、`hud.ef-locator-rings`、`ui.ef-activity-panel`、`texture.ef-*` 3 个、`type.ef-*` 2 个）；自绘字形 `lettering.cjs` |
| 测量与蒸馏工具（原 Python 脚本的 JS 移植） | `skill/tools/template-bank/reference-measure.cjs`、`distill.cjs`；变更记录 `openspec/changes/reference-distill/` |
| 消融评测里来自本站的部分 | `evals/ablation/rules/principles.md`、`evals/ablation/rules/recipes.md`（由调研 §4、§5 改写）；ignoredone 组场景 `strategy-cover`、`qa-card`、`tutorial-steps`、`stream-standby`；说明见 `evals/ablation/README.md` |
| 模板库消融候选：强调色预算、标题不压人物、公共左对齐线 | `docs/research/template-bank-ablation-candidates.md` |
| 用同一批测量做的组件库示例 | `examples/arknights-endfield-ui-kit/` |
| 来源登记 | `skill/tools/fonts.md`（字体库）、`skill/tools/design-sources.md`（设计导航）、`THIRD_PARTY_NOTICES.md`（版权边界） |

## 议题与 PR

| 编号 | 内容 | 状态 |
| --- | --- | --- |
| #260 | 设计技能分层消融评测；评论里有候选规则 R1–R19 | 已关；#266 于 11-05 合并 |
| #261 | 模板资产库；评论里有 T1–T3 候选和 9 个 SVG 模板的摘要 | 已关；#271 于 11-05 合并 |
| #296 | `template distill`：参考图板 → 风格包草稿 | 11-05 合并 |
| #270 | 图像评审：参考风格的数学模型（版式分布、典型度） | 开着 |

做出 #266、#271 的 Claude Code 会话：`https://claude.ai/code/session_01TinTN7gcY1ZgKLb6GQ8mdv`（两个提交里都带这个会话号）。

## 读调研原文时分清几类内容

- 作者自己的文章：§2.1–§2.4（封面设计排雷手册、JUMP [OVER]. 后日谈、新手入门问答、效果类教程）；§5.1 的原则出自其中三篇：排雷手册、后日谈、入门问答。
- 作者的资源、作品与工具，加上我们的观察：§2.5–§2.10。
- 官方宣传图：§2.11，文中标明“观察所得，非作者教授”；量化数字在测量研究里。
- 我们的推断与设计：§3 里标“推断”的参数、§4 的规则 R1–R19、§5.3。

## 没进仓库的东西

- **119 张原图**：为版权故意不提交，只留来源清单；按清单重新下载即可。
- **当时研究机上的 art-study 工作区**（测量研究自己写明不进仓库）：`scripts/`（sample.py、info.sh、dl.sh、contact.py、measure.py、aggregate.py）、`data/`（全库 3062 张的尺寸、抽样清单、63 张的人工标注框 `annotations.csv`、逐张测量、主色、分组汇总）、`model/`（features.py、自动标注 `labels.jsonl`）、拼版与模板预览图。
  - 测量逻辑已有 JS 移植版：对 10 张图，底色明度、强调色占比、重心、安静区占比、频谱与 Python 版一致到小数点后三位，色相跨度差在 1.2° 内（见 `openspec/changes/reference-distill/design.md`）；汇总数字写在测量研究里。
  - 没有其他副本的是人工标注框和自动标注：想用 `template distill --annotations`，要对着样本重新标。
- **调研时没取到**：30 个学习工程（百度网盘源文件，没下载，不知道里面的图层结构）；B 站视频没看；小红书作者的终末地封面 skill 没找到原帖；个人设计库没细看。

## 接着做或重做

1. 取材：站点数据接口见调研 §6 末尾（WordPress REST 的 posts、pages、categories，以及画廊 JSON）。WebFetch 取不到这些地址，用 shell 的 curl 走代理。
2. 测量：按 `arknights-endfield-provenance.csv` 把样本下到本机目录，运行 `designer-pipeline template distill docs/research/arknights-endfield-provenance.csv --images <目录> -o <输出目录>`，有标注时加 `--annotations <文件>`。完整参数见 `skill/references/template-bank.md`。
3. 现状：调研 §3 的 T1–T7 只写了规格，没有做成模板（`cover.strategy-video`、`stream.room-kit`、`card.qa-tutorial` 这些 id 在仓库里只出现在调研原文里）；已落地的模板来自官方图的测量。站内这几类场景目前只作为消融评测的 ignoredone 组场景存在。版式分布与典型度的研究在 #270，还开着。

## 不在这里的

denotes.dev（Ian 的课程页）是另一个站。2026-12-14 的首页整理在 PR #515（未合并）；它更早的内容分享版本，按关键词搜过仓库所有分支和过往对话，都没找到。
