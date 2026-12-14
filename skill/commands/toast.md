---
description: "Toasts and transient notifications: placement, stacking, timing, pause on hover, swipe away, announced."
argument-hint: "<what the toast says and when it appears>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Toasts and transient notifications: placement, stacking, timing, pause on hover, swipe away, announced.

Request: $ARGUMENTS

## Focused edit

For a requested local UI change, implement it in the project and test it in the caller. Keep active workflow decisions. Bind progress, success and failure to one operation. Verify that retry updates the intended notification and concurrent operations remain distinct.
Report the change and what you verified, then stop. Use the full procedure below for a requested audit, specification or broader deliverable. A review alone stays read-only.

## Full procedure

Deliver: Toast behaviour decided and implemented: kind and dismiss time from the rule model, placement, stacking, pause-and-resume timer, swipe dismissal and the live region; measured checks listed apart from the hand tests (screen reader, touch).

Report measured checks and judgment separately; a passing check is not visual acceptance.

Steps:

1. Ask the rule model whether it is a toast: `node -e "console.log(require('./skill/tools/rule-model/rule-model.cjs').chooseFeedback({ cause: 'own-now', need: 'none' }))"` with the real cause and need. A kind other than a toast (inline, notification, confirm-before, badge), or null, is the answer; say so and stop.
2. Read `designer-pipeline skill --reference toast --list`. Fix the placement (one fixed place, inside the window less 16 px, above sticky bars and the safe-area inset; `placeOverlay` computes the rect), the stack cap, and the dismiss time from the kind (an action or error never times out; a timed toast lasts at least 5 s, UC-19).
3. Implement: an empty live region in the page at load with `role="status"` (`alert` only for an error that must interrupt), no focus taken, a timer that pauses on hover, focus and a hidden document and resumes with the time left, swipe dismissal per `designer-pipeline skill --reference web-motion --section gestures-drag-swipe-and-pull`, a named close button of at least 24 px, and enter and exit from the project tokens with an opacity-only reduced-motion form.
4. Measure with a probe: `audit.overlay-room` (`declare.overlays` with the trigger, the toast selector, `action: "click"`, the sticky bars), `audit.target-size`, `audit.reduced-motion`, `audit.motion-properties` through `designer-pipeline verify interaction --probe interaction.json`; then `designer-pipeline verify interrupt --url <page> --selector <trigger>` and `node <skill-root>/scripts/capture-motion.cjs lapse --url <page> --selector <trigger> --output .design-pipeline/lapse-toast` for the enter and exit curve.
5. Report those apart from the hand tests that stay judgment: announcement by a real screen reader, pause and resume of the timer, swipe on a touch screen, and how the placement looks.
6. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/skills/ask-sonner/UPSTREAM-SKILL.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
