---
name: design-pipeline-light
description: Light design skill for one UI or motion job, built on Emil Kowalski's design-engineering skills with this project's house rules. Use when building, polishing or reviewing one component, animation, transition, accordion, gesture, sheet or mobile detail; when motion feels stiff, janky or excessive; when a screen feels cramped, unfocused or muddy and needs the right words; to stress-test a component with worst-case data; to try several versions; to pick a UI library; or to make launch video and stills of a real UI. 中文触发：做个动效、加过渡、手风琴展开、这个组件不好看、太挤、没重点、动画卡顿、动效太多、这个效果叫什么、拖拽手势、移动端体验、极端数据压测、出几个版本、发布视频、透视图宣传图。For a whole page, site, film, edit or reference replica, hand off to design-pipeline.
---

# design-pipeline-light

One job, one skill. Pick the row, open the file it names, apply
[house rules](references/house-rules.md) on top, and do the job. There is no CLI, state file or
gate here. Paths are relative to this `SKILL.md`.

## Route the job

| The job | Open |
| --- | --- |
| Animate one thing: enter, exit, hover, press, a transition between two states | `vendor/emilkowalski-skills/upstream/skills/animate/UPSTREAM-SKILL.md` |
| Several elements move together: stagger, hero entrance, view swap, accordion or disclosure contents, a level change | `vendor/emilkowalski-skills/upstream/skills/choreograph/UPSTREAM-SKILL.md`, then [continuity motion](references/continuity-motion.md) |
| Review motion code in a diff, component or page | `vendor/emilkowalski-skills/upstream/skills/review-animations/UPSTREAM-SKILL.md` |
| Audit every animation in a codebase and plan fixes | `vendor/emilkowalski-skills/upstream/skills/improve-animations/UPSTREAM-SKILL.md` |
| "What could animate here?" | `vendor/emilkowalski-skills/upstream/skills/find-animation-opportunities/UPSTREAM-SKILL.md` |
| Too much motion, the app feels slow | `vendor/emilkowalski-skills/upstream/skills/remove-animations/UPSTREAM-SKILL.md` |
| An animation drops frames or stutters | `vendor/emilkowalski-skills/upstream/skills/animation-performance/UPSTREAM-SKILL.md` |
| Name an effect from a loose description (这个效果叫什么) | `vendor/emilkowalski-skills/upstream/skills/animation-vocabulary/UPSTREAM-SKILL.md` |
| Drag, swipe, fling, sheet, drawer, pull to refresh | `vendor/emilkowalski-skills/upstream/skills/gestures/UPSTREAM-SKILL.md` |
| Springs, momentum, materials, Apple-style fluid UI | `vendor/emilkowalski-skills/upstream/skills/apple-design/UPSTREAM-SKILL.md` |
| Polish one component: press and hover states, popover origin, tooltip timing, shadows, borders | `vendor/emil-design-eng/upstream/skills/emil-design-eng/UPSTREAM-SKILL.md` |
| Spacing, hierarchy, colour or type feels off and needs a precise word | `vendor/emilkowalski-skills/upstream/ui-cheatsheet.md`, then [UI vocabulary](references/ui-vocabulary.md) |
| A web app should feel native on a phone | `vendor/emilkowalski-skills/upstream/skills/mobile-native/UPSTREAM-SKILL.md` |
| Break a component with worst-case data | `vendor/emilkowalski-skills/upstream/skills/break-ui/UPSTREAM-SKILL.md` |
| Several versions of one piece to flip between | `vendor/emilkowalski-skills/upstream/skills/prototype/UPSTREAM-SKILL.md` |
| Which library for a toast, drawer, command menu, chart, drag and drop | `vendor/emilkowalski-skills/upstream/skills/pick-ui-library/UPSTREAM-SKILL.md` |
| Turn this session's design corrections into lasting rules | `vendor/emilkowalski-skills/upstream/skills/learn-taste/UPSTREAM-SKILL.md` |
| Launch video and stills of the real UI on a tilted plane | `vendor/ui-perspective-shots/upstream/skills/ui-perspective-shots/UPSTREAM-SKILL.md` |

Two rows can apply (build, then review): do them in that order. Open nothing else until the job
needs it.

## Hand off to design-pipeline

Stop and use the full `design-pipeline` skill when the job is a whole page, site, app screen
redesign, product film, edit, a replica of a supplied reference, or anything whose brief, direction
or acceptance the owner must decide and have recorded. Say which part is done here and hand over
the files; do not imitate its stages or gates.

## Finish

Before saying a job is done, check it the way [house rules](references/house-rules.md#check-before-done)
say: play motion, render the surface, and report what was checked and what was not. The owner
accepts the result; this skill never does.
