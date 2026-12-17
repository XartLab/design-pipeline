---
description: "Set grouping, alignment, reading order and responsive structure so a layout survives resizing, translation and mirroring."
argument-hint: "<page or component>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Set grouping, alignment, reading order and responsive structure so a layout survives resizing, translation and mirroring.

Request: $ARGUMENTS

Deliver: The layout change, or findings that each show a failure: a clip, an overlap, a broken mirror or a misread group.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Steps:

1. Read the heading that matches this request in `<skill-root>/vendor/interface-discipline/upstream/skills/better-layout/UPSTREAM-SKILL.md`. Write every fix in the project's spacing tokens; its numbers apply only where the project has none.
2. A finding needs a failure that can be shown. A value that differs from the reference is not one.
3. Check the structure by resizing it, lengthening the text and mirroring it for right-to-left. For a local HTML page, run `designer-pipeline verify interaction --page <page.html>` and report what it measures.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
