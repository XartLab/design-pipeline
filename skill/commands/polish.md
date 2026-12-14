---
description: "The last ten percent: hit areas, focus, hover, press, copy, empty and loading details."
argument-hint: "<page, screen or flow to finish>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

The last ten percent: hit areas, focus, hover, press, copy, empty and loading details.

Request: $ARGUMENTS

## Focused edit

For a requested local UI change, implement it in the project and test it in the caller. Keep active workflow decisions. Change the specific affordance. Exercise its actual trigger twice, including keyboard activation or a reversal, and verify the next target and focus.
Report the change and what you verified, then stop. Use the full procedure below for a requested audit, specification or broader deliverable. A review alone stays read-only.

## Full procedure

Deliver: A before and after table for the last ten percent of one surface: measured details with values before and after the fix, then the judged details fixed or recorded with a reason.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Steps:

1. Check the starting conditions in `designer-pipeline skill --reference refine-intents --section Polish`: the path works end to end and the direction is right. If either fails, stop and say so; polish never changes the concept.
2. Measure the small details with a copy of the probe `designer-pipeline verify interaction --page <page.html>` writes (run it with `--probe`): hit areas and spacing (`audit.target-size`, `audit.control-gap`, `audit.control-inset`), focus and hover contrast (`audit.state-contrast`), controls that resize between states (`audit.state-room`), hover gating and tap highlight (`audit.touch-hover`), balanced headings and orphans (`audit.text-wrap`, `audit.last-line`), spacing and radius on the project scale (`audit.scale-adherence`, `audit.nested-radius`), number alignment (`audit.tabular-numbers`). Keep the first run's report as the before.
3. Walk the path with mouse, keyboard and touch for what no audit decides: press and busy feedback, empty, loading and error states, copy and terms. Take the rules from `designer-pipeline skill --reference interface-defaults --section forms-and-feedback`, the same guide's `--section waiting`, and the UC rows of `designer-pipeline skill --reference ui-craft-sources --section review-checklist`; note each as judged.
4. Fix across the whole path at one bar, touching only the target, then run the same probe again. Deliver a table: detail, before (measured value or judged observation), after, and the rows left open with the reason. Visual Acceptance stays with the owner.
5. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/ui-cheatsheet.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
