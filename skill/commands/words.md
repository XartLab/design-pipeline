---
description: "The exact visual and layout term for what is described loosely."
argument-hint: "<describe the look or layout>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

The exact visual and layout term for what is described loosely.

Request: $ARGUMENTS

Deliver: The term, a one-line definition, where the pipeline checks it, and a sentence to paste into a prompt.

Judged job: say which findings are judgment; nothing here is measured.

Steps:

1. Find the matching line in `designer-pipeline skill --reference design-vocabulary --list`, then read that section; terms carry Chinese aliases. Motion effects go to `/design-pipeline:name-it`.
2. Answer with the term, its one-line definition, where it is checked (audit id, composition code, or judged) and one sentence the user can paste into a prompt. If two terms fit, give both and the difference in one line.

Owner taste: before handing judged items to the owner, run `designer-pipeline taste match --project-root <project> --command words [--component <name>] [--tag <tags>] --json`. Apply each rule to the items it covers and mark them `decided by <rule id>`; hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
