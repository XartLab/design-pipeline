---
description: "Decide whether something should move, then pick purpose, properties, curve, duration and interruption, and implement it."
argument-hint: "<what should move>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Decide whether something should move, then pick purpose, properties, curve, duration and interruption, and implement it.

Request: $ARGUMENTS

## Focused edit

For a requested UI change, implement it in the project and test it in the caller. Keep active workflow decisions. Tie movement to the real trigger and direct it toward the resulting state. Check a fast repeat and reduced motion.
A review alone stays read-only.

For animate, use the matching original passage before choosing the implementation. Follow practice.action when available, or open one heading in `<skill-root>/vendor/emil-skills/upstream/skills/animate/UPSTREAM-SKILL.md`. Read a local supplement only when it adds a project decision.

If the symptom needs a lookup, use `designer-pipeline route --commands --query "/design-pipeline:motion <request>" --json`. Read the indicated check only for the affected behavior. Report the change and the evidence available. For a requested audit, specification or broader deliverable use `designer-pipeline skill --reference frontend-procedures --section motion`.

Owner taste: before handing judged items to the owner, run `designer-pipeline taste match --project-root <project> --command motion [--component <name>] [--tag <tags>] --json`. Apply each rule to the items it covers and mark them `decided by <rule id>` (say `owner-edited rule` when it returns edited); hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
