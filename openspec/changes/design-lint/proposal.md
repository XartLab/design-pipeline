## Why

Emil Kowalski 在 11 月 20 日、23 日、25 日的帖子和 AI for UI 课程里提出：要让 agent 用对设计系统，需要两层 token、写明每个组件什么时候用和不用，以及一个在组件误用时失败的 linter。我们的检查都要先渲染页面再量，agent 改源码时没有一秒内能拿到的反馈（#537）。

## What Changes

- 新增 `skill/tools/design-lint`：零依赖的源码 linter，五条规则：`lint.raw-color`、`lint.off-scale`、`lint.primitive-token`、`lint.raw-element`、`lint.component-limit`。配置写在项目的 `design-lint.json`，`--explain <组件>` 打印组件的元数据。HTML、Vue、Svelte、Astro 里的 `<style>` 块和 `style="…"` 属性按 CSS 检查；组件上限的 `where` 是 `属性="值"`，按属性的字面值匹配。
- 命令 `components`、`foundations`、`repair` 接上它。

## Capabilities

- `design-pipeline`：ADDED 一项需求（源码层面的设计系统检查）。

## Reuse

比例尺判定和最近值用 `tools/scale-model` 的 `onScale`、`snap`，预设用 `references/scales.json`。不新增 gate、receipt schema 或 CLI 命令；它和 `tools/export-presets` 一样是可直接运行的辅助脚本。

## Not In Scope

按 AST 精确解析；按渲染后的视图统计上限（仍由 `audit.primary-count` 负责）；命名颜色。
