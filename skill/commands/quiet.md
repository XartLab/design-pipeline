---
description: "Remove the motion a surface does not need, keeping the changes it must explain."
argument-hint: "<surface or page to calm down>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Remove the motion a surface does not need, keeping the changes it must explain.

Request: $ARGUMENTS

## Focused edit

For a requested UI change, implement it in the project and test it in the caller. Keep active workflow decisions. Remove the unnecessary delay or movement. Keep state feedback and check that rapid input and reduced motion reach the same end state.
A review alone stays read-only.

Owner taste: before the first step, run `designer-pipeline taste match --project-root <project> --command quiet [--component <name>] [--tag <tags>] --json`. Start from what it returns and weigh it against what this work is for, as its instruction says; look at its samples. Before handing judged items to the owner, let a rule decide an item only when it is the same kind of thing for the same kind of use, and mark those `decided by <rule id>` (say `owner-edited rule` when it returns edited); hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

For remove-animations, use the matching original passage before choosing the implementation. Follow practice.action when available, or open one heading in `<skill-root>/vendor/emil-skills/upstream/skills/remove-animations/UPSTREAM-SKILL.md`. Read a local supplement only when it adds a project decision.

If the symptom needs a lookup, use `designer-pipeline route --commands --query "/design-pipeline:quiet <request>" --json`. Read the indicated check only for the affected behavior. Report the change and the evidence available. For a requested audit, specification or broader deliverable use `designer-pipeline skill --reference frontend-procedures --section quiet`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
