# Proposal: transition continuity measured by seeking animations

## Why

`ui-transition-rules.md` states continuity as a review contract only, and the audit measures no
transition: nothing fails when a dropdown jumps in with 0 ms, fades without moving, or pushes its
siblings by one frame. The path between two states is arithmetic over sampled positions. Closes #409
and the measurable part of #424 (V-12d, V-14b, V-15b, V-27c, I-10).

## What changes

- `skill/tools/room-model/room-model.cjs` gains `stepContinuity`, `endShift`, `retraces`,
  `easesOut` (pure, fast-check properties and mutants).
- `audit.transition-continuity`: optional measured check declared in `declare.transitions`.
- `skill/references/ui-transition-rules.md` and `math-first-rules.md`: which rules are now
  Measured, and the one thing that stays a person's call (whether it feels continuous).

## What is reused

The optional-check pattern of `audit.overlay-room` and `audit.scale-adherence`; the existing
`audit.motion-properties` and `audit.reduced-motion` are not changed. No new gate, receipt field,
schema id, CLI command or flag.

## Out of scope

Materials and layered effects (V-10a, V-13a/b, V-18d, V-21b) and elasticity stay Visual or "undecided".
Animations driven by script per frame cannot be seeked and are reported `indeterminate`.
