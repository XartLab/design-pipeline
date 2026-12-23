# Design

## Sources

Haz (@diegohaz), read in his posts and videos for #466 (docs/research/haz-inventory.md): H-04
navigation gaps (2026-12-08, "dead zone 16 / 216 px" before the fix and "0 / 272 px" after, the
`::before` bridge), H-10 checkbox contrast (2026-11-04: the 3:1 is for the boundary, 3.88:1 edge and
3.29:1 fill), H-14 scrollable tabs (2026-11-17: scroll-padding skips the arrows and the fade), H-15
active navigation indicator (2026-11-19: not on the right, not flush left), H-18 subgrid form
(2026-10-31: 12px to its field, 28px to the next), H-21 pure white on black (2026-02-12), H-22
breadcrumbs (2026-11-03: the hover box pulled out with a negative margin, text aligned with the
heading), H-36 cursor (2026-05-15 and 11-02), H-06 and H-08 even insets (see `even-box-insets`).

## Measurements

- Dead zone: points 1px apart along each line of items (lines grouped by the cross-axis band they
  share), from the first item's start to the last item's end, through the band's middle;
  `elementFromPoint` must answer with an item or something inside it. The list is scrolled into view
  with smooth scrolling off, and every scroll position is put back.
- Boundary: the worst drawn border side (width ≥ 1px, style not none or hidden, alpha above 0),
  composited over the part's fill over the surface, else the fill over the surface, against the
  surface resolved from the parent with the text-contrast resolver. A native checkbox, radio, range,
  select, progress or meter whose `appearance` is not `none` is indeterminate. `within`: at least 1px
  from the container's start and end edges.
- Focus obscured: each item (at most 50) is focused with `focusVisible`, two frames pass, and its box
  is compared with each visible cover (overlap above 0.5px) and, with `fadePx`, with the fade at each
  edge the row can still scroll towards. Focus, scroll and the page's own handlers are settled back
  before recording. Found while building: Chrome 158's focus scroll leaves an item already in view
  where it is, even inside the scroll-padding, so an item stays under the arrow; `scrollIntoView` with
  `nearest` honours the padding. The fix text says so.
- Label proximity: the gap between the nearest edges of two boxes; each label's own control must be
  strictly nearer than every other control of the declaration.
- Cursor: computed `cursor` against the declared keyword.
- Even inset: the first character's box is the content area, so the baseline is its top plus the
  font's ascent (canvas `fontBoundingBoxAscent`, which matches layout's rounding; a box that does not
  match ascent plus descent within 1px is indeterminate); the cap height is the ink of "H" at 1000px,
  scaled, since hinting rounds it at small sizes. With an icon first (an in-flow element with a box
  and no text), the space before it is compared with the space above it.

## Decisions

- Conflict with `audit.control-gap`: Haz's dead-zone fix makes neighbouring hit areas touch. For the
  items of a declared hover list, control spacing reads the visible boxes; target size still counts
  the `::before`. Recorded under Precedence in `ui-craft-sources.md`.
- `contrastMax` has no default: whether to cap and where is the owner's call.
- Every new check is optional and reports `not-declared` without its declaration.

## Result classes

Measured: the six checks and the two inputs. Property: unchanged. Visual: not verified.
