# Design

## Source

https://x.com/diegohaz/status/2127073853612462480 (2026-11-30, narrated, 120 s), read frame by
frame. Step 1 "Share the center": 12 - 4 = 8. Step 2 "Count the border": 12 - 1 - 4 = 7. Step 3
"The exception": "More padding, smaller"; "half the card's radius"; "Then, as the edges move apart,
the button's own radius ... at twice the card's radius". The chart (radius of the button against the
distance between the edges, card radius 12, own radius 12) is concentric to 6, flat at 6, and rises
in a straight line from about 15 to 24, then flat at 12. An earlier post (2026-11-02,
https://x.com/diegohaz/status/2117004745047228730) says "From about 16px of distance: its own
radius"; the later one is taken.

## Formula

`nestedRadius(outer, inset, own, min = 0) = max(outer - inset, min(outer / 2, own), own * ramp, min)`
with `ramp = clamp((inset - outer / 2) / (1.5 * outer), 0, 1)`.

For own = outer this is the chart: the ramp reaches half the radius at 1.25 times the radius (15 for
12) and the own radius at twice it. The ramp is drawn from the point where the concentric line meets
the floor (half the radius), which is what the chart's slope gives: 6 over 9px for a 12px card.
Ours, not the source's, and recorded as such: an own radius below half the outer radius is the floor
itself, so the radius never jumps; an outer radius of 0 gives the own radius. `min` keeps the 4px
floor of vibedesign V-04c that `innerRadius` carried.

## Audit

`insets[0]` is already measured from the outer border box to the inner border box, so it includes
the outer border (step 2). Up to half the outer radius the expected radius and the finding text are
the same as before. Past it, `own` (CSS px of the inner surface, times its scale) is required: with
it the expected radius is the formula; without it the pair is indeterminate, which fails the audit
like any indeterminate result, with `FIX.radiusOwn`. A page that passed with a roomy pair, an inner
radius of `outer - inset` and no `own` now fails as indeterminate: that radius is what the source
calls wrong.

## Tests

Properties: concentric up to half the outer radius; never below the smaller of half the outer and
the own radius; the own radius from twice the outer radius; the chart when own equals outer (an
oracle with its own breakpoints at 0.5, 1.25 and 2 times the radius); continuous (a step in the inset
moves the radius by at most the step times max(1, own / 1.5 outer)); scale invariance; the minimum;
a square card; the domain. Mutants: padding subtraction only (the old `innerRadius`), no floor, a
third as the floor, half the outer as the floor above the own radius, the own radius at three times,
the ramp from the outer radius, a jump at twice the radius, the minimum ignored, a negative inset
read as zero; each is rejected.

The generators were `fc.double`, which draws by float index, so a range from 0 put almost every draw
near 0 and the floor was never reached: the first mutant run let five mutants through. Every
generator of `nestedRadius`, `cornerLoss` and `pillInsets` now draws whole hundredths of a pixel.

## Result classes

Property: the function. Measured: `audit.nested-radius` on a rendered page (browser test). Visual:
not verified.
