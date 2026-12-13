---
description: "Turn this session's design corrections into checks, or one-line rules when no check can express them."
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Turn this session's design corrections into checks, or one-line rules when no check can express them.

Request: $ARGUMENTS

Deliver: Proposed checks and rules with their reasons; only approved ones are written.

Judged job: say which findings are judgment; nothing here is measured.

Steps:

1. Collect corrections from this session: explicit ones, the user's own edits to your code, repeated nudges, reverts.
2. Keep only those a fresh agent would repeat elsewhere in this project.
3. For each, propose a check first (lint rule, token restriction, test); otherwise one sentence with its reason, written where the project keeps its rules.
4. Propose, then stop. Write only what the user approves; mark a guessed reason as inferred and ask.
5. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/skills/learn-taste/UPSTREAM-SKILL.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
