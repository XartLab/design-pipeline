---
description: "Interface copy without slop: no invented proof, labels that say what happens, real data."
argument-hint: "<page, component or copy text>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Interface copy without slop: no invented proof, labels that say what happens, real data.

Request: $ARGUMENTS

## Focused edit

For a requested UI change, implement it in the project and test it in the caller. Keep active workflow decisions. Edit the visible wording at the point of action. Confirm the label still describes the outcome and the accessible name agrees.
A review alone stays read-only.

If the symptom needs a lookup, use `designer-pipeline route --commands --query "/design-pipeline:copy <request>" --json`. Read the indicated check only for the affected behavior. Report the change and the evidence available. For a requested audit, specification or broader deliverable use `designer-pipeline skill --reference frontend-procedures --section copy`.

Owner taste: before handing judged items to the owner, run `designer-pipeline taste match --project-root <project> --command copy [--component <name>] [--tag <tags>] --json`. Apply each rule to the items it covers and mark them `decided by <rule id>` (say `owner-edited rule` when it returns edited); hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
