---
description: "Review a branch, pull request or uncommitted change for the interface problems it introduced or regressed."
argument-hint: "<branch, PR or uncommitted change>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Review a branch, pull request or uncommitted change for the interface problems it introduced or regressed.

Request: $ARGUMENTS

Deliver: A change-scoped report: each finding marked Introduced, Regression or Pre-existing, with the surface it affects.

Judged job: say which findings are judgment; nothing here is measured.

Owner taste: before the first step, run `designer-pipeline taste match --project-root <project> --command review-change [--component <name>] [--tag <tags>] --json`. Follow the rules it returns while you work, and look at its samples. Before handing judged items to the owner, apply each rule to the items it covers and mark them `decided by <rule id>` (say `owner-edited rule` when it returns edited); hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

Steps:

1. Follow `<skill-root>/vendor/interface-discipline/upstream/skills/interface-review/UPSTREAM-SKILL.md`: resolve the change scope first, and with no change to review, ask instead of inventing one.
2. Expand the changed files to the surfaces they affect and read the removed lines as well as the added ones.
3. Mark every finding Introduced, Regression or Pre-existing, and hold the change to its stated intent.
4. Never mutate the working tree. Hand severity, consolidation and the verdict to `<skill-root>/vendor/interface-discipline/upstream/skills/better-interface/UPSTREAM-SKILL.md`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
