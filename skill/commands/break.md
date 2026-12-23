---
description: "Feed a component or page worst-case content and report what broke, with a fix for each."
argument-hint: "<component or page>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Feed a component or page worst-case content and report what broke, with a fix for each.

Request: $ARGUMENTS

## Focused edit

For a requested UI change, implement it in the project and test it in the caller. Keep active workflow decisions. Reproduce the supplied extreme content in the real component. Keep suffixes and actions reachable, then restore ordinary data and verify it still fits.
A review alone stays read-only.

For break-ui, use the matching original passage before choosing the implementation. Follow practice.action when available, or open one heading in `<skill-root>/vendor/emil-skills/upstream/skills/break-ui/UPSTREAM-SKILL.md`. Read a local supplement only when it adds a project decision.

If the symptom needs a lookup, use `designer-pipeline route --commands --query "/design-pipeline:break <request>" --json`. Read the indicated check only for the affected behavior. Report the change and the evidence available. For a requested audit, specification or broader deliverable use `designer-pipeline skill --reference frontend-procedures --section break`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
