# Tasks

- [x] 1.1 proposal、design 与 spec delta。
- [x] 2.1 `skill/tools/design-lint/design-lint.cjs` 与 README。
- [x] 2.2 `tests/design-lint.test.cjs`：各规则命中与不命中、退出码、`--explain`、1000 个文件的耗时。
- [x] 2.3 PR #540 评审：HTML、Vue、Svelte、Astro 的 `<style>` 块和 `style="…"` 属性按 CSS 检查；`lint.component-limit` 的 `where` 按属性字面值匹配，写法不合规时报配置错误。两项各有先失败后通过的回归测试。
- [x] 3.1 `components`、`foundations`、`repair` 命令，CHANGELOG，package-resources，test-manifest。
- [x] 3.2 在 KatanaUI `packages/react/src` 上跑一遍：1063 个文件约 280 ms；底层 token 90、裸 `<button>` 208、比例尺外 19、写死颜色 14、主按钮上限 2（两处都是互斥分支，用带理由的抑制注释处理）。不改 KatanaUI。
