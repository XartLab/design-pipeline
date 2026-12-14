---
description: "Put a product screen into each task's state and show what is ranked wrong there, with the change for each."
argument-hint: "<the screen> [for <task>] [+ apply] | apply all | apply 1, 3 | cards only <the screen>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Put a product screen into each task's state and show what is ranked wrong there, with the change for each.

Request: $ARGUMENTS

Deliver: A dev-only task switcher on the real screen (Idle and one position per task, Current / Ranked, Squint) and a report: task cards, what is ranked wrong per task with its change, decisions for the owner, and what stands. Nothing in the component changes until the owner says which findings to apply.

Judged job: say which findings are judgment; nothing here is measured.

Steps:

1. Read the whole of `<skill-root>/references/task-rank.md` and follow it as written: posture, hard rules, the six phases with their completion criteria, the required output format and the invocation variants. Do not skip a phase because the answer looks obvious from the idle screen.
2. Take colours, sizes, weights and component variants from the project's DESIGN.md and component inventory. A missing variant is a finding to report, not something to invent.
3. Stop after the report unless the request said `+ apply`. Which ranking is better is the owner's judgment, made by flipping the switcher. Next: `/design-pipeline:walk` proves the behaviour on the applied screen.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
