---
description: "Choose and set type: families, scale, measure, leading, numerals, CJK."
argument-hint: "<page, tokens or the copy to set>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Choose and set type: families, scale, measure, leading, numerals, CJK.

Request: $ARGUMENTS

## Focused edit

For a requested local UI change, implement it in the project and test it in the caller. Keep active workflow decisions. Use the project's text styles. For numeric alignment keep the signs and precision intact, then compare the decimal positions with mixed values.
Report the change and what you verified, then stop. Use the full procedure below for a requested audit, specification or broader deliverable. A review alone stays read-only.

## Full procedure

Deliver: A type specimen page: each style at its size with leading, its ratio to the step below and its measure in characters, the families with measured glyph coverage of the real copy; then measured findings with fixes, and judged notes apart.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Steps:

1. Fonts first: `designer-pipeline fonts query --text-file <real copy> [--style <style>]` lists the families whose measured cmap covers every character, with the missing ones for near misses. For Chinese or Japanese also read `designer-pipeline skill --reference cjk-typography --section system-font-default-and-project-choice` and `--section size-line-height-and-measure`.
2. Scale by arithmetic: take the sizes from the tokens, DESIGN.md or `designer-pipeline reference extract --url <page> --output .design-pipeline/type`, compute each step's ratio to the one below and compare with the presets in `references/scales.json` (`major-third` 1.25, `perfect-fourth` 1.333). Report the ratios; name merged steps and mixed ratios. Choosing the ratio stays the owner's.
3. Measure on the page: `designer-pipeline verify interaction --page <page.html> --fonts <family,...>` checks the family (`audit.font-family`), its loading (`audit.font-loading`) and the size floor. In the written probe set `thresholds.fontSizes` to the scale and `maxLineCh` and `minLineHeight` to the project's measure and leading, declare `bodyText`, `numbers`, `wrapText` and `headings`, and run it with `--probe`: off-scale sizes, measure (`audit.line-length`), leading (`audit.line-height`), tabular figures, wrap and last lines become measured.
4. Render the specimen as one HTML page from the tokens with the product's own copy, run the same probe on it, and report: the specimen, the measured findings with values and fixes, then judged notes (pairing, voice, weight contrast).
5. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/ui-cheatsheet.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
