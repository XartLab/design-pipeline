# Design

## Sources

- H-01: https://x.com/diegohaz/status/2126399656791822658 (2026-11-28). The numbers are the CSS in
  the video's last frame: `--pill: calc(var(--py) + 0.5lh)`, `--r: var(--pill)`,
  `gap: max(var(--py), var(--px) - (1lh - 1cap) / 2)`, `.icon { --edge: calc(var(--py) - var(--px)) }`,
  `.label { --edge: calc(var(--r) * (1 - pi / 4) * var(--r) / var(--pill)) }`, applied as
  `margin-inline-start` on the first child and `margin-inline-end` on the last.
- H-02: https://x.com/diegohaz/status/2128298193737965651 (2026-12-03), quoted in the function
  comment. The 50 ms rests on Deber et al., CHI 2015: on indirect touch input a delay becomes
  noticeable at about 55 ms for a drag and 96 ms for a tap.

## Pill geometry (`room-model`)

`cornerLoss(radius, halfHeight) = r^2 (1 - pi/4) / halfHeight`, r clamped to the half height (what
CSS leaves of `999px`). The test's oracle samples the arc and averages the inset over the height,
so the closed form is checked against geometry, not against itself. `pillInsets` returns
`{ halfHeight, radius, labelEdge, iconEdge, gap }`; its properties are the source's three claims:
the mean space beside the label is `px`, a 1lh icon is `py` from the top, the bottom and the end,
and on a round end the icon's centre is the arc's centre.

## Safe polygon (`rule-model`)

The shape is the convex hull of the pointer's previous position and the popover's four corners
(Andrew's monotone chain, private to the module). The source says "connect the pointer"; the apex is
the previous position, as note 002 already says ("use the older one as the apex"), because a shape
drawn from the current position always holds the current position and nothing could turn away.
`restMs` is the time since the last pointermove; at 50 ms the item under the pointer responds. A
pointer inside the popover ends the protection (note 002).

The triangle, its reach and its dwell cap are deleted, not kept beside the polygon: the polygon
contains every straight path to the popover, so the reach has nothing left to bound, and the 50 ms
rest answers the stopped pointer the 1200 ms cap was for. `dwellMs` leaves the cascade delay for the
same reason. `parent` and `side` are no longer read.

## Tests

- Properties: on its way to any point of a popover on any side, a pointer is safe until it rests
  50 ms; a pointer that moves against every corner direction is out at once (the hull lies in the
  cone of those directions, so its nearest point is the apex, at least 1 px away); the answer is
  unchanged under the eight symmetries of the square; a pinned 0.5 px buffer.
- The source's three paths are simulated at 1 ms steps with samples every 8 ms at 1 px/ms. The stop
  path passes when the item under the pointer responds within 55 ms of the stop.
- A table test runs the four ways and expects the source's result: no fix fails the diagonal and the
  hover card, a 500 ms close delay fails the stop, the triangle to the two nearest corners fails the
  stop and the hover card, the polygon passes all three.

## Compatibility

`hoverIntent({ type: "safe-zone", ... })` is a dependency-free helper with no caller in the
repository besides its tests; callers outside pass `popover` and `restMs` instead of `submenu`,
`parent`, `side` and `hoveredMs`. No receipt or gate reads it, so no evidence is invalidated.

## Result classes

Property for all of it. Measured: none (no audit reads a rendered pill or a real pointer path yet).
Visual: not verified.
