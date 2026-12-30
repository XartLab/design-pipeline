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

1. Use the passage relevant to this request in `<skill-root>/vendor/emil-skills/upstream/skills/ask-emil/UPSTREAM-SKILL.md` before choosing an approach. Apply it within the project's constraints. Distinguish design judgment from measured behavior.
2. Run `designer-pipeline route --query "<the user's own sentence>" --commands --json`. It scores the sentence against every command in `skill/commands/commands.json`, planned ones included, and returns `command`, `invoke`, `built`, `summary` the scored `candidates` and at most one `practice`; nothing is written.
3. On `status: ready`, give the command and why it fits. Use the returned practice for one concrete suggestion when present. Describe inferred and local advice as Design Pipeline's own. Mention missing inputs only if necessary. Do not execute the suggested command. If unbuilt, say so and name the closest built candidate.
4. On `needs-clarification` with a `menu`, choose the command whose example is closest to what the user described and route again with its name. With tied `candidates`, ask one question that tells them apart, using their summaries, and route again on the answer. Ask what the user wants to end up with (a look, a motion, a check, a fix) only when the sentence leaves that open. On `confidence: low`, keep the command only if its summary covers the request; otherwise choose from the `menu`.
5. A whole page, product or film is a deliverable, not one command: run `designer-pipeline route --query "<brief>"` without `--commands` and follow the job plan it returns.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
