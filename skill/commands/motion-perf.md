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

1. Start light: `designer-pipeline verify interaction --page <page.html>` reads `audit.motion-properties` without running any motion (`transition: all`, layout-property transitions and keyframes, infinite blur, infinite loops off screen).
2. For each trigger run `node <skill-root>/scripts/capture-motion.cjs perf --url <page> --selector <trigger> --cpu 4 --runs 3` (no `--selector` reads the motion a page runs on load; `--action hover` for hover). It records each animated property and puts it in its tier (composite, paint, layout), then the arrival time of every frame; a frame is late at 1.5x the typical gap and a run fails past 10 percent of frames lost or any gap over 50 ms. Where the browser supports it, the long animation frames come with their script sources. Exit 2 when it fails; the verdict is the median run.
3. Fix by the swap table in `designer-pipeline skill --reference animation-opportunity-and-review --section 5-compositor-cost` (scale for width and height, translate for position, opacity for a display swap, a shadow layer for `box-shadow`), and the `will-change` rules there. Name the cause of every fix; "feels smoother" is not a cause.
4. Run the same commands again and report before and after: properties by tier, frames lost per run, worst gap. State the limit: a throttled headless run models a slow CPU, not a weak GPU or little memory, so confirm on a mid-range phone with the Performance panel; that confirmation is judgment.
5. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/skills/animation-performance/UPSTREAM-SKILL.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
