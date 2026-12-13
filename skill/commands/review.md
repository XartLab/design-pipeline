---
description: "Review an existing surface for template sameness, fake data, decoration without purpose and motion problems."
argument-hint: "<page, component or diff>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Review an existing surface for template sameness, fake data, decoration without purpose and motion problems.

Request: $ARGUMENTS

Deliver: A Before / After / Why table, one row per issue, hard problems first.

Judged job: say which findings are judgment; nothing here is measured.

Steps:

1. Read `designer-pipeline skill --reference anti-slop-review --section boundary`; run the mechanical lint the review names when a page or URL is available.
2. Sort findings into hard (accessibility, interaction, responsive, motion safety), contextual (needs a product reason) and preference (advisory).
3. Answer with one Before / After / Why table, hard first. Do not edit until the user picks rows.
4. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/ui-cheatsheet.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
