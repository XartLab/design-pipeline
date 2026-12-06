# Proposal: math-first checks and results reported by class

## Why

Layout shift between states, digit columns that change width, cascade menus that close while the
pointer crosses a diagonal, and nested radii that do not match are decided by arithmetic. The
package states them as taste rules ("keep widths stable") with no definition to compute and no test
that would fail when the rule is broken. The measured interaction audit covers some of them
(`audit.nested-radius`, `audit.numeric-alignment`, `audit.target-size`) but nothing measures a
control whose box changes between its own states (a selected tab turning bold and growing wider),
and the arithmetic itself has no shared, tested definition.

On 2026-12-06 the owner decided the order of work: compute what can be computed, measure what
cannot be computed, and give a person only what neither covers; and report the three kinds of
result separately. KatanaUI already carries a first implementation
(XartLab/KatanaUI#319, PRs #320–#323, still drafts) that other projects cannot reuse. Closes #406.

## What changes

- `skill/tools/room-model/room-model.cjs`: dependency-free reference implementation of five
  functions: `reserve`, `digitRoom`, `insidePolygon`, `overshoot`, `innerRadius`.
- `skill/references/math-first-rules.md`: the definition of each function, the rule it protects,
  and which result class (Property, Measured, Visual) checks it. Listed in `package-resources.json`.
- `audit.state-room` in `skill/scripts/interaction-audit.cjs`: an optional check, declared in
  `declare.stateRooms`, that applies each declared state to an element and fails when its box or its
  direct children's boxes differ between states by more than a fixed tolerance.
- `tests/room-model.test.cjs`: fast-check properties for every function, plus mutants of each
  function that the properties must reject. `fast-check` joins the root maintenance workspace as a
  dev dependency; it is not shipped in `skill/`.
- `skill/references/stages.md`: one reading rule for the three result classes, with no new field.

## What is reused

- The `audit.*` code list, the optional-check pattern (`DECLARATIONS`, `not-declared` coverage,
  `FIX` hints), the `tolerances` contract and the probe validator. `audit.state-room` follows
  `audit.nested-radius` line for line.
- The existing split of technical verification, Component Conformance and owner Visual Acceptance in
  `stages.md`. The three classes map onto it; they do not add a gate, a receipt field, a schema id,
  a CLI command or a flag.
- `skill/tools/` for maintained callable helpers.

## Not in scope

- The rule entries themselves (cascade menus, text spacing, streaming layout, easing roles): #367 and
  #346 own them. This change gives the arithmetic under them one tested definition and does not
  restate their rules.
- The 011 exit-easing conflict recorded in #367 stays as it is until the owner rules.
- Wiring KatanaUI to this package: XartLab/KatanaUI#325.
- The user-feedback loop: #407.
- Names for the principles ("超集", "预算") are not decided; no identifier or file name uses them.
