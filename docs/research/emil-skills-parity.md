# 对照 Emil Kowalski 的 21 个技能：能力与技能操作体验

读取日期 2026-12-11，来源 github.com/emilkowalski/skills 的 README 与 aiforui.dev/skills。

21 个里：**2 个能直接用，8 个有但藏着，6 个只有部分，3 个没有，2 个不适用**。主要问题不是缺能力，而是使用体验：只有一个入口、214 份 reference，很多能力只能从 `next` 工作流里走到。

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

## 课程版的另外 23 个技能（aiforui.dev 课程页，2026-12-11 读取）

课程页写的是「46 个技能」，页上露出了名字的有 44 个：公开仓库的 21 个，加下面 23 个。只有 `/writing-skills` 有说明（写出 agent 真会照做的技能：严格、聚焦、讲清理由），其余只有名字。下表**按名字推断**，没读过课程正文。

| 课程技能 | 我们的对应 | 状态 |
|---|---|---|
| design-foundations | design-direction-library、craft-density-and-review-loop | 🟡 藏着 |
| typography | cjk-typography、fonts.md、`fonts query` | 🟡 藏着 |
| color | palette 基础检查、design-system tokens | 🟡 藏着 |
| surfaces | tactile-product-ui、visual-craft | 🟡 藏着 |
| component-design | component-capabilities、设计系统包 | 🟡 藏着，且绑在工作流里 |
| design-vocabulary | motion-vocabulary 只管动效，不管版式和视觉的词 | 🟠 部分 |
| ui-polish / interaction-details | refine-intents、ui-craft-sources | 🟡 藏着 |
| forms-and-inputs | web-interface-guidelines、交互实测 | 🟠 部分 |
| touch-and-accessibility | fixing-accessibility（伴随技能）、`verify interaction` | 🟡 藏着 |
| ui-review | anti-slop-review、design-review-dimensions | 🟡 藏着 |
| unslop-design | anti-slop-review + sloplint 映射 | 🟡 有，产出是证据文件，不是修复清单 |
| unslop-writing | Agentskills / pstack 里的 `unslop` | ✅ 别的仓库里有 |
| performance | 散在 good-css | 🟠 部分 |
| prep-for-prod | qa-checklist、门禁 | 🟡 藏着 |
| package-my-work | 产品片管线 + /animatic（PR 视频） | 🟡 有，但入口很重 |
| ask-lapse | 慢放、逐帧审动效：runtime-review、动效验证 | 🟠 部分；没有慢放审阅工具 |
| product-thinking | intake、brief | 🟡 只在 standard 档里 |
| get-creative | 三方向法、风格轮盘 | 🟡 藏着 |
| build-a-tool | tunables 面板；pstack 的 build-the-lever | 🟠 部分 |
| borrow-a-brain | 不清楚内容 | ❓ 待读 |
| engineering-vocabulary | 没有 | 🔴 没有 |
| writing-skills | Agentskills 的写技能规范、skill-creator | ✅ 别的仓库里有 |

**合起来 44 个：** 能直接用 4、藏着或绑在工作流里 22、部分 11、没有 4（interrupt-ui、fix-layout-shift、apple-design、engineering-vocabulary）、待读 1、不适用 2（animate-expo、ask-sonner）。理论上全能做到：缺的 4 个里，两个是新测量，两个是知识整理；其余都是现有能力换成一件事一个命令。
