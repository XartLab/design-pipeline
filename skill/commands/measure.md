---
description: "Run the page in a real browser: keyboard, focus, overflow, hit areas, with a measured value and a fix per problem."
argument-hint: "<page or component>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Run the page in a real browser: keyboard, focus, overflow, hit areas, with a measured value and a fix per problem.

Request: $ARGUMENTS

Deliver: Measured findings with fixes; re-run after fixing.

Computed job: every result is measured; report the numbers.

Steps:

1. Write the probe (`interaction.json`) as `references/ui-craft-sources.md` describes, then run `designer-pipeline verify interaction --probe interaction.json`.
2. Report each finding with its measured value and fix; re-run the same probe after fixing.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
