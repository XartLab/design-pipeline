# Proposal: nested radius in three steps

## Why

`room-model.innerRadius` and `audit.nested-radius` only subtract: `max(outer - gap, min)`. Haz
(@diegohaz, 2026-11-30, H-03 of the problem matrix, #469) shows why that is not enough in three
steps: share the center, count the border, and the exception. Past half the outer radius a
concentric corner turns sharp, so the nested control keeps half the card's radius and, as the edges
move apart, takes its own radius by twice the card's radius. Today a dialog with 16px padding and a
12px corner gets a square button, and the audit fails the button that keeps its radius.
`ui-craft-sources.md` already says to keep the component's radius past a 24px inset, which the
audit contradicts.

## What changes

- `skill/tools/room-model/room-model.cjs`: `nestedRadius(outer, inset, own, min = 0)` replaces
  `innerRadius`.
- `audit.nested-radius`: `declare.radiusPairs` entries take an optional `own` (px). Up to half the
  outer radius the audit is unchanged; past it the expected radius is `nestedRadius`, and a pair
  without `own` is indeterminate with the fix to declare it.
- Tests: properties and mutants for `nestedRadius` in `tests/room-model.test.cjs`, whose generators
  for `nestedRadius`, `cornerLoss` and `pillInsets` now draw hundredths of a pixel (fc.double put
  almost every draw near 0); validation, options and a browser test in
  `tests/interaction-audit.test.cjs`.
- `math-first-rules.md`, `ui-craft-sources.md`, `workflow-web.md`, the problem matrix and the Haz
  inventory.

## Reused

The room-model module and its mutant harness, the existing audit code, its `declare.radiusPairs`
contract and its finding fields. No new gate, audit code, receipt field, schema id, CLI command or
flag.

## Out of scope

Unequal insets and mixed corner radii (still indeterminate); the shape of the rise for an own radius
other than the card's, which the source does not show (ours: the ramp below); the other rules of
#469.
