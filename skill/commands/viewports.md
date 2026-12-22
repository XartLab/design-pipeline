---
description: "Sweep every route from a 320px phone to a wide desktop, fix what breaks at each width and keep before and after screenshots."
argument-hint: "<app or route>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Sweep every route from a 320px phone to a wide desktop, fix what breaks at each width and keep before and after screenshots.

Request: $ARGUMENTS

Deliver: Per fix: the route, the width, what broke, the fix, and a before and after screenshot.

Computed job: every result is measured; report the numbers.

Steps:

1. Follow `<skill-root>/vendor/interface-discipline/upstream/skills/viewport-audit/UPSTREAM-SKILL.md`: find a browser and the running app, list the routes and the states behind a click, and take the widths from the project's breakpoints. `checks.md`, `sweep.mjs` and `measure.js` sit beside it.
2. Capture the before screenshot while it is still broken. Repair, never redesign: fix the cause where it lives, then capture the same width again and compare.
3. Save screenshots under the project's ignored `.design-pipeline/` directory, not the desktop the original names.
4. For one local HTML page, `designer-pipeline verify interaction --page <page.html>` already measures 1280 and 390; use the sweep for the widths between and beyond. Without a browser, fix only what the source proves and say so.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
