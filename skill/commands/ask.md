---
description: "Describe the situation in a sentence; get the one command to run next."
argument-hint: "<describe the situation in a sentence>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Describe the situation in a sentence; get the one command to run next.

Request: $ARGUMENTS

Deliver: One command with the reason and a relevant check when available, or a single question to distinguish candidates.

Computed job: every result is measured; report the numbers.

Steps:

1. Run `designer-pipeline route --query "<the user's own sentence>" --commands --json`. It scores the sentence against every command in `skill/commands/commands.json`, planned ones included, and returns `command`, `invoke`, `built`, `summary` the scored `candidates` and at most one `practice`; nothing is written.
2. On `status: ready`, give the command and why it fits. Use the returned practice for one concrete suggestion when present. Describe inferred and local advice as Design Pipeline's own. Mention missing inputs only if necessary. Do not execute the suggested command. If unbuilt, say so and name the closest built candidate.
3. On `needs-clarification`, ask one question that tells the top `candidates` apart, using their summaries, and route again on the answer. With no candidates, ask what the user wants to end up with (a look, a motion, a check, a fix).
4. A whole page, product or film is a deliverable, not one command: run `designer-pipeline route --query "<brief>"` without `--commands` and follow the job plan it returns.
5. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/skills/ask-emil/UPSTREAM-SKILL.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
