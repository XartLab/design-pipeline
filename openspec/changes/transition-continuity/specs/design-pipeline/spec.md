## ADDED Requirements

### Requirement: Path continuity has pure, tested definitions

`skill/tools/room-model/room-model.cjs` SHALL export `stepContinuity`, `endShift`, `retraces` and `easesOut`, dependency-free, returning a neutral value instead of throwing for input outside the domain, with fast-check properties and mutants that must be rejected.

#### Scenario: A step too large

- **WHEN** `stepContinuity` receives a sampled path with one step above the limit
- **THEN** it SHALL report the largest step and its index and SHALL NOT pass.

#### Scenario: A path against its mirror

- **WHEN** `retraces` receives a path and its mirror
- **THEN** it SHALL be true, and false once one sample differs by more than the tolerance.

### Requirement: A transition is measured by seeking its animations

The interaction audit SHALL provide the optional check `audit.transition-continuity`, declared in `declare.transitions`. It SHALL trigger the declared action, pause and seek the document's animations to evenly spaced times, read the declared boxes at each time, and restore the page.

#### Scenario: Opacity only

- **WHEN** a tracked box changes between the first and last sample and only opacity is animated
- **THEN** the check SHALL fail naming the animated property.

#### Scenario: A neighbour steps too far

- **WHEN** a declared neighbour moves by more than `maxStepPx` between two samples
- **THEN** the check SHALL fail naming the neighbour and the sample index.

#### Scenario: Reversed midway

- **WHEN** the action is reversed at half progress and the box jumps back to its start
- **THEN** the check SHALL fail.

#### Scenario: Zero-duration jump

- **WHEN** the action changes a box and no animation runs
- **THEN** the check SHALL fail with "no transition".

#### Scenario: Script-driven motion

- **WHEN** the box changes but no seekable animation exists
- **THEN** the check SHALL report `indeterminate`.

#### Scenario: Not declared

- **WHEN** a probe has no `declare.transitions`
- **THEN** the check SHALL report `not-declared`.

#### Scenario: A selector matches nothing

- **WHEN** a declared trigger, target or neighbour selector matches no element
- **THEN** the check SHALL fail for that selector.
