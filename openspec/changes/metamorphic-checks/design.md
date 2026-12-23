# Design

`declare.metamorphic` = `[{ relation, ... }]`, each entry reads page boxes before and after a variation
declared by the probe and restores the page in a `finally`. Boxes come from `getBoundingClientRect`
with transitions disabled and `document.fonts.ready` awaited. Tolerance is `tolerances.roomPx` (0.5).

- `theme-invariant`: `{ relation, selector, attribute, values }`. Set `attribute` on the root element
  to each of `values` (two or more); the boxes of every element matching `selector` must be equal across
  values (`rectsEqual`). Reports the first element and values that differ, with both boxes.
- `idempotent`: `{ relation, selector }`. Read the boxes twice with a forced reflow between; must be equal.
  It catches layout that depends on a measurement taken during layout.
- `text-fits`: `{ relation, selector, texts, container }`. Replace the text of each element matching
  `selector` with each string in `texts` (the probe's own long, CJK or RTL strings), then require
  that its box lies inside its `container` box (`containsRect`) and that it overlaps no sibling matching
  `selector` (`overlapArea` is 0 within tolerance). Text is restored in the `finally`.
- `density-ordered`: `{ relation, selector, attribute, values, metric }`. `values` lists the density
  settings from most compact to most roomy; `metric` is `height`, `gap` or `padding`; the measured values
  must be non-decreasing in that order (`orderedNonDecreasing`).

Pure functions: `rectsEqual(a, b, tol)`, `overlapArea(a, b)`, `containsRect(outer, inner, tol)`,
`orderedNonDecreasing(values, tol)`; neutral values for bad input; no throwing.

No declaration: `not-declared`. A selector matching nothing: fail. A transform on a measured element is
read as is (the box is what is compared), except `text-fits` where a transformed container is
`indeterminate`.

## Tests must be able to fail

fast-check properties (symmetry of `rectsEqual`, `overlapArea` zero when apart and the intersection
area otherwise, `containsRect` reflexive, `orderedNonDecreasing` agrees with sorting) with mutants.
Fixtures: a page whose theme switch changes a padding (fails) and one that only recolours (passes); a
label that overflows its container for a long CJK string (fails) and one that wraps (passes); a density
switch that makes compact roomier (fails); a layout that depends on a rAF-time measurement
(idempotent fails). Mutants of each relation must make a test fail; the page is unchanged afterwards.
