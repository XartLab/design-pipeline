---
description: "Feed a component or page worst-case content and report what broke, with a fix for each."
argument-hint: "<component or page>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Feed a component or page worst-case content and report what broke, with a fix for each.

Request: $ARGUMENTS

## Focused edit

For a requested local UI change, implement it in the project and test it in the caller. Keep active workflow decisions. Reproduce the supplied extreme content in the real component. Keep suffixes and actions reachable, then restore ordinary data and verify it still fits.
Report the change and what you verified, then stop. Use the full procedure below for a requested audit, specification or broader deliverable. A review alone stays read-only.

## Full procedure

Deliver: A fix list: scenario, what broke (measured), the fix.

Computed job: every result is measured; report the numbers.

Steps:

1. Run `designer-pipeline verify interaction --page <page.html> --stress`. After the normal audit it lengthens prose and labels 2.5x, turns every fourth cell or list item into one unbroken word and numbers into 9,999,999, then reads only what that newly breaks (overflow, clipping, truncation with no way back).
2. For worst cases the stress pass cannot produce (empty lists, missing fields, one-letter names, non-Latin text), pick them from `designer-pipeline skill --reference worst-case-content --list`, render them as a fixture page and run the same command on it.
3. Report a fix list: scenario, what broke (measured), the fix. A scenario without evidence is not covered.
4. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/skills/break-ui/UPSTREAM-SKILL.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
