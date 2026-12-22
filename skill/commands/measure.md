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
2. Report each finding with its measured value and fix; re-run the same command after fixing.
3. To check more (overlays, transitions, state rooms), add declarations to the written `interaction.<page>.json` as `references/ui-craft-sources.md` describes and run it with `--probe`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
