# Design

Each function is written only from its source: notes in /home/claude/out (005-drag-ripple.md,
018-holo-card.md, 021-ring-cards.md, 026-overlay-avoidance.md) and docs/research/ianneo-decomposition.md
(I-11). A source sentence under 15 words is quoted in a comment; ambiguous points are listed as
"undecided" in the function comment. G-02 has no source note: `freshness` takes `{ ageMs, maxAgeMs,
connected, retries, maxRetries }` with every threshold supplied by the caller and returns one of
`live`, `stale`, `reconnecting`, `offline`; with a missing threshold it returns `null`.

- `insertionIndex(itemRects, pointer, axis)`: the slot a dragged item would take.
- `neighbourShift(index, insertAt, count, step)`: the displacement of each neighbour, zero outside
  the two-sided window the note describes.
- `tilt(pointer, rect, maxDeg)`: rotation from the pointer's offset from the centre, bounded by `maxDeg`.
- `reverseCurvature(radius, inside)`: the curvature that flips sign between inside and outside the ring.
- `placeTooltip(anchor, size, viewport, { hysteresis })`: one of eight placements, kept until the
  pointer moves past the hysteresis distance (the note's 24 px is the caller's value).
- `countRing(length, limit)`: `{ filled, over, overRatio }`, over = max(0, length - limit).
- Neutral values for input outside a domain; no throwing.

Tests: fast-check properties (bounds, monotonicity, symmetry, idempotence) plus hand-written mutants
per function; the test fails when a mutant survives.
