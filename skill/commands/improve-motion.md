---
description: "Audit every animation on a page and write an ordered, measured plan to fix it."
argument-hint: "<page url or html file>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Audit every animation on a page and write an ordered, measured plan to fix it.

Request: $ARGUMENTS

Deliver: An ordered plan: each animation with its measured duration, curve, properties, interruption and reduced-motion result, the fix with the token to use and the check that confirms it, broken first. Nothing is changed until the user picks items.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Owner taste: before the first step, run `designer-pipeline taste match --project-root <project> --command improve-motion [--component <name>] [--tag <tags>] --json`. Start from what it returns and weigh it against what this work is for, as its instruction says; look at its samples. Before handing judged items to the owner, let a rule decide an item only when it is the same kind of thing for the same kind of use, and mark those `decided by <rule id>` (say `owner-edited rule` when it returns edited); hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

Steps:

1. Use the passage relevant to this request in `<skill-root>/vendor/emil-skills/upstream/skills/improve-animations/UPSTREAM-SKILL.md` before choosing an approach. Apply it within the project's constraints. Distinguish design judgment from measured behavior.
2. Find the animations without hand-writing a probe: `designer-pipeline verify interaction --page <page.html>` for `audit.motion-properties` and `audit.reduced-motion`, and `designer-pipeline verify interrupt --url <page> --output .design-pipeline/interrupt.json`, which lists every animated trigger and which ones snap, jump or ignore input.
3. For each trigger worth planning, read its numbers: `node <skill-root>/scripts/capture-motion.cjs lapse --url <page> --selector <trigger> --output .design-pipeline/lapse-<name>` (active time, declared and fitted curve, overshoot, stalls) and, for the ones that look heavy, `perf` with the same flags (property tier, lost frames under a 4x CPU throttle).
4. Compare each duration and curve with the project's motion tokens (`MOTION.md`, `designer-pipeline skill --reference motion-foundation --list`); a value that is on no token is a finding with the nearest token named.
5. Order the plan as `designer-pipeline skill --reference animation-opportunity-and-review --section 8-what-each-review-item-is-read-by` says: broken first, then measured violations, then budget and curve mismatches, then judged simplifications (run `/design-pipeline:quiet` for those). Each item carries target, measured value, token, allowed change and the check that confirms it. Measured and judged items stay in separate columns.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
