# Proposal: page-style measured checks

## Why

The problem matrix lists measurable page rules with no check: one primary action per zone (V-01b,
I-05), neutral greys that borrow no brand hue (V-01d), balanced wrapping (V-07a), a heading's last
line with a single orphan character (I-02), and touch rules (V-23b, V-23c). Closes #423 for this
first batch; the rest of #423 follows in a later change.

## What changes

Five optional measured checks in `skill/scripts/interaction-audit.cjs`, each declared in its own
`declare.*` key: `audit.primary-count`, `audit.neutral-gray`, `audit.text-wrap`, `audit.last-line`,
`audit.touch-hover`. Fixtures and tests follow `audit.overlay-room` and `audit.scale-adherence`.

## Reused

The optional-check pattern, `tolerances`, probe validator, FIX table and the Property / Measured /
Visual reading rule. No new gate, receipt field, schema id, CLI command or flag.

## Out of scope

Anything needing taste. Numbers the source notes do not give are declared by the probe or listed as
undecided; no default is invented. The remaining items of #423 (V-22, V-23a/d/e, V-08, V-26b, V-19b,
V-28e/f, I-03) are later changes.
