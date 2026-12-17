---
description: "Turn a design correction into a test, local rule or focused skill draft."
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Turn a design correction into a test, local rule or focused skill draft.

Request: $ARGUMENTS

Deliver: Owner verdicts recorded in the project's taste store and rules distilled from them, each citing the verdicts it came from; a proposed test or a focused skill draft where a check or a skill fits better.

Judged job: say which findings are judgment; nothing here is measured.

Steps:

1. Use the passage relevant to this request in `<skill-root>/vendor/emil-skills/upstream/skills/learn-taste/UPSTREAM-SKILL.md` before choosing an approach. Apply it within the project's constraints. Distinguish design judgment from measured behavior.
2. Record each correction or answer the owner gave as a verdict, in their words: `designer-pipeline taste verdict` with the command, component, tags, artifact and measured values (`designer-pipeline skill --reference taste-rules --section verdicts`). When asked to learn from the session, collect the owner's corrections, edits, repeated requests and reverts within this task first.
3. Distill: run `designer-pipeline taste distill --project-root <project> --json`, propose rules by `designer-pipeline skill --reference taste-rules --section distill` (two consistent verdicts or one the owner stated, the owner's words as the quote, the narrowest context), and apply the proposals file. Never invent a reason; a verdict without one makes no rule.
4. Where a violation can be found by matching code, propose a check first (lint rule, token restriction, test) beside the rule.
5. For a requested skill draft, state the trigger, decision, reason, exception and one check. Try it against one matching request and a nearby non-match. Keep it local unless the user requests broader installation.
6. Report each new rule with its id and cited verdicts; the owner deletes what they disagree with (`taste delete`).

Owner taste: before handing judged items to the owner, run `designer-pipeline taste match --project-root <project> --command learn [--component <name>] [--tag <tags>] --json`. Apply each rule to the items it covers and mark them `decided by <rule id>`; hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
