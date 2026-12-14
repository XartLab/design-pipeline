---
description: "Review an existing surface for template sameness, fake data, decoration without purpose and motion problems."
argument-hint: "<page, component or diff>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Review an existing surface for template sameness, fake data, decoration without purpose and motion problems.

Request: $ARGUMENTS

## Focused edit

For a requested UI change, implement it in the project and test it in the caller. Keep active workflow decisions. When the user explicitly requests an edit, change only the competing cue and compare the same content before and after. Identify any remaining visual choice as judgment.
A review alone stays read-only.

If the symptom needs a lookup, use `designer-pipeline route --commands --query "/design-pipeline:review <request>" --json`. Read the indicated check only for the affected behavior. Report the change and the evidence available. For a requested audit, specification or broader deliverable use `designer-pipeline skill --reference frontend-procedures --section review`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
