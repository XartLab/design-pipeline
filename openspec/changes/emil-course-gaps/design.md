## Decisions

1. **曲线放在 scale-model**：`tracking(size, {a, b, c, floor})` 取 rsms Inter Dynamic Metrics 的形式，限定 `b >= 0`、`c < 0`，保证字号越大字距不增；`floor` 给中日韩用（不收紧到 0 以下）。`leading` 在 body 与 display 两点间线性、两端保持。`elevation` 每级高度 `base * ratio^(n-1)`，key 与 ambient 两层沿同一角度，模糊随高度增长。三者都按现有方式写属性与变异体测试。
2. **页面检查复写公式**：`audit-page.cjs` 在浏览器里运行，不能 require 模块，所以重写两个公式；浏览器测试用 scale-model 算出的值排版，必须通过。探针校验在 Node 侧直接调用 scale-model，两侧共享同一定义域。
3. **LCP 只报数，除非给门槛**：最后一个 `largest-contentful-paint` 条目即 LCP。`--max-lcp` 缺省不判；给了而没有条目时判失败。传输字节取 CDP `Network.loadingFinished` 的 `encodedDataLength` 之和，网络节流为 `none` 时也开启 Network 域。报告新增 `notMeasured` 说明 INP。
4. **导出工具不进 CLI**：`tools/export-presets/export-presets.cjs` 是可直接运行的辅助脚本（与 scale-model 同层），公开 CLI 入口不变。平台大小上限经常变化，不写死。
5. **产品原则是判断方式，不是角色**：每条是一个问题加一个可执行的检验与出处。

## Compatibility

纯新增：scale-model 增加导出；shift 报告每个宽度多三个字段（`lcp`、`transferBytes`、`lcpOver`），`thresholds` 多 `maxLcp`，旧字段不变；审计契约从 44 个码变为 45 个。
