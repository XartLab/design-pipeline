---
description: "The design fundamentals a screen is judged by: hierarchy, alignment, rhythm, contrast, density."
argument-hint: "<page or screen>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

The design fundamentals a screen is judged by: hierarchy, alignment, rhythm, contrast, density.

Request: $ARGUMENTS

## Focused edit

For a requested UI change, implement it in the project and test it in the caller. Keep active workflow decisions. Fix only the findings the user approves, through the existing tokens. Change no copy, layout or component behaviour beyond them.
A review alone stays read-only.

If the symptom needs a lookup, use `designer-pipeline route --commands --query "/design-pipeline:foundations <request>" --json`. Read the indicated check only for the affected behavior. Report the change and the evidence available. For a requested audit, specification or broader deliverable use `designer-pipeline skill --reference frontend-procedures --section foundations`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
