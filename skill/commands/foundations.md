---
description: "The design fundamentals a screen is judged by: hierarchy, alignment, rhythm, contrast, density."
argument-hint: "<page or screen>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

The design fundamentals a screen is judged by: hierarchy, alignment, rhythm, contrast, density.

Request: $ARGUMENTS

Deliver: A scorecard of five fundamentals (hierarchy, alignment, rhythm, contrast, density): per fundamental the measured findings with their values, then one judged line; it ends in one fix list, measured fixes first.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Steps:

1. Run `designer-pipeline verify interaction --page <page.html>`. Contrast (`audit.text-contrast`, `audit.state-contrast`), heading order (`audit.heading-levels`) and the type floor need no declaration. Then add to the written `interaction.<page>.json`: `declare.alignGroups` (items that should share an edge), `declare.stacks` and `declare.scales` for `gap` and `padding` (the project's spacing tokens, or a `references/scales.json` preset the owner names) and `declare.primaryZones` (one main action per zone); run it again with `--probe interaction.<page>.json`.
2. Before rendering anything, lint the source: `node <skill-root>/tools/design-lint/design-lint.cjs --root <project>` (config `design-lint.json`: token files, the spacing, radius and font-size scales as `scales.json` presets or px lists, and the primitive-token pattern). Two-layer tokens: primitives (raw values with no meaning) live only in the token files; components use semantic tokens that name a role and point at a primitive per theme.
3. Run `designer-pipeline composition capture --url <page> --output .design-pipeline/foundations`, then `designer-pipeline verify composition --image .design-pipeline/foundations/screenshot.png --elements .design-pipeline/foundations/elements.json --profile ui`. Its `flat-hierarchy`, `no-focal-point`, `off-balance`, `alignment-near-miss`, `clutter` and `type-scale-sprawl` warnings are measured prompts, not verdicts.
4. Judge what no check reads with `designer-pipeline skill --reference design-review-dimensions --section dimensions` (hierarchy, craft, function) and, for density, `--reference craft-density-and-review-loop --section 2-craft-density`. Label each such line judged.
5. Report the scorecard: per fundamental the measured values (ratios, px, counts) and the judged line, then the fix list. A passing check is not visual acceptance.
6. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/ui-cheatsheet.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.

Owner taste: before handing judged items to the owner, run `designer-pipeline taste match --project-root <project> --command foundations [--component <name>] [--tag <tags>] --json`. Apply each rule to the items it covers and mark them `decided by <rule id>`; hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
