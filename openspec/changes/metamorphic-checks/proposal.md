# Proposal: metamorphic checks

## Why

Some layout rules have no absolute answer but a relation between two runs: switching theme must not
move anything, a longer label must not overlap its neighbour, a compact density must not be roomier
than a comfortable one, rendering twice must give the same boxes. Existing checks compare a box with a
rule; none compares a page with itself under a change (metamorphic testing, Chen et al. 1998;
responsive layout failures found without an oracle, Walsh et al. ISSTA 2017). Closes #418 for the
relations that run inside one viewport.

## What changes

- `room-model.cjs` gains `rectsEqual`, `overlapArea`, `containsRect` and `orderedNonDecreasing`.
- `audit.metamorphic`: optional measured check declared in `declare.metamorphic`, with four relations:
  `theme-invariant`, `idempotent`, `text-fits`, `density-ordered`.
- Reference text in `math-first-rules.md`.

## Reused

The optional-check pattern of `audit.overlay-room` and `audit.transition-continuity`: declaration,
`not-declared`, no-match fails, restore in a `finally`, transform handling. No new gate, receipt field,
schema id, CLI command or flag.

## Out of scope

Relations across viewports (viewport widening) need the driver to compare two passes and are a later
change. Language and RTL variants are only the text strings the probe supplies; the package invents none.
