---
description: "Feed a component or page worst-case content and report what broke, with a fix for each."
argument-hint: "<component or page>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Feed a component or page worst-case content and report what broke, with a fix for each.

Request: $ARGUMENTS

Deliver: A fix list: scenario, what broke (measured), the fix.

Computed job: every result is measured; report the numbers.

Steps:

1. Pick scenarios from `designer-pipeline skill --reference worst-case-content`: drop axes the component cannot meet and say why.
2. Render each kept scenario as a fixture or story, using the worst value the real data can produce.
3. Run the stress audit (`verify interaction` with `stress` in the probe) and read only the overflow codes it reports.
4. Report a fix list. A scenario without evidence is not covered.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.

Note: Still needs a probe file; a one-sentence entry is planned.
