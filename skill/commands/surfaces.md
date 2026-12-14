---
description: "Surfaces and depth: layers, borders, shadows, radii and how they nest."
argument-hint: "<page or component>"
---

<!-- Generated from commands.json by scripts/build-commands.cjs. Edit the JSON, not this file. -->

Surfaces and depth: layers, borders, shadows, radii and how they nest.

Request: $ARGUMENTS

## Focused edit

For a requested local UI change, implement it in the project and test it in the caller. Keep active workflow decisions. Use the current surface tokens. Check the affected layer over both a quiet and a dense background and preserve legibility and focus indication.
Report the change and what you verified, then stop. Use the full procedure below for a requested audit, specification or broader deliverable. A review alone stays read-only.

## Full procedure

Deliver: A layer map (ground, panel, raised, well, overlay) with each surface's fill, edge, shadow and radius; measured nesting, radius, neutral and layer-contrast findings with fixes; judged elevation notes apart.

Report measured checks and judgment separately; a passing check is not visual acceptance.

Steps:

1. Read `designer-pipeline skill --reference interface-defaults --section surfaces`; for a layered, quiet product UI also `--reference tactile-product-ui --section 3-surfaces-take-their-look-from-their-parent`.
2. Run `designer-pipeline verify interaction --page <page.html>`, then declare in the written probe: `radiusPairs` (each rounded surface inside a rounded one; inner must equal outer minus inset, `audit.nested-radius`), `scales` for `border-radius` with the radius tokens, `neutralSurfaces` with the owner's `maxChroma`, and `overlays` for menus and popovers (`audit.overlay-room`); run it again with `--probe`.
3. Elevation steps: `designer-pipeline composition capture --url <page> --output .design-pipeline/surfaces`, then `designer-pipeline reference measure-pixels --path .design-pipeline/surfaces/screenshot.png --region <x,y,w,h>` across each layer edge for the exact fills, and compute the contrast between adjacent layers. In a dark theme each step up must be lighter.
4. Report the layer map, the measured findings with fixes, then judged notes: shadow direction and softness, cards inside cards, borders doubled by shadows.
5. Taste reference: judge the judged items against Emil Kowalski's own `<skill-root>/vendor/emil-skills/upstream/ui-cheatsheet.md` (row in `designer-pipeline skill --reference emil-skills --list`). A measured result wins; where his reference disagrees with it, report both and label the judgment `after emil-skills`.

The CLI is `node <skill-root>/scripts/designer-pipeline.cjs`, where `<skill-root>` holds the design-pipeline SKILL.md. Read only what the steps name; do not open the rest of the skill.
