---
description: "Review the motion in a diff or page strictly: purpose, curve, duration, interruption, reduced motion."
argument-hint: "<diff, page url or component>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Review the motion in a diff or page strictly: purpose, curve, duration, interruption, reduced motion.

Request: $ARGUMENTS

Deliver: A review table, hard first: each animation with its measured values (active time, fitted curve, properties, interruption, reduced motion) and a verdict of Introduced, Regression or Pre-existing; the judged findings listed apart; and what only a person on a device can accept.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Owner taste: before the first step, run `designer-pipeline taste match --project-root <project> --command review-motion [--component <name>] [--tag <tags>] --json`. Start from what it returns and weigh it against what this work is for, as its instruction says; look at its samples. Before handing judged items to the owner, let a rule decide an item only when it is the same kind of thing for the same kind of use, and mark those `decided by <rule id>` (say `owner-edited rule` when it returns edited); hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

Steps:

1. Use the passage relevant to this request in `<skill-root>/vendor/emil-skills/upstream/skills/review-animations/UPSTREAM-SKILL.md` before choosing an approach. Apply it within the project's constraints. Distinguish design judgment from measured behavior.
2. Read `designer-pipeline skill --reference animation-opportunity-and-review --section 3-review-and-evidence-before-completion` and `--section 8-what-each-review-item-is-read-by`; for ordinary state changes also `designer-pipeline skill --reference ui-transition-rules --section manual-review-matrix`. List every animation the diff or page holds (transition, animation, animate(), motion components) before judging any.
3. Screen each one for frequency, purpose and budget (section 1 of the same guide). This is judgment; label it so. Anything that should not move at all is the first finding.
4. With a page, measure instead of reading: `designer-pipeline verify interaction --page <page.html>` (`audit.motion-properties`, `audit.reduced-motion`; fonts from DESIGN.md or `--fonts`), `designer-pipeline verify interrupt --url <page>`, and per changed trigger `node <skill-root>/scripts/capture-motion.cjs lapse --url <page> --selector <trigger> --output .design-pipeline/lapse-<name>` for active time, declared and fitted curve, then `perf` with the same flags for properties and frame pacing. With only a diff, read the code and mark every finding "inferred from code".
5. Report two lists apart. Measured: animation, value, limit, status (Introduced, Regression or Pre-existing), fix. Judged: feel, origin, ownership, cleanup, with the reason. End with the verdict by the approval rule in section 3 and the cases that need a real device. A passing check is not visual acceptance. Do not edit until the user picks rows.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
