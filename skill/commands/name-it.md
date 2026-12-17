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

1. Use the passage relevant to this request in `<skill-root>/vendor/emil-skills/upstream/skills/animation-vocabulary/UPSTREAM-SKILL.md` before choosing an approach. Apply it within the project's constraints. Distinguish design judgment from measured behavior.
2. Run `designer-pipeline skill --reference motion-vocabulary --list` and read the matching `--section`; for a visual or layout word use the `words` command, for an engineering word `eng-words`.
3. Answer with the term, one line of definition and one sentence the user can paste into a prompt. If two terms fit, give both and the difference in one line.

Owner taste: before handing judged items to the owner, run `designer-pipeline taste match --project-root <project> --command name-it [--component <name>] [--tag <tags>] --json`. Apply each rule to the items it covers and mark them `decided by <rule id>`; hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.

Note: Motion terms here; visual and layout terms are `words`, engineering terms `eng-words`.
