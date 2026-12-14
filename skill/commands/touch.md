---
description: "Touch targets, gestures and accessibility measured on the page: sizes, focus, names, contrast."
argument-hint: "<page or component>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Touch targets, gestures and accessibility measured on the page: sizes, focus, names, contrast.

Request: $ARGUMENTS

## Focused edit

For a requested local UI change, implement it in the project and test it in the caller. Keep active workflow decisions. Preserve the visible icon. Test the center, the edge and the gap to its neighbor with real hit testing, then check keyboard focus.
Report the change and what you verified, then stop. Use the full procedure below for a requested audit, specification or broader deliverable. A review alone stays read-only.

## Full procedure

Deliver: Per touch and accessibility item: the audit that measures it, the measured value at 390 and 1280 px, the threshold and the fix; then a list of what the audit cannot see, marked not verified.

Computed job: every result is measured; report the numbers.

Steps:

1. Run `designer-pipeline verify interaction --page <page.html>` (both widths). To hold primary controls to 44 px instead of the 24 px floor, copy the written probe to a new name and set `thresholds.minTargetPx` to 44 (a token may raise the floor, never lower it); run the copy with `--probe`.
2. In the copy, declare `declare.touch` for controls that restyle on hover (`expectTapHighlight`: `none` when the page removes the tap highlight) and `declare.controlContainers` for toolbars and input groups, then rerun.
3. Report one row per item from the audit that measures it: hit area (`audit.target-size`), spacing between targets (`audit.control-gap`), inset from container edges (`audit.control-inset`), hover only for a mouse and tap highlight (`audit.touch-hover`), visible focus and state contrast (`audit.state-contrast`), text contrast (`audit.text-contrast`), reflow at 390 px (`audit.horizontal-overflow`, `audit.viewport-bounds`), text floor (`audit.font-size`), heading order (`audit.heading-levels`), reduced motion (`audit.reduced-motion`). Each row has the measured value, the threshold and the fix.
4. List what no audit measures and mark it not verified, never passed: accessible names, keyboard order and traps, gestures that need a pointer alternative, screen-reader flow (UC-08 to UC-11 and UC-19 in `designer-pipeline skill --reference ui-craft-sources --section review-checklist`). Re-run after fixing and report the same rows.
5. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/ui-cheatsheet.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
