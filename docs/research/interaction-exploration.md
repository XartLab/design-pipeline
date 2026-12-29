# 从功能入口发现交互规则

本次只给发现者一个入口「TSP 个股图表里的指标管理」。没有指定源码路径、操作序列或验收点。发现者可在源仓库内检索生产代码，先冻结候选，再看测试与目标。属于源码可见的实验。按组件名检索未找到既往专项工单，不能排除更早的非公开研究。

## 发现与解盲

在 [TSP da4588d](https://github.com/shy3130/tick-stock-panel/tree/da4588d36511c8271aaf1e83287cade9882f73b1/frontend/src/components/charts) 从 CustomChart 定位到 IndicatorManager。冻结的七组假设涉及库和栏位上限、分视图选择与参数、输出与显示约束、扩展字段、编译预览、草稿保存与冲突、快捷键和窄屏。解盲后运行 IndicatorManager.test.tsx，24 例通过。冻结清单漏掉按指标记忆折叠状态、删除输出后调整索引、预设跨视图复用已改公式、保存失败保留草稿、快捷键阻止传播、保存中禁止排序。已有测试通过数不能当作自主发现率。

## 复验设置

在临时宿主内挂原组件，内联脚本和样式，模拟目录、编译和保存，图表不绘制。定义为均线、成交量、离线指标，前两项在日 K 栏，均线在分时栏。日 K、分时和定义默认参数 N 分别为 9、6、5。额外提供一个未入栏的示例预设。空行情，无外部服务。浏览器视口 1280 × 900。使用 [现有 capture 内核的探索模式](../../skill/references/interaction-state-contract.md#discover-candidate-journeys-before-writing-the-matrix)。

|实验|结果|
|---|---|
|最初顺序广搜，预算 45|起点 1、一步 32、两步 12，均未进入第三步。固定弹窗下 body 的高度为零，弱断言误判。|
|轮转并预留深层预算，预算 45|起点 1、一步 15、两步 12、三步 13。4 条遇原生对话框被阻断。40 条候选逐条重放通过，其中仅 18 条每步都有可观察变化。另有 827 个直接分支未展开。|
|扩大预算到 100，深度 3|起点 1、一步 32、两步 31、三步 32。4 条阻断，48 条每步都有变化，1901 个直接分支未展开。未发现同观察同动作后的分叉。仅抽取添加预设路径独立重放，列表 4/48、栏位 3/10、未保存。改成 2/10 后验收失败。|

这里同时改变了调度、文字观察和弱断言，不能把通过数变化归因于单一改动。深度按点击或选择计，分支数不含被截断子树。无分叉不代表没有隐藏状态。仓库回归用一个可确定复现的隐藏选择样本检验检测器。

## 需要 Agent 继续做的事

工具不能从 DOM 推断保存载荷。Agent 另写定向操作，观察模拟保存参数，确认预设默认可见、复制默认隐藏，取消再勾均线后日 K 恢复 5、分时仍为 6，确认删除同时移除两个视图中的引用。另测满 10 栏可新增库定义，以及模拟 409 后确认重载清除脏状态。

[目标 d951f4d](https://github.com/XartLab/KATANAview/tree/d951f4dae4a677dc7e2d140ba0a442463f0f5e22/src/panels) 挂原 IndicatorDialog 和 addLayer，替代宿主及持久化，未加载脚本目录。Agent 重写控件映射和断言，搜索 RSI、点击一次、再点一次，现有验证器读出图上 1 和 2。反转第二次计数应为 1 时被拒。收藏不会添加图层。连续添加至 64 后第 65 次被拒。定义库、栏位、图层是三个不同计数，不能直接比较上限。

入口定位、夹具构建和跨产品语义映射由 Agent 完成。内核负责有界探索和候选探针，既有验证器负责技术回放。没有完成跨产品编辑器等价、真实保存、进程重启或视觉验收。需要产品方决定哪些操作有共同业务含义。

## 第二次实验 · 板块轮动卡片的写入与恢复

独立发现者只收到 TSP「板块轮动卡片」这一功能入口及隔离要求。冻结生产代码假设后再读测试、搜索目标。已有对照表 L16 记录过功能。本轮留出的是写入、重启和移除存储键的实验，按组件名和键检索没有发现相同验收记录。

### 从哪里追到写入

- [TSP da4588d](https://github.com/shy3130/tick-stock-panel/blob/da4588d36511c8271aaf1e83287cade9882f73b1/frontend/src/components/SectorRotationCard.tsx) 的交互处理函数直接更新状态和按板块类型拆开的 localStorage 键。挂原卡片，使用静态分钟数据和模拟 fetch，保留 API 客户端的参数序列化，ECharts 只记录配置。
- [KatanaView d951f4d](https://github.com/XartLab/KATANAview/blob/d951f4dae4a677dc7e2d140ba0a442463f0f5e22/src/analysis/board-rotation-catalog.tsx) 的参数经 AnalysisSurface 订阅、AnalysisBody.saveParams、store 的设置更新与 persist 写到 katana.console.workspace.v1。localArchive 归档，loadWorkspaceState 重读，parseSaved 和 mergeParams 还原参数。临时宿主使用原目录、两种视图、工作区模型和上述保存恢复函数的生产源码片段。替代 A2UI 转交、基础控件、单窗宿主和数据源。跨窗口合并、完整产品装载和真实服务均未验证。

### 浏览器自动发现

两个入口各打成一个离线 HTML，以 1280 × 900 运行。工具没有收到存储键和目标字段。Web Storage 跟踪和对照属于候选证据，独立进程复验另计。

- TSP 以深度 2、预算 42、观察 500 ms、重启预算 12 运行。除起点共 41 条路径，122 个直接分支未展开。自动定位来源、显示、行数、排除名单和指数五类键。12 条重启中，10 条在保留键时恢复、移除后回退，1 条活跃度出现控件漂移，1 条点击已选走势线仅创建默认键。未自动覆盖的资金列、自定义名单由 Agent 另测。初版在 240 ms 下现涨幅有一次未落盘，350 ms 和 500 ms 复测恢复，原因未定。指数与排除列表需要先重新展开临时面板。改为只重放未观察到写入的展开步骤后，深证成指恢复，去键对照回上证指数。
- KV 以深度 1、预算 30、观察 300 ms、重启预算 20 运行。18 个动作全部重启。8 个动作出现可用移除对照的恢复证据，其余 10 个没有净本地变化，其中包含点击已选值。首次写入整份工作区。对比不同操作的归档，定位到 workspaces/0/layout/panes/0/widgets/0/config/settings/params 下的 type、view、metric、side、index。openedAt 也有变化，未经控制不能归因给操作。
- 两侧自动生成的「创业板指」探针经打包后的 verify interaction 独立运行，源端两步、目标一步均退出 0。分别改成期望「上证指数」后均退出 2。语义配对由 Agent 完成。单个即时探针不能证明重启成功。

### 独立验收和未覆盖处

TSP 选活跃度后发出的离线请求包含 sort_by=activity。关闭原浏览器进程再用同一临时 profile 启动，sector_rotation_rows_concept 仍是 activity，界面和请求却变成 momentum。parseSectorSource 未接纳 activity。源码注释提到旧默认值，需确认迁移意图，不能直接推定为目标要求。对照项前 15、热力图、创业板指和 19 个自选板块恢复，分钟桶从 15 回 5。另测清除资金列的回退、过滤空数组与删键、监控第 21 项和排除第 101 项拒绝、畸形名单回退。

KV 重启恢复概念、涨跌幅、领涨侧和创业板指，局部榜单排序从综合回到活跃。再切「轮到谁」、近 10 分、选择板块后重启，窗口和板块保留。切行业会清空 board，但联动 sector 仍是原板块。是否应清理联动由产品决定。KV 的局部排序与 TSP 的查询来源影响范围不同。

上游 TSP 15 例、KV 26 例通过。KV 测试在临时运行环境中替换测试入口和基础控件。未提交第三方源码或应用夹具。需要 Agent 继续从调用方装配离线入口、解释数据边界、补全输入操作、对照请求与产品语义。浏览器进程重启不代表服务器或整机重启。

## 可复跑的服务对照（#563）

KatanaView 优先参考 [Talos RFQ](https://www.talos.com/our-solutions/rfq-platform)。页面标示 Coming Soon 并提到客户限制，只能用于提出需求。报价失效、重放和未知状态的断言来自项目工单。没有接入真实 LP，也没有 Talos 客户端操作轨迹。TSP 用来检验跨项目装配能力。

### 复跑

从 design-pipeline 仓库根目录执行。使用经过审查的干净检出、Linux、Node 24、npm 11。示例适配器随仓库提供，只有通用内核进入技能包。项目目录和适配器由操作者指定，网页不能指定要执行的模块。

```sh
node skill/scripts/capture-interaction.cjs --isolate "$KV" --adapter examples/interaction-isolation/katanaview.cjs
node skill/scripts/capture-interaction.cjs --isolate "$TSP" --adapter examples/interaction-isolation/tsp.cjs
```

- KV d951f4d。递归读取 service 的 workspace 依赖，只复制包清单与 src。在私有目录内用 npm 缓存组装，禁安装脚本，映射 vite-plus/test 到 Vitest 5.1.2。冷缓存可在允许获取依赖的测试机上给第一条命令前置 DP_WARM_NPM_CACHE=1。随后去掉该变量离线复跑。按包清单解析，不能保证与完整 pnpm 锁一致。实际服务、数据、模拟场所、断点、时钟和清理由原测试管理。缺失文件、跳过、空结果、关键测试名变更都需复核。
- TSP da4588d。先在独立检出的 backend 下用 uv run --frozen --with pytest python -V 准备 Python 3.12 环境和缓存。复跑不重新同步依赖。只挂测试 FastAPI、生产读取路由和测试数据的单条告警删除，不启动调度器。复用 test_alerts_query_bounds 的 _client 与 _seed，test_engine_job_store 的 plan 和真实 JobStore。四个进程依次写入、同目录重开两次、空目录反证。另杀持有未提交事务的 SQLite 写进程，新连接检查锁、行数与完整性。SQLite 嵌在进程中，本轮没有独立数据库守护进程。
- 新项目先查现有测试入口和数据所有者。若测试自己负责强杀与重建，保留完整套件并核对关键断言。否则一次性提供 prepare 和 check，按同一生命周期复用。输出仅为 observed，退出成功只表示列出的检查通过。缺少对应端点须留为缺口。临时目录和最小环境变量不能替代操作系统沙箱。

### 验收证据与差距

| 对照项 | 已运行 | 仍未证明 |
| --- | --- | --- |
| Talos 多方询价与定盘 | KV order-trace 6、slippage 13、fill-audit 9。缺失基准、费用、跨币种差异有测试 | #2629 三方有效报价筛选、定盘前未知、公布后追加估值、撤价和过期 |
| 成交与恢复 | KV store-rollback 2、trading-storage 8、trading-process 2。SIM1 强杀重开 trading.sqlite，锁、待核实和冷却恢复，重试同一 cid 零重发，第二进程不可写 | #2445 单腿拒绝与剩余量、#2627 报价到逐腿成交成本、#2043 结算回执。普通订单恢复不能替代 RFQ 回执 |
| 历史告警 | TSP 3 条删最新一条，重复删 404，两次重启保留 r1、r2。KV monitor 23，原测试覆盖停机补发一次再零次 | KV 告警镜像与 TSP 按天、类型筛选和按时间戳删除有差距 |
| 后台任务记录 | TSP running → failed，活动指针清空，同 ID 不重复。KV close-pipeline 16，原用例构造未完成记录后重开，标中断 | 盘后管道仅为相邻能力，测试内重建服务与独立进程强杀分开统计 |
| 研究引擎作业 | TSP 提交三个计划含重复键，保留两条，校验截断、详情、越界、未提交删除回滚和空目录重置 | KV 未找到同义研究作业列表，不能用交易库代替 |

三名探索 Agent 各只收到功能入口与隔离约束。适配器选择、语义映射和断言由主 Agent 核对后编写。后续同项目复用现成装配。换产品仍需审查依赖、测试边界、失败含义与参考产品可用性。没有新增视觉验收或交易授权。

## 只给官网入口的跨产品对照（2026-12-29）

独立 Agent 只收到 [Talos 官网](https://www.talos.com/)、目标产品名和隔离约束。它沿 Solutions 找到 [RFQ Platform](https://www.talos.com/our-solutions/rfq-platform)，选取单次现货多方询价。在读取目标仓库和工单前保留了原始记录 [talos.freeze.json](../../examples/interaction-isolation/talos.freeze.json)。页面的 Coming Soon 标志与客户可用性限制保留在范围说明内，无法从公开材料判断具体账户的可用功能。没有操作 Talos 客户端。

### 复跑与迁移

沿用上节 KV 测试环境。从仓库根目录执行第一条只找候选，第二条自动装配并运行原生套件和一个对照实验。

```sh
EX=examples/interaction-isolation
node skill/scripts/capture-interaction.cjs --map "$EX/talos.json" --isolate "$KV"
node skill/scripts/capture-interaction.cjs --map "$EX/talos.json" --isolate "$KV" --adapter "$EX/katanaview-orders.cjs"
```

[通用规则](../../skill/references/interaction-state-contract.md#cross-product-semantic-mapping)和[匹配代码](../../skill/scripts/interaction/semantic.cjs)不含金融词表。换参考产品时由 Agent 重新研究官网、冻结证据，生成同义词、对象、条件和可观察结果。换目标时先审查自动检索的读写路径和现有测试，必要时扩展目标的观察代码。项目侧只需输出实际事件，不能把输入的期望写进结果。文档检索和语义判断由 Agent 完成。命令本身离线读取已冻结材料，不能凭网址推导业务事实。

### 结果

KV d951f4d，扫描 4982 个支持的源文件，跳过隐藏目录、依赖、生成物及符号链接。10 个文件含冲突上下文。src/execution/client.ts 的 quoteVersion 是 account.quote.watch 的刷新计数，关联面板订阅了该计数。首轮检索还混入光标 Spot、百分比价格轴等，复核后缩窄了检索词。没有发现可以证明 RFQ 的同义实现。

| 证据性质 | 检查 | 本次结果 |
|---|---|---|
| 官网能力 | 同一请求向多个提供方询价、比较、执行、追溯报价与成交 | 4 条均未观察到，第一个缺失事件是现货多方请求。四条共享前置条件 |
| 工程假设 | 只换提供方身份，订单追踪投影应变化 | 反例。对合成意图附加未声明的扩展字段，A/B 换为 X/Y，完整追踪值相同 |
| 阳性对照 | 固定询价输入，仅改模拟成交价格 101 → 102 | 投影变化 |
| 阳性对照 | 同一普通订单的成交和入账 | 1 笔成交、数量 1，入账可见 |

沿用 79 项原生测试，在临时副本的 order-trace.test.ts 内再运行 1 项诊断，沿用原 order、intent、trade 工厂和 traceOrder。诊断通过只表示实验可执行。扩展字段不属于产品契约，不能据此断言系统丢弃了已支持的报价。公开资料未规定必须选择最优价，两个模拟提供方任一被选都可以作为样例。匹配器回归覆盖选 A、选 B、成交错绑、跨请求拼接、重复主体、旧快照、混用不同用例，以及另一领域的双人审批。还需核实客户可用性、真实协议、授权、定盘规则和 UI。原生重启测试覆盖普通订单，RFQ 重启仍缺起始状态。

## 从原测试生成观察适配器（2026-12-29）

新一轮只给独立 Agent [Talos 首页](https://www.talos.com/)、目标项目和隔离约束，排除上轮 RFQ。它选择 [交易后分析](https://www.talos.com/our-solutions/analytics)，在查看目标前[冻结四条能力](../../examples/interaction-isolation/analytics.freeze.json)。此前工单讨论过 TCA，本轮首次在该实验系列从首页盲测这个功能。未接入 Talos 客户端。官网没有规定测试时区、统计公式、接口、重启策略或精确操作顺序。

### 复跑

KV 使用 XartLab/KATANAview 的 ffbe6b9163d6a6d65c30e1f8b065d4b35704dce7，Linux、Node 24。沿用上节的隔离目录和缓存要求。首次预热还需 TypeScript 5.9.3 和 fast-check 4.11.1。完整原生服务套件还从目标 service 的 devDependencies 读取本地邮件测试依赖。冷缓存时仅在获准装依赖的测试机显式设置 DP_WARM_NPM_CACHE=1。

```sh
EX=examples/interaction-isolation
node skill/scripts/capture-interaction.cjs --isolate "$KV" --map "$EX/analytics.json" --adapter "$EX/katanaview.cjs" --observe auto
```

[生成器](../../skill/scripts/interaction/observe.cjs)与[项目装配](../../examples/interaction-isolation/katanaview.cjs)分开。新功能先用不带 from 的语义规则发现候选，在已审查的测试范围内自动选文件、解析断言、生成观察代码、重跑和反向验证。生成代码仅存活在隔离目录。结果中每条轨迹带可复用的 from 选择器与有行号的 actual 字段。对照源码确认口径后，将选择器和约束放进规则，按同一命令再跑。原测试或标题变化时重新审查。新技术栈仍须提供解析器、原生执行器与可信的测试清单。持久化路径由项目确认，不能从测试名推断。

### 实测与手工介入

- 静态扫描 5262 个文件。首轮只用官网词汇，四条均未直接命中。选择范围内的 journal-stats、order-trace、execution-cost 共 37 个测试，原版和自动插入观察点的版本通过相同测试。生成 137 个候选观察点，33 条用例轨迹有标量输出。每文件一次变异，3 次均被原断言拒绝。没有把 137 个位置计作 137 条已验证规则。
- Agent 核对术语后绑定文件摘要、用例、行与字段。规则重跑得到四条 partial 和两条 observed 对照。下表的现象是局部证据。各行不能跨测试拼接为一条已完成的流程。
- [SQLite 恢复](../../examples/interaction-isolation/ledger-recovery.cjs)复用 journal-stats.test.ts 的 build 和 tripsOf。把内存端口替换为 store-rollback.test.ts 使用的 openTradingStore 端口，直接调用真实统计。仅 seed 使用 build。连续 SIGKILL 后两次新进程各自开同一库，11 个成交 ID 相同，5 笔闭合交易、净 6 USDT，日累计 6.4、−4、6，BTC 4 笔、ETH 1 笔保持一致。空库对照无记录。这里测的是持有 SQLite 的台账进程，未验证界面、完整应用、真实场所或另一个数据库守护进程。
- 独立 Agent 还用额外手写的过滤、成本和导入导出实验核对了部分现象。这部分未计入自动生成的覆盖。换项目仍需确认数据权威、交易日界线、品类定义、指标单位和新观察点绑定。对照结果不授予产品或视觉验收。

| 官网能力 | 观察到的局部结果 | 仍缺的同一用例证据 |
| --- | --- | --- |
| 按日按场所、标的、策略复盘 | UTC 日累计与按品种统计各自可算 | 同口径按日联合下钻并与明细对账 |
| 现货、期货、永续、期权 | 永续样本的加权滑点为 25 bp | 四品类同口径，台账品类未见 option |
| 场所延迟和流动性 | 同一场景分出 BINANCE 与 OKX | 按场所归属的真实延迟和流动性指标，报价年龄不能代替 |
| 逐单算法表现 | 委托 A 合并 2 笔，B 为 1 笔，另有 TWAP 父单进度和滑点 | 同一订单追到算法与版本、基准、费用、结果及缺失原因 |

## 从官网入口到完整工作台的买卖报价验证

独立研究 Agent 只得到 [Talos 首页](https://www.talos.com/)作为产品入口，排除了已做过的询价和成交后分析。经 Solutions → Data & Analytics → Market Data Feed → Trading execution 找到[跨场所最优买卖报价监控](https://www.talos.com/our-solutions/data/market-data-feed)。先存[原始主张与边界](../../examples/interaction-isolation/quotes.freeze.json)，后查目标仓库并整理[术语与实验](../../examples/interaction-isolation/quotes.json)。可以复算冻结文件摘要。先后顺序来自研究过程，单凭摘要不能证明时间。官网仅说明跨场所监控和实时数据。选择同一现货、最高有效买价、最低有效卖价和替换后重算是这轮的操作定义。合量、等待全量、选择恢复属于本地控制。没有登录参考产品，无法据此确认画面、同价归属规则或实时延迟指标。

### 复跑与判读

目标为 [KATANAview ffbe6b9](https://github.com/XartLab/KATANAview/tree/ffbe6b9163d6a6d65c30e1f8b065d4b35704dce7)。按[工作台说明](../../examples/interaction-isolation/ui/README.md)准备可信的一次性副本。使用 Node 24、原生端口、本机 Chromium。首次接入仍需装配依赖和确认测试权限。本次只为运行准备了依赖子集和项目固定版本的 KatanaUI，未验证完整锁文件安装。关闭真实来源和外部网络，不提供账户。

```sh
DP_KV_UI=1 node skill/scripts/capture-interaction.cjs \
  --isolate ../KatanaView --map examples/interaction-isolation/quotes.json \
  --adapter examples/interaction-isolation/katanaview.cjs --observe auto > /tmp/quote-run.json
```

- 仅发现时去掉 adapter、observe 和环境变量。只跑模型时去掉环境变量。首轮安装需要本地 npm 缓存，受控环境可先按上节的 DP_WARM_NPM_CACHE 方式预热。完整工作台入口每次重新构建，两个场景隔离，离开后清理。结果中的 `isolation[].ui` 包含两组输入、读数、故障和进程证据。单独运行 runner 可留本地诊断。
- 扫描 5,262 个文件。词法索引保留多个订阅源。原生 aggregate-book.test.ts 的 4 个用例原版与插桩版均通过，14 个候选位置、2 条含标量的轨迹，原始断言拒绝变异。原生卖价断言只看非空，增量序列未同时给出两侧。额外[对照实验](../../examples/interaction-isolation/quote-contrast.ts)在临时副本复用 wireFeed 和原生订阅，单独计数。
- 订阅堆栈与静态文件摘要交叉定位 [aggregate-book.ts 的深度入口](https://github.com/XartLab/KATANAview/blob/ffbe6b9163d6a6d65c30e1f8b065d4b35704dce7/src/panels/kit/market/aggregate-book.ts#L118)。11 组模型样本用 AAA/QQQ，交换初始订阅和到达顺序，分别干预每路价格及无关数量。独立阻断一次上游回调、延迟一次下游 BookStream 更新，两个实验都检出旧值 101/104，正确值为 102/105，后续恢复。断线后仅增量不得恢复报价。
- 完整工作台另用 BTC/USDT 现货标识和纯合成数据。每步从测试上游读取独立输入，校验摘要，按当前选择复算价格和同价数量，再读实际 DOM。两种标的独立判定。关闭 Chromium 和 standalone 服务后，用原 profile 和原 SQLite 文件重开，第二次跳过工作区装配。两个模拟上游及预览服务保持运行。服务退出后检查同一文件 ID 和完整性。账户、委托、成交为空，此处没有交易恢复证据。
- 原生 `mapping.rows[].status` 四条仍为 unobserved。完整事件要求逐价来源场所，不能用恰好匹配的合成价格推回每档归属。三个主张的数值关系分别见 `binding.status` 和 `binding.uiStatus`。不兼容单位是布尔对照，已在原生函数检查，自动数值绑定返回 unsupported，UI 未提供一对错币种数据。读数符合本次解释，不能据此关闭整个产品工单。

| 操作 | 可见结果 | 能排除的误判 |
| --- | --- | --- |
| 单场 → 加入第二场 → 只替换第二场 | 101/106 → 101/104 → 102/105 | 永远用主场，或两边都取末场 |
| 停服时改副场，重启后暂扣主场快照 | 两路分别等待、实时，订单簿表格为 0，放行后 101/103 | 缓存旧价或静默退到单场 |
| 两个场所各改一侧再回滚 | 只改主场买价得到 100/103，回滚 101/103。主场卖价、副场买价和卖价也逐一触发 | 只响应一个场所或一侧 |
| 同价买盘再撤掉副场该档 | 价格仍为 101，数量 3 → 10 → 3 | 只测价格，漏掉同价合量 |
| 取消选择后只恢复、再撤回自动定位的存档字段 | 卖一 106 → 104 → 106 | 选中标志仅残留于内存 |
| SIM 对照 | 无可聚合场所，双边 17/17 行 → 买盘 34/0 → 重启仍为买盘 → 恢复双边 | 默认夹具被当成真实可比较场所 |

[双场用例](../../examples/interaction-isolation/ui/bbo-dual.cjs)记录 20 步，17 组可见价量。对工作区的勾选、重启、取消勾选做双向差分，唯一候选为 katana.console.workspace.v1 下该面板的 extraVenues。单独改它再重载，结果见上表。路径按实际面板定位，不复用某次的数组下标。[SIM 对照](../../examples/interaction-isolation/ui/bbo-ui.cjs)另有 6 步。页面记录到本机 /watch/cn/rules 的 404，A 股源已关闭。保留该异常，其它 HTTP 错误和页面异常会中止该用例。

### 换参考项目

A. 研究 Agent 先冻结出处和限定语，再由现有命令找实现、测试与数据来源。目标产品未变时可复用可信测试清单、服务生命周期、启动助手、合成源、存储差分和浏览器重启。改变参考站点不需要在内核添加品牌分支。断言采集、独立扰动、故障重放、字段去歧义均有独立的库存汇总回归。

B. 新的输入协议、控件和故障边界需要审核项目适配器。本轮 Agent 编写了场景操作、数据端口与可比较单位，运行器自动选套件、采集、匹配和验证。尚不能仅凭网址安全执行陌生项目。缺失归属、计价转换、跨账号权限、延迟容忍和未公开的参考行为要保留给产品负责人裁定。正式验收沿用原有交互验证流程。

## 由现有测试提取输入和页面路径（#483，#563）

### 仅给研究 Agent 官网入口

这次从 [Talos 首页](https://www.talos.com/) 沿交易平台查到[买方产品页](https://www.talos.com/pages/buyside)。先固定[原文与范围](../../examples/interaction-isolation/passive.freeze.json)，再搜索目标代码。Post-Only 约束是不得主动吃掉对手流动性，发生的成交只能是 maker。没有规定遇到可成交价格时要撤单、拒单还是重定价。公开文档没有提供可回放的 Talos 登录界面。

[复跑命令](../../examples/interaction-isolation/ui/README.md#discover-the-journey-from-existing-tests)仍走 capture-interaction。研究 Agent 生成的[概念与观察目标](../../examples/interaction-isolation/passive.json)没有文件、字段路径、目标测试或点击步骤。测试和界面来自已审核的 KatanaView 项目环境。本次目标版本为 [ffbe6b9](https://github.com/XartLab/KATANAview/tree/ffbe6b9163d6a6d65c30e1f8b065d4b35704dce7)。使用已有前端依赖环境和锁定的组件库，重新构建 E2E 应用。未连真实账户。

| 层次 | 实测与边界 |
| --- | --- |
| 选择 | 在 96 份端到端测试文件里获得一条支持的导航前缀。枚举字面值命中[原单测](https://github.com/XartLab/KATANAview/blob/ffbe6b9163d6a6d65c30e1f8b065d4b35704dce7/src/panels/kit/order/order-ticket-model.test.ts#L34-L44)。从 describe 标题取得面板名，命中[数量单位测试的第 18–20 行](https://github.com/XartLab/KATANAview/blob/ffbe6b9163d6a6d65c30e1f8b065d4b35704dce7/e2e/journeys/order-qty-unit.spec.ts#L17-L25)。只执行已批准的导航助手。控件切换由程序在运行时发现。 |
| 模型反向验证 | 原套件 13 项通过，12 条可观测轨迹。复制后只改第 38 行 draft.tif，取同用例第 37 行的 IOC。ticketRequest.tif 从 post_only 变成 IOC，第 38 行原断言失败，恢复后重新通过。另有独立的观察器故障测试。 |
| 真实工作台 | 在本机假场所的只读账户下，唯一同时列出两项的控件显示 GTC → 只做 Maker（post-only）→ IOC → 只做 Maker（post-only）。这证明可逆选项，模型输出在另一实验里观察，缺少同一次点击抵达场所的事件。 |
| 重启 | 关闭浏览器和服务，保留用户目录和同一 SQLite 文件，重启服务和浏览器，不重新初始化工作区。两次停服后完整性均为 ok。账户记录仍在，面板存在，没有可操作账户，有效期控件不可读。重试首次连接助手未恢复。开发服务[使用内存保险箱](https://github.com/XartLab/KATANAview/blob/ffbe6b9163d6a6d65c30e1f8b065d4b35704dce7/packages/service/src/dev/run.ts#L296-L310)，[原生测试](https://github.com/XartLab/KATANAview/blob/ffbe6b9163d6a6d65c30e1f8b065d4b35704dce7/packages/service/src/exchanges/okx/account/manager.test.ts#L224-L235)有同一连接重新配置的服务层分支。不能据此判定草稿丢失或恢复。 |
| 业务结果 | 两条 Talos 规则均未观测到。假场所交易写入、拦截的交易请求、订单和成交均为零。[模拟器](https://github.com/XartLab/KATANAview/blob/ffbe6b9163d6a6d65c30e1f8b065d4b35704dce7/packages/service/src/dev/fake-okx-account.ts#L570-L612)用最新价近似可成交性，且补录成交的角色默认 T。需要独立盘口、同一订单的真实模拟回报和重启后去重对账才能验收。 |

### 换参考方和业务域

另做一次迁移对照，替换为 [Coinbase 官方规则](https://help.coinbase.com/en-ca/coinbase/trading-and-funding/advanced-trade/order-types)和[独立映射](../../examples/interaction-isolation/passive-transfer.json)。同一目标自动选出同一套件、操作前缀与控件，重复得到一样的可逆读数和冷启动断点。Coinbase 明确要求任一部分能立即执行时拒绝整笔订单，本次未观测到该结果。不得把这条规则带入 Talos。该对照复用了已选概念，未再做一次盲选。

另用物流配送、重量与温度的独立回归验证导入别名、语义值命中、数值干预、歧义和源漂移。当前自动 UI 路径只覆盖已批准测试环境里的直线助手调用、同名面板和可逆枚举控件。缺少恢复助手、依赖复杂分支或需产生业务写入时保留断点。更换目标项目仍须审核测试范围、隔离环境及可执行动作。

## 同一委托的隔离核验（#483，#563，KATANAview #843）

沿用上次冻结的两条 Talos 主张和 Coinbase 对照。新一轮专门修复前一节记录的断点，没有重新盲选功能。两份映射把笼统事件细化为同一委托的派发与结果，冻结的原文、出处和摘要保持不变。业务判断记录在 `probes[].local`，原生模型测试的 `status` 单列。运行方法见[隔离说明](../../examples/interaction-isolation/ui/README.md)。

### 已有实现和新代码各做什么

- 复用已选单测的枚举干预、原 UI 入口、完整应用构建和独立服务。对项目测试查找同名面板、成对填写字段和数值调用，发现 J07 的限价助手及 2 张对应 0.02 BTC 的样本。只解析语法，不执行其下单与确认流程。静态导航可处理导入别名、嵌套步骤和已知布尔条件。动态条件、遮蔽、同形控件或多条候选路径会停止。
- 参考项目不能指定可执行动作。默认自动模式保留只读屏障。显式模拟模式由目标项目限定本机假场所、一次性目录、账户、品种、合约单位和每一笔可发请求。UI 下单经过原网关。第二个练习账户仅用于核对空视图。
- 对照 [开发夹具改动](https://github.com/XartLab/KATANAview/pull/3494)。原版以最新价判定限价单能否成交。买一 59990、卖一 60010，最新价单独移到 60015 或 59985 时，买单 60010 和卖单 59990 各有一次触价仍挂单。新夹具显式启用分品种对手价。检查器独立使用下单前的公开盘口、可用数量与后到的对手方。既不传入角色，也不把只挂单标志当作成交证据。
- 通过浏览器请求号、业务请求号、本机订单号、客户端订单号、场所订单号、成交号串联证据。对照私有 REST、应用订阅、两次停服后的同一 SQLite 文件和重开的工作台。账户表对照状态、买卖方向、数量和价格。每条成交的订单号、成交号、数量、角色和品种从独立交易日志的原生下载读回。连接设置助手只在记录未授权冷状态后重配原模拟身份。

### 读数和边界

对买卖两侧分别覆盖不穿价、部分可立即成交和全部可立即成交。每轮 12 笔委托，6 笔可立即成交的只挂单撤销，2 笔先挂入再接受后到的模拟流动性，4 笔普通限价对照主动成交。相同撤单支持本机样本未吃单，但与 Coinbase 的整笔拒绝要求相冲突。没有用两类结果互相替代。上游成交可按唯一成交号重推，重连后还要实际观察重新登录、订单订阅和服务侧 REST 对账。证据副本中的账户、成交号、角色、数量、重复记录、重发及进程复用须各自被识别。

受测基线为 KATANAview `ffbe6b91` 加 [开发假账户与单测](https://github.com/XartLab/KATANAview/commit/8f75b004580a5091816a7744a0151968e23f0ba9)。SQLite 是嵌入式数据库，实测为进程退出、冷开原文件及完整性检查。未验证独立数据库服务、真实场所、真实授权续期、多档撮合或无人监管的实盘写入。有效期草稿与已提交台账分别报告。更换目标应用时仍需审查模拟环境、数据单位及允许的动作。更换相同能力范围内的参考项目只换主张与对照数据。

## 未找到受测路径时怎样交付证据

独立研究者只收到 [Talos 官网](https://www.talos.com/)。在两个仓库的既有工单中按主题去重，先冻结[白标经纪页面](https://www.talos.com/our-solutions/white-label)和[经纪商说明](https://www.talos.com/clients/broker-dealers)支持的三条主张，再看目标。未发现同题记录，无法排除未公开研究。参考侧只有产品文档，未登录 Talos。研究者将主张投影为[冻结文本](../../examples/interaction-isolation/white-label.freeze.json)和[声明式观察序列](../../examples/interaction-isolation/white-label.json)。动作预期和搜索词是研究者对文档的解释。没有传入目标路径、测试名、选择器或额外执行代码。

| 规则 | 有区分力的对照 | 还缺什么 |
|---|---|---|
| 客户与品种分开设置对冲规则 | 分别只换客户、只换品种 | 同一请求里可关联客户、品种和实际命中规则 |
| 可加入或移除流动性提供商 | 同一流程移除 P，保留 Q，再发另一笔请求 | 能看到路由配置生效以及后续请求去向。加入不保证获选 |
| 在无风险主事人模式下先对冲、再记客户成交 | 延迟完成，只给受理，穿插另一笔完成 | 同笔交易的完成和客户账本提交顺序。官网未承诺完成后立即入账 |

在 [KATANAview c603a908](https://github.com/XartLab/KATANAview/tree/c603a90881736b3aaca254664757898f37cbdcbf) 的隔离源码工作区复跑。初次快照（ffbe6b91 加模拟账户补丁）扫到 5,263 个文件和 96 份端到端测试。更新到合并后的代码再扫，5,280 个文件、6 份候选模型测试、99 份端到端测试、0 条可执行路径。权威来源扫描跳过 29 条长行。有界检索不能证明全仓没有该能力。使用下列已有入口，保留标准输出和退出码。

```sh
cases=examples/interaction-isolation
DP_KV_UI=auto node skill/scripts/capture-interaction.cjs --isolate "$KV_ROOT" \
  --map "$cases/white-label.json" --adapter "$cases/katanaview.cjs" --observe auto
```

- 此快照预期退出 1。原实现只抛出错误文字。现在读取现有 CLI 错误的 `error.details`，检查 `status=unsupported`、`counts.paths=0`、`mapping.traces=0`、`isolation=[]`，逐条检查 `unmeasured`、`next`、空见证与空反例。显式模拟模式也在装配和写入前停止。其他运行错误仍抛出。
- 单独去掉 `DP_KV_UI` 执行原生观察。既有 `packages/ledger/src/order-trace.test.ts` 六项成功并产出六条轨迹，三条规则均为 `unobserved`。持仓模式中的 hedge、委托号中的 client 和普通成交事件不能充当经纪客户对冲。不得把原生观察的成功退出作为业务验收。
- 补充的只读工作台检查使用现有 `runKatanaUI`、模拟身份和新建面板菜单，重启后重新采集。恢复了菜单或普通订单，仍然没有客户对冲记录可供重启核对。该检查独立于阻断的自动发现，不填充其空轨迹。

下一步先确认目标是否承接该业务。若承接，复用既有模拟场所、唯一执行入口、UI 测试及台账。需要产品提供可观察的客户主体、对冲关联与记账事实。沿用原来的主张，分别在受理后、对冲完成后及记账后重启，读取同一存储并重推回报，检查无提前记账、串单、重复路由或重复记账。重启、幂等和失败场景是本地验收要求。逐次留存原始轨迹，不能用另一场景的结果补缺。

### 正常退出的写盘时机

在 [CI 失败样本](https://github.com/XartLab/design-pipeline/actions/runs/52460307276/job/162287332706) 中，折叠控件的冷读返回 storage-drift。失败轮缺少启动前和挂载后的匹配明细，无法断言底层原因。用本机 Chromium 做三组配对，同一离线选择框写入后只检查临时目录里合成键首次可见的时间。默认设置分别约 5048、5011、5031 毫秒。用 [Chromium 的提前写盘选项](https://chromium.googlesource.com/chromium/src/+/refs/heads/main/content/public/common/content_switches.cc) 约为 1047、1066、1050 毫秒。六次新进程均读回值。这里测到的是日志可见性，不能据此证明断电耐久性。

仅离线临时重启配置请求该选项。保留六秒观察窗口、冷读失败、移除键的独立对照和退出清理。不得把采集值重填到新浏览器或在失败后自动重试。测试失败时附上启动前、挂载后和控件状态，仅含布尔值及分类。独立工作台、交易服务和 SQLite 不受此配置影响。

[第二轮 CI](https://github.com/XartLab/design-pipeline/actions/runs/52462301285/job/162293937342) 在另一个冷启动偏好用例观察到相同漂移。在本地同时运行两个独立进程，四组共八次，有两次在首次浏览器退出时合成键仍未出现在临时日志，第二个进程也未读到。另六次在进程启动后约 1.78 至 2.33 秒日志中可见。前后进程均使用同一临时配置，组间配置独立。第一次冷读仍是判据，日志大小不参与验收。没有证据确定 Chromium 内部原因。

单独运行采集套件，第一次 54 项通过，第二次折叠偏好仍然丢失。已撤回错峰调度，保留两类冷启动失败的脱敏诊断。[Web Storage 的文件网址行为](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage)没有持久化保证。对同一合成选择框做 30 组配对探测，每组用两个一次性配置，关闭进程后再打开。直接打开文件有 29 次恢复。用拦截响应的 HTTPS 来源有 30 次恢复。这组结果不能确定 Chromium 内部故障，也不保证今后没有漂移。

开启重启采样时，读取一次本地 HTML，发现、复演、冷读和去键对照均在断网下拦截主文档，回报 `restartFixtureUrl`。不监听端口，不接受远程输入。不提供其他资源。依赖网址的行为仍需在受测项目原始来源验证。普通文件采集和产品测试不变。

## 2026-12-29 · 从多方询价缺口到回放验收

[本轮脱敏实验记录](spot-rfq-run.json)仅含合成数据、输入指纹与测量值。它用于复核，不可导回当作一次新观察。已指定 Talos RFQ，未指定测试位置。先让独立研究者从 [Talos 官网](https://www.talos.com/) 查 [产品页](https://www.talos.com/our-solutions/rfq-platform) 和 [现货大宗询价示例](https://www.talos.com/insights/why-rfq-is-essential-in-institutional-crypto-markets)。再复用既有 [四条冻结规则](../../examples/interaction-isolation/talos.json)。没有登录或复现真实客户产品。公开页面带可用范围限制。

用 KATANAview 8c17f1e 运行原隔离入口。扫描 5,291 份源文件，在 99 份端到端规格中未选中可回放路径。请求、报价比较、执行和审计均从同一个缺失的多方请求开始。Agent 按这项缺口在目标工程的开发目录补上模拟应答、回放网关、SQLite 记录、UI 和原生浏览器测试。通用观察器只认识受审目录、来源摘要、轨迹、控件观察和恢复证据。没有为 Talos 写执行适配器。

| 公开场景 | 目标观察 |
| --- | --- |
| 邀请选定做市商，对指定数量回双向价 | 买入 2 BTC 邀 A/B/C，C 只能报 1。卖出 2 ETH 只邀 A/B。逐份核对交付记录和不同版本报价。 |
| 比价和执行 | 按应答逆序展示，BTC 重报后选 B 的卖价 100003，ETH 选 A 的买价 2998。过期版本、跨请求、数量不足、锁定和重复确认均有检查。 |
| 成交、审计与交接 | 委托备注保留报价编号，成交与原始回执、交接、浏览器历史对照。结算停在待处理。买、卖各 12 项回执错配均被拒，独立进程另将两笔报价分别串入另一笔回执，均命中身份断言。 |
| 本地恢复约束 | 新浏览器和新服务打开原 SQLite，冷读两次完整性通过、摘要相同，派发 2 → 2。另在选中、确认待发、已派发未收回执、收到回执未记账、已记账分别强杀，派发 0/0/1/1/1 均未增加。无回执保留待核实，有回执显式核实后只记一次。 |

四条 documented 规则均有见证。三个对照项 identity、price、booking 没有对应轨迹，不计为通过。只能选最优、二次确认、模拟量价和故障恢复策略属于目标的演练约定。没有实测外部 LP、公开市场可见性、客户资格、费用、授信、跨账户隔离、衍生品或真实结算。两端的视觉一致性和是否进入正式产品仍需人工判定。

### 复现与迁移

在已安装依赖的受信目标上按 KATANAview 的 docs/contributing/testing.md 准备 Chromium。保持首次输出在目标树外。首次扫描与后续修改须在同一工作目录，不能换成另一个克隆。以下从 design-pipeline 根目录运行，同一受信适配器服务不同业务。

```sh
export DP_KV_UI=simulate
observe() {
  node skill/scripts/capture-interaction.cjs --isolate "$1" \
    --adapter examples/interaction-isolation/katanaview.cjs \
    --map examples/interaction-isolation/talos.json --observe auto --complete "$2"
}
unset DP_TRUSTED_TEST_SHA256
observe "$TARGET_CHECKOUT" start >"$RUN_DIR/before.json"
# 首次预期退出 1。核对 EXPLORATION_BLOCKED 与 implement 后，由 Agent 开发并审阅目标代码和依赖。
export DP_TRUSTED_TEST_SHA256=6431b2c58016a84e316165d19163737ef39dd6c44f90e575a88854834d72b0be
observe "$TARGET_CHECKOUT" "$RUN_DIR/before.json" >"$RUN_DIR/after.json"
```

同一目标换参考产品时先冻结新的来源与条件，沿用观察入口和项目隔离配置。只有测试代码确实受信时才允许摘要。换业务测试需重新审阅，不能直接沿用上面的摘要。图书预约样例覆盖同一条命令的失败、开发、复测以及换来源、借用别的 UI 结果和伪恢复等拒绝条件。该样例只测协议，独立的浏览器和数据库重启实测来自 KatanaView。换目标技术栈时仍需该项目提供受信运行入口及权威读回方式。

### 从组件库到真实操作

组件复用和业务结果分别取证。首次扫描的 completion.reuse.inspect 指向已有代码。先核对包的公开声明、业务调用和测试，在目标原有 component-capabilities.json 按相对路径声明已确认的组件。再次捕获自动调用已有的 resolve、bind 和 decide，输出候选路径、依赖和 requiredChecks。仅有文件名、清单或 import 不表示界面已挂载。缺声明时先用 component locate 查调用方。切换产品时不需要为每种业务新建解析器。

本次 KatanaView 的 React 清单包含 106 个候选文件。14 个按路径声明的组件覆盖 15 种能力。真实询价入口复用 WorkspaceCanvas、工作区控制器和扩展槽，输入采用项目票据控件，ListTable 展示报价与审计，DataTable 展示历史。现有组件工作台可以单独挂载同一个面板。浏览器验收逐列比较可见的做市商、买卖价、数量和版本，逐笔核对交易方向、价格、数量、编号和待结算提示。组件解析建议的检查项没有全部执行，不能算全组件无障碍认证。

借鉴 [Antithesis 已有工作负载](https://github.com/antithesishq/antithesis-plugin/blob/b151cf06f36c3cea3de29b0c778f754d9e51f788/plugins/antithesis/skills/antithesis/references/workload/existing.md)、[状态检查](https://github.com/antithesishq/antithesis-plugin/blob/b151cf06f36c3cea3de29b0c778f754d9e51f788/plugins/antithesis/skills/antithesis/references/properties/checks.md)和[修复复验](https://github.com/antithesishq/antithesis-plugin/blob/b151cf06f36c3cea3de29b0c778f754d9e51f788/plugins/antithesis/skills/antithesis/references/issues/verify.md)，用项目已有 fast-check 在同一个写队列交错两次确认、跨请求操作、读取和撤销或重报或锁定或过期。种子 20261229，96 批、480 次批内操作，每批重开库后重试。五个中断位置通过服务接口验证，浏览器另做整笔重启恢复。删除必需事件只验证轨迹匹配器，两笔回执各自的错误值才检验业务断言。本次未使用托管仿真，未覆盖网络分区或多写者。

## 2026-12-29 · 将同一个观察入口用于组合历史盈亏

先查阅 [Talos 组合与风险管理](https://www.talos.com/our-solutions/portfolio-and-risk-management) 和 [Firinne Capital 的多策略基金案例](https://www.talos.com/insights/firinne-capital-scales-fund-operations-and-risk-oversight-with-the-talos-pms)，再固定[资料与边界](../../examples/interaction-isolation/talos-pms.freeze.json)及[事件规则](../../examples/interaction-isolation/talos-pms.json)。公开描述支持在交互时间序列中读取历史盈亏、切换区间、按组合与策略汇总及逐笔复核。资料没有给出控件排列、日界、具体成本法或历史汇率算法。

复用上节的隔离适配器和入口，把 `--map` 的值换成 `examples/interaction-isolation/talos-pms.json`。在目标新工作目录中另存首次失败，后续保持同一目录和同一对规则文件。新业务需要重新审查项目内的原生验收入口及依赖，不能沿用询价测试的许可摘要。

在 KATANAview `ac216030` 上，首次扫描覆盖 5,310 份源文件，未跳过或截断。100 份端到端规格里，三个候选输入只形成一条可达路径。估值术语 `mark` 命中了下单面板的止盈触发价。该字段不属于已审查的订单有效期控件。隔离适配器在准备测试环境之前停下，返回 `EXPLORATION_BLOCKED` 和 `implement`。本次基线没有执行交易，七条公开规则和一条本地对账检查全部未测。这个结果只能说明既有演练路径不能回答问题。

组件清单提供 105 个候选，首次没有已声明能力。可先核查 `EquityCurve` 是否能定位历史点、`Select` 是否能切换范围和策略，再检查 `DataTable` 或 `ListTable` 对应的逐笔记录。要在实际工作区操作这些组件并核对真实读数。文件名、候选排序和声明均不计为行为证据。

| 核查范围 | 独立复核所需输入 |
| --- | --- |
| 历史点、报告区间、组合及策略、逐笔净额 | 从原始平仓记录按稳定身份和实际截止时间复算，排除后续成交。同一轨迹内核对时点、金额及单位。 |
| 本地对账约束 | 归属互斥且无未分摊项，逐笔、所有策略及组合合计一致。此项单独记录。 |
| 法币与 BTC 换算、跨品类持仓、定价输入 | 分别取得同一时点的可追溯汇率、现货与衍生品持仓及价格源。仅切换币种标签或合计平仓记录不足以证明这三项。 |

即使前四项都得到历史记录支持，只要另三项仍缺证据，完整验收仍须保留未解决任务及非零退出状态。视觉质量和产品准入另行评估。
