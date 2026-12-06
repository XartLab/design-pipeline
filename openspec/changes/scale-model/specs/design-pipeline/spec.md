## ADDED Requirements

### Requirement: Scales have one tested reference implementation

The package SHALL ship `skill/tools/scale-model/scale-model.cjs` with `modularScale`, `gridScale`, `fluidScale`, `durationScale`, `snap` and `onScale`, dependency-free, returning a neutral value instead of throwing for input outside the domain.

#### Scenario: A modular scale

- **WHEN** `modularScale` receives a positive base, a ratio above 1 and step counts
- **THEN** its values SHALL be strictly ascending and the ratio of neighbouring values SHALL equal the ratio within rounding.

#### Scenario: A fluid size

- **WHEN** `fluidScale` receives two viewports and two sizes
- **THEN** the size at the first viewport SHALL equal the minimum, at the second the maximum, and it SHALL be non-decreasing between them.

#### Scenario: Snapping

- **WHEN** `snap` receives a value and a scale
- **THEN** it SHALL return a step of the scale, SHALL be idempotent, and SHALL return the lower step on a tie.

### Requirement: Presets are options, never defaults

`skill/references/scales.json` SHALL list named presets, and no function or check SHALL apply a preset unless the caller names it.

#### Scenario: No scale declared

- **WHEN** a probe has no `declare.scales`
- **THEN** `audit.scale-adherence` SHALL report `not-declared`.

### Requirement: The scale tests must be able to fail

`tests/scale-model.test.cjs` SHALL hold fast-check properties and mutants for every function and SHALL fail when a mutant passes every property.

#### Scenario: A mutant survives

- **WHEN** a mutant such as a snap that rounds up on ties passes every property
- **THEN** the test SHALL fail and name the mutant.

### Requirement: A page's values are measured against a declared scale

The interaction audit SHALL provide the optional check `audit.scale-adherence`, declared in `declare.scales` as `{ property, values, tolerance, selector }`, that fails every computed value of the property that is off the scale by more than the tolerance and names the nearest step.

#### Scenario: A value off the scale

- **WHEN** an element's padding is 13px and the declared scale is the 4px grid
- **THEN** the check SHALL fail for that element, naming 12px as the nearest step and a deviation of 1px.

#### Scenario: A selector matches nothing

- **WHEN** the declared selector matches no element
- **THEN** the check SHALL fail for that selector.
