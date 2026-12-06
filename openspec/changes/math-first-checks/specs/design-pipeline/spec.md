## ADDED Requirements

### Requirement: Layout arithmetic has one tested reference implementation

The package SHALL ship `skill/tools/room-model/room-model.cjs` with `reserve`, `digitRoom`, `insidePolygon`, `overshoot` and `innerRadius`, each defined in `skill/references/math-first-rules.md` with the rule it protects and its result class. The module SHALL have no dependencies and SHALL return a neutral value for inputs outside the domain instead of throwing.

#### Scenario: A slot holds several states

- **WHEN** `reserve` receives the sizes of every state of one slot
- **THEN** it SHALL return the largest size, and `0` for an empty list.

#### Scenario: A number column's range reaches the sign and rounding edges

- **WHEN** `digitRoom` receives a range that includes a negative end, `-0` or a value that rounds up to the next digit count (`999.96` at zero decimals)
- **THEN** its glyph counts SHALL be at least the counts of `Intl.NumberFormat("en-US").formatToParts` of every value in the range, and an endpoint written `-0` SHALL count a minus.

#### Scenario: Input outside the domain

- **WHEN** a function receives `NaN`, a range with `min` above `max` or a negative decimal count
- **THEN** it SHALL return `0` or `false` and SHALL NOT throw.

### Requirement: Properties must be able to fail

`tests/room-model.test.cjs` SHALL hold fast-check properties for every function and a list of mutants of each function. The test SHALL fail when a mutant passes every property. Counterexamples found once SHALL be kept as plain cases.

#### Scenario: A property is too weak

- **WHEN** a mutant such as truncating instead of rounding is accepted by every property of its function
- **THEN** the test SHALL fail and name the mutant.

#### Scenario: A function is changed

- **WHEN** a change makes a property fail
- **THEN** the maintainer SHALL decide whether the code or the property is wrong, and a property SHALL NOT be deleted to pass.

### Requirement: A control's box is measured across its declared states

The interaction audit SHALL provide the optional check `audit.state-room`, declared in `declare.stateRooms` as `{ selector, states }` with two to eight uniquely named states. It SHALL apply each state in turn, measure the element and its direct children, restore the page, and fail when a size differs from the first state by more than `tolerances.roomPx` (0.5 px, not overridable).

#### Scenario: Only the font weight changes

- **WHEN** a selected tab turns bold and its width differs from the resting width by more than the tolerance
- **THEN** the check SHALL fail and name the element, both states and both sizes
- **AND** a tab that reserves the bold width SHALL pass.

#### Scenario: The check is not declared or matches nothing

- **WHEN** the probe has no `declare.stateRooms`
- **THEN** the check SHALL report `not-declared` with a hint and SHALL NOT pass or fail
- **AND** WHEN a declared selector matches no element, the check SHALL fail, as the audit does for every declared selector.

#### Scenario: A state changes only a transform

- **WHEN** the element's computed `transform` is not `none` in a measured state
- **THEN** the check SHALL report that element `indeterminate` with the reason `transform`, and SHALL NOT pass or fail it.

#### Scenario: The declaration is malformed

- **WHEN** `stateRooms` is empty, a state name repeats, a state count is outside two to eight, or an attribute value is not a string
- **THEN** the probe SHALL be rejected with the path of the bad entry.

#### Scenario: The page after the check

- **WHEN** the check finishes
- **THEN** every attribute and class it changed SHALL be restored, so later checks see the page as found.

### Requirement: Results are reported by class

A report on these checks SHALL list Property, Measured and Visual results separately. Property and Measured results SHALL count as Component Conformance evidence. Visual SHALL read "not verified" unless the owner has accepted rendered evidence, and no Property or Measured result SHALL fill it in. No receipt field, schema id, command or flag SHALL be added for this.

#### Scenario: All computed checks pass and nothing was reviewed visually

- **WHEN** the properties and the measured audit pass and no owner acceptance exists
- **THEN** the report SHALL show Property and Measured as passed and Visual as not verified.

#### Scenario: A report is written without a Visual line

- **WHEN** the reading rule in `stages.md` is applied to a report that shows only passing checks
- **THEN** the report SHALL be treated as incomplete rather than as accepted.
