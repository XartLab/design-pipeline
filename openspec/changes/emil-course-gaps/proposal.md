## Why

Emil Kowalski 公开推荐了 6 个课程技能（prep-for-prod、package-my-work、surfaces、interaction-details、typography、product-thinking）。#492 给它们都做了对应命令，但五处只能靠判断（#530）：字距、行距随字号取值没有可算的定义；阴影层级没有统一光源；上线检查不测 LCP 与传输量，也没把已有的触屏、换行、分享卡检查接进来；成果视频没有按投放目的地定的规格；产品思考没有可引用的原则。

## What Changes

- `tools/scale-model` 新增 `tracking`、`leading`、`elevation` 三个纯函数，`scales.json` 新增 `inter-dynmetrics`、`cjk-no-tighten` 两个预设。
- `verify interaction` 新增可选检查 `audit.type-curve`（`declare.typeCurve`），按元素的计算字号对照上面两条曲线。
- `verify shift` 每个宽度报告 LCP（含元素）与传输字节，新增 `--max-lcp` 选项做门槛；不给就只报数。`--inp auto|<选择器>` 在 4 倍降速的 CPU 上点按钮和展开类控件，报告 INP 和最慢的控件，`--max-inp` 做门槛。
- 新增 `tools/export-presets`：四个投放预设，导出后用 ffprobe 与 MP4 atom 顺序核对。
- 新增指南 `references/product-principles.md`（P1–P20；P20 取自 Emil 12 月 16 日的帖子：能预判的结果就不要让用户输入），`forms` 逐个字段对照 P20。
- 命令 `type`、`surfaces`、`ship-check`、`package`、`product` 的步骤与路由实践改用以上内容。

## Capabilities

- `design-pipeline`：ADDED 三项需求（排版与层级曲线、上线测量、成果导出与产品原则）。

## Reuse

扩展既有的 `scale-model`、`verify interaction` 可选检查机制、`verify shift` 内核与报告、`commands.json` 生成链。不新增 gate、receipt schema、target resolver 或 policy digest；`--max-lcp` 是既有 `verify shift` 的选项。

## Not In Scope

真实用户的 INP（现场数据）；空状态的自动检查（各项目数据源不同，先作判断项）；OG 图片的内容判断。
