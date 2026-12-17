---
description: "Three real, different directions for a new page or product, each with a source and a one-line reason."
argument-hint: "<what you are making>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Three real, different directions for a new page or product, each with a source and a one-line reason.

Request: $ARGUMENTS

Deliver: Three directions (type, colour, layout, density), each with where it comes from and why it fits; the chosen one recorded in DESIGN.md.

Judged job: say which findings are judgment; nothing here is measured.

Steps:

1. Read only `designer-pipeline skill --reference design-direction-library --list`, then the sections the task needs.
2. Make three directions that differ in type, layout and density, not only in colour. Each names its source (designer, product or style pack) and one sentence on why it fits this product.
3. Compare with the user's recent deliveries in the project; replace a direction that repeats one.
4. Stop and let the user pick. Record the pick in DESIGN.md only after they choose.

Owner taste: before handing judged items to the owner, run `designer-pipeline taste match --project-root <project> --command directions [--component <name>] [--tag <tags>] --json`. Apply each rule to the items it covers and mark them `decided by <rule id>`; hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
