# 让检查对 agent 好用，并且不做复杂

给在本仓库和使用本仓库的 agent 与维护者。一条一句，写数值和做法。

## 不做复杂的办法

- 34 个审计码里 19 个是可选的，没有声明就报 `not-declared`，不量、不花时间；其余 15 个是原有的默认检查。项目不声明，就不为这些复杂度付费。
- 新检查必须同时满足：一个问题类一个检查；声明式；没有默认值（探针不给的数一律 undecided）；有一个故意改坏就变红的测试。有一条做不到，就不写代码，写成 skill 文字。
- 能用现成件就不写（见下面的工具地图）。自己写的只限现成件没有的部分。
- 第一天的最小起步只用 7 项，其余等出问题再加：
  1. `audit.scale-adherence`：声明间距、字号、圆角、时长的阶梯。
  2. `audit.state-room`：声明有多个状态的控件（页签、开关、按钮）。
  3. `audit.metamorphic` 的 `text-fits`：声明最长的几条文字。
  4. `audit.target-size` 与 `audit.text-contrast`（默认就跑）。
  5. axe-core（可访问性）。
  6. web-vitals（INP 超过 200ms、CLS 超过 0.1 报）。
  7. 一个截图基线（Playwright `toHaveScreenshot`，或本仓库的 pixelgate）。

## 对 agent 好用的写法

1. 规则在生成之后跑，不塞进提示词。上下文有限，规则多了会漏；检查红了再改，比事先背规则可靠。
2. 失败信息三件：expected、actual、fix，指到具体元素。看到“期望 12px，实际 13px”就能改对。
3. 给数，不给形容词。“圆角 = 外圆角 − 间距，下限 4px”能执行，“要有品味”不能。
4. 一次改一小处，改完马上能验。快检查一分钟内跑完，跑不完就是 bug。
5. 自述不算数。执行者交回的 PASS 不是审查，也不是验收；验收要另一个会话亲手驱动并给证据。
6. 算不出的用对比，不用打分：并排给两版，问哪版更接近参考，再写一句判据。
7. 没声明就报 `not-declared`，不要静默通过，更不要报通过。
8. 没有出处的数写 undecided，不替人编默认值。

## 验收分三列报

- 性质：纯函数的性质测试与变异体（改坏必须变红）。
- 实测：浏览器里量出来的检查结果（Component Conformance）。
- 视觉：材质、节奏、品味，没有负责人验收就写“未验”，门禁结果不代表视觉通过。

## 工具地图（2026-12-06 调研，版本以官方为准）

| 要做的事 | 用什么 | 备注 |
| --- | --- | --- |
| 可访问性 | axe-core 4.12 | MPL-2.0，需写进 NOTICE |
| CLS、INP、LCP | web-vitals 6.x | Apache-2.0，页内注入 |
| 整页体检 | Lighthouse 13.x | 走 CLI 或 CI，要 Node 22.19+ |
| 截图回归 | Playwright `toHaveScreenshot`；pixelgate | Chromatic、Percy 是 SaaS，不用 |
| 样式规则、token | Stylelint 17；Style Dictionary 5 | 用 Stylelint 限制裸色值 |
| 颜色换算与色差 | culori 4；colorjs.io 0.7 | 对比度先用 WCAG 2 |
| 比例阶梯 | 自己写（scale-model） | Utopia 协议未核实，不抄代码 |
| 性质测试 | fast-check | 只放根目录维护工作区，不随包发布 |
| 布局约束求解 | 只借思路 | kiwi.js 上游已归档；Draco 要 Python 与 Clingo |
| 响应式布局缺陷 | ReDeCheck 的思路（Walsh 等，ISSTA 2017） | 已用于 `audit.metamorphic`；跨视口关系未做 |

不引：APCA（apca-w3 的协议限制商用，需另签协议；先用 WCAG 2）。未核实：Utopia 与 draco2 的协议、Percy CLI 的版本。

## 留给人的

材质、节奏、品味，以及比例选哪一套。做法见上面第 6 条；这部分写进 skill 文字，不做成门禁。

## 相关

- 判定矩阵：[research/problem-matrix.md](research/problem-matrix.md)
- 规则与函数定义：`skill/references/math-first-rules.md`
- 总票：#417
