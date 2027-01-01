---
description: "Page performance a user feels: LCP, INP, image sizes, fonts, script cost, with the cause of each."
argument-hint: "<page url or html file>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Page performance a user feels: LCP, INP, image sizes, fonts, script cost, with the cause of each.

Request: $ARGUMENTS

Deliver: What a user feels, per width: CLS with each shift, its cause and the fix; LCP with its element and the bytes transferred; INP with the control that was slowest; the measured loading findings; and a judged list (image and script cost) marked not measured, each with the source rule that applies.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Owner taste: before the first step, run `designer-pipeline taste match --project-root <project> --command perf [--component <name>] [--tag <tags>] --json`. Start from what it returns and weigh it against what this work is for, as its instruction says; look at its samples. Before handing judged items to the owner, let a rule decide an item only when it is the same kind of thing for the same kind of use, and mark those `decided by <rule id>` (say `owner-edited rule` when it returns edited); hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

Steps:

1. Run `designer-pipeline verify shift --url <page> --frames .design-pipeline/shift --output .design-pipeline/shift.json`. It measures two Core Web Vitals in the lab at 390 and 1280 px on slow 4G: CLS, each shift with its cause (content inserted above, an image without reserved size, a font swap) and the frame pair; and LCP with the element that painted it, plus the bytes the page transferred. Add `--inp auto` to click the page's buttons and disclosure controls on a 4x slowed CPU and report INP with the slowest control (never links or submit buttons; a selector instead of `auto` limits it), and `--max-lcp 2500 --max-inp 200` to fail a width above Web Vitals' good. A width that painted nothing (no largest or first contentful paint, no visible characters) is `unmeasured` with exit 2, and each width lists the page's uncaught errors in `errors`.
2. Run `designer-pipeline verify interaction --page <page.html>` and read three results: `audit.font-loading` (a font face that failed to load), the `external-request` finding (a script, style or font fetched from outside the project, which the page then waits for), and `audit.motion-properties` (animation of layout properties, `transition: all`, endless blur loops).
3. Image formats and long tasks are not measured by any pipeline tool: mark them not measured and do not estimate a number. A slow LCP is fixed at its element: an image gets priority and a right-sized format, a text block its font preloaded. A slow INP is fixed in the handler of the named control: paint the response first and move the heavy work after it (`requestAnimationFrame` then a task, or `scheduler.yield()`). Read the source against UC-31 (render cost, long tasks), UC-32 (media), UC-41 (lazy and priority hints, font preload and `font-display`), UC-42 and UC-43 (scroll-linked work and loops) in `designer-pipeline skill --reference ui-craft-sources --section review-checklist`, and name behaviours with `designer-pipeline skill --reference engineering-vocabulary --section rendering-and-performance`. For field data, the product wires `web-vitals` as `designer-pipeline skill --reference feedback-loop --section passive-signals` describes.
4. Fix the causes, run the same two commands again, and report CLS, LCP, INP and transferred bytes before and after at each width. Say plainly that these are lab numbers on emulated slow 4G and a slowed CPU, and that INP covers only the controls the pass clicked; field data comes from `web-vitals`.
5. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/performance-cheatsheet.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
