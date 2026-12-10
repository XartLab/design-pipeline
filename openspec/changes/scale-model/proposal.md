# Proposal: scales as a reusable, tested tool

## Why

Spacing, type size, corner radius and motion duration are not computed from one input: a person
picks a scale, then every value must sit on it. The package has no shared way to generate a scale,
snap a value to it or check a page against it, so each project re-derives it and drifts. Taste here
is mostly consistency, which a check can hold; only the choice of scale is the owner's. Closes #426.

## What changes

- `skill/tools/scale-model/scale-model.cjs`: dependency-free `modularScale`, `gridScale`,
  `fluidScale`, `durationScale`, `snap`, `onScale`. Written from the formulas, not copied from any
  library.
- `skill/references/scales.json`: named presets (4pt grid, 8pt grid, major third, perfect fourth,
  three-step durations). Presets are options; none is a default.
- `audit.scale-adherence`: optional measured check declared in `declare.scales`.
- `skill/references/math-first-rules.md`: one section per function and the result class.
- `tests/scale-model.test.cjs`: fast-check properties and mutants the properties must reject.

## What is reused

The optional-check pattern of `audit.state-room`, `audit.feedback-entry`, `audit.overlay-room`;
`room-model.innerRadius` for radius steps; the Property / Measured / Visual reading rule. No new gate,
receipt field, schema id, CLI command or flag.

## Out of scope

Choosing the ratio or grid for a product is the owner's decision and stays "not decided" in the
package. KatanaUI wiring is a separate change.
