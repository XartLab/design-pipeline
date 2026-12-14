---
description: "Walk each task on the built screen with real input and prove who was affected, how often, and that nothing was lost."
argument-hint: "<the built page and its tasks>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Walk each task on the built screen with real input and prove who was affected, how often, and that nothing was lost.

Request: $ARGUMENTS

Deliver: Per task: the journey that drives it and its result; each observation sorted as defect (with the assertion that now catches it), suggestion (before and after at the same state) or unverified; and what was left unchanged because it already read correctly.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Steps:

1. Read `designer-pipeline skill --reference ui-structure --section render` and the journey rules: `designer-pipeline skill --reference stages --section stage-4-tasks`. Take the task cards from `/design-pipeline:rank`, or write them now.
2. Add one journey per task to the page's probe file (the one `designer-pipeline verify interaction --page <page.html>` writes; run it afterwards with `--probe`). Drive real input (`click`, `key`, `type`) and assert the visible proof on each card: the result line, the affected rows, the count. Assert `reachable` on the control a person needs next.
3. Run it. A failed step is a defect: wrong object, scope unlike its label, a repeat submit, lost input, a covered control. Fix the page, not the assertion.
4. Look at the screenshots of each state at both widths and sort what you see: defect, suggestion or unverified. A suggestion gets a before and after at the same state; the owner decides.
5. To change anything, hand over to `/design-pipeline:tune`: one cause at a time, kept only if the observation is gone and nothing sharing the element regressed. Read `designer-pipeline skill --reference ui-structure --section feedback-and-motion` when a control animates, and `designer-pipeline skill --reference ui-structure --section contextual-actions` when actions follow a selection.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
