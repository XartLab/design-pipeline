---
description: "Decide whether something should move, then pick purpose, properties, curve, duration and interruption, and implement it."
argument-hint: "<what should move>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Decide whether something should move, then pick purpose, properties, curve, duration and interruption, and implement it.

Request: $ARGUMENTS

## Focused edit

For a requested local UI change, implement it in the project and test it in the caller. Keep active workflow decisions. Tie movement to the real trigger and direct it toward the resulting state. Check a fast repeat and reduced motion.
Report the change and what you verified, then stop. Use the full procedure below for a requested audit, specification or broader deliverable. A review alone stays read-only.

## Full procedure

Deliver: Either no animation with the reason, or the implementation with the curve and duration taken from the project's tokens.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Steps:

1. Read `designer-pipeline skill --reference animation-thinking --list`, then only the sections for this decision; for ordinary state changes also `ui-transition-rules`.
2. Decide in order: should it move at all (frequency), purpose, properties (transform and opacity first), curve, duration, interruption, exit.
3. Take curves and durations from the project's motion tokens; never invent a cubic-bezier.
4. Implement it, then run `/design-pipeline:interrupt` on the page to check it can be interrupted.
5. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/skills/animate/UPSTREAM-SKILL.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
