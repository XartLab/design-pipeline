---
description: "Build or fix a palette: roles, contrast, states, dark mode, data colours."
argument-hint: "<palette, tokens or page>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Build or fix a palette: roles, contrast, states, dark mode, data colours.

Request: $ARGUMENTS

## Focused edit

For a requested local UI change, implement it in the project and test it in the caller. Keep active workflow decisions. Reuse the current palette and add an independent cue where color carries meaning. Check contrast in the relevant states and verify the distinction without hue.
Report the change and what you verified, then stop. Use the full procedure below for a requested audit, specification or broader deliverable. A review alone stays read-only.

## Full procedure

Deliver: A palette table: every text and mark colour against each ground it sits on, its contrast ratio in each theme and pass or fail against 4.5:1 or 3:1; neutral chroma; then a fix list with before and after ratios, and judged notes on roles and mood apart.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Steps:

1. With a design-system package run `designer-pipeline design-system check --project-root .`: it measures every `contrast` pair of `tokens.json` in every theme, names `on-<fill>` and focus-ring colours no pair measures, and reports `out-of-gamut` oklch values. Without one, write the roles and pairs first as `designer-pipeline skill --reference design-system-package --section tokensjson` describes.
2. On a rendered page run `designer-pipeline verify interaction --page <page.html>` for text and hover/focus contrast (`audit.text-contrast`, `audit.state-contrast`); declare `neutralSurfaces` with the owner's `maxChroma` in the written probe and rerun with `--probe` to measure tinted greys (`audit.neutral-gray`). To start from a reference site, `designer-pipeline reference extract --url <url> --output .design-pipeline/palette` gives its measured roles.
3. Data and status colours are marks: add each as a contrast pair with `min: 3` against its ground. A state or series told apart by hue alone also gets a shape, icon or label (judged). Dark mode is its own theme, measured on its own, never an inversion.
4. For each failing pair compute the nearest passing colour by moving OKLCH lightness only (hue and chroma kept) and give its ratio. Report the palette table, then the fixes, then the judged notes.
5. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/ui-cheatsheet.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
