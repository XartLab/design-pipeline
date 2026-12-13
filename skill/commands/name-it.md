---
description: "The exact word for an effect described loosely, so the next prompt can use it."
argument-hint: "<describe the effect>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

The exact word for an effect described loosely, so the next prompt can use it.

Request: $ARGUMENTS

Deliver: The term, a one-line definition and a prompt that uses it.

Judged job: say which findings are judgment; nothing here is measured.

Steps:

1. Run `designer-pipeline skill --reference motion-vocabulary --list` and read the matching `--section`; for a visual or layout word use the `words` command, for an engineering word `eng-words`.
2. Answer with the term, one line of definition and one sentence the user can paste into a prompt. If two terms fit, give both and the difference in one line.
3. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/skills/animation-vocabulary/UPSTREAM-SKILL.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.

Note: Motion terms here; visual and layout terms are `words`, engineering terms `eng-words`.
