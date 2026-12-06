# Design

## Files and ownership

| File | Role | Maintained by |
| --- | --- | --- |
| `skill/tools/room-model/room-model.cjs` | Reference implementation of the five functions; no dependencies | By hand |
| `skill/references/math-first-rules.md` | Definitions, the rule each protects, result class | By hand |
| `skill/scripts/interaction-audit.cjs` | `audit.state-room`, `declare.stateRooms`, tolerance `roomPx` | By hand |
| `tests/room-model.test.cjs` | Properties and mutants; registered in `scripts/test-manifest.json` | By hand |
| `tests/interaction-audit.test.cjs`, `tests/fixtures/ui-audit/` | Passing and failing state-room fixtures | By hand |
| `skill/references/package-resources.json` | `math-first-rules.md` and `room-model.cjs` in `required` | By hand |
| `skill/references/stages.md` | Reading rule for the three result classes | By hand |
| `package.json`, `package-lock.json` | `fast-check` as a root dev dependency, latest release | `npm install` |

No path moves and no artifact shape changes, so there is nothing to migrate and no compatibility
alias to keep.

## The five functions

| Function | Definition | Rule it protects |
| --- | --- | --- |
| `reserve(sizes)` | `max(sizes)`, `0` for an empty list | A slot that holds several states reserves the largest one, so a state change never moves its neighbours |
| `digitRoom(min, max, {decimals, grouping})` | Returns `{ low, high }`, the glyph counts `{ digits, minus, separators, point }` of the formatted text at each endpoint. Formatting is fixed to `en-US` with `signDisplay: "auto"`: `digits` counts `round(abs(v) * 10^d) / 10^d`; `minus` is 1 when `v < 0` or `v` is `-0` (an endpoint written `-0` counts as negative); `separators = floor((digits_int - 1) / 3)` when grouping; `point` is 1 when `decimals > 0` | A number column reserves the widest value in its range. Only the two endpoints matter: width grows with magnitude and the minus sits on the negative end. Counts, not a width, because under `tabular-nums` only the digits share a width; the caller multiplies each count by the measured glyph width and takes the larger of the two endpoints |
| `insidePolygon(p, polygon, buffer)` | Point in polygon by ray casting, or within `buffer` px of an edge; `buffer` defaults to `0.5`. A triangle is the three-vertex case | A pointer moving toward a submenu does not switch the parent item. Floating UI's `safePolygon` and Radix's grace area are polygons with the same 0.5 px idea |
| `overshoot(zeta)` | `exp(-pi * zeta / sqrt(1 - zeta^2))` for `0 <= zeta < 1`, `0` for `zeta >= 1`; the step response of a damped spring that starts at rest with zero velocity | A spring's peak overshoot, so a motion token states it as a number. It does not describe an animation interrupted mid-flight |
| `innerRadius(outer, gap, min)` | `max(outer - gap, min)`, `min` defaulting to `0` | The inner corner of a nested surface is concentric with the outer one. Same definition as SwiftUI's `concentric(minimum:)`. It assumes an equal inset on all sides; with unequal insets each corner is computed on its own |

Inputs outside the domain (`NaN`, `min > max`, negative `decimals`, `zeta < 0`) return the neutral
value (`0`, `false`, zero counts) rather than throwing, and the properties pin that. Other locales
(a different grouping, `minimumGroupingDigits`) are out of scope for `digitRoom`.

The functions are checks and fixtures, not a hover or spring system. A product that already uses
Floating UI or Radix for submenus keeps their behaviour; a motion library keeps its own spring.

## Result classes

| Class | Evidence | Belongs to |
| --- | --- | --- |
| Property | `tests/room-model.test.cjs`, and the property tests a project writes for its own use of the functions | Component Conformance |
| Measured | `interaction-audit` results, including `audit.state-room` | Component Conformance |
| Visual | Owner Visual Acceptance of rendered evidence | Visual Acceptance |

