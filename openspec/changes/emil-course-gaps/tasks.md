# Tasks

## 1. Change records

- [x] 1.1 proposal.md、design.md 与 `design-pipeline` spec delta。
- [x] 1.2 `npm exec -- openspec validate emil-course-gaps --strict` 与 `npm run specs:check`。

## 2. Behaviour

- [x] 2.1 `tools/scale-model`：`tracking`、`leading`、`elevation`，属性与变异体测试（`tests/scale-model.test.cjs`），`scales.json` 预设。
- [x] 2.2 `audit.type-curve`：`interaction-audit.cjs` 契约、校验与选项，`audit-page.cjs` 测量，`tests/interaction-audit.suite.cjs` 浏览器测试。
- [x] 2.3 `verify shift`：LCP、传输字节、`--max-lcp`（`shift-core.cjs`、`capture-shift.cjs`、`cli-core.cjs`），`tests/shift.test.cjs`。
- [x] 2.4 `tools/export-presets` 与 `tests/export-presets.test.cjs`（含真实 ffmpeg 导出）。
- [x] 2.5 `references/product-principles.md`。

## 3. Docs and registration

- [x] 3.1 `commands.json`、`command-routes.json` 更新并运行 `scripts/build-commands.cjs`。
- [x] 3.2 `math-first-rules.md`、`ui-craft-sources.md`、CHANGELOG。
- [x] 3.3 `scripts/test-manifest.json`、`skill/references/package-resources.json`。
- [x] 3.4 `npm test`（3055/3056 通过；唯一失败是跑测试中途改了 perf.md，单独重跑 `tests/ablation-eval.test.cjs` 16/16 通过）、`npm run specs:check`、`npm run change-record:check`。
