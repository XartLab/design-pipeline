---
description: "Forms and inputs: labels, validation timing, errors in place, keyboard and autofill."
argument-hint: "<form page or component>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Forms and inputs: labels, validation timing, errors in place, keyboard and autofill.

Request: $ARGUMENTS

## Focused edit

For a requested local UI change, implement it in the project and test it in the caller. Keep active workflow decisions. Use the actual input and submission path. Preserve the draft on failure. Check the relevant interaction, such as IME confirmation, a second submit while pending or a late response after clearing the query.
Report the change and what you verified, then stop. Use the full procedure below for a requested audit, specification or broader deliverable. A review alone stays read-only.

## Full procedure

Deliver: A field-by-field table for one form (and each of its states: empty, invalid, busy, success): measured values from the browser, judged items, and the fix for each.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Steps:

1. Read what forms are held to: `designer-pipeline skill --reference interface-defaults --section forms-and-feedback`, UC-12, UC-16, UC-33 and UC-40 in `designer-pipeline skill --reference ui-craft-sources --section review-checklist`, and `designer-pipeline skill --reference mobile-web --section 3-input-zoom-and-the-16px-rule` for keyboard type and zoom.
2. Measure with a copy of the probe `designer-pipeline verify interaction --page <page.html>` writes (run with `--probe`, add `--stress` for long values and long error text): field and button size and spacing (`audit.target-size`, `audit.control-gap`), field stack gaps (`declare.stacks` with `audit.layout-gap`), focus ring and error-text contrast (`audit.state-contrast`, `audit.text-contrast`), a submit button that keeps its width idle versus busy (`declare.stateRooms` with `audit.state-room`), and fields that stay at 16px or more (`declare.scales`: property `font-size`, selector `input, textarea, select`, whole-number steps from 16 to 79, tolerance 0.05). In the rendered invalid state, `audit.error-reference` checks the provided error and description IDs and whether an active error target is visible.
3. Judge what no audit decides, per field: a visible label tied to the control (wrapped or `for`), hint before the mistake, validation timing (after the first blur or on submit, not on every key), whether the right error is present, understandable and announced for its field, focus on the first error, correct `type`, `inputmode` and `autocomplete`, paste allowed, Enter submits, submit stays enabled until the request starts, updates announced in a polite status region.
4. Deliver the table with the two kinds of result in separate columns, then the fixes ordered by severity. Say which states were not rendered, so their rows read as not verified.
5. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/ui-cheatsheet.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
