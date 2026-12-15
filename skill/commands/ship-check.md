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
2. Run each gate on the page and keep its exit code (0 passed, 2 failed, 1 could not run): `verify interaction --page <page.html>` (both widths: contrast, hit areas, overflow, fonts, reduced motion, metadata); `verify shift --url <page> --max-lcp 2500 --inp auto --max-inp 200 --output .design-pipeline/ship/shift.json` (CLS with causes, LCP with its element, INP from clicking the buttons and disclosures, and transferred bytes, at 390 and 1280 on slow 4G); `verify interrupt --url <page> --output .design-pipeline/ship/interrupt.json`; `composition capture --composition <page> --output .design-pipeline/ship/w1280 --width 1280 --height 800` then `verify composition --image <dir>/screenshot.png --elements <dir>/elements.json --profile ui`, and again at 390 by 844.
3. Declare what the page has, so these measure instead of reading `not-declared`: `touch` for every control with a hover style (`audit.touch-hover`: hover rules guarded by `(hover: hover)`, no tap flash), `wrapText` and `headings` for headings (`audit.text-wrap`, `audit.last-line`), and `metadata: { "shareable": true }` for a public page (`audit.share-card`). For the share image, fetch the `og:image` URL and read it with `ffprobe -v error -show_entries stream=width,height -of json <image>`: expect 1200 by 630 (1.91:1) and the title inside the safe middle. Empty states: render each list, table, feed and search result once with zero items (the project's own fixture or an empty API response) and capture it at both widths; each must explain what is missing and offer the next action without collapsing the layout. Report empty states as judged unless the project has a test for them.
4. In a project with a `DESIGN.md`, also run `designer-pipeline foundation check`. A gate that exits 1, or whose browser is missing, is `not run`, never a pass.
5. Report one row per gate: pass or fail, and for a failure its worst finding with the measured value and its `fix`. Count passed, failed and not run separately. Fix, re-run the failed gates only, and report before and after.
6. End with what this does not cover: Visual Acceptance by the owner, copy and content (`/design-pipeline:copy`), the anti-slop review (`/design-pipeline:review`), real-device and screen-reader checks. INP covers only the controls the pass clicked. A green table is not a decision to ship.
7. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/performance-cheatsheet.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
