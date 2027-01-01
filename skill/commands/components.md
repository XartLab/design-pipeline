---
description: "Design a component: anatomy, variants, states, sizes and its contract."
argument-hint: "<component>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Design a component: anatomy, variants, states, sizes and its contract.

Request: $ARGUMENTS

## Focused edit

For a requested UI change, implement it in the project and test it in the caller. Keep active workflow decisions. Prefer a prop, slot or callback in the caller. Extend the component for a missing behavior. Keep the default and one existing caller working. For sorting, verify row identity, the row action and reset. For refresh, keep the filter and exercise retry.
A review alone stays read-only.

Owner taste: before the first step, run `designer-pipeline taste match --project-root <project> --command components [--component <name>] [--tag <tags>] --json`. Start from what it returns and weigh it against what this work is for, as its instruction says; look at its samples. Before handing judged items to the owner, let a rule decide an item only when it is the same kind of thing for the same kind of use, and mark those `decided by <rule id>` (say `owner-edited rule` when it returns edited); hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

If the symptom needs a lookup, use `designer-pipeline route --commands --query "/design-pipeline:components <request>" --json`. Read the indicated check only for the affected behavior. Report the change and the evidence available. For a requested audit, specification or broader deliverable use `designer-pipeline skill --reference frontend-procedures --section components`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
