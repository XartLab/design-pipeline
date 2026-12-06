# Math-first rules

Compute what arithmetic decides, measure what it cannot, and leave a person only what neither
covers. The five functions live in `tools/room-model/room-model.cjs` (CommonJS, no dependencies;
`require` it from a project test). Each returns a neutral value (`0`, `false`, zero counts) for
input outside its domain and never throws.

## Result classes

| Class | Evidence | Reported as |
| --- | --- | --- |
| Property | Property tests of these functions, and the tests a project writes for its own use of them | Component Conformance |
| Measured | `verify interaction` audit results, including `audit.state-room` and `audit.feedback-entry` | Component Conformance |
| Visual | Owner acceptance of rendered evidence | Visual Acceptance |

List the three separately. Visual reads "not verified" until the owner accepts rendered evidence;
a passed Property or Measured result never fills it in.

## `reserve(sizes)`

`max(sizes)`; `0` for an empty list or a list holding anything but non-negative finite numbers.

Protects: a slot that holds several states reserves the largest one, so a state change never moves
its neighbours (a tab that turns bold, a button label that swaps for "Saving...").
Class: Property (the function); Measured (`audit.state-room` on the real slot).

## `digitRoom(min, max, { decimals = 0, grouping = true })`

Returns `{ low, high }`: the glyph counts `{ digits, minus, separators, point }` of the formatted
text at each endpoint, as `en-US` with `signDisplay: "auto"`.

- `digits` = integer digits of `round(abs(v))` at `decimals` places (half up on the shortest decimal
  text, which is what `Intl.NumberFormat` formats, so `999.96` at 0 places is four digits) plus
  `decimals`.
- `minus` is 1 when `v < 0` or `v` is `-0`; an endpoint written `-0` counts as negative.
- `separators` = `floor((integer digits - 1) / 3)` with grouping; `point` is 1 when `decimals > 0`.
- Domain: finite `min <= max`, integer `decimals` from 0 to 100. Other locales (other grouping,
  `minimumGroupingDigits`) are out of scope.

Counts, not a width: under `tabular-nums` only the digits share a width. Multiply each count by
the measured advance of `0`, `-`, `,` and `.` in the real font and take the larger endpoint; only
the endpoints matter, because width grows with magnitude and the minus sits on the negative end.

Protects: a number column reserves the widest value in its range, so a live value never shifts it.
Class: Property (counts equal what `Intl.NumberFormat` prints at both endpoints and cover every
value between them); Measured (`audit.tabular-numbers`, `audit.numeric-alignment` on the rendering).

## `insidePolygon(p, polygon, buffer = 0.5)`

Point `{ x, y }` in `polygon` (`[{ x, y }, ...]`, at least three vertices) by ray casting, or within
`buffer` px of an edge. A triangle is the three-vertex case.

Protects: a pointer moving toward a submenu does not switch the parent item. Floating UI's
`safePolygon` and Radix's grace area are polygons with the same 0.5 px buffer; keep their behaviour
where the project already uses them, and use this function to state the polygon in a test.
Class: Property (the geometry); the hover behaviour itself is Visual until a pointer-path test
exists.

## `overshoot(zeta)`

`exp(-pi * zeta / sqrt(1 - zeta^2))` for `0 <= zeta < 1`, `0` for `zeta >= 1`: the peak overshoot,
as a fraction of the step, of a damped spring's step response from rest with zero velocity.

`zeta` is the damping ratio, not a library's `bounce`. The value does not describe an animation
interrupted mid-flight, which carries velocity in.

Protects: a motion token states its overshoot as a number a test can read.
Class: Property (checked against a simulated spring). Whether the motion feels right is Visual.

## `innerRadius(outer, gap, min = 0)`

`max(outer - gap, min)`.

Protects: the inner corner of a nested surface is concentric with the outer one; same definition as
SwiftUI's `concentric(minimum:)`. It assumes an equal inset on all sides; with unequal insets compute
each corner on its own, as `audit.nested-radius` reports them indeterminate.
Class: Property (the function); Measured (`audit.nested-radius` on the rendering).

## `audit.state-room`

The measured counterpart of `reserve`. Declare `declare.stateRooms` in an audit probe as
`[{ "selector": "[role=tab]", "states": [{ "name": "rest" }, { "name": "selected", "attributes": { "aria-selected": "true" } }] }]`.
Two to eight uniquely named states; the first is the baseline and sets nothing; a state sets
`attributes` (string values) and toggles `classes`. For each matched element the audit applies one
state at a time (transitions off, forced reflow, after `document.fonts.ready`), reads the border box
of the element and of each direct child, and restores the page. A size that differs from the
baseline by more than 0.5 px fails and names both states and both sizes. An element whose computed
`transform` is not `none` is indeterminate, not passed: a scale would read as a size change layout
never had. A selector that matches nothing fails. Layout Shift (CLS) does not cover this: it
ignores shifts within 500 ms of user input, and it counts moved positions, not a box that grows.

Fix: reserve the largest state's size (render the heaviest state hidden in the same box, or set a
minimum size from `reserve`); do not clip the content.
Class: Measured.
