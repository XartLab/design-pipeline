---
description: "Interrupt every animation halfway and measure which ones jump, restart or ignore input."
argument-hint: "<page url or html file>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Interrupt every animation halfway and measure which ones jump, restart or ignore input.

Request: $ARGUMENTS

## Focused edit

For a requested local UI change, implement it in the project and test it in the caller. Keep active workflow decisions. Retarget from the current position. Reverse midway and reopen before completion. Verify the final state, hit target and focus after old callbacks would have run.
Report the change and what you verified, then stop. Use the full procedure below for a requested audit, specification or broader deliverable. A review alone stays read-only.

## Full procedure

Deliver: Per animation: interruption result (measured position jump, restart, dropped input) and the fix.

Computed job: every result is measured; report the numbers.

Steps:

1. Run `designer-pipeline verify interrupt --url <page> --output .design-pipeline/interrupt.json` (add `--selector <css>` to limit it to some triggers). It finds buttons, toggles and hover transitions itself; no probe file.
2. For each animated element it runs the change to the end and closed again, then again reversed halfway through its travel (Escape when a modal covers its trigger), and samples every frame. A jump is a frame-to-frame step over 3x the faster of the opening and closing speeds and over 4 px (or opacity over 0.15); reaching the end sooner than the uninterrupted run is a snap even under that limit.
3. Use a local demo with safe controls. If no reversal was measured, report unmeasured and check the selector and viewport. List one-way controls separately. Report each measured animation as passed or give the finding (snapped-to-end, snapped-to-start, jump, ignored) with its measured values and fix. Keyframe animations usually snap; CSS transitions and retargeting springs do not.
4. Fix the failing ones, then run the same command again; report the before and after counts.
5. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/skills/interrupt-ui/UPSTREAM-SKILL.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
