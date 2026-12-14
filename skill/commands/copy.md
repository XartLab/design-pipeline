---
description: "Interface copy without slop: no invented proof, labels that say what happens, real data."
argument-hint: "<page, component or copy text>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Interface copy without slop: no invented proof, labels that say what happens, real data.

Request: $ARGUMENTS

## Focused edit

For a requested local UI change, implement it in the project and test it in the caller. Keep active workflow decisions. Edit the visible wording at the point of action. Confirm the label still describes the outcome and the accessible name agrees.
Report the change and what you verified, then stop. Use the full procedure below for a requested audit, specification or broader deliverable. A review alone stays read-only.

## Full procedure

Deliver: A fix list for the words on the surface: every proof element with its source or marked unsupported, every generic label with a replacement that says what happens, every placeholder; each item has the text, where it is, and the fix.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Steps:

1. Capture the visible text: `designer-pipeline composition capture --composition <page> --output .design-pipeline/copy` writes `elements.json` with every visible string. For copy without a page, use the text as given.
2. Scan the strings, computed: list every number with a unit or sign (%, +, x, currency), every quotation or testimonial, rating, award, customer or case count, and every logo or person's name. Each needs a source in the owner's material or a cited link; with none it is unsupported, and the fix is to remove it (`anti-slop-rubric.json` rule `no-invented-proof`, hard; read `designer-pipeline skill --reference anti-slop-review --section evidence-file`).
3. Scan the same strings for placeholders and filler: lorem ipsum, `Acme`, `John Doe`, `Your Company`, `TODO`, repeated identical card text, and buttons or links labelled `Submit`, `Click here`, `OK` or `Learn more`. Report each with its location. A label the user can act on names the result (`Save changes`, `Send invoice`).
4. Judge the rest and mark it judgment: read `designer-pipeline skill --reference plain-language --section interface-copy` and put the consequence or action first, keep scope and limits, and check the copy fits the product (`content-specificity`). Names, prices and facts come from `brand-facts` or the owner, never from you.
5. Write the fix list, hard items (unsupported proof) first. Do not edit terms, disclaimers or consent text; list them for the owner. Re-run steps 1 to 3 after the fixes and report the counts before and after.
6. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/ui-cheatsheet.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
