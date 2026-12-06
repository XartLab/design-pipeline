# Proposal: intent and selection rules as tested functions

## Why

Which overlay to use, how long a tooltip waits, when a submenu stays open while the pointer crosses
a diagonal, where an overlay lands near the viewport edge, and how a list staggers are decided by a
few inputs and a formula. The vibedesign notes (002, 006, 009, 016, 017, 020, 025, 026, 027) state
them as prose. Prose cannot fail a test and an agent cannot run it. Closes #420.

## What changes

- `skill/tools/rule-model/rule-model.cjs`: dependency-free pure functions `chooseOverlay`,
  `chooseFeedback`, `chooseWait`, `chooseChoice`, `hoverIntent`, `stagger`, `placeOverlay`.
  Each returns its answer and the rule that produced it. A comment names the note and sentence it is
  taken from.
- `audit.overlay-room`: optional measured check, declared in `declare.overlays`.
- `skill/references/math-first-rules.md`: one section per function and its result class.
- `tests/rule-model.test.cjs`: fast-check properties and mutants that the properties must reject.

## What is reused

`room-model.insidePolygon` for the safe triangle; the optional-check pattern of
`audit.state-room`; the Property / Measured / Visual reading rule in `stages.md`. No new gate,
receipt field, schema id, CLI command or flag.

## Out of scope

Materials, easing taste and anything a person must look at stay Visual and "not verified" until the
owner accepts. KatanaUI wiring is a separate change after this merges.
