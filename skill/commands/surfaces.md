---
description: "Surfaces and depth: layers, borders, shadows, radii and how they nest."
argument-hint: "<page or component>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Surfaces and depth: layers, borders, shadows, radii and how they nest.

Request: $ARGUMENTS

## Focused edit

For a requested UI change, implement it in the project and test it in the caller. Keep active workflow decisions. Use the current surface tokens. Check the affected layer over both a quiet and a dense background and preserve legibility and focus indication.
A review alone stays read-only.

Owner taste: before the first step, run `designer-pipeline taste match --project-root <project> --command surfaces [--component <name>] [--tag <tags>] --json`. Follow the rules it returns while you work, and look at its samples. Before handing judged items to the owner, apply each rule to the items it covers and mark them `decided by <rule id>` (say `owner-edited rule` when it returns edited); hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

If the symptom needs a lookup, use `designer-pipeline route --commands --query "/design-pipeline:surfaces <request>" --json`. Read the indicated check only for the affected behavior. Report the change and the evidence available. For a requested audit, specification or broader deliverable use `designer-pipeline skill --reference frontend-procedures --section surfaces`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
