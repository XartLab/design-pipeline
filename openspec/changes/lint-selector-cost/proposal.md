## Why

KATANAview 的看盘页一动就整页重算样式，是用户说卡之后人工排查出来的（XartLab/KATANAview#3657）。`design-lint` 不看选择器，`capture-motion.cjs perf` 只报掉帧，说不出是哪条样式（#570）。同类写法再出现，现有自动化仍然是绿的。

## What Changes

- `design-lint` 新增 `lint.selector-cost`（始终开）和 `lint.scroll-snap`（项目配置 `"scrollSnap": "off"` 时开）。
- `design-lint --fix`：含义不变的改写直接写回源码，改完重查一遍。
- `capture-motion.cjs styles`：对一次操作打开浏览器的选择器统计，按匹配耗时排序，占比过高的报 `perf.selector-cost`。
- `motion-perf` 命令接上这两步。

## Capabilities

- `design-pipeline`：ADDED 两项需求。

## Reuse

规则、抑制写法、退出码沿用 `design-lint`；浏览器定位、触发操作沿用 `capture-motion.cjs`。不新增 gate 和 receipt schema。

## Not In Scope

`:has()` 和悬停两种写法的自动改写：要给元素加类名，得改组件。脚本里强制读布局的写法。
