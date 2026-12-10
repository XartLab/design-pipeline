# Proposal: Haz computed rules (notch, press, keycap)

## Why

Three of Haz's rules in #469 are pure arithmetic with nothing in the repository for them: the corner
cut around a check (H-12), the 1px press inset (H-37) and the keycap colours derived from one face
colour (H-24). The press rule also changes the existing press-feedback resolution, which allowed any
fixed scale in 0.95–0.98: that moves a 300px button 6–15px and a 24px one about 1px.

## What changes

- `skill/tools/room-model/room-model.cjs` gains `checkNotch`, `pressScale` and `keycap`, each with
  fast-check properties and mutants in `tests/room-model.test.cjs`.
- `math-first-rules.md` gets a section for each. The press-feedback resolution in
  `ui-craft-sources.md`, UC-27 and the `press-feedback` row of `good-css.md` say 1px in per axis.
- Problem matrix, Haz inventory and CHANGELOG.

## Reused

room-model and its mutant harness. No new gate, audit code, receipt field, schema id, CLI command or
flag.

## Out of scope

Measuring the rendered notch, press or key (#469). The 2026-02-06 shoulder of the `border-shape:
shape()` form (shoulder `0.2r`) is not computed.
