---
description: "Implement or review a Swift component using the existing target and its concurrency model."
argument-hint: "<Swift view or issue>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Implement or review a Swift component using the existing target and its concurrency model.

Request: $ARGUMENTS

Deliver: A scoped edit or review, the behavior exercised and any checks that still need a device or toolchain.

Judged job: say which findings are judgment; nothing here is measured.

Steps:

1. Inspect the target, deployment settings and a caller. Check the available Swift version before adopting a newer feature.
2. Use the matching passage of `<skill-root>/vendor/emil-skills/upstream/skills/write-swift/UPSTREAM-SKILL.md` for the relevant state, ownership or concurrency decision.
3. Keep state with its owner and preserve the existing public API where possible. Respect review-only requests.
4. Use the project's build and a focused test when available. Report which target ran. Leave unavailable toolchain and device checks explicitly unverified.

Owner taste: before handing judged items to the owner, run `designer-pipeline taste match --project-root <project> --command swift [--component <name>] [--tag <tags>] --json`. Apply each rule to the items it covers and mark them `decided by <rule id>` (say `owner-edited rule` when it returns edited); hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
