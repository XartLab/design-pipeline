# Math-first rules

Compute what arithmetic decides, measure what it cannot, and leave a person only what neither
covers. The layout and path functions live in `tools/room-model/room-model.cjs` (CommonJS, no dependencies;
`require` it from a project test); the selection rules and the scale functions live beside it
(`tools/rule-model`, `tools/scale-model`). Each returns a neutral value (`0`, `false`, zero counts) for
input outside its domain and never throws.

## Result classes

| Class | Evidence | Reported as |
| --- | --- | --- |
| Property | Property tests of these functions, and the tests a project writes for its own use of them | Component Conformance |
| Measured | `verify interaction` audit results, including `audit.state-room`, `audit.feedback-entry`, `audit.overlay-room`, `audit.scale-adherence`, `audit.primary-count`, `audit.neutral-gray`, `audit.text-wrap`, `audit.last-line`, `audit.touch-hover`, `audit.transition-continuity`, `audit.metamorphic`, `audit.dead-zone`, `audit.boundary-contrast`, `audit.focus-obscured`, `audit.label-proximity`, `audit.cursor`, `audit.even-inset`, `audit.type-curve`, `audit.skeleton-match`, `audit.keyboard-walk`, `audit.accessible-name`, `audit.role-match`, `audit.state-announced`, `audit.chart-scale` and `audit.chart-hues`; and the web font bytes of `verify shift` | Component Conformance |
| Visual | Owner acceptance of rendered evidence | Visual Acceptance |

List the three separately. Visual reads "not verified" until the owner accepts rendered evidence;
a passed Property or Measured result never fills it in.

## Compare rendered choices

When two valid treatments compete, start with the experience. Name what should catch the
eye first, what should read as a group and what should feel distinctive about this particular
product. Pick one relationship from the chosen reference and explain why it fits the task.

1. Look at the actual render at thumbnail size for dominant masses, then at reading size
   for type, spacing rhythm and optical alignment. Point to the region that supports or
   contradicts the intent. Describe the likely reading order as a hypothesis.
2. Test the uncertain choice with a small alternate crop. Hold content, viewport and state
   fixed. Change one variable. For motion, replay the same action at normal speed before
   inspecting frames. Keep both candidates within accessibility and interaction constraints.
3. Cite the two captures in the existing review. Say which you prefer, what it costs and
   what evidence would change your mind. Recheck the weaker state, such as long labels
   or a narrow viewport. If the difference disappears, keep the simpler treatment.

Example: a ticket screen needs the departure time to read first. Both variants use the same
grid and pass contrast. In A a saturated fare badge dominates the thumbnail. In B only the
badge fill changes to a quiet tint. If the time now leads and the fare remains readable,
prefer B for boarding. For a fare comparison screen the same prominence could favor A.
Check the longest fare label before committing.

With one render, label the alternative as a proposed experiment. With none, request the
specific missing view and defer judgment. Keep Visual Acceptance unverified until the owner
accepts the render. Never convert a preference into a numeric beauty score.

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
Class: Property (the geometry). The hover behaviour is `hoverIntent`'s safe zone, below, whose tests
run the source's three pointer paths; how it feels in the product stays Visual.

## `overshoot(zeta)`

`exp(-pi * zeta / sqrt(1 - zeta^2))` for `0 <= zeta < 1`, `0` for `zeta >= 1`: the peak overshoot,
as a fraction of the step, of a damped spring's step response from rest with zero velocity.

`zeta` is the damping ratio, not a library's `bounce`. The value does not describe an animation
interrupted mid-flight, which carries velocity in.

Protects: a motion token states its overshoot as a number a test can read.
Class: Property (checked against a simulated spring). Whether the motion feels right is Visual.

## `nestedRadius(outer, inset, own, min = 0)`

The corner of a surface nested `inset` px inside a corner of radius `outer`, where `inset` is the
outer surface's border plus its padding and `own` is the nested control's own radius:

`max(outer - inset, min(outer / 2, own), own * ramp, min)`, with
`ramp = clamp((inset - outer / 2) / (1.5 * outer), 0, 1)` (1 when `outer` is 0).

| Inset | Radius | Why |
| --- | --- | --- |
| up to `outer / 2` | `outer - inset` | the two corners share a center ("Share the center"); the border counts ("Count the border") |
| past `outer / 2` | at least `outer / 2` | "half the card's radius": a concentric corner that tight would look sharp |
| rising to `2 * outer` | up to `own` | "as the edges move apart", the control reads as itself and keeps "the button's own radius" "at twice the card's radius" |

Source: Haz (@diegohaz), 2026-11-30, a narrated video in three steps (H-03 in
`docs/research/problem-matrix.md`). Its chart is drawn with the control's own radius equal to the
card's: the floor holds to 1.25 times the outer radius and the radius rises in a straight line to
twice the outer radius, which is the ramp above. Ours, not the source's: with an own radius below
half the outer radius the floor is the own radius (so the curve is continuous); with a square outer
corner the control keeps its own radius. `min` is the 4px floor of vibedesign V-04c, a caller's
guard. `0` for a negative or non-finite input. This replaces `innerRadius`, which stopped at
`max(outer - gap, min)` and so gave a roomy dialog's button a sharp corner.

Protects: the inner corner of a nested surface is concentric while the surfaces are tight and keeps
a readable radius when they are not; for the concentric part the same definition as SwiftUI's
`concentric(minimum:)`. It assumes an equal inset on all sides; with unequal insets compute each
corner on its own, as `audit.nested-radius` reports them indeterminate.
Class: Property (`tests/room-model.test.cjs`, with a chart property and mutants that drop the floor,
move the ramp or jump at twice the radius); Measured (`audit.nested-radius` on the rendering, with
`own` declared in `declare.radiusPairs` once the inset is past half the outer radius).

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

## `cornerLoss(radius, halfHeight)`

`r^2 * (1 - pi / 4) / halfHeight` with `r = min(radius, halfHeight)`: the mean width the two corners
of one end take from what sits beside them, over the height `2 * halfHeight`. Each corner cuts
`r^2 (1 - pi/4)` from its r-by-r square; a radius above the half height is read as the half height,
which is what CSS leaves of `999px` on a box wider than tall. A full round end takes
`halfHeight * (1 - pi / 4)`, about 0.215 of the half height. `0` for a negative or non-finite radius
or a half height that is not above 0.

Protects: a label beside a rounded end looks as far from the edge as it does on a square button.
Source: Haz (@diegohaz), 2026-11-28 (H-01). Class: Property (the function against a sampled mean of
the arc, `tests/room-model.test.cjs`).

## `pillInsets({ py, px, lineHeight, capHeight, radius })`

