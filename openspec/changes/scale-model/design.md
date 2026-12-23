# Design

## Functions

- `modularScale({ base, ratio, below, above, round })`: values `base * ratio^n` for n from `-below`
  to `above`, ascending, rounded by `round` (default 2 decimals). Neutral value `[]` for a non-positive
  base or a ratio at or below 1.
- `gridScale({ unit, steps })`: `unit * step` for each step, ascending and de-duplicated.
- `fluidScale({ minViewport, maxViewport, min, max })`: the CSS `clamp(min, intercept + slope*vw, max)`
  parts for a size that grows linearly between two viewports; returns `{ slope, intercept, css }`.
  The size at `minViewport` is `min` and at `maxViewport` is `max`.
- `durationScale({ base, ratio, steps, floor, ceiling })`: durations clamped to `[floor, ceiling]`.
- `snap(value, scale)`: nearest step, ties to the lower step. `onScale(value, scale, tolerance)`:
  `{ on, nearest, deviation }`.

## audit.scale-adherence

Declared in `declare.scales` as `{ property, values, tolerance, selector? }`. `property` is one of
`font-size`, `gap`, `padding`, `border-radius`, `transition-duration`. It reads computed values of the
visible elements (all visible elements, or those under `selector`), skips `0`, `auto`, `normal`,
and fails each value that is off the scale by more than the tolerance (default 0.5 px, 1 ms for
durations), naming the element, the value, the nearest step and the deviation, and a `FIX` that says
use the nearest step. A selector that matches nothing fails; no declaration reports `not-declared`.
It reads styles only and does not change the page.

## Tests must be able to fail

Properties: modular scale is strictly ascending and each ratio of neighbours equals `ratio` within
rounding; `onScale` is true for every step; `snap` is idempotent and returns a step; fluid size equals
`min` and `max` at its two viewports and is monotonic between; durations stay inside the bounds.
Mutants: a swapped comparison, a dropped clamp, an off-by-one in the exponent, a snap that rounds up
on ties. The test fails when a mutant survives.
