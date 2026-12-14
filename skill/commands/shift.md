---
description: "Load the page on a slow network at two widths, record every layout shift with its cause, fix the cause, record before and after."
argument-hint: "<page url or html file>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Load the page on a slow network at two widths, record every layout shift with its cause, fix the cause, record before and after.

Request: $ARGUMENTS

## Focused edit

For a requested local UI change, implement it in the project and test it in the caller. Keep active workflow decisions. Reserve only the required space. Measure the next target before and after the actual data change, including user-triggered shifts that CLS may omit.
Report the change and what you verified, then stop. Use the full procedure below for a requested audit, specification or broader deliverable. A review alone stays read-only.

## Full procedure

Deliver: Per width: CLS, each shift with its score, what moved, the cause (content inserted above, an image without reserved size, a font swap) and the fix, with the screen before and after.

Computed job: every result is measured; report the numbers.

Steps:

1. Run `designer-pipeline verify shift --url <page> --frames .design-pipeline/shift --output .design-pipeline/shift.json`. It loads the page on a slow 4G network at 390 and 1280 px (`--widths` to change) and records every layout shift until the page has been still for 2 s.
2. Each shift comes with what moved and its cause, worked out from what changed just before it above the moved element: content inserted, an image or video that got its size on load, or a font that finished loading. `--frames` saves the screen just before and after each shift.
3. A session CLS of 0.001 or more fails by default, including accumulated small shifts; pass `--max-cls 0.1` to accept Web Vitals' "good". Report per width: CLS, and per shift its value, cause, fix and the frame pair.
4. Fix the causes (reserve the size, put late content below, match the fallback font), run the same command again and report CLS before and after at each width.
5. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/skills/fix-layout-shift/UPSTREAM-SKILL.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
