---
description: "Find dropped frames and animated layout or paint properties, and move them to compositor-only motion."
argument-hint: "<page url or html file, and the trigger if any>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Find dropped frames and animated layout or paint properties, and move them to compositor-only motion.

Request: $ARGUMENTS

Deliver: Per animation: each animated property with its render tier, frame pacing under a 4x CPU throttle (frames lost, worst gap, long-frame scripts) and the compositor-only replacement; re-run before and after.

Computed job: every result is measured; report the numbers.

Steps:

1. Use the passage relevant to this request in `<skill-root>/vendor/emil-skills/upstream/skills/animation-performance/UPSTREAM-SKILL.md` before choosing an approach. Apply it within the project's constraints. Distinguish design judgment from measured behavior.
2. Start light: `designer-pipeline verify interaction --page <page.html>` reads `audit.motion-properties` without running any motion (`transition: all`, layout-property transitions and keyframes, infinite blur, infinite loops off screen).
3. For each trigger run `node <skill-root>/scripts/capture-motion.cjs perf --url <page> --selector <trigger> --cpu 4 --runs 3` (no `--selector` reads the motion a page runs on load; `--action hover` for hover). It records each animated property and puts it in its tier (composite, paint, layout), then the arrival time of every frame; a frame is late at 1.5x the typical gap and a run fails past 10 percent of frames lost or any gap over 50 ms. Where the browser supports it, the long animation frames come with their script sources. Exit 2 when it fails; the verdict is the median run.
4. When the page stutters on a change that is not an animation (a tab, a table filling, a hover), or long frames show no script, run `node <skill-root>/scripts/capture-motion.cjs styles --url <page> --selector <trigger>`. It turns on the browser's selector statistics and ranks the selectors by matching time; one that takes a tenth or more is `perf.selector-cost` and exits 2. Then run `node <skill-root>/tools/design-lint/design-lint.cjs --root <project> --fix`: `lint.selector-cost` finds the shape in the source and rewrites attribute lists; the rest need a class on the elements.
5. Fix by the swap table in `designer-pipeline skill --reference animation-opportunity-and-review --section 5-compositor-cost` (scale for width and height, translate for position, opacity for a display swap, a shadow layer for `box-shadow`), and the `will-change` rules there. Name the cause of every fix; "feels smoother" is not a cause.
6. Run the same commands again and report before and after: properties by tier, frames lost per run, worst gap. State the limit: a throttled headless run models a slow CPU, not a weak GPU or little memory, so confirm on a mid-range phone with the Performance panel; that confirmation is judgment.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
