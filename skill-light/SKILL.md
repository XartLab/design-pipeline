---
name: design-pipeline-light
description: Build, fix or review a single UI component, transition, gesture or motion detail. Use for input and focus bugs, pending states, layout shifts, interrupted transitions, spacing, typography, animation timing and launch shots of a real interface. 适合局部功能修复、组件复用、表单、键盘焦点、排版和动效微调。Includes Expo motion, Swift component fixes, existing Sonner toasts and guidance on choosing an Emil skill. For a whole page, site, film, edit or reference replica, use design-pipeline.
---

# design-pipeline-light

For a local edit inspect the public API, one caller and the nearest test first. Use an existing prop, slot or event at the caller when it fits. Extend the same control for a missing state. Build a new component only when a distinct responsibility cannot be composed from existing parts.

Even for a functional fix, follow the next user action. Test one related risk with the changed behavior. A request follows the latest intent, closing a panel returns focus and a changing number keeps the next target steady. Stop when the affected path works. There is no CLI, state file or gate here.

If the decision needs help, search [Frontend capabilities](references/frontend-practice.md) for a symptom or heading and read only the matching entry. 可以直接搜“输入法”“误触”“旧结果”“小数点”等现象。For input use `ime-commit`, `submit-once` or `latest-result`. For a control use `component-design`, `interaction-details` or `focus-return`. For visual priority use `first-read`, `color` or `surfaces`. Inferred topics and local cases are our own implementation guidance. For deeper work use one relevant passage below and the applicable [house rules](references/house-rules.md). Paths are relative to this `SKILL.md`.

For toolbar hints (工具栏提示慢), read [the original tooltip decision](vendor/emil-skills/upstream/skills/emil-design-eng/UPSTREAM-SKILL.md#tooltips-skip-delay-on-subsequent-hovers) and, if needed, [group scope and input](references/design-engineering.md#toolbar-intent). For a geometric loader (几何加载动画), read [the relationship between moving parts](vendor/emil-skills/upstream/skills/choreograph/UPSTREAM-SKILL.md#step-2--pick-the-relationship-for-each-pair) and [the local drawing decision](references/design-engineering.md#loading-geometry). For a review alone, explain Before, After and Why without editing. Load one [focused check](references/frontend-checks.md) only when verifying.

## Route the job

| The job | Open |
| --- | --- |
| Choose an Emil skill for an unclear component task (只推荐一个起点) | `vendor/emil-skills/upstream/skills/ask-emil/UPSTREAM-SKILL.md` |
| A transition or gesture in an existing Expo or React Native app | `vendor/emil-skills/upstream/skills/animate-expo/UPSTREAM-SKILL.md` |
| A toast in a project already using Sonner, including loading, styling and dismissal | `vendor/emil-skills/upstream/skills/ask-sonner/UPSTREAM-SKILL.md` |
| A Swift component implementation, concurrency issue or review | `vendor/emil-skills/upstream/skills/write-swift/UPSTREAM-SKILL.md` |
| Animate one thing: enter, exit, hover, press, a transition between two states | `vendor/emil-skills/upstream/skills/animate/UPSTREAM-SKILL.md` |
| Several elements move together: stagger, hero entrance, view swap, accordion or disclosure contents, a level change | `vendor/emil-skills/upstream/skills/choreograph/UPSTREAM-SKILL.md`, then [continuity motion](references/continuity-motion.md) |
| A second press, reversal or Escape jumps, stalls or gets ignored mid-transition (动画中断、连点卡住) | `vendor/emil-skills/upstream/skills/interrupt-ui/UPSTREAM-SKILL.md` |
| Content jumps as data, images or fonts arrive, a counter changes width or a button moves under the pointer (布局偏移、数字抖动) | `vendor/emil-skills/upstream/skills/fix-layout-shift/UPSTREAM-SKILL.md` |
| Review motion code in a diff, component or page | `vendor/emil-skills/upstream/skills/review-animations/UPSTREAM-SKILL.md` |
| Audit every animation in a codebase and plan fixes | `vendor/emil-skills/upstream/skills/improve-animations/UPSTREAM-SKILL.md` |
| "What could animate here?" | `vendor/emil-skills/upstream/skills/find-animation-opportunities/UPSTREAM-SKILL.md` |
| Too much motion, the app feels slow | `vendor/emil-skills/upstream/skills/remove-animations/UPSTREAM-SKILL.md` |
| An animation drops frames or stutters | `vendor/emil-skills/upstream/skills/animation-performance/UPSTREAM-SKILL.md` |
| Name an effect from a loose description (这个效果叫什么) | `vendor/emil-skills/upstream/skills/animation-vocabulary/UPSTREAM-SKILL.md` |
| Drag, swipe, fling, sheet, drawer, pull to refresh | `vendor/emil-skills/upstream/skills/gestures/UPSTREAM-SKILL.md` |
| Springs, momentum, materials, Apple-style fluid UI | `vendor/emil-skills/upstream/skills/apple-design/UPSTREAM-SKILL.md` |
| Polish one component: press and hover states, popover origin, tooltip timing, shadows, borders | `vendor/emil-skills/upstream/skills/emil-design-eng/UPSTREAM-SKILL.md` |
| Spacing, hierarchy, colour or type feels off and needs a precise word | `vendor/emil-skills/upstream/ui-cheatsheet.md`, then [UI vocabulary](references/ui-vocabulary.md) |
| A web app should feel native on a phone | `vendor/emil-skills/upstream/skills/mobile-native/UPSTREAM-SKILL.md` |
| Break a component with worst-case data | `vendor/emil-skills/upstream/skills/break-ui/UPSTREAM-SKILL.md` |
| Several versions of one piece to flip between | `vendor/emil-skills/upstream/skills/prototype/UPSTREAM-SKILL.md` |
| Which library for a toast, drawer, command menu, chart, drag and drop | `vendor/emil-skills/upstream/skills/pick-ui-library/UPSTREAM-SKILL.md` |
| Research how the best products solve a UI problem before building | `vendor/emil-skills/upstream/skills/ui-research/UPSTREAM-SKILL.md` |
| Turn this session's design corrections into lasting rules | `vendor/emil-skills/upstream/skills/learn-taste/UPSTREAM-SKILL.md` |
| Launch video and stills of the real UI on a tilted plane | `vendor/ui-perspective-shots/upstream/skills/ui-perspective-shots/UPSTREAM-SKILL.md` |

When the user requests both a build and a review, handle them in that order. Open a second source only if the work needs it.

## Learn from a worked example

For a specific example or an explanation, use the matching section of `references/emil-tutorials.md` in the installed skill. The linked recipes, catalogs, API and cheatsheets are bundled. Open a public article only when the task needs more detail.

## Hand off to design-pipeline

Stop and use the full `design-pipeline` skill when the job is a whole page, site, app screen
redesign, product film, edit, a replica of a supplied reference, or anything whose brief, direction
or acceptance the owner must decide and have recorded. Say which part is done here and hand over
the files; do not imitate its stages or gates.

## Finish

Before saying a job is done, check it the way [house rules](references/house-rules.md#check-before-done)
say: play motion, render the surface, and report what was checked and what was not. The owner
accepts the result; this skill never does.
