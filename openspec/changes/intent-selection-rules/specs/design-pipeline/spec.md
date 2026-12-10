## ADDED Requirements

### Requirement: Selection and intent rules are pure, tested functions

The package SHALL ship `skill/tools/rule-model/rule-model.cjs` with `chooseOverlay`, `chooseFeedback`, `chooseWait`, `chooseChoice`, `hoverIntent`, `stagger` and `placeOverlay`. Each SHALL be dependency-free, return the rule that produced its answer, return a neutral value instead of throwing for input outside its domain, and cite the source note in a comment.

#### Scenario: An input no rule covers

- **WHEN** a `choose*` function receives a combination its source note does not decide
- **THEN** it SHALL return `{ kind: null, rule: "none" }` and SHALL NOT guess.

#### Scenario: Staggered items

- **WHEN** `stagger` receives item counts 1 to N
- **THEN** the delay SHALL be non-decreasing in the item index.

#### Scenario: Overlay near an edge

- **WHEN** `placeOverlay` receives an anchor whose overlay does not fit below
- **THEN** it SHALL flip, then shift, then limit height in that order, and the returned rect SHALL lie inside the viewport minus the sticky edges whenever such a rect exists.

### Requirement: The rule tests must be able to fail

`tests/rule-model.test.cjs` SHALL hold fast-check properties for every function and a list of mutants of each, and SHALL fail when a mutant passes every property.

#### Scenario: A mutant survives

- **WHEN** a mutant such as a safe triangle ignoring one edge is accepted by every property
- **THEN** the test SHALL fail and name the mutant.

### Requirement: An overlay's position is measured

The interaction audit SHALL provide the optional check `audit.overlay-room`, declared in `declare.overlays`, that performs the declared action, measures the overlay, restores the page, and fails when the overlay leaves the viewport or overlaps a declared sticky edge by more than 0.5 px.

#### Scenario: Not declared

- **WHEN** a probe has no `declare.overlays`
- **THEN** the check SHALL report `not-declared`.

#### Scenario: A transform is set

- **WHEN** the overlay or its trigger has a transform other than `none`
- **THEN** the check SHALL report `indeterminate` and SHALL NOT pass or fail the overlay.

#### Scenario: A selector matches nothing

- **WHEN** a declared trigger or overlay selector matches no element
- **THEN** the check SHALL fail for that selector.
