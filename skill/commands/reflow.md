---
description: "Take a wide table or long form to the phone by how its rows are used: keep columns and scroll inside, one card per row, or move to detail."
argument-hint: "<the table or form, and the tasks done on it>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Take a wide table or long form to the phone by how its rows are used: keep columns and scroll inside, one card per row, or move to detail.

Request: $ARGUMENTS

Deliver: Per table or form: how each task uses the rows (compared, handled one at a time, rarely needed), the shape chosen for the phone and why, what survives (labels, sort, filter, selection and its count, row actions, bulk scope), and measured results at the phone and desktop widths and on both sides of each switch.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Steps:

1. Read `designer-pipeline skill --reference ui-structure --section narrow-screens`. For each task list the columns it compares across rows, the fields it checks before acting, and what it never looks at.
2. Choose per task: contained sideways scroll with the first column pinned, a card per row, or a detail view. Never hide a field the task checks to remove overflow.
3. Build it and feed it long values: `designer-pipeline verify interaction --page <page.html>` writes the audit probe at 1280 and 390; rerun with `--probe` and `--stress`. Page-level sideways scroll is a defect; a contained region is a choice.
4. Prove the contained region can be travelled: a journey step asserting `reachable` on the last column's control, by keyboard and by touch. Sample both sides of each width where the layout switches shape.
5. Deliver the decision per task, the measured results, and what could not be verified. For device traps (viewport units, safe areas, input zoom) run `/design-pipeline:mobile`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
