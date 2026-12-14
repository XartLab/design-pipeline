---
description: "Lay out two or three ways to organise the same task, ruling out any that can do the wrong thing."
argument-hint: "<the task, its data and rules>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Lay out two or three ways to organise the same task, ruling out any that can do the wrong thing.

Request: $ARGUMENTS

## Focused edit

For a requested UI change, implement it in the project and test it in the caller. Keep active workflow decisions. Change the layout inside the existing routes and components. Keep every destination reachable at each width and keep reading order the same as visual order.
A review alone stays read-only.

If the symptom needs a lookup, use `designer-pipeline route --commands --query "/design-pipeline:structure <request>" --json`. Read the indicated check only for the affected behavior. Report the change and the evidence available. For a requested audit, specification or broader deliverable use `designer-pipeline skill --reference frontend-procedures --section structure`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
