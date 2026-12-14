---
description: "Drag, swipe and pull that follow the finger 1:1 and settle with momentum."
argument-hint: "<what is dragged, swiped or pulled>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Drag, swipe and pull that follow the finger 1:1 and settle with momentum.

Request: $ARGUMENTS

## Focused edit

For a requested local UI change, implement it in the project and test it in the caller. Keep active workflow decisions. Use the existing pointer surface and handle cancellation. Verify a short drag, a committed drag and the equivalent keyboard action.
Report the change and what you verified, then stop. Use the full procedure below for a requested audit, specification or broader deliverable. A review alone stays read-only.

## Full procedure

Deliver: The gesture implemented 1:1 with pointer capture, axis lock, velocity projection, edge resistance and an interruptible settle; the arithmetic as tested pure functions; the probe and interrupt reports. Feel is left to a touch device.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Steps:

1. Read `designer-pipeline skill --reference web-motion --section gestures-drag-swipe-and-pull` and `designer-pipeline skill --reference mobile-web --section 4-tap-latency-and-touch-action`; for sortable lists also the `insertionIndex` and `neighbourShift` rows of `designer-pipeline skill --reference math-first-rules --list`.
2. Decide before coding: the axes (and so `touch-action`), the limits and snap points, what dismisses (distance or speed, about 0.1 px/ms as a starting value), the friction time constant and the settle spring, all in the project's tokens, and the button or key that does the same job.
3. Write the arithmetic as pure functions and test them with properties: edge resistance `D * over / (over + D)` has slope 1 at the limit and stays under `D`; the projected end is `position + velocity * tau`; the snap or dismissal choice reads the projected end, not the position; the settle starts from the release position and velocity, so the step at release is zero.
4. Implement on pointer events with `setPointerCapture`, `transition: none` while down, `pointercancel` and `lostpointercapture` treated as release, and a grab during the settle. Then measure: a motion probe in `interaction.json` (`input: pointer-sweep`, `expect.response: "spring"`; shape in `designer-pipeline skill --reference workflow-web --list`) run with `designer-pipeline verify interaction --probe interaction.json`, `designer-pipeline verify interrupt --url <page> --selector <trigger>` for the settle, and `designer-pipeline verify interaction --page <page.html>` for hit areas and reduced motion.
5. Report the property tests and measurements apart from the judged parts: how it feels under a finger and whether the edge resistance reads as natural, both on a real touch device.
6. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/skills/gestures/UPSTREAM-SKILL.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
