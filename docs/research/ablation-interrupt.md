# /interrupt 消融：KatanaUI 弹层中途反悔

2026-12-11。KatanaUI 0.6.0（`2857931`）。

## 设置

- 任务（两组一字不差）：弹层类组件（Select、Popover、DropdownMenu、Dialog、AlertDialog、HoverCard、Sheet 等）开合时中途反悔，要从当前状态平滑往回走，不能跳。只改动效代码，不改 API，不加依赖。
- 执行：两组都是 Sonnet（high），各用一份独立的仓库副本。
- 分组：
  - A 组：提示里给了 `verify interrupt` 的用法；
  - B 组：不给，并禁止它读 design-pipeline，只说机器上有 Chrome 和 puppeteer-core。
- 评判分两步：
  1. **算**：三份构建（基线、A、B）都用同一版 `verify interrupt`，在 8 个文档页上测。
  2. **判**：Opus（medium）只看两份 diff，标签随机为 X/Y，看不到测量结果之外的信息。

## 结果

**实测**：8 个文档页上，失败的触发点数。

| 页 | 基线 | A | B |
|---|---|---|---|
| 首页、Select、Popover、Dialog、DropdownMenu、AlertDialog、HoverCard、Sheet | 33 | 0 | 0 |

基线里，除了 DropdownMenu 的两个触发点，其余全是 `snapped-to-end`：退场 keyframes 从完全打开的样子起跳。DropdownMenu 那两个是 `snapped-to-start`：它没有退场动画，关闭时直接被摘掉。

**盲评**：倾向 B。
- B 范围更紧、保持原外观，并且有中途反悔的浏览器测试把行为锁住。
- A 覆盖更广，顺带修了 Accordion 和 Collapsible，并加了一条快速静态测试。但它把整份 CSS 改成嵌套写法，diff 噪声更大，还可能让使用方的构建链不兼容。

**成本**：A 用了 38 分钟、23.6 万 token；B 用了 24 分钟、24.8 万 token。

## 结论

这项任务上，给执行者 `/interrupt` 没有改善修复本身。两组找到的原因相同（keyframes 加上 Presence 拿不到 ref），实测结果也相同。`/interrupt` 的价值在验收：三份构建用同一把尺子量，数字可以直接比；人工采样脚本做不到。

所以命令的写法不变：先测基线，改完再测，报前后对比。它不负责告诉执行者该怎么修。

## 测量工具本身在这次消融里修掉的问题

- 同一个 URL 只改 hash 时，goto 不会重新加载页面，上一轮打开的弹层会留到下一轮。现在每轮先跳到 `about:blank`。
- 客户端渲染出来的触发点会漏掉。现在等触发点列表连续两次不变再开始。
- 模态层盖住了自己的触发器，第二次点击点不到它。现在点不到时按 Esc 退出，和用户做法一致。
- 关闭后被卸载的浮层，原来拿它打开时的位置去比，Dialog 和 Sheet 因此被误判为 one-way。现在按回到起点处理。
- 退场比入场快时，反向的一步会超过速度阈值。现在阈值取入场速度和这个组件自己完整退场时的速度中较大的一个。

## 还没解决

- 会旋转的元素（Accordion 的箭头）用包围盒判断会误报。
- 右键打开的菜单不会被自动找到。
