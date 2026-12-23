## ADDED Requirements

### Requirement: Remaining computable interaction rules are tested functions

`skill/tools/rule-model/rule-model.cjs` SHALL also export `insertionIndex`, `neighbourShift`, `tilt`, `reverseCurvature`, `placeTooltip`, `countRing` and `freshness`, dependency-free, returning a neutral value instead of throwing for input outside the domain and citing the source note in a comment.

#### Scenario: Count ring

- **WHEN** `countRing` receives a length above the limit
- **THEN** `over` SHALL equal the length minus the limit and `filled` SHALL NOT exceed the limit.

#### Scenario: Tilt is bounded

- **WHEN** `tilt` receives any pointer position
- **THEN** each returned angle SHALL lie within the maximum angle.

#### Scenario: Tooltip placement is stable

- **WHEN** a previous placement still fits and the preferred placement, grown by the hysteresis distance on its outer sides, does not
- **THEN** `placeTooltip` SHALL keep the previous placement, and it SHALL return the preferred placement again only once that grown rect fits.

#### Scenario: Freshness with a missing threshold

- **WHEN** a threshold is not supplied
- **THEN** `freshness` SHALL return `null` and SHALL NOT assume a default.

### Requirement: The new rule tests must be able to fail

`tests/rule-model.test.cjs` SHALL hold properties and mutants for the new functions and fail when a mutant passes every property.

#### Scenario: A mutant survives

- **WHEN** a mutant such as a placement without hysteresis passes every property
- **THEN** the test SHALL fail and name the mutant.
