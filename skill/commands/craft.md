---
description: "The design-engineering checklist a polished interface passes, applied to one surface."
argument-hint: "<page, screen or component>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

The design-engineering checklist a polished interface passes, applied to one surface.

Request: $ARGUMENTS

Deliver: One fix list for the surface: each item of the design-engineering checklist marked measured (audit code and value) or judged (with the reason), then the fix, measured items first.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Steps:

1. Fix the scope to one surface, then read the rules it will be held to: `designer-pipeline skill --reference ui-craft-sources --section measured-audit` (what the browser decides) and `designer-pipeline skill --reference ui-craft-sources --section review-checklist` (the UC rows nothing measures). For CSS items read `designer-pipeline skill --reference good-css --section interaction--8` and `--section scroll-and-viewport--6`; for the order of finishing work, `designer-pipeline skill --reference refine-intents --section Polish`.
2. Measure first: copy the probe `designer-pipeline verify interaction --page <page.html>` writes next to the page to a new name and run that copy with `--probe` (a rerun of `--page` overwrites the written one), adding the declarations each `not-declared` coverage entry asks for that the surface needs (`declare.touch`, `declare.stateRooms`, `declare.controlContainers`, `declare.stacks`, `declare.wrapText`, `declare.scales`). Add `--stress` for the worst-case content pass. Every finding carries its audit code, viewport, measured value and fix.
3. Walk the UC rows that apply and mark each one measured (name the audit code that covers it, for example UC-08 focus: `audit.state-contrast`; UC-04 interruption: `designer-pipeline verify interrupt --url <page>`; UC-06 reduced motion: `audit.reduced-motion`), judged (read from the render or source, say what was looked at), or not applicable (say why). A row with neither a measurement nor a stated judgment is not covered.
4. For a judgment call, use `designer-pipeline skill --reference emil-tutorials --section design-judgment`. Distinguish Emil’s principles from the reviewing model’s preference. Tie the recommendation to an observable detail, explain the tradeoff and keep working choices intact. Do not turn a preference into an audit failure.
5. Deliver one fix list in two parts, kept apart: Measured (code, value, threshold, fix) and Judged (UC id, observation, fix, severity). End by saying which checks could not run. The result is Component Conformance evidence; it never claims Visual Acceptance, and a clean audit does not mean the surface is finished.
6. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/skills/emil-design-eng/UPSTREAM-SKILL.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
