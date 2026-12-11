# 对照 Emil Kowalski 的 21 个技能：能力与技能操作体验

读取日期 2026-12-11，来源 github.com/emilkowalski/skills 的 README 与 aiforui.dev/skills。

21 个里：**2 个能直接用，9 个有但藏着，6 个只有部分，3 个没有，1 个不适用**。主要问题不是缺能力，而是使用体验：只有一个入口、214 份 reference，很多能力只能从 `next` 工作流里走到。

| Emil 技能 | 做什么 | 我们的对应 | 状态 |
|---|---|---|---|
| ask-emil | 描述情况，推荐一个技能 | `route --query` | ✅ 能直接用 |
| animation-vocabulary | 给模糊描述的动效起名 | `motion-vocabulary.md` | ✅ 能直接用 |
| emil-design-eng | 交互与打磨的核心知识 | `ui-craft-sources.md`、`good-css.md` | 🟡 有但藏着 |
| animate | 按固定顺序做决定，做出一个动效 | `animation-thinking.md` + `ui-transition-rules.md` | 🟡 藏着，且只是指南，不会动手做 |
| review-animations | 严格审查 diff 里的动效 | `animation-opportunity-and-review.md` | 🟡 藏着 |
| find-animation-opportunities | 只读：哪里该加动效 | 同上 | 🟡 藏着 |
| pick-ui-library | 选库而不是手搓 | 组件来源目录（component-source catalog） | 🟡 只在 web 工作流里 |
| prototype | 做几个版本，用切换器比 | 首屏变体、三方向法 | 🟡 只能在 standard 档里用 |
| break-ui | 用最坏数据压，开关切换，列出哪里坏了 | `worst-case-content.md` + `verify interaction` 的 stress | 🟡 有，但要手写 JSON probe；没有开关，也不出修复清单 |
| learn-taste | 把会话里的纠正变成规则 | `next` 里的 correction → rules | 🟡 只在 `next` 里，不能单独跑 |
| improve-animations | 审计全部动效，写出可执行的计划 | 没有工具，只能读指南 | 🟠 部分 |
| remove-animations | 删掉不需要的动效 | `refine-intents` 的「变安静」一节 | 🟠 部分 |
| choreograph | 多个元素一起动 | animation-thinking、motion-recipes | 🟠 部分 |
| gestures | 拖拽和滑动 1:1 跟手 | animate-ui 里有一部分 | 🟠 部分 |
| animation-performance | 掉帧、合成层属性 | 散在 good-css 里 | 🟠 部分 |
| mobile-native | 100vh、安全区、点击高亮等 | web-interface-guidelines | 🟠 部分 |
| **interrupt-ui** | 把每个动画在中途打断，修掉跳变的 | 没有 | 🔴 没有 |
| **fix-layout-shift** | 慢网、两种宽度、记录每次布局跳动，前后对比视频 | 没有（不测 CLS） | 🔴 没有 |
| **apple-design** | Apple 的设计与流体动效原则，搬到网页 | 没收录 | 🔴 没有 |
| animate-expo / ask-sonner | React Native / Sonner | 我们不用 | ⚪ 不适用 |

## 操作体验的问题

1. **只有一个巨大的入口。** SKILL.md 有 16 KB，挂着 214 份 reference，得先知道文件名才用得上。Emil 是一件事一个斜杠命令。
2. **能力绑在工作流里。** learn-taste、prototype、选库都只在带状态的 `next` 项目里出现，不能单独用。
3. **产出是记录，不是结果。** Emil 给的是看得见的东西：开关、Before/After 表、视频。我们给的是 JSON 回执和门禁结果。
4. **输入太重。** 跑一次 stress 要手写 `interaction.json`；break-ui 只要一句「这个组件」。

## 提议（方向待确认）

- 在 design-pipeline 旁边出一组**薄的命令技能**，一件事一个，底下调用现有工具：`/break-ui`、`/review-motion`、`/learn-taste`、`/find-motion`、`/pick-library`、`/prototype`，再加独立仓库 deslop-frontend（修 GPT 写的前端）。
- 补上缺的两种测量：interrupt-ui（每个动画在中途打断，量跳变和重来）、fix-layout-shift（PerformanceObserver 测 CLS + 慢网 + 两种宽度 + 前后录屏）。
- 每个命令在说明页（`docs/skills/`）有一页：什么时候用、改了什么（前后对比）、怎么开口。
