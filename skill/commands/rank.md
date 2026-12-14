---
description: "Rank a product screen from the task: what must be read first, what commits, what recedes."
argument-hint: "<the screen, and the task or tasks it serves>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Rank a product screen from the task: what must be read first, what commits, what recedes.

Request: $ARGUMENTS

Deliver: One task card per task (object, check, act, proof) and the hierarchy that follows from each, in the project's component and token names; for an existing screen, the smallest change per task or the reason it stands as it is.

Judged job: say which findings are judgment; nothing here is measured.

Steps:

1. Read `designer-pipeline skill --reference ui-structure --section task`. Write one card per task the screen serves, with fixture data that keeps the cards honest (same-name people, a very long value, a pending item, a read-only item).
2. Read `designer-pipeline skill --reference ui-structure --section hierarchy`. For each card decide grouping, alignment, spacing, component variant and type, in that order, stopping when the card reads correctly. Use tokens and components from the project's DESIGN.md and inventory; name them.
3. When a card turns on a choice or on a selection, read `designer-pipeline skill --reference ui-structure --section choosing-a-control` or `designer-pipeline skill --reference ui-structure --section contextual-actions` and name the control and the three selection states (none, one, several) in the card.
4. Compare the cards: say what changes rank when the task changes. If two different tasks get the same ranking, re-read the cards.
5. For an existing screen, look at a real render in each task's state before proposing anything. If a card already reads correctly at the phone and desktop widths, say so and change nothing.
6. Deliver the cards and decisions. Mark each line as taken from the project, from a reference, or your judgment. Next: `/design-pipeline:walk` proves the behaviour on the built screen.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
