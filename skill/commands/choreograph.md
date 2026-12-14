---
description: "Make several elements move as one: order, stagger, shared curve, one owner."
argument-hint: "<the elements that move together>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Make several elements move as one: order, stagger, shared curve, one owner.

Request: $ARGUMENTS

## Focused edit

For a requested local UI change, implement it in the project and test it in the caller. Keep active workflow decisions. Coordinate the affected elements on one timeline. Check the first useful action, a rapid repeat and the reduced-motion result.
Report the change and what you verified, then stop. Use the full procedure below for a requested audit, specification or broader deliverable. A review alone stays read-only.

## Full procedure

Deliver: A choreography table (member, start, delay, duration, curve, origin) taken from the project tokens, the implementation with one owner, and the slowed lapse report with the measured start gaps, end time and distinct curves.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Steps:

1. Read `designer-pipeline skill --reference animation-opportunity-and-review --section 7-choreographing-several-elements` and `designer-pipeline skill --reference ui-transition-rules --section tr-04--entrance-and-exit-have-one-coordination-owner`. If whether the group should move at all is not settled, run `/design-pipeline:motion` first.
2. Write the table before code: order by what is read first, one curve token, durations from the duration scale (at most two distinct), one origin and direction. Compute the delays with `stagger(n, { kind: "list", stepMs: 30, cap: 8 })` from `skill/tools/rule-model/rule-model.cjs`; closing runs in reverse and shorter.
3. Implement it with one owner: a parent state or one timeline starts every member in the same turn, nothing starts itself on mount. Reversing retargets every member together; reduced motion drops stagger and travel for one opacity change.
4. Measure: `node <skill-root>/scripts/capture-motion.cjs lapse --url <page> --selector <trigger> --targets <n> --output .design-pipeline/lapse-<name>`. Read `sequence` in lapse.json: the order, `stepsMs` against the 30 ms aim and the 80 ms limit, `endMs` against the budget, `distinctEasings` against one token. Then `designer-pipeline verify interrupt --url <page> --selector <trigger>`.
5. Report measured and judged apart. Watching `lapse.html` at 0.25x and then at speed, to decide whether the group reads as one gesture, is judgment and stays "not verified" until the user accepts it.
6. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/skills/choreograph/UPSTREAM-SKILL.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
