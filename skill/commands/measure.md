---
description: "Run the page in a real browser: keyboard, focus, overflow, hit areas, with a measured value and a fix per problem."
argument-hint: "<page or component>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Run the page in a real browser: keyboard, focus, overflow, hit areas, with a measured value and a fix per problem.

Request: $ARGUMENTS

Deliver: Measured findings with fixes; re-run after fixing.

Computed job: every result is measured; report the numbers.

Steps:

1. Run `designer-pipeline verify interaction --page <page.html>`. It writes an audit probe next to the page (both widths, 1280 and 390) and runs it; fonts come from DESIGN.md's fontFamily tokens, or pass `--fonts <family,...>`.
2. For a whole app across widths, take the method of `<skill-root>/vendor/interface-discipline/upstream/skills/viewport-audit/UPSTREAM-SKILL.md` without running its scripts: the widths are the project's own breakpoints, one pixel either side, and each width where the layout changes; a finding is seen at a named width, Broken (cannot read or reach) or Awkward (works, and a person would notice); repair only with a constraint (wrap, cap, shrink, own scroll container, move the breakpoint) and report anything that needs a new design. Put the chosen widths in the written probe's `viewports` (each `{width, height}`, at most eight per probe) and run it again with `--probe`.
3. Report each finding with its measured value and fix; re-run the same command after fixing.
4. To check more (overlays, transitions, state rooms), add declarations to the written `interaction.<page>.json` as `references/ui-craft-sources.md` describes and run it with `--probe`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
