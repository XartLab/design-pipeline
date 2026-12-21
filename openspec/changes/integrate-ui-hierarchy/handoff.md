# UI 设计管线交接 · #510 / #511

先读 [Claude Ops 实施单](claude-ops.md)，按批次实施与验证。再查[九条参考的开发清单](playbook.md)，其中列出逐项推演、可复用模块、测试数据和验收方法。

目标是把可复用的设计判断融入现有管线。先审查 [PR #511](https://github.com/XartLab/design-pipeline/pull/511) 的实现提交 e0376ef，再决定哪些建议应当阻止交付。保留原有组件库、交互验证、动效校验和用户视觉验收。以这个分支为准，本机早期原型曾给所有标准项目强制加步骤，远端采用按项目声明启用的方式。

## 参考材料和证据边界

来源为[小红书 Will 主页](https://www.xiaohongshu.com/user/profile/64a767bf000000002a037e33)。以下日期来自主页卡片，按北京时间显示，配合标题定位。只核对过标题与封面，尚无单条视频链接、口述、操作时序、工具源码或参数。以下案例是本项目的验证设计。若取得原视频，逐条补上单条链接、时间码、输入、操作与结果，再校正推断。

| 日期与标题 | 封面可见信息 | 希望管线具备的能力 |
| --- | --- | --- |
| 2026-10-25《UI 结构创新的方法Skill》 | 上传队列、状态筛选、文件勾选，以及 Direct、Review、Batch | 比较同一任务的分组与操作路径，解释选择理由 |
| 2026-10-30《UI 组件/信息层级 自动微调 Skill》 | 项目邀请、角色、成员与 Pending，标注信息层级、信息多样性、组件层级 | 随任务切换视觉主次，区分身份、权限和状态，调整后复测 |
| 2026-10-23《用着舒服，但说不出原因的UX知识？》 | Best UI Skill、Share 按钮和交互微动效字样 | 核对触发、反馈、打断、恢复与减少动效模式。具体曲线和时长未知 |

## 直接交给下一位审查者的三个案例

1. **上传队列**。固定六个文件、两个异常、相同提交规则。分别预览内联队列、异常优先和批量选择三种组织方式。切换筛选后，用户能否预判将提交哪四项、单独修复两项？记录误操作、步数和恢复路径。当前只比较声明的分组和步骤字符串，改名即可造成假差异，尚不能自动生成或判断三版的实际优劣。
2. **权限邀请**。先让用户邀请指定邮箱，再让用户批量改权限。第一轮突出 Invite，第二轮突出角色编辑。用同名成员、长邮箱和 Pending 验证窄屏、焦点顺序及非颜色状态提示。当前比较四个元素的字号、字重和部分样式，尚不能判断角色语义、信息多样性或颜色变化是否真的更显眼。
3. **分享按钮**。分别用鼠标、键盘和触屏验证按下、等待、成功、失败重试、连续输入和减少动效。当前只对主控件采样悬停样式与减少动效下的时长，不能据此宣称完整交互通过。复用已有 journey 和 motion receipt，补齐实测时序。

## 从哪里接手

从仓库根目录运行。浏览器测试需要 Chromium 和 puppeteer-core。项目示例见 [回归测试](../../../tests/ui-hierarchy.test.cjs)，字段含义见 [运行指南](../../../skill/references/ui-structure.md)。

```sh
npm ci
node --test tests/ui-hierarchy.test.cjs
node skill/scripts/designer-pipeline.cjs verify ui --root <project> --json
node skill/scripts/designer-pipeline.cjs verify interaction --root <project> --probe interaction.json --json
```

将占位符替换为包含 index.html、ui-layout.json 和交互探针的项目目录。单独 verify ui 用于诊断。通过 verify interaction 验证项目根 index.html 时才把声明的布局结果合入原有交互验收。没有布局文件的项目保持原流程。原生界面仍需人工复核。

| 代码入口 | 已实现 | 审查重点 |
| --- | --- | --- |
| [ui-layout.cjs](../../../skill/scripts/ui-layout.cjs) | 任务路径去重、选择理由、固定流程例外 | 核对实际预览与所选路径是否一致 |
| [capture-hierarchy.cjs](../../../skill/scripts/capture-hierarchy.cjs) | 390、768、1440 像素测量，临时试调字重或字号，检查溢出、对齐与悬停 | 试调不会写回源文件。检查选择器误选、意图明确的等权按钮、离线字体和布局重排 |
| [cli-core.cjs](../../../skill/scripts/cli-core.cjs) 的 verifyLayout | 复用组件推荐、状态矩阵、动效凭据，缺失可选凭据显示 not-provided | 推荐和真实组件适配分开。先查项目库存，再用 component fit 判断复用 |
| [web.cjs](../../../skill/scripts/workflows/web.cjs) 的 probe | 将布局声明并入交互输入 | 追加端到端回归，先通过，再新增或修改布局、CSS、状态证据，确认旧结果失效。检查旧项目及非首页探针 |

## 后续优先级与验收

- **优先补齐**。12-02 复杂表单手机适配、11-14 视觉精度、11-23 Web 与手机组件指南提供了方向。比较表格折叠、卡片、局部滚动，保留列名与操作范围。用项目令牌检查对齐和间距，记录修正前后同状态截图。组件推荐先验证项目内可复用项。并补齐上面的分享反馈场景。
- **再探索**。11-02 动态导航、11-07 Liquid Glass、11-18 电影式 UI 可用于研究上下文操作、材质和注意力顺序。信息密度调整、交互摩擦诊断和长期设计退化对比是项目延伸设想。均未确认是作者工具功能，也未在本 PR 实现。
- **合并前**。浏览器聚焦测试、179 项 OpenSpec 校验、ZIP 和 TGZ 打包已通过。全量 npm test 的 tests/ablation-eval.test.cjs 中 each variant differs from full 用例曾报错。先复现并与相同环境的 main 对比，原因未定位。技术通过后仍需独立视觉验收。
