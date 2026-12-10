# Proposal: pill optics and the safe polygon

## Why

Two computable rules from Haz (@diegohaz) have no function, or contradict one (#465):

- H-01: a rounded end takes width from the label beside it. A pill with 16 px of inline padding looks
  like 12 px on the label's side, and an icon pushed in by the same padding is off the end's centre.
- H-02: the source runs three pointer paths (diagonal across the next item, a stop on it, a wide
  link's end to its hover card) against four ways to keep a hover menu open. Only the safe polygon
  passes all three. `hoverIntent`'s safe zone is note 002's triangle to the near edge with a
  56-90 px reach and a 1200 ms dwell cap: a pointer that stops waits 1200 ms for the item under it,
  and a popover above or below the pointer cannot be computed (listed as undecided).

## What changes

- `skill/tools/room-model/room-model.cjs` gains `cornerLoss(radius, halfHeight)` and
  `pillInsets({ py, px, lineHeight, capHeight, radius })`.
- `hoverIntent`'s `safe-zone` takes `{ previous, pointer, popover, restMs }`: the convex hull of the
  previous position and the popover's four corners, a 0.5 px buffer, and a 50 ms rest. `parent`,
  `side` and `hoveredMs` go; the cascade delay no longer reports `dwellMs`.
- Tests: properties and mutants for both new functions; for the safe zone, properties on popovers
  in any direction and the source's three paths, plus a table test of the source's four ways.
- `math-first-rules.md` sections; `docs/research/problem-matrix.md` gains section five, H-01 to H-38, and `docs/research/haz-inventory.md` lists every 2026 post, article and CodePen of the source with how far each was read.

## Reused

`insidePolygon` and its 0.5 px buffer, the two modules and their test files, the mutant harness. No
new module, gate, receipt field, schema id, CLI command or flag.

## Out of scope

Measuring either rule on a rendered page; anything a person must look at. H-03 to H-38 are recorded
in the problem matrix and the inventory only; the computable and measurable ones are #469. The source's undecided points (a label of several lines, unequal corner
radii, touch input) are not given a number.
