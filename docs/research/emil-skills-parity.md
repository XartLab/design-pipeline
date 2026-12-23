# 从 Emil 的公开示例到一次前端修改

用户说“选完价格，旁边的按钮跑了”，先找到改变数字的那一行。对照组件的公开输入、回调和一个调用方，决定动哪一层。接着测那个按钮。用户无须记住技能名、另填表格或先做整页评审。

## 依据和边界

2026-12-14 核对了 [Emil 的公开仓库](https://github.com/emilkowalski/skills/tree/8660acef2380863cd8a6f40febd208e4f396d0d2/skills)、[公开演示](https://aiforui.dev/skills)和 [AI for UI 的课程页](https://aiforui.dev/)。课程页介绍了 46 个技能，页面上可以逐个核对 32 个名字。其中 9 个也在公开仓库的 22 个技能里，两个来源合计能识别 45 个不同的名字。课程目录的完整组成未知。

| 来源标记 | 来源 | 项目如何使用 |
| --- | --- | --- |
| `public` | 22 个有公开原件的主题 | 保留原始文件和许可证，直接读[原件](../../skill/references/emil-skills.md)中匹配的章节。项目判断和验证各自独立，按需读取。 |
| `inferred` | 23 个只在课程页看到名字的主题 | 按公开题名、说明、教程和项目经验自行设计处理方式。例如从 `component-design` 推导“调用方能做的改动留在调用方”。没有读取付费正文。 |
| `local` | 项目从重复出现的细节独立推导 | 把输入法、异步顺序、相邻点击区域等问题各自缩到一个能复现的状态。它们不计入 Emil 的技能数。 |

[Agents with Taste](https://emilkowal.ski/ui/agents-with-taste) 给出的启发是把感受说清楚，找出产生这种感受的原因，再把原因变成一个有条件的决定。[公开教程示例](../../skill/references/emil-tutorials.md)保留了从观察到判断的过程。下面是我们的应用方式。

## 从一个问题找到原文

[设计工程的对比](https://xartlab.github.io/design-pipeline/#skills/emil-design-eng)复用了 [Emil 官方示例](https://aiforui.dev/skills/emil-design-eng)讨论的问题。同一组工具里，初次停留可以过滤路过的指针，下一次停留意味着用户已经在寻找功能。我们的补充是明确这组控件的边界，并给键盘单独的触发方式。

用户只需要说出问题。下面列出主技能在这个例子里可以分开读取的内容，方便维护者核对。Light 可以直接从[同一份索引](../../skill/references/frontend-practice.md#emil-design-eng)打开打包的原文和补充。

```bash
designer-pipeline route --commands --query "工具栏上的提示有点慢，能改一下吗？" --json
```

| 什么时候读 | 返回字段 | 这个例子对应的内容 |
| --- | --- | --- |
| 决定改什么 | `practice.action` | [提示何时跳过延迟](../../skill/vendor/emil-skills/upstream/skills/emil-design-eng/UPSTREAM-SKILL.md#tooltips-skip-delay-on-subsequent-hovers) |
| 需要项目判断 | `practice.supplement` | [同组边界、取消和键盘焦点](../../skill/references/design-engineering.md#toolbar-intent) |
| 验证改动 | `practice.check` | [快速划过、停留、离开与重新进入](../../skill/references/frontend-checks.md#toolbar-intent) |

`designer-pipeline skill --reference emil/emil-design-eng --section tooltips-skip-delay-on-subsequent-hovers` 只返回对应原文章节。无法确定章节时，`--list` 列出标题供选择。只有明确要求完整评审或规格时，才需要[完整流程](../../skill/references/frontend-procedures.md#craft)。

## 前端功能与验证边界

在[前端能力页](https://xartlab.github.io/design-pipeline/#frontend/market)可以操作同一组数据，比较新增组件、复用原有接口和处理异常状态时的差别。示例在浏览器本地运行，不发送真实请求。

| 用户看到什么 | 先改哪里 | 旁边最容易坏的状态 |
| --- | --- | --- |
| “输入法选字就把消息发了” | [输入确认](../../skill/references/frontend-practice.md#ime-commit)让组合输入先结束，提交快捷键尊重输入法状态。 | 选词不发送，下一次主动回车只发送一次。 |
| “网慢时连按两次下单” | [提交去重](../../skill/references/frontend-practice.md#submit-once)在提交入口保护进行中的操作，覆盖按钮和回车。 | 延迟响应后拒绝请求，草稿还在，用户可以明确重试。这里只检查前端发出的请求。 |
| “搜索越快，列表越容易倒退” | [只接受当前结果](../../skill/references/frontend-practice.md#latest-result)让结果、错误和加载状态都属于当前查询。 | 先发 A 再发 B，让 B 先返回。A 最后失败也不能盖掉 B。 |
| “删完条目，键盘不知去哪儿了” | [焦点返回](../../skill/references/frontend-practice.md#focus-return)优先沿用弹窗组件的焦点管理。若触发器已删除，选择下一个逻辑位置。 | 对比取消和删除，检查当前焦点与下一次 Tab。 |
| “给现有组件加个功能” | [组件边界](../../skill/references/frontend-practice.md#component-design)先看事件、属性和插槽。相同职责缺一个状态就扩展，独立职责再组合。 | 旧调用方的默认行为和新场景都能用。 |
| “价格和网格看着一样抢眼” | [第一眼看哪里](../../skill/references/frontend-practice.md#first-read)保留主刻度，只减弱与实时曲线争抢注意力的次网格。 | 用同一组高密度数据判断曲线能否先被看见，估读价格是否仍然方便。这一项需要视觉判断。 |

## 盘口小实验

用 [KatanaUI OrderBook](https://github.com/XartLab/KatanaUI/blob/8189fece498846f7d247dc595f2f7a32158981a1/packages/react/src/blocks/order-book/order-book.tsx) 的公开回调 `onPriceSelect` 在测试调用方显示选中价格，旁边放一个编辑按钮。复用原组件、订单簿样式和主题变量，未改 KatanaUI。位移来自测试调用方的行内排布。

1. 点买价 `99.99`，记录按钮的 `getBoundingClientRect()`，取距左边缘 2 个 CSS 像素、垂直居中的点。
2. 聚焦卖价，按 Enter 选 `100.00`。比较按钮的水平位置，用 `elementFromPoint` 检查原坐标。
3. 在调用方给价格预留样本范围内需要的宽度并右对齐，重复相同输入。实际产品按格式化后的符号、位数和单位决定宽度。

| Chrome 视口及主题 | 仅用等宽数字 | 调用方再预留宽度 |
| --- | --- | --- |
| 390 px · Console | 右移 8.625 px，原点落空 | 0 px，原点命中 |
| 1280 px · Paper | 右移 8.625 px，原点落空 | 0 px，原点命中 |

等宽数字能稳定每一位的宽度，增加整数位仍需要空间。这里的数字只描述这组测试数据和字体。价格列的小数点是否对齐、成交后应该突出什么，分别看[数字比较](../../skill/references/frontend-practice.md#decimal-alignment)和[视觉判断](../../skill/references/emil-tutorials.md#design-judgment)。

## 怎样复查

在[前端能力页](https://xartlab.github.io/design-pipeline/#frontend/market)选择场景，复制指令即可保留命令和需求。只说需求时，工具根据用户的动作和现象匹配。明确写出 `/design-pipeline:components` 时，工具只在这个命令里区分组件边界、表格排序和刷新重试。拼错命令会提示核对名称。

直接改组件时，在项目自己的测试里做最相邻的一次验证。若已经运行 `verify interaction`，`audit.error-reference` 还能检查渲染出的无效字段有没有指向丢失或重复的 ID，以及生效的错误提示是否隐藏。没有提供引用时该项显示 `not-applicable`。提示是否有帮助、读屏是否正确播报仍需单独判断。

主技能可以按自然语言或确切题名查一个例子。Light 从[同一份能力说明](../../skill/references/frontend-practice.md)只读对应小节。

```sh
designer-pipeline route --commands --query "输入法选字时回车也发出消息" --json
designer-pipeline route --commands --query "/forms-and-inputs" --json
designer-pipeline skill --reference frontend-practice --section ime-commit
```

[路由表](../../skill/commands/command-routes.json)维护提示语、来源、动作和检查。[生成脚本](../../scripts/build-commands.cjs)同步两种入口共用的能力说明。[回归测试](../../tests/job-route.test.cjs)核对具名主题、自然语言、同一命令下的分流、无匹配和并列情况。命令归类正确只说明定位到相应做法，是否修好仍要回到组件验证。