The insets of a one-line button with block padding `py` and inline padding `px` (px), from the same
source's CSS. `radius` defaults to the round end. Returns `{ halfHeight, radius, labelEdge, iconEdge,
gap }`:

| Value | Formula | Use |
| --- | --- | --- |
| `halfHeight` | `py + lineHeight / 2` | half the button's height; the round end's radius |
| `radius` | `min(radius, halfHeight)` | the corner the button really draws |
| `labelEdge` | `cornerLoss(radius, halfHeight)` | extra `margin-inline` on the outer side of a label that is first or last |
| `iconEdge` | `py - px` | `margin-inline` on the outer side of a 1lh icon that is first or last (negative when px > py) |
| `gap` | `max(py, px - (lineHeight - capHeight) / 2)` | gap between icon and label |

With `labelEdge` the mean space beside the label is `px`; with `iconEdge` the icon sits `py` from the
top, the bottom and the end, and on a round end its centre is the arc's centre. In CSS: `--pill:
calc(var(--py) + 0.5lh)`, `border-radius: var(--pill)` (not `999px`, which no calc can read), and
`calc(var(--r) * (1 - pi / 4) * var(--r) / var(--pill))` for the label's edge. Zeros for input
outside the domain (a negative padding, a line height not above 0, a cap height above the line).

Undecided in the source, so not computed: a label of more than one line, an icon whose drawing does
not fill its 1lh box, corners of unequal radius.
Class: Property (`tests/room-model.test.cjs`); Visual for whether the button looks balanced.

## `boxInsets({ py, lineHeight, capHeight, iconSize })`

The insets of a box whose space looks the same on every side: a button, a badge, a menu item, a
callout. Set only `py`; `iconSize` defaults to `lineHeight` (a 1lh icon). Returns
`{ px, gap, iconMarginBlock, iconMarginInline }`:

| Value | Formula | Why |
| --- | --- | --- |
| `px` | `py + (lineHeight - capHeight) / 2` | the caps sit in the middle of the line box, so the text shows more space above it than its padding; the sides get the same |
| `gap` | `px` | between the icon's slot and the text |
| `iconMarginBlock` | `(lineHeight - iconSize) / 2` | the icon is centred on the first line, with `align-items: start` |
| `iconMarginInline` | `(capHeight - iconSize) / 2` | the icon takes a slot as wide as the caps, so icons of any size share one centre |

In CSS: `--px: calc(var(--py) + (1lh - 1cap) / 2); padding: var(--py) var(--px); gap: var(--px);
align-items: start;` and on the icon `margin-block: calc((1lh - var(--size)) / 2); margin-inline:
calc((1cap - var(--size)) / 2)`. The results: one line of text has the same visible space on all
four sides (16px text at line height 1.5 with `padding: 8px 16px` shows 14 above and 16 beside it);
an icon has the same space above it, before it and before the text; a 1lh icon sits `py` from all
three, which is `pillInsets`' `iconEdge` and `gap` for the same `px`; a box with only an icon is a
square. `align-items: center` is wrong for a box whose text may wrap: the icon leaves the first line.
Zeros for input outside the domain (a negative `py`, a line height not above 0, a cap height above
the line, an icon of no size).

Source: Haz (@diegohaz), 2026-01-17, 2026-11-23 and 2026-11-25, with the CodePen "CSS 🤝🏽 Math"
(H-06 and H-08). Undecided in the source, so not computed: an icon drawing that does not fill its
box, a font whose caps are not centred in the line box. Pair it with `pillInsets` for a rounded end
and `nestedRadius` for the corner.
Class: Property (`tests/room-model.test.cjs`, against the box laid out by hand); Measured on the
rendered box by `audit.even-inset` (see Haz's measured rules); Visual for whether the box looks balanced.

## `checkNotch({ check, gap })`

A check in a notched corner (a checkbox card): the card's corner is cut around the check, `gap` from
it. Returns `{ radius, offset }`: `radius = check / 2 + gap`, `offset = radius · √2`. In CSS:
`border-shape: polygon(round var(--r), 0 var(--c), var(--c) calc(2 * var(--c)), calc(2 * var(--c))
var(--c), var(--c) 0, 100% 0, 100% 100%, 0 100%)` with `--r` the radius and `--c` the offset; the
check's centre sits `offset` from both edges of the corner. With that offset the two inner vertices
are rounded with the full radius (CSS Shapes cuts a vertex's radius so no tangent point passes the
middle of an edge, and here the tangent points land exactly on the middles), both arcs are centred on
the check, and the cut runs from edge to edge as one smooth curve. Lengths in `em` keep the cut in
proportion at every text size. The scoop form of the same source (`corner-shape: scoop`, for a check
centred on the corner point) takes the same radius. Zeros for a check of no size or a negative gap.

Source: Haz (@diegohaz), 2026-12-10 and 2026-02-06 (H-12). Class: Property (`tests/room-model.test.cjs`,
against polygon rounding computed as CSS Shapes clamps it); Visual for the card.

## `pressScale({ width, height, inset = 1 })`

A pressed control comes in by `inset` px on each axis, whatever its size: `scaleX = (width − inset) /
width`, `scaleY = (height − inset) / height`, half the inset on each side about the centre. A fixed
`scale(0.97)` moves a 300px button 9px and a 24px one under 1px; this moves both 1px. Between 20 and
50px the 1px inset is the familiar 0.95–0.98. No scaling (`1`, `1`) when the inset is not smaller
than the control or the input is outside the domain.

Source: Haz, 2025-09-08 (H-37), who asks for `scale: calc(100% - 1px)`, which CSS cannot write; the
scale is set from the measured size. Class: Property; Visual for the press.

## `keycap({ face: { l, c, h }, fontSize })`

A keyboard key from one OKLCH colour (`l` from 0 to 1). Returns `{ light, lip, dish, text,
fallbackText, edge, radius }`: `light = clamp(0, (l − 0.65) · 100, 1)`; the lip (bottom border)
`l − 0.08 − 0.09 · light` and the dish (the gradient's end) `l + 0.08 − 0.03 · light`, both keeping
`c` and `h` and clamped to 0..1; `text` is `"white"` or `"black"`, whichever has the higher WCAG 2
contrast against the face (what `contrast-color()` picks, so always at least √21 ≈ 4.58:1);
`fallbackText` is the source's fallback for browsers without `contrast-color()`, a grey of lightness
`1 − light`; `edge = max(1, 0.2 · fontSize)`; `radius` is `0.27em 0.27em 0.4em 0.4em`.

The source's fallback turns black at 0.65–0.66 while WCAG turns at about 0.57 for a grey, so with the
fallback a face between those lightnesses gets white text under 4.5:1 (a grey of 0.6 gets 3.95:1).
Where `contrast-color()` is missing, use `text` from this function instead of the fallback.

Source: Haz, CodePen "A keyboard key in pure CSS" (codepen.io/diegohaz/pen/EamrLez), 2026-12-04
(H-24). Class: Property (`tests/room-model.test.cjs`; text checked against WCAG computed straight from
sRGB, including the pen's six faces); Visual for the key.

## Selection and intent rules (`tools/rule-model/rule-model.cjs`)

Seven more pure functions, from the vibedesign notes 002, 006, 009, 016, 017, 020, 025, 026 and 027.
Each returns its answer and the rule that produced it, returns `{ kind: null, rule: "none" }` (or the
neutral value named below) for input outside its domain or where its note decides nothing, and
never throws. A code comment beside each number quotes the note sentence it comes from. What a note
leaves open is listed as "undecided" in the comment above the function, and the function does not
resolve it. Class for all seven: Property (fast-check properties, plus mutants that a property must
reject; `tests/rule-model.test.cjs`). Whether the chosen kind, delay or placement looks and feels
right is Visual.

| Function | Input | Answer | Note |
| --- | --- | --- | --- |
| `chooseOverlay(input)` | `{ about: "info", target, needsClick, touch }`, `{ about: "action", reversible, scope, anchored }` or `{ about: "form", length, needsPage, wantsWidth, mainTask, ownUrl }` | `kind`: tooltip, cursor-tip, popover, direct-undo, popconfirm, dialog, drawer, page; info also `trigger` | 009 |
| `chooseFeedback(input)` | `{ cause, need, irreversible, running, fieldError, lookOnly, matters }` | toast-status, toast-action, toast-progress, notification, inline, confirm-before, badge; `dismiss` `{ minMs, maxMs }` for a toast | 016 |
| `chooseWait(input)` | `{ shape, durationMs, layoutKnown, hasData, iconMeansAction, highSuccess, easyToReverse, highCost, countable }` | none, spinner, skeleton, progress, optimistic, ai-answer, background, keep-previous; `timing` `{ showAfterMs: 300, minShownMs: 500 }` for a spinner or skeleton | 017 |
| `chooseChoice(input)` | `{ question: "toggle" \| "value" \| "action" \| "one-of" \| "many-of", ... }` | switch, checkbox, select (with `search`), dropdown-menu, split-button, segmented, radio | 020 |
| `hoverIntent(input)` | `{ type: "delay", size, warm }` or `{ type: "safe-zone", previous, pointer, popover, restMs }` | `{ openMs, closeMs, rule }`, or `{ safe, switchNow, rule }` | 025, 002, H-02 |
| `stagger(n, params)` | `{ kind: "book", intensity, pages, closing }` or `{ kind: "list", stepMs, cap }` | `{ delayMs, angleDeg, rule }` | 006, 027 |
| `placeOverlay(anchor, overlay, viewport, options)` | rects in px; `options`: `stickyTop`, `stickyBottom`, `gap` (8), `edge` (16), `side`, `align` | `{ rect, side, steps: { flipped, shifted, limited }, hidden, rule }` | 026 |

Reading rules:

- A `choose*` answer whose `kind` is `null` is "the note does not decide this": ask the owner, do not
  pick one. Examples: an irreversible single item with no button to anchor to; an own action that
  needs a decision (question 1 says toast, question 2 says notification); a content wait whose layout
  is not known; three options that are neither short nor in need of a line.
- `hoverIntent` delays are the notes' defaults (label 500, card 700/300, preview 900/400, cascade
  220/360). The safe zone is the convex hull of the pointer's previous position and the popover's
  four corners, redrawn on every move, with `insidePolygon`'s 0.5 px buffer: every straight path to
  the popover stays inside wherever it opens, and a pointer that turns away is out at once. A pointer
  that rests inside for 50 ms (`restMs`, time since the last move) lets the item under it respond;
  50 ms is under the 55 ms (drag) and 96 ms (tap) that Deber et al. (CHI 2015) found noticeable on
  indirect touch input. A pointer inside the popover ends it. The tests run the source's three
  paths (diagonal across the next item, a stop on it, a wide link's end to its hover card) against
  its four ways: no fix fails the diagonal and the hover card, a 500 ms close delay fails the stop,
  a triangle to the two nearest corners fails the stop and the hover card. This replaces note 002's
  triangle to the near edge, its 56-90 px reach and its 1200 ms dwell cap.
- `stagger` opening delays do not decrease with the layer; closing runs in reverse and does not
  increase. `placeOverlay` flips, then shifts, then limits the height, inside the viewport less
  16 px and less the sticky bars; when neither side holds the overlay it keeps the preferred side
  and limits the height (undecided in the note).
- Not implemented, because the note's rule has no number or is outside the seven functions: a
  toast's 16 px above a bottom bar, a dialog's fixed header and footer, a swap of an open card in
  place, touch timing. The tooltip's eight placements and return hysteresis are `placeTooltip`, below.

### Remaining interaction rules

Seven more functions in the same file, each written only from its cited source, with the same
reading rules (neutral value instead of throwing, a note sentence quoted beside each number, what the
source leaves open listed as "undecided" above the function). Where the source gives no number the
number is a caller parameter with no default and the function answers with its neutral value without
it. Class for all seven: Property (fast-check properties plus mutants a property must reject;
`tests/rule-model.test.cjs`). Whether the drag, tilt, ring, tooltip or ring of characters looks right
is Visual and stays "not verified" here.

| Function | Input | Answer | Source |
| --- | --- | --- | --- |
| `insertionIndex(itemRects, pointer, axis, { dragIndex })` | item rects in order along `axis` (`"x"` row, `"y"` list), `pointer` | `{ index, line, own }`: the nearest gap (0 to n), the coordinate of its line (an edge for the first and last gap, the midpoint of the space between two items otherwise), `own` for the dragged item's own slot (no line) | 005 (V-05b) |
| `neighbourShift(index, insertAt, count, amplitude)` | item `index`, line gap `insertAt` (0 to `count`), `amplitude` A (no default; the note gives 10 for icons, 8 for cards) | `{ shiftPx, delayMs, layer }`: `A * 0.7^n` away from the line (negative before it, positive after) and `24 * n` ms, n = 0 for the item touching the line | 005 (V-05c) |
| `tilt(pointer, rect, maxDeg)` | pointer, card rect, `maxDeg` (default 12) | `{ rotateX, rotateY }` in degrees: `rotateY = nx * maxDeg`, `rotateX = -ny * maxDeg`, nx and ny the pointer's offset from the centre in -1..1; a pointer off the card gives 0, 0 | 018 (V-18a) |
| `reverseCurvature(radius, inside)` | `radius > 0`, boolean | `1 / radius` inside, `-1 / radius` outside; `0` for bad input | 021 (V-21a) |
| `placeTooltip(anchor, size, viewport, options)` | `options`: `gap` and `hysteresis` (no default), `preferred` (default `"bottom-right"`), `previous`, `edge` (16) | `{ rect, placement, shifted }`: one of top, bottom, left, right and the four corners | 026 (V-26c) |
| `countRing(length, limit)` | whole `length >= 0`, whole `limit > 0` | `{ filled, over, overRatio, mark }`: `over = max(0, length - limit)`, `filled = min(length, limit)`, `mark = { start: limit, end: length }` when over | ianneo row 11 (I-11) |
| `freshness({ ageMs, maxAgeMs, connected, retries, maxRetries })` | every threshold from the caller | `"live"`, `"stale"` (age over `maxAgeMs`, connected), `"reconnecting"` (not connected, `retries < maxRetries`), `"offline"`; `null` for a missing or invalid threshold | none (G-02) |

Reading rules:

- `placeTooltip` keeps the previous placement while it still fits, and takes the preferred one back
  only when its rect, grown by `hysteresis` on its outer sides, fits too: the note's "24px further in"
  is the caller's value, not a default here. A side placement shifts along the edge and says so; a
  corner does not shift. When nothing fits it answers `rect: null`.
- `freshness` has no source note: the four words and the strict `>` are this repository's definition,
  and no threshold is assumed. Undecided: what an offline state does with age, and whether retries reset.
- Undecided in the sources and left to the caller or the owner: how a pointer picks the gap
  (`insertionIndex` takes the nearest line), how far the drag ripple reaches (every item leans), the
  tilt of a pointer off the card (0, not an extrapolation), the order in which `placeTooltip` tries
  placements beyond the mirrors, the arrow geometry, and what `overRatio` is divided by (the limit).

## `audit.overlay-room`

The measured counterpart of `placeOverlay`. Declare `declare.overlays` in an audit probe as
`[{ "trigger": "[data-menu]", "overlay": "#menu", "action": "click", "sticky": ["#site-header"] }]`:
`action` is `hover`, `focus` or `click`; `sticky` (one to four selectors) lists the fixed bars the
overlay must clear and is optional. For each entry the audit sends the action to the first visible
trigger as events from the page (pointer enter and move, focus, or click), switches transitions and
animations off, waits up to 1 s for the first visible match of `overlay` and up to 1 s more for its
box to stop moving, reads its border box, and puts the page back in a `finally` (leave events, blur
or Escape, `hidePopover`, `close`, and every attribute the page changed on the trigger and the
overlay). It fails when the box leaves the viewport, or overlaps a visible sticky bar by more than
0.5 px both ways; the finding names the measured span. A computed `transform` on the overlay or its
trigger is indeterminate, not passed. A selector that matches nothing fails, and so does an overlay
that never becomes visible (a CSS-only `:hover` rule is not sent by script and reads that way; wire
the overlay to the event the page really listens to). Without `declare.overlays` the check reports
`not-declared`. It does not judge the look of the overlay, and is the second optional check that
changes the page: it runs after `audit.state-room`, last.

Fix: flip, shift and cap the height inside the window less its margin (CSS anchor positioning with
`position-try-fallbacks`, or Floating UI `flip`, `shift` and `size`), and take the sticky bar's
height off the room.
Class: Measured.

## Scales (`tools/scale-model/scale-model.cjs`)

Nine pure functions, written from their formulas. Each returns its neutral value (`[]`, the zero
fluid size, or `null` / `{ on: false, nearest: null, deviation: null }` for `snap` / `onScale`) for
input outside its domain and never throws. Choosing the ratio or the grid for a product is the
owner's decision and stays "not decided" here: `references/scales.json` lists named presets
(`grid-4`, `grid-8`, `major-third`, `perfect-fourth`, `duration-3`, and the tracking curves `inter-dynmetrics` and `cjk-no-tighten`) that a caller may pass to the
function each names, and no function and no audit applies one unless it is named.

| Function | Input | Answer |
| --- | --- | --- |
| `modularScale({ base, ratio, below, above, round })` | `base > 0`, `ratio > 1`, whole `below` / `above` (0 to 64, default 0), `round` decimals (0 to 10, default 2) | `base * ratio^n` for n from `-below` to `above`, rounded, ascending; steps that rounding merges are listed once |
| `gridScale({ unit, steps })` | `unit > 0`, one to 64 steps, each 0 or more | `unit * step`, ascending and without repeats |
| `fluidScale({ minViewport, maxViewport, min, max })` | `0 <= minViewport < maxViewport`, `0 <= min <= max` (px) | `{ slope, intercept, css }`: `size(w) = clamp(min, intercept + slope * w, max)` with `slope = (max - min) / (maxViewport - minViewport)` and `intercept = min - slope * minViewport`; `css` writes the clamp with the slope in `vw` to four decimals |
| `durationScale({ base, ratio, steps, floor, ceiling })` | `base > 0`, `ratio > 1`, whole `steps` (1 to 64), `0 <= floor <= ceiling` (defaults 0 and none) | `base * ratio^n` for n from 0 to `steps - 1`, whole ms, held to `[floor, ceiling]`, ascending and without repeats |
| `snap(value, scale)` | finite value, non-empty list of finite numbers in any order | the nearest step; the lower step on a tie |
| `onScale(value, scale, tolerance)` | as `snap`; `tolerance` 0 or more (default 0) | `{ on, nearest, deviation }`: on when `deviation = abs(value - nearest)` is within the tolerance |
| `tracking(size, { a, b, c, floor })` | `size > 0` px, `b >= 0`, `c < 0`, optional `floor` (em) | letter-spacing in em, `max(floor, a + b * e^(c * size))` to four decimals: never rises as the size grows (the form of rsms's Inter Dynamic Metrics; the numbers are the family's) |
| `leading(size, { body, display })` | `size > 0`; `body` and `display` as `{ size, ratio }`, `display.size > body.size`, `display.ratio <= body.ratio` | unitless line-height to three decimals: the body ratio up to the body size, the display ratio from the display size, linear between, so it never rises |
| `elevation({ levels, base, ratio, angle, blurRatio, keyAlpha, ambientAlpha })` | whole `levels` 1 to 12, `base > 0` px, `ratio >= 1` (default 1.5), `angle` degrees (0 right, 90 down; default 90), `blurRatio > 0` (default 2), alphas 0 to 1 (defaults 0.12, 0.08) | one entry per level: height `base * ratio^(n-1)`, a key shadow offset by the height along the angle with blur `blurRatio * height`, an ambient one at half the offset with twice the blur, and the `css` of both; every level falls the same way and none is shallower than the one below |

Class: Property (fast-check properties, plus mutants a property must reject, including a snap that
rounds up on ties, a tracking curve that rises and a light that turns with the level;
`tests/scale-model.test.cjs`). Whether the chosen scale looks right is Visual.
A scale for a radius is stepped from its outer corner with `nestedRadius` of `room-model`; the scale
functions do not know about nesting.

## `audit.scale-adherence`

The measured counterpart of `snap` and `onScale`. Declare `declare.scales` in an audit probe as
`[{ "property": "padding", "values": [4, 8, 12, 16], "tolerance": 0.5, "selector": ".card" }]`:
`property` is `font-size`, `gap`, `padding`, `border-radius` or `transition-duration`; `values` are
the steps in px (ms for durations); `tolerance` and `selector` are optional (default 0.5 px, 1 ms;
default every visible element). The audit reads computed style only and changes nothing. It reads
each longhand (`row-gap` and `column-gap`; the four paddings; the four corner radii; each entry of
`transition-duration`), skips `0`, `auto`, `normal`, percentages and anything not in px (ms), and
fails each value that is more than the tolerance from every step, one finding per element and value,
naming the longhands, the value, the nearest step (the lower one on a tie) and the deviation. A
selector that matches nothing fails; an element that is not visible is not measured; with nothing
measured the check is `not-applicable`; without `declare.scales` it reports `not-declared`. It does
not choose the scale and does not judge whether the scale suits the product.

Fix: use the nearest step, or add the step to the scale and to the tokens together.
Class: Measured.

## `audit.type-curve`

The measured counterpart of `tracking` and `leading`. Declare `declare.typeCurve` as
`[{ "selector": "h1, h2, p", "tracking": { "a": -0.0223, "b": 0.185, "c": -0.1745 }, "leading": { "body": { "size": 16, "ratio": 1.5 }, "display": { "size": 64, "ratio": 1.1 } } }]`
with one or both curves; a curve scale-model cannot compute is rejected before the browser starts.
For each visible match the audit reads the computed `font-size`, `letter-spacing` (as em of that size;
`normal` is 0) and `line-height` (as a ratio of that size), and fails a value further from the curve than
`trackingTolerance` (default 0.005 em) or `leadingTolerance` (default 0.02). `line-height: normal` is
decided by the font and is `indeterminate`. The page repeats the two formulas because it cannot
require the module; a browser test sets text from scale-model and expects it to pass. A selector that
matches nothing fails; without the declaration the check reports `not-declared`. Choosing the curve
stays the owner's; whether the text reads well stays Visual.

Fix: set `letter-spacing` and `line-height` from the curve at that size, in em and as a ratio.
Class: Measured.

## Page style checks

Five optional audit checks measure page-style rules from the problem matrix. Each reads computed
style, geometry or the style sheets' rules, sets nothing on the page and sends no event, so none
of them is in the group that changes the page. Each is declared in its own `declare.*` key; a
selector that matches nothing fails; an element that is not visible is not measured; with nothing
measured the check is `not-applicable`; without its declaration it reports `not-declared`. A number
the check compares with (`maxChroma`, `minLastLineChars`) is written in the declaration by the
probe's owner: the audit has no default for it, and a declaration without it is rejected before
the browser starts.

| Check | Declaration | Fails when |
| --- | --- | --- |
| `audit.primary-count` | `declare.primaryZones`: `[{ "zone": ".toolbar", "primary": "button.primary" }]` | a visible zone holds no visible `primary` match, or more than one (counted inside the zone; a zone that matches nothing, or a `primary` that matches nothing on the page, fails by its selector) |
| `audit.neutral-gray` | `declare.neutralSurfaces`: `[{ "selector": ".card", "maxChroma": 0.02 }]` | the OKLCH chroma of the background colour, or of a border colour that is drawn (width above 0, style not none), exceeds `maxChroma`; one colour used by several of the properties is one finding naming each |
| `audit.text-wrap` | `declare.wrapText`: `[{ "selector": "h1", "expect": "balance" }]` | the computed `text-wrap` is not `expect` (`balance` or `pretty`); `nowrap balance` is not `balance` |
| `audit.last-line` | `declare.headings`: `[{ "selector": "h1", "minLastLineChars": 2 }]` | the last rendered line holds fewer than `minLastLineChars` characters |
| `audit.touch-hover` | `declare.touch`: `[{ "selector": "button", "expectTapHighlight": "none" }]` | a `:hover` rule that can restyle the element sits outside `@media (hover: hover)`; or, with `expectTapHighlight: "none"`, `-webkit-tap-highlight-color` has an alpha above 0 |
| `audit.share-card` | `declare.metadata`: `{ "shareable": true }` | a shareable page lacks a meta description, an absolute canonical, `og:title`, `og:description`, `og:type`, an absolute `og:image`, an `og:url` equal to the canonical, `twitter:card` or an `apple-touch-icon` link |

`audit.page-metadata` is required and has no declaration: every audited page needs one non-blank `<title>`, an icon link, at most one meta description, canonical and robots, a description without markup and JSON-LD that parses. The audit reads head attributes and makes no request; the rules a rendered head cannot show are review row `UC-45` in [ui-craft-sources.md](ui-craft-sources.md).

How each reads:

- Chroma is computed in the check from the computed colour: sRGB to linear light, then Bjorn
  Ottosson's OKLab matrices, chroma `sqrt(a^2 + b^2)` (no dependency; sRGB red is 0.2577, blue
  0.3132). A colour syntax the page computes other than `rgb()` is read back as 8-bit sRGB, so
  its chroma carries that rounding. The colour's own channels are read: its alpha is not
  composited with what lies behind, and a fully transparent colour is skipped. The comparison
  rounds chroma to six decimals, which absorbs the matrices' own error on greys (a grey passes a
  `maxChroma` of 0). Hue, gradients and shadows are not read.
- The last line is found by placing each character (a grapheme, so an emoji sequence or a letter
  with its accent is one; spaces are not counted) with a `Range` and taking the characters whose
  boxes share the lowest character's line. A `transform`, `rotate` or `scale` on the element or an
  ancestor, a writing mode that is not horizontal, an element with no rendered text and one with
  more than 2000 characters are `indeterminate`, not passed.
- `:hover` rules are read from `document.styleSheets` and `adoptedStyleSheets`, including rules
  nested in a style rule and in `@media`, `@supports` and `@layer`, and imported sheets. A rule
  counts as guarded when it sits inside a media query list in which every query holds
  `(hover: hover)` and none is negated, or in a sheet whose `media` says so. A rule is matched
  with `:hover` read as always true and pseudo-elements left off, so `.a:hover::after` and
  `.parent:hover .child` both reach the element they restyle. A style sheet served from another
  http(s) origin, which the page may not read, is `indeterminate`; a link that did not load
  applies no rule and is skipped. The hover is not performed and no rule is applied.

Fix: take the hue out of the neutral; set `text-wrap: balance` or `pretty`; rebalance or tie the
last words so the last line carries the minimum; give the other controls the secondary style; move
the `:hover` rules into `@media (hover: hover)` and set `-webkit-tap-highlight-color: transparent`.
Class: Measured. Whether the page looks balanced, calm or well weighted stays Visual.

Not decided, so not implemented: a brand hue the neutrals must avoid (V-01d); whether
`(any-hover: hover)` guards a rule; how many characters a "single orphan" means beyond the
probe's number; and the rest of the matrix's touch and page rules (V-23a, V-23d, V-23e).

## Haz's measured rules

Six checks of `verify interaction` measure what Haz (@diegohaz) argues (#469). Each is optional,
declared in the audit probe, and compares with a number from the rule or the probe, never a guess.

| Check | Declaration | Fails when |
| --- | --- | --- |
| `audit.dead-zone` | `declare.hoverLists`: `[{ "list": "nav", "items": "a" }]` | a point between the first and the last item of a line of items, 1px apart through the middle of their shared band, hits no item (`elementFromPoint`). The fix is a `::before` on every item after the first, as wide as the gap, toward the previous item; `audit.control-gap` then keeps the items' visible boxes apart, not their hit areas |
| `audit.boundary-contrast` | `declare.boundaries`: `[{ "selector": "input" }, { "selector": ".nav .bar", "within": ".sidebar" }]` | the drawn border (else the fill) is under `thresholds.contrastBoundary` (3:1) against the surface; with `within`, the part is closer than 1px to that container's start or end edge |
| `audit.focus-obscured` | `declare.scrollers`: `[{ "container": ".tabs", "items": "a", "covers": [".tabs-arrow"], "fadePx": 24 }]` | a focused item overlaps a visible cover by more than 0.5px, sits inside the fade at an edge the row can still scroll towards, or ends outside the row's visible area. `scroll-padding` alone is not enough in Chrome: its focus scroll leaves an item that is already in view where it is, under the arrow; a `focusin` handler calling `scrollIntoView({ block: "nearest", inline: "nearest" })` honours the padding |
| `audit.label-proximity` | `declare.fieldGroups`: `[{ "selector": ".field", "label": "label", "control": "input, select, textarea" }]` | a label is as near another control as its own (gap between nearest edges) |
| `audit.cursor` | `declare.cursors`: `[{ "selector": "a[href], button[type=submit]", "expect": "pointer" }, { "selector": "[aria-haspopup=menu]", "expect": "default" }]` | the computed cursor is not the declared keyword |
| `audit.even-inset` | `declare.evenBoxes`: `[{ "selector": ".badge, .button" }]` | the space beside the first text and the space above its capitals differ by more than 1px; with an icon first, the space before the icon and the space above it. The cap height is the ink of "H" read at 1000px; the baseline is the character box's top plus the font's ascent. A centred label in a box wider than its content fails: the rule is for boxes that hug their content |

Two existing checks gained an input: `thresholds.contrastMax` caps text contrast in
`audit.text-contrast` (H-21; no default), and `"measure": "text"` on a `declare.alignGroups` entry
aligns the items' rendered text instead of their boxes (H-22: a breadcrumb's hover box pulled out
with a negative margin keeps its text on the heading's edge).

Class: Measured (Component Conformance). Whether the result looks right is Visual.

## `audit.skeleton-match`

The measured counterpart of `reserve` for loading states. Declare `declare.skeletons` in an audit
probe as `[{ "selector": ".card", "loading": { "classes": ["is-loading"] } }]`; `loading` sets
`attributes` (string values) and toggles `classes` exactly as a `declare.stateRooms` state does (one
shared function applies them), and must set something. `loaded` takes the same keys and is optional:
declare it when the page rests in its loading state, and the audit puts the element in `loaded` first.
For each matched visible element the audit renders the loaded state and then the loading state
(transitions off, forced reflow, after `document.fonts.ready`), reads the border box in each, and
restores the page. It fails when the loading height differs from the loaded height by more than
`max(4 px, 5% of the loaded height)`, or when the top or left edge moves by more than 1 px; the
finding names both boxes. An element whose computed `transform` is not `none` is indeterminate. A
selector that matches nothing fails. It compares the box of the element itself, not the layout of
its children, and it does not judge how the skeleton looks. Layout Shift (CLS) sees the jump only
when the data arrives, and only on a load that waits for it.

Fix: give the skeleton the loaded content's box: the same height (`min-height`, `aspect-ratio` or the
same number of lines) and the same position, so nothing moves when the data arrives.
Class: Measured.

## `audit.keyboard-walk`

Declare `declare.keyboard` in an audit probe as `{ "within": "main" }` for one region, or `true` for the
whole page. The audit presses Tab from the top of the document, up to 80 stops, and reads the focused
element after each press. The elements that must receive focus are the visible ones in scope that
Tab can reach: `a[href]`, `button`, `input` (not hidden), `select`, `textarea`, `summary` (the first of
its `details`), `[contenteditable]` and `[tabindex]` of 0 or more, minus disabled, inert and `tabindex="-1"`
elements, the radios of a group other than its Tab stop (the checked one, or the first when none is,
chosen across the whole group before the scope applies, so a group whose checked radio lies outside the
region has no stop inside it), and everything outside an open modal dialog while it is open.
It reports four things, each with the selector:

- Unreachable: an element in scope that never received focus. A walk that stopped at 80 presses lists
  what it did not reach as not measured, not as failed.
- Invisible focus: the focused element's own style does not change (outline, ring, border, background,
  text colour or decoration) against its resting style. An element under 2px wide or high, or fully
  transparent, is listed as not measured: its label or a neighbour may draw the indicator. The contrast of
  the ring is `audit.state-contrast`.
- Out of order: consecutive stops in scope where the next one sits in an earlier row, or earlier along
  the inline direction in the same row (later in a right-to-left row). Boxes share a row when they
  overlap vertically by at least half the shorter one; the inline order has 4 px of slack. Positions are
  read at rest before the walk, so a scrolling row does not reorder itself. Two columns in DOM order
  right then left read as one out-of-order pair.
- Trap: Tab leaves focus on the same element, or cycles among elements without reaching the document or
  the first stop again. What lies behind a trap is listed as not measured.

The walk ends when focus returns to the document or wraps to the first stop. Focus and scroll are put
back. A region selector that matches nothing fails. It cannot read elements inside iframes or a closed
shadow root: Tab moving through an iframe's controls is one stop on the iframe, and the walk goes on past
it. It does not judge whether the order is the best one: only that it follows the layout.

Fix: use native controls, keep the DOM in reading order (not CSS `order` or positive `tabindex`), and
give every focusable element a `:focus-visible` indicator.
Class: Measured.

## `audit.accessible-name`, `audit.role-match`

Declare `declare.a11yTree` in an audit probe as `{ "within": "main" }` for one region, or `true` for the
whole page. Both checks read what a screen reader gets: Chrome's accessibility tree over the DevTools
protocol (`Accessibility.getFullAXTree`), with the click listeners of `DOMDebugger.getEventListeners`
and the DOM facts the tree lacks (own pointer cursor, `tabindex`, ARIA state attributes). Nodes the tree
ignores (hidden, `aria-hidden`, presentational) are not judged: a screen reader does not reach them.

`audit.accessible-name` fails every node with a control role (button, link, checkbox, radio, switch, tab,
menuitem, menuitemcheckbox, menuitemradio, textbox, searchbox, combobox, slider, spinbutton, option,
treeitem) whose computed name is blank. The name is the browser's own (content, `aria-label`,
`aria-labelledby`, a `<label>`, `alt`, `title`, a placeholder); the check does not judge whether it is a good one.

`audit.role-match` fails three things, each with the role the tree reports:

- A generic or `none` element that is not a native control (and not inside one) with a click listener
  (`click`, `mousedown`, `mouseup`, `pointerdown`, `pointerup`, or an `onclick` attribute), `tabindex` of
  0 or more, or its own `cursor: pointer` (not inherited from its parent). A scroll container with
  `tabindex` (the keyboard scrolls it), an element that holds a real control (a clickable card with a
  link in it) and an element inside a control pass.
- An element with a control role (the list above without option and treeitem, which may be managed with
  `aria-activedescendant`) that is not native, not focusable and not disabled (`disabled`, or
  `aria-disabled="true"`). A tab with `tabindex="-1"` is focusable and passes. An item inside a
  container that can take focus (natively or with any `tabindex`) and carries `aria-activedescendant`,
  even empty while no item is active, passes: the container holds focus for it. The attribute on a
  container that cannot take focus exempts nothing.
- `aria-expanded`, `aria-pressed`, `aria-checked` or `aria-selected` on a role that does not support it
  (`aria-expanded` on a div or a nav, `aria-pressed` on anything but a button), read from the attribute
  against the role of the node.

A `within` selector that matches nothing fails both. A listener a parent holds for delegation is not
attributed to the child. Elements inside a shadow root (open or closed) or an iframe are not tagged, so
neither check judges them. The read tags every element in scope with a temporary `data-dp-a11y`
attribute and removes every such attribute afterwards; a page that uses that attribute itself is not
supported (its own values are taken as tags and removed). Otherwise neither check changes the page.

Fix: use the native element, or give the role, the name and the keyboard handling together.
Class: Measured.

## `audit.state-announced`

Declare `declare.announce` in an audit probe as a list of two kinds of entry:

- `{ "selector": ".menu-button", "states": [{ "name": "closed" }, { "name": "open", "attributes": { "aria-expanded": "true" } }], "expect": { "expanded": true } }`.
  `states` are those of `declare.stateRooms` (one shared function applies them: the first is the
  baseline and sets nothing, attributes are set and classes toggled, transitions off, the page put back).
  The tree is read in every state. `expect` takes `expanded`, `selected`, `busy`, `disabled` (true or
  false) and `checked`, `pressed` (true, false or `"mixed"`), and applies to the last state. It fails
  when the element has no node in the tree, exposes no such state (`aria-expanded` on a div), shows
  another value, or already shows the declared value in the first state (nothing changed).
- `{ "message": ".toast", "live": true }`, with `selector` and `states` together when something must be
  done to show the message. The nearest node, the message's own or an ancestor in the tree, that sets a
  politeness decides: its `aria-live` attribute (read from the DOM, since the tree leaves out a region
  set to `off`), else the tree's `live` property, else its role (`status` and `log` polite, `alert`
  assertive, `timer` and `marquee` off). The message must be live: that politeness is not `off`, so
  `role="status" aria-live="off"`, or an `aria-live="off"` container inside a status, fails. A message
  with no tree node fails when it is visible (`aria-hidden`) and is indeterminate when it is hidden at
  the moment it is read.

The check cannot tell that a live region was in the page before the message was inserted (browsers
often ignore a region inserted together with its text), and says nothing of what a reader says aloud.
It reads the tree through the driver of `verify interaction`; a bare in-page call is indeterminate.

Fix: set the state on the element that has the role, and put messages in a region that exists first.
Class: Measured.

## `audit.chart-scale`, `audit.chart-hues`

The computable part of Choosing One Chart in [xy-charting.md](xy-charting.md). Declare each chart in
`declare.charts` and put the number, and the category if there is one, on every mark:

```json
"charts": [
  { "selector": "#orders", "marks": "rect", "encoding": "length", "axis": "y", "value": "data-value" },
  { "selector": "#cities", "marks": "circle", "encoding": "area", "value": "data-value" },
  { "selector": "#trend", "marks": "path.series", "encoding": "position", "category": "data-series" }
]
```

| Check | Fails when |
| --- | --- |
| `audit.chart-scale`, `length` | a bar's visible length differs from its share of the largest value's bar by more than max(1px, 1% of the longest). When the bars lie on a line that misses 0, the finding names the value the axis starts at. What an ancestor's overflow or a rectangular `clip-path` cuts off does not count as length; what a scroll container hides does |
| `audit.chart-scale`, `area` | the square root of a mark's area differs from its share by more than max(2px, 2% of the largest). A rectangle that is cut off counts by what shows |
| `audit.chart-hues` | the categories use more than `thresholds.maxCategoryHues` (6) hues. Colours within 15° of OKLCH hue count as one, and greys (chroma below 0.03) as none. A hollow dot counts by its stroke, also when its near-black or near-white fill has a tint |

Each selector match is its own chart with its own scale, so declare small multiples by the selector of
one panel. A chart is `indeterminate`, which fails the audit, when it is drawn on a canvas, a mark
has no number, a mark is rotated or cut by another shape, its marks are still animating by CSS, Web
Animations or SMIL, all its marks are cut off (a collapsed panel), area marks have different shapes (paths and polygons are compared by outline), an area mark
other than a rectangle is cut off, or fewer than two values differ from 0.

Not measured: whether the declared number is the true one or matches the printed label, whether a negative bar points
the other way, a line chart's axis range, pie and ring angles, the area rounded corners take off an HTML box or `rect`, and a script animation that is still running at the measurement. Set
the attribute from the same data the chart draws.

Class: Measured (Component Conformance). Whether the chart is the right one, and reads well, is Visual.

## Font bytes in `verify shift`

`verify shift` sums the transferred bytes of the font responses (resource type Font or a font MIME type)
at each width from the Network events of the load, lists each font file with its bytes, and counts the
distinct characters the page renders (non-space characters of `document.body.innerText`). A reader reads
the two together: a 120 KB file for 40 characters is not subset. The cache is off, so the bytes are the
cost of a first visit. `--max-font-kb <n>` fails a width whose font bytes exceed `n` KB (1024 bytes);
without it the bytes are reported and never fail. A font drawn by a later script, after the page has
been still for 2 s, is not counted.

Fix: subset to the characters the page renders (a Latin subset, or `unicode-range` per script), serve
woff2, and drop the weights and families the page does not use.
Class: Measured.

## Path continuity (`stepContinuity`, `endShift`, `retraces`, `easesOut`)

Four more pure functions in `tools/room-model/room-model.cjs`, with the same reading rules (a neutral
value, never a throw, outside the domain). A *path* is a list of samples in time order; a sample is a
number, or a list of numbers (the four edges of a box); the distance between two samples is the
largest difference of any coordinate.

| Function | Input | Answer |
| --- | --- | --- |
| `stepContinuity(samples, maxStepPx)` | a path of two or more samples, `maxStepPx` 0 or more | `{ ok, step, index }`: the largest step between neighbouring samples, the index of the later sample of that step (the first on a tie), and whether it is within `maxStepPx`; `{ ok: false, step: 0, index: -1 }` for a path it cannot judge |
| `endShift(before, after)` | two finite numbers | `after - before`, signed (a height gained is positive); `0` outside the domain |
| `retraces(forward, backward, tolerancePx)` | two paths of the same length and sample size, `tolerancePx` 0 or more | true when sample k of `backward` is within the tolerance of sample n-1-k of `forward`, for every sample and coordinate |
| `easesOut(timingFunction)` | a CSS keyword (`linear`, `ease`, `ease-in`, `ease-out`, `ease-in-out`) or `cubic-bezier(x1, y1, x2, y2)` with x1 and x2 in 0..1 | true when the speed at time 0 is above the speed at time 1 (slope of the first and last control-point leg, read through a zero leg to the next one; a vertical leg is infinite); `linear`, `ease-in`, a symmetric `ease-in-out`, `steps()`, `linear()` and anything unread are false |

`easesOut` is the strict reading of "starts faster than it ends": `ease-in-out` and `cubic-bezier(0.2,
0, 0, 1)` start and end at the same speed (0) and are false. The comparison allows 1e-9 relative
rounding, so a curve written as a straight line is false whatever its spelling.

Class: Property (fast-check properties, a sampled-speed oracle for `easesOut`, and mutants a
property must reject; `tests/room-model.test.cjs`). Whether a path looks continuous is Visual.

## `audit.transition-continuity`

The measured counterpart of the four functions. Declare `declare.transitions` in an audit probe as
`[{ "trigger": "#menu-button", "action": "click", "target": "#menu", "neighbours": [".page-body"],
"maxStepPx": 12 }]` (one to ten entries). `action` is `click`, `hover` or `focus`; `neighbours`
(one to six selectors) are the elements that must not jump; `maxStepPx` is required and has no default.
Optional keys switch one more measurement each on:

| Key | Measurement |
| --- | --- |
| `endShiftPx` | each neighbour's top edge ends this far from where it started, within 0.5 px (`endShift`); no neighbour is newly cut by an ancestor with `overflow: hidden` or `clip` |
| `anchor` with `originMaxPx` | the target's `transform-origin`, in page coordinates, is within `originMaxPx` of the anchor's centre (read at the end; a transform left on the target is indeterminate) |
| `requireEaseOut` | every animated opacity, transform, size or position property of the target and neighbours has a timing function for which `easesOut` is true; `steps()` and `linear()` are indeterminate |
| `reverse` | a selector of the control that undoes the action (`click` it; for `hover` it is left and for `focus` blurred); switches on the interruption: the same action is run, reversed at 50 %, and no declared box may step by more than `maxStepPx` at the reversal |
| `retrace` (px, needs `reverse`) | the way back is the entrance mirrored: `retraces` over the 21 sampled moments of each declared box, within this tolerance |

The check performs the action as events from the page (as `audit.overlay-room` does), collects the
animations it started (`document.getAnimations()`), pauses them, and for i = 0..20 sets each to i/20
of the longest end time, forces layout and reads the boxes (`getBoundingClientRect`, so a transform is
what is sampled). It never waits for time, so the same page reads the same on a fast and a slow
machine. It fails when the action starts no animation ("no transition", with the size of the jump);
when a box changes between before and after but only opacity or colour is animated; when a neighbour
steps more than `maxStepPx` between two neighbouring moments (the finding names the neighbour and the
two moments, "before the action" being the first); and for each key above that is off. It is
indeterminate when the boxes move on each of two frames and no animation is running (motion written
by script per frame cannot be seeked), when a transform remains at the end of an origin reading, and
when an easing is not a keyword or `cubic-bezier()`. A selector that matches nothing fails. The page
is put back in a `finally`: every attribute, focus, animations the check started cancelled, endless
animations held and run again. Running animations that end, left by an earlier reading, are taken
to their end first. It is the third check that changes the page and runs after `audit.overlay-room`;
`audit.metamorphic` runs after it, last. A CSS-only `:hover` rule is not sent by script and reads as no transition; declare the click or
focus the page listens to.

Only the first wave is read: an animation a handler starts when another ends, or one a script adds
after two frames, is not seen. Neighbour and target are each the first match of their selector.

Fix: animate the change (a transition on the properties that change, or `Element.animate`); animate
movement as well as opacity when a box moves; give a neighbour the same duration and curve as the
element that pushes it; reverse from the current value (a CSS transition, not a keyframe animation).
Class: Measured. Whether it feels continuous stays Visual and reads "not verified".

Not decided, so not implemented (and so not defaulted): `maxStepPx`, `originMaxPx`, `retrace` and
`endShiftPx` are the probe's numbers, none comes from a source; the 20 sampled intervals and the
50 % reversal are the design's, not a recommendation; which axis a shift means beyond the vertical
position of a neighbour's top edge; a second-wave animation; whether an exit should ease out (UC-03)
or mirror its entrance (retrace): the two cannot both hold, so `retrace` is never implied; duration
and total motion budget; materials, blur and layered effects (V-10a, V-13a, V-13b, V-18d, V-21b);
elasticity.

## Box relations (`rectsEqual`, `overlapArea`, `containsRect`, `orderedNonDecreasing`)

Four more pure functions in `tools/room-model/room-model.cjs`, with the same reading rules (a neutral
value, never a throw, outside the domain). A *box* is `{ left, top, right, bottom }` (what
`getBoundingClientRect` reads) with `right >= left` and `bottom >= top`; a tolerance is 0 or more and has
no default.

| Function | Input | Answer |
| --- | --- | --- |
| `rectsEqual(a, b, tol)` | two boxes, `tol` 0 or more | true when every edge of `b` is within `tol` of the same edge of `a` |
| `overlapArea(a, b)` | two boxes | the area of their intersection; 0 when they are apart or only share an edge or a corner |
| `containsRect(outer, inner, tol)` | two boxes, `tol` 0 or more | true when `inner` lies inside `outer` grown by `tol` on every edge |
| `orderedNonDecreasing(values, tol)` | a non-empty list of finite numbers, `tol` 0 or more | true when no value is more than `tol` below the largest value before it (the running maximum, so a slow drift of small drops is not forgiven); one value is ordered; an empty list is false |

Class: Property (fast-check properties with a cell-counting oracle for `overlapArea`, and mutants a
property must reject; `tests/room-model.test.cjs`).

## `audit.metamorphic`

The measured counterpart: the page is compared with itself under a change the probe declares
(metamorphic testing: a relation between two runs where no run has an absolute answer). Declare
`declare.metamorphic` in an audit probe as a list of one to twenty `{ "relation": ... }` entries; every key
of a relation is required, and the attribute values and the strings are the probe's own: the audit has no
list of themes, densities, languages or test strings.

| Relation | Keys | Holds when |
| --- | --- | --- |
| `theme-invariant` | `selector`, `attribute`, `values` (two to eight, distinct) | setting `attribute` on the root element to each value, every match of `selector` has the same box (`rectsEqual`) for every pair of values; the finding names the first element that differs, the two values and both boxes, and counts the others |
| `idempotent` | `selector` | reading the boxes of every match, forcing a reflow, reading again and, two animation frames later, once more gives the same boxes; it catches a layout that depends on a measurement taken while the page lays out (a `ResizeObserver` or `requestAnimationFrame` handler that resizes what it measures) |
| `text-fits` | `selector`, `texts` (one to eight), `container` | with the text of every visible match replaced by each string in `texts`, each match lies inside its container (`containsRect`; the container is the nearest ancestor that matches `container`) and overlaps no other match with the same parent (`overlapArea`, by more than the slack in both directions); the finding names the text and the area. A transform on the container, a match that contains another match, or no visible match is indeterminate; a match with no container above it fails |
| `density-ordered` | `selector`, `attribute`, `values` (two to eight, most compact first), `metric` (`height`, `gap` or `padding`) | setting `attribute` on the root to each value in that order, the metric of every match is non-decreasing (`orderedNonDecreasing`); `height` is the box height, `gap` is `row-gap` and `column-gap`, `padding` is the four sides, and every one of them is its own series, so a density that grows the top padding and shrinks the left one fails on the left. `normal` is 0 in a flex or grid container; anywhere else, or a value that is not a length in px, is indeterminate |

The slack is `tolerances.roomPx`, 0.5 px, and is not overridable. Motion is switched off for the
reading, fonts are awaited, and a transform on a measured element is read as it is (the box is what is
compared). A selector that matches nothing fails, and so does a `container` with no match above an
element. The check is the fourth that changes the page and runs after `audit.transition-continuity`,
last. The page is put back in a `finally`: every attribute of every element, the replaced text (the
same child nodes, so the markup is byte for byte what it was) and the style sheet that switches motion off.

Fix: change only paint under a theme; let text wrap, shrink or truncate inside its box, and give flex and
grid children `min-width: 0`; do not size a box from a measurement of itself; make each density step
roomier than the one before. Class: Measured. Whether the page looks right under the change stays
Visual and reads "not verified".

Not decided, so not implemented (and so not defaulted): any theme, density or language list; any
string; a tolerance other than the 0.5 px room slack; relations across viewports (viewport widening needs
two passes of the driver and is a later change); a `text-fits` sibling in another parent (declare the
parent's elements as the selector); and the metrics beyond height, gap and padding.

## Rive scenes (`tools/rive-scene`)

A component drawn by Rive into a canvas has no DOM, so `verify interaction` cannot see it.
`tools/rive-scene/capture-rive.cjs --probe <probe.json>` reads the numbers from the Rive runtime
instead and judges them with the existing rules. It loads the project's `@rive-app/canvas-advanced`
(or `--rive-module <dir>`) in Node, draws nothing, and steps the state machine at `1 / fps` seconds
from a settled start, so runs are repeatable. The probe shape is in
`openspec/changes/rive-scene-geometry/design.md`.

| Check | Read from Rive | Judged by |
| --- | --- | --- |
| Hit areas | `listensToButtonAt` on a grid of cell centres; 4-connected regions mapped through `computeAlignment(fit, alignment, canvas, artboard bounds)` to CSS px, exact to one cell (`resolutionPx`) | `audit.target-size` and `audit.control-gap` with `minTargetPx` / `minControlGapPx` from `AUDIT_DEFAULTS` (or the probe's `thresholds`), edge distance as in the DOM audit |
| Reversed transition | each named node's `worldTransform()` per frame, a declared local `box` mapped to CSS px, rotation from the matrix; opacity fixed at 1; reversed once the node that travels furthest is halfway, a turn counted by its arc (`geoStep`) | `interrupt-core.analyze`, as `verify interrupt` |
| Transition time | the last frame in which a sampled node moved, in ms after the input | `scale-model` `onScale` against `durations` (`{ values }` or a `durationScale` input), tolerance half a frame by default; finding code `audit.scale-adherence` |

Also reported: state machine name and inputs, animation length, fps and loop, and the states
entered over time. Not readable from Rive 2.60.0, so never claimed: node or shape bounds (declare a
`box`, or a node is a point), opacity, colour and paint, the list of node names (name them in the
probe), which listener owns a region (touching listeners merge), hover-only listener areas, and a
transition's own duration. A reversal that runs on to the end and then jumps back fails as
`interrupt.ignored` plus `interrupt.snapped-to-start`, as in the DOM, even when the closing
animation itself jumps (the Rive switch example does this); a momentum carry that returns smoothly
passes. Class: Measured. Whether the scene looks right stays
Visual.
