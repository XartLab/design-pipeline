---
description: "Before production: the measured checks a surface must pass, as one list with what failed."
argument-hint: "<page url or html file>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Before production: the measured checks a surface must pass, as one list with what failed.

Request: $ARGUMENTS

Deliver: One table of the measured gates (gate, command, exit code, pass or fail, the worst finding and its fix) with the not-run gates listed apart; it says what passing does not cover.

Computed job: every result is measured; report the numbers.

Steps:

1. Read `designer-pipeline skill --reference qa-checklist --section drive` once; use only the gates that fit the surface and say which you left out and why.
2. Run each gate on the page and keep its exit code (0 passed, 2 failed, 1 could not run): `verify interaction --page <page.html>` (both widths: contrast, hit areas, overflow, fonts, reduced motion, metadata); `verify shift --url <page> --output .design-pipeline/ship/shift.json`; `verify interrupt --url <page> --output .design-pipeline/ship/interrupt.json`; `composition capture --composition <page> --output .design-pipeline/ship/w1280 --width 1280 --height 800` then `verify composition --image <dir>/screenshot.png --elements <dir>/elements.json --profile ui`, and again at 390 by 844.
3. In a project with a `DESIGN.md`, also run `designer-pipeline foundation check`. A gate that exits 1, or whose browser is missing, is `not run`, never a pass.
4. Report one row per gate: pass or fail, and for a failure its worst finding with the measured value and its `fix`. Count passed, failed and not run separately. Fix, re-run the failed gates only, and report before and after.
5. End with what this does not cover: Visual Acceptance by the owner, copy and content (`/design-pipeline:copy`), the anti-slop review (`/design-pipeline:review`), real-device and screen-reader checks. A green table is not a decision to ship.
6. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/performance-cheatsheet.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
