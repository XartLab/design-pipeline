## ADDED Requirements

### Requirement: Nested corners follow the three steps

`skill/tools/room-model/room-model.cjs` SHALL export `nestedRadius(outer, inset, own, min)` in place of `innerRadius`, and `audit.nested-radius` SHALL expect the same radius on the rendering.

#### Scenario: Tight surfaces share a center

- **WHEN** the inset, border included, is at most half the outer radius
- **THEN** the nested radius SHALL be the outer radius minus the inset.

#### Scenario: Roomy surfaces keep a radius

- **WHEN** the inset is past half the outer radius
- **THEN** the nested radius SHALL be at least half the outer radius, or the control's own radius when that is smaller, and SHALL be the control's own radius from twice the outer radius on.

#### Scenario: The own radius is not declared

- **WHEN** a declared radius pair sits past half the outer radius without `own`
- **THEN** the audit SHALL report the pair indeterminate with the fix to declare `own`.

#### Scenario: A mutant survives

- **WHEN** a mutant such as padding subtraction only passes every property
- **THEN** the test SHALL fail and name the mutant.
