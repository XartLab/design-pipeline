---
description: "The exact engineering term for a front-end behaviour described loosely."
argument-hint: "<the behaviour, in your own words>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

The exact engineering term for a front-end behaviour described loosely.

Request: $ARGUMENTS

Deliver: The exact term, a one-line meaning, the near-miss term it is not, and where the pipeline checks it (a measured audit code or command, or judged), plus one sentence to paste into a brief or ticket.

Judged job: say which findings are judgment; nothing here is measured.

Steps:

1. List the groups with `designer-pipeline skill --reference engineering-vocabulary --list`, then read only the group the description points to with `--section <timing-and-input | data-and-state | rendering-and-performance | layout-and-css>`. Match on the first column (what people say).
2. Answer with the term, its one-line meaning in the user's own words, the near-miss from the same group and how to tell them apart, and the Pipeline check column as written: a measured audit code or command, or judged.
3. If no row fits, say so and give the nearest two terms with the difference; do not coin a term. For an animation effect use `name-it` instead. Close with one sentence the user can paste into a brief or ticket that uses the term.

Owner taste: before handing judged items to the owner, run `designer-pipeline taste match --project-root <project> --command eng-words [--component <name>] [--tag <tags>] --json`. Apply each rule to the items it covers and mark them `decided by <rule id>`; hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
