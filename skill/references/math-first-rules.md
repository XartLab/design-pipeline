# Math-first rules

Compute what arithmetic decides, measure what it cannot, and leave a person only what neither
covers. The five layout functions live in `tools/room-model/room-model.cjs` (CommonJS, no dependencies;
`require` it from a project test); the selection rules and the scale functions live beside it
(`tools/rule-model`, `tools/scale-model`). Each returns a neutral value (`0`, `false`, zero counts) for
input outside its domain and never throws.

## Result classes

| Class | Evidence | Reported as |
| --- | --- | --- |
| Property | Property tests of these functions, and the tests a project writes for its own use of them | Component Conformance |
| Measured | `verify interaction` audit results, including `audit.state-room`, `audit.feedback-entry`, `audit.overlay-room`, `audit.scale-adherence`, `audit.primary-count`, `audit.neutral-gray`, `audit.text-wrap`, `audit.last-line` and `audit.touch-hover` | Component Conformance |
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
| `hoverIntent(input)` | `{ type: "delay", size, warm }` or `{ type: "safe-zone", previous, pointer, parent, submenu, side, hoveredMs }` | `{ openMs, closeMs, rule }`, or `{ safe, switchNow, rule }` | 025, 002 |
| `stagger(n, params)` | `{ kind: "book", intensity, pages, closing }` or `{ kind: "list", stepMs, cap }` | `{ delayMs, angleDeg, rule }` | 006, 027 |
| `placeOverlay(anchor, overlay, viewport, options)` | rects in px; `options`: `stickyTop`, `stickyBottom`, `gap` (8), `edge` (16), `side`, `align` | `{ rect, side, steps: { flipped, shifted, limited }, hidden, rule }` | 026 |

Reading rules:

- A `choose*` answer whose `kind` is `null` is "the note does not decide this": ask the owner, do not
  pick one. Examples: an irreversible single item with no button to anchor to; an own action that
  needs a decision (question 1 says toast, question 2 says notification); a content wait whose layout
  is not known; three options that are neither short nor in need of a line.
- `hoverIntent` delays are the notes' defaults (label 500, card 700/300, preview 900/400, cascade
  220/360 with a 1200 ms dwell cap). The safe zone is the triangle from the pointer's previous
  position to the submenu's near edge, within the last `min(90, max(56, 43% of the parent width))`
  of the parent, with `insidePolygon`'s 0.5 px buffer; a pointer inside the submenu ends it.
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

Six pure functions, written from their formulas. Each returns its neutral value (`[]`, the zero
fluid size, or `null` / `{ on: false, nearest: null, deviation: null }` for `snap` / `onScale`) for
input outside its domain and never throws. Choosing the ratio or the grid for a product is the
owner's decision and stays "not decided" here: `references/scales.json` lists named presets
(`grid-4`, `grid-8`, `major-third`, `perfect-fourth`, `duration-3`) that a caller may pass to the
function each names, and no function and no audit applies one unless it is named.

| Function | Input | Answer |
| --- | --- | --- |
| `modularScale({ base, ratio, below, above, round })` | `base > 0`, `ratio > 1`, whole `below` / `above` (0 to 64, default 0), `round` decimals (0 to 10, default 2) | `base * ratio^n` for n from `-below` to `above`, rounded, ascending; steps that rounding merges are listed once |
| `gridScale({ unit, steps })` | `unit > 0`, one to 64 steps, each 0 or more | `unit * step`, ascending and without repeats |
| `fluidScale({ minViewport, maxViewport, min, max })` | `0 <= minViewport < maxViewport`, `0 <= min <= max` (px) | `{ slope, intercept, css }`: `size(w) = clamp(min, intercept + slope * w, max)` with `slope = (max - min) / (maxViewport - minViewport)` and `intercept = min - slope * minViewport`; `css` writes the clamp with the slope in `vw` to four decimals |
| `durationScale({ base, ratio, steps, floor, ceiling })` | `base > 0`, `ratio > 1`, whole `steps` (1 to 64), `0 <= floor <= ceiling` (defaults 0 and none) | `base * ratio^n` for n from 0 to `steps - 1`, whole ms, held to `[floor, ceiling]`, ascending and without repeats |
| `snap(value, scale)` | finite value, non-empty list of finite numbers in any order | the nearest step; the lower step on a tie |
| `onScale(value, scale, tolerance)` | as `snap`; `tolerance` 0 or more (default 0) | `{ on, nearest, deviation }`: on when `deviation = abs(value - nearest)` is within the tolerance |

Class: Property (fast-check properties, plus mutants a property must reject, including a snap that
rounds up on ties; `tests/scale-model.test.cjs`). Whether the chosen scale looks right is Visual.
A scale for a radius is stepped from its outer corner with `innerRadius` of `room-model`; the scale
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
