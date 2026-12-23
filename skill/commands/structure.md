---
description: "Lay out two or three ways to organise the same task, ruling out any that can do the wrong thing."
argument-hint: "<the task, its data and rules>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Lay out two or three ways to organise the same task, ruling out any that can do the wrong thing.

Request: $ARGUMENTS

Deliver: Two or three structures for one task with the same data and rules: first action, path to done, likely mistake and recovery for each; which are ruled out and why; a recommendation labelled as prediction or observation.

Judged job: say which findings are judgment; nothing here is measured.

Steps:

1. Read `designer-pipeline skill --reference ui-structure --section structure`. Fix the task, the data, the permissions and the submit rules in writing before drawing anything.
2. Give each candidate a different organising principle (act in the row, review exceptions first, select then act). A renamed button or a new palette is the same candidate; replace it.
3. For each: first action, path to completion, the likely mistake and how the person recovers. Rule out any that can hit the wrong object, exceed a permission, submit twice, lose input or hide a needed control.
4. Compare the rest by recovery, then steps and reading load, then what it costs to build from existing components. Step counts without people trying it are a prediction; say so.
5. Stop and let the owner pick. To show them side by side use the direction preview: `designer-pipeline skill --reference direction-preview --section preview-surface`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
