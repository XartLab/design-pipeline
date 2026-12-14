---
description: "The last ten percent: hit areas, focus, hover, press, copy, empty and loading details."
argument-hint: "<page, screen or flow to finish>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

The last ten percent: hit areas, focus, hover, press, copy, empty and loading details.

Request: $ARGUMENTS

## Focused edit

For a requested UI change, implement it in the project and test it in the caller. Keep active workflow decisions. Change the specific affordance. Exercise its actual trigger twice, including keyboard activation or a reversal, and verify the next target and focus.
A review alone stays read-only.

If the symptom needs a lookup, use `designer-pipeline route --commands --query "/design-pipeline:polish <request>" --json`. Read the indicated check only for the affected behavior. Report the change and the evidence available. For a requested audit, specification or broader deliverable use `designer-pipeline skill --reference frontend-procedures --section polish`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
