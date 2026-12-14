---
description: "Pick the visual effects a design needs, then see how each ships on the target runtime: native, composed, shader or baked."
argument-hint: "<what the effects must say, and the target runtime>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Pick the visual effects a design needs, then see how each ships on the target runtime: native, composed, shader or baked.

Request: $ARGUMENTS

## Focused edit

For a requested UI change, implement it in the project and test it in the caller. Keep active workflow decisions. Add the effect only where the product has a place for it. Leave the page unchanged at rest, keep text readable while it runs, and give it a still form under reduced motion.
A review alone stays read-only.

If the symptom needs a lookup, use `designer-pipeline route --commands --query "/design-pipeline:effects <request>" --json`. Read the indicated check only for the affected behavior. Report the change and the evidence available. For a requested audit, specification or broader deliverable use `designer-pipeline skill --reference frontend-procedures --section effects`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
