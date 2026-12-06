# Design

## Source first

A worker implements each function only from the cited note in /home/claude/out (009-overlays.md,
016-toast-or-notification.md, 017-loading-states.md, 020-choice-controls.md, 025-hover-timing.md,
026-overlay-avoidance.md, 027-elastic-entrances.md, 002-cascade-menu.md, 006-book-cards.md).
Numbers (delays, ratios, thresholds) are copied from the note with the sentence quoted in a code
comment under 15 words; a number the note does not give is a named, overridable default, never a
guess. A rule the note leaves ambiguous is listed in the function's comment as "undecided", not
resolved silently.

## Functions

- `chooseOverlay(input)`: input is the note's axes (trigger source, interruption level, needs input,
  destructive). Output `{ kind, rule }` with kind one of the five overlay kinds the note lists.
- `chooseFeedback`, `chooseWait`, `chooseChoice`: same shape for Toast / Notification, the four wait
  states, and the six choice controls. An input no rule covers returns `{ kind: null, rule: "none" }`.
- `hoverIntent`: delay for a trigger by size and by whether a group is warm, and `safeTriangle`
  (cursor, trigger rect, submenu rect) using `insidePolygon` with the 0.5 px buffer.
- `stagger(n, params)`: delay and angle for item n from the note's formulas; monotonic in n.
- `placeOverlay(anchor, overlay, viewport, { stickyTop, stickyBottom, gap })`: flip, then shift, then
  limit height, in the note's order; returns the rect and which steps fired.

## audit.overlay-room

Declared in `declare.overlays` as `{ trigger, overlay, action }` where `action` is one of `hover`,
`focus`, `click`. It performs the action, waits for the overlay to be visible, disables transitions,
reads the rect, and fails when the rect leaves the viewport or overlaps a declared sticky edge by more
than 0.5 px. It restores the page in a `finally`, reports `indeterminate` when a transform is set,
and a selector that matches nothing fails. It is the second optional check that changes the page and
runs last, after `audit.state-room`.

## Tests must be able to fail

fast-check properties plus hand-written mutants per function (a swapped comparison, a dropped step of
`placeOverlay`, a safe triangle that ignores one edge). The test fails when a mutant survives.
