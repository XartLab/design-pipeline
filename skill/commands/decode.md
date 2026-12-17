---
description: "Read a reference screen for its decisions (what it ranks, groups and leaves plain), not its look."
argument-hint: "<reference screenshot or URL, and your own task>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Read a reference screen for its decisions (what it ranks, groups and leaves plain), not its look.

Request: $ARGUMENTS

Deliver: For one reference: its first three reads in order, the number of text levels, what is grouped, where the single accent goes, what is left plain, and the task those choices serve; then the same decisions restated in this project's tokens and components.

Judged job: say which findings are judgment; nothing here is measured.

Steps:

1. Read `designer-pipeline skill --reference ui-structure --section reading-a-reference`. Work from the screenshot itself; open the file or page, do not work from memory of the product.
2. Squint: list the first three things still visible when blurred, in order, and count the text levels.
3. Remove: for each emphasised element say what breaks if it drops a level. What survives the drop was decoration.
4. Name the task: fill a task card for the reference (`designer-pipeline skill --reference ui-structure --section task`). State whether your task is the same; if it is not, say which decisions do not transfer.
5. Restate the transferable decisions with this project's tokens and components. Carry no sizes or colours across.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
