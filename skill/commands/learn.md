---
description: "Turn a design correction into a test, local rule or focused skill draft."
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Turn a design correction into a test, local rule or focused skill draft.

Request: $ARGUMENTS

Deliver: One proposed test or rule per recurring problem, or a focused skill draft when requested. Save only authorized changes.

Judged job: say which findings are judgment; nothing here is measured.

Steps:

1. Start with the specific example the user named. When asked to learn from the session, collect the user's corrections, edits, repeated requests and reverts within this task.
2. Keep only those a fresh agent would repeat elsewhere in this project.
3. For each, propose a check first (lint rule, token restriction, test); otherwise one sentence with its reason, written where the project keeps its rules.
4. For a requested skill draft, state the trigger, decision, reason, exception and one check. Try it against one matching request and a nearby non-match. Keep it local unless the user requests broader installation.
5. Keep inferred reasons explicit. Propose the draft and write only what the user authorized.
6. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/skills/learn-taste/UPSTREAM-SKILL.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
