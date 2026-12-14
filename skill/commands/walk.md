---
description: "Walk each task on the built screen with real input and prove who was affected, how often, and that nothing was lost."
argument-hint: "<the built page and its tasks>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Walk each task on the built screen with real input and prove who was affected, how often, and that nothing was lost.

Request: $ARGUMENTS

Deliver: Per task: the journey that drives it (kept in the probe file) and its result; each observation sorted as defect (with the step that now catches it), suggestion (before and after at the same state) or unverified; and a plain statement when a task has no defect.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Steps:

1. Read `designer-pipeline skill --reference ui-structure --section journey-probe` (how to write and run a journey, with an example) and `designer-pipeline skill --reference ui-structure --section render` (how to sort what you find). Take the task cards from `/design-pipeline:rank`, or write them now: object, check, act, proof for each task.
2. Write the probe file: `designer-pipeline verify interaction --page <page.html> --fonts "<families the page uses>"` creates `interaction.<page>.json` beside the page with the audit probe and runs it. Add one journey per task to its `probes`, asserting each card's Proof line in the words the screen shows, and what must not change (read-only and unselected rows, typed input after a failure).
3. In each journey change one thing mid-task that a label must keep up with: a filter after selecting, a second press, a retry after a failure. Assert `reachable` on the control the person needs next.
4. Run `designer-pipeline verify interaction --probe <file>`. A failed step is a defect and the journey that caught it stays in the file. Fix the page, not the assertion. Also press what no journey covers yet and read every result line and log entry as a user would: does it say what happened, to whom, and what failed?
5. Look at each state at 1280 and 390 wide and sort what you see into defect, suggestion or unverified. A page with no defect is reported as such; do not pad the list. To change anything hand over to `/design-pipeline:tune`. Read `designer-pipeline skill --reference ui-structure --section feedback-and-motion` when a control animates and `designer-pipeline skill --reference ui-structure --section contextual-actions` when actions follow a selection.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
