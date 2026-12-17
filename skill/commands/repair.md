---
description: "Front end another model wrote and the mess around it: a verified, sized repair list."
argument-hint: "<folder or scope>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Front end another model wrote and the mess around it: a verified, sized repair list.

Request: $ARGUMENTS

Deliver: Repair list (small / medium / large), plans for medium items, and what was looked at and left alone.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Steps:

1. Use the `frontend-repair` skill from XartLab/Agentskills (scanner, seven-step hunt, sizing). If it is not installed, say so and point to it.
2. Where the project has a `design-lint.json`, run `node <skill-root>/tools/design-lint/design-lint.cjs --root <project>` before and after the repair: the finding counts per rule are the repair's measured before and after for raw colours, one-off values, primitive tokens, bare HTML and component limits.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