A report lists the three separately. Visual reads "not verified" when no owner acceptance exists;
a passed Property or Measured result never fills it in. This restates, for these checks, the rule
`stages.md` already holds; it adds no receipt field.

## `audit.state-room`

Probe shape, validated with the other `declare` keys:

```json
{ "declare": { "stateRooms": [
  { "selector": "[role=tab]",
    "states": [
      { "name": "rest" },
      { "name": "selected", "attributes": { "aria-selected": "true" } }
    ] }
] } }
```

- `selector` is validated like the other selectors. `states` has two to eight entries with unique
  names; the first is the baseline and sets nothing. A state sets `attributes` (string values) and
  or toggles `classes` (a list of class names). At most 20 `stateRooms` entries.
- The page waits for `document.fonts.ready` before the baseline, so a font that loads late does not
  distort it. For each matched element it applies one state at a time, with transitions and
  animations disabled and a forced reflow, measures the element's border box and each direct child's
  border box (`getBoundingClientRect`, which keeps fractional pixels where `offsetWidth` rounds),
  and restores the original attributes and classes. The page is left as found.
- `getBoundingClientRect` includes `transform`. When the computed `transform` of the element or a
  measured child is not `none` in either state, that element reports `indeterminate` with the reason
  "transform" and is neither passed nor failed, because a scale would read as a size change that
  layout never had.
- A state whose width or height, or any direct child's, differs from the baseline by more than
  `tolerances.roomPx` fails. `roomPx` is `0.5`, part of the contract like the other tolerances and
  not overridable. The finding names the element, both states and both sizes.
- This is not covered by Cumulative Layout Shift. CLS ignores shifts that follow user input within
  500 ms, and selecting a tab is user input; it also counts only moved start positions, not an
  element that grows. The audit therefore stays a separate, deterministic measurement.
- Without `declare.stateRooms` the check reports `not-declared` with a hint, like the other optional
  checks. A declared selector that matches nothing is a failure, as for every other declared selector
  (`noMatch`), so a typo cannot pass as "nothing to check".
- Placement: the check runs last in the existing `audit` pass, after every other measurement, reads
  geometry directly (the audit's memoised style and rect readers would return the resting values),
  and restores what it changed in a `finally`. It adds no pass kind and no driver step. If the
  restore cannot be guaranteed in review, the fallback is a driver-side step like `recordStates`.
- Fix hint: reserve the largest state's size (render the heaviest state hidden in the same box, or set
  a minimum size from `reserve`), do not clip the content.

## Property tests have to be able to fail

For each function `tests/room-model.test.cjs` holds the properties and a list of mutants (truncate
instead of round in `digitRoom`; only the maximum endpoint; no buffer in `insidePolygon`; ignore the
sign of `-0`). A mutant that every property accepts fails the test, so a weak property cannot pass
unnoticed. Counterexamples found once (`-0`, `999.96` at zero decimals) are pinned as plain cases.

The oracle for `digitRoom` is `Intl.NumberFormat("en-US", ...).formatToParts`, not a second copy of
the formula: the property is that the counts are at least those of the formatted text of every value
in the range. Generators use `fc.double({ noNaN: true, noDefaultInfinity: true })`,
`fc.integer({ min: 0, max: 6 })` for `decimals` and an explicit `fc.constantFrom(-0, 0)`.
fast-check is added at its latest release (4.11.0 on 2026-12-06) and pinned by the lock file.
Stryker is not a gate: the repository tests with `node --test`, so it would need a command runner;
one manual run over `room-model.cjs` may feed surviving mutants back into the list.

## Open points

- `digitRoom` returns glyph counts. Turning them into pixels needs the measured widths of `0`, `-`,
  `,` and `.` in the real font; that is the caller's step and `audit.numeric-alignment` checks the
  rendered result.
- Whether `audit.state-room` should also drive pseudo-class states (`:hover`, `:focus-visible`) reuses
  the existing state pass and is left for a follow-up when a real case needs it.
