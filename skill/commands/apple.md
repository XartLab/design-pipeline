---
description: "Apple's interface and fluid-motion principles, carried over to the web."
argument-hint: "<page, component or interaction>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Apple's interface and fluid-motion principles, carried over to the web.

Request: $ARGUMENTS

Deliver: The Apple principles that apply, each as a web rule with how it is measured or that it is judged; then the measured findings on the page with fixes, and the judged principles with what to change.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Steps:

1. Use the passage relevant to this request in `<skill-root>/vendor/emil-skills/upstream/skills/apple-design/UPSTREAM-SKILL.md` before choosing an approach. Apply it within the project's constraints. Distinguish design judgment from measured behavior.
2. Read `designer-pipeline skill --reference apple-design --list`, then only the sections the request needs (`fluid-interaction`, `visual-foundations`, `motion-restraint`).
3. Measure what the guide maps to a check: `designer-pipeline verify interaction --page <page.html>`, then for a touch surface set the HIG numbers in the written probe's thresholds (`minTargetPx` 44, `minFontPx` 11), declare `radiusPairs` and `transitions` (with `reverse` for spatial consistency), and run it with `--probe`. Run `designer-pipeline verify interrupt --url <page>` for redirection and cancel.
4. Springs: give each motion token a damping ratio and compute its overshoot with `overshoot(zeta)` from `tools/room-model/room-model.cjs` (0.8 gives 1.5%); bounce only where a gesture carries momentum.
5. Report the measured findings with fixes first, then the judged principles (1:1 tracking, velocity hand-off, rubber banding, hierarchy) with the change each needs. Copy no Apple chrome unless the brief asks for an Apple-native look.

Owner taste: before handing judged items to the owner, run `designer-pipeline taste match --project-root <project> --command apple [--component <name>] [--tag <tags>] --json`. Apply each rule to the items it covers and mark them `decided by <rule id>`; hand only the rest to the owner, and record each answer with `taste verdict` (`designer-pipeline skill --reference taste-rules --section using-rules-in-a-judged-step`).

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
