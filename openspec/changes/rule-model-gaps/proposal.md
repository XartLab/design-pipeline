# Proposal: rule-model gaps

## Why

The problem matrix (docs/research/problem-matrix.md) lists computable rules with no function:
insertion line and neighbour displacement while dragging (V-05b, V-05c), pointer-driven tilt (V-18a),
reversed curvature on a ring (V-21a), the eight tooltip placements with hysteresis (V-26c), the
character-count ring (I-11) and data freshness (G-02). Closes #425.

## What changes

`skill/tools/rule-model/rule-model.cjs` gains `insertionIndex`, `neighbourShift`, `tilt`,
`reverseCurvature`, `placeTooltip`, `countRing`, `freshness`. fast-check properties and mutants join
`tests/rule-model.test.cjs`. `math-first-rules.md` gets one section each.

## Reused

The existing module, test file and reading rule. No new module, gate, receipt field, schema id, CLI
command or flag.

## Out of scope

Anything a person must look at. A number the source does not give is a caller-supplied parameter
with no default, listed as undecided; it is never invented.
