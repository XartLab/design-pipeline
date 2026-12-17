---
description: "Get unstuck creatively: borrow a far reference, invert a constraint, push one idea further."
argument-hint: "<what you are stuck on>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Get unstuck creatively: borrow a far reference, invert a constraint, push one idea further.

Request: $ARGUMENTS

Deliver: Three sparks, each one sentence plus the smallest thing to try in ten minutes: a far reference, an inverted constraint and one idea pushed further. Nothing is built.

Judged job: say which findings are judgment; nothing here is measured.

Steps:

1. State the stuck point in one line and what has been tried. Read `designer-pipeline skill --reference creative-prompting --section 11-inject-external-variation` and `--section 12-ambition-statement-instead-of-style-adjectives`.
2. Spark 1, a far reference: run `designer-pipeline direction draw --root . --medium web` and take one of the drawn styles, or a different medium or era (a printed catalogue, an instrument panel, a street sign). Name what you take from it (a rule of space, a material, a rhythm), not its surface.
3. Spark 2, an inverted constraint: name one assumption the work currently obeys (a grid, a hero, a colour, a screen count) and design the version that breaks it, with the reason it might work.
4. Spark 3, push one idea further: take the strongest existing idea and exaggerate it until it is uncomfortable, then say which part to keep.
5. Run each spark through the mirror test from `designer-pipeline skill --reference direction-preview --section versions`: would a neighbouring brief get this exact thing? If so, change one decision. Present the three and stop; the user picks one, and `/design-pipeline:directions` or `/design-pipeline:prototype` takes it from there.

Owner taste: before handing judged items to the owner, run `designer-pipeline taste match --project-root <project> --command spark [--component <name>] [--tag <tags>] --json`. Apply each rule to the items it covers and mark them `decided by <rule id>`; hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
