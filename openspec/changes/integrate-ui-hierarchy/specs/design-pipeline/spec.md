## ADDED Requirements

### Requirement: Interaction journeys type text and test reachability

The existing journey probe SHALL accept a `type` input that enters a literal string into one element inside the journey target through real keystrokes, a `select` input that picks an option of a native select by value, and a `reachable` assertion that is true only when the element is visible and a hit test at its centre, after scrolling it into view, returns the element or a descendant. Observing reachability SHALL leave focus and every scroll position unchanged.

#### Scenario: Typed invite

- **WHEN** a journey types an address, chooses a role and clicks the commit control
- **THEN** the verifier SHALL compare the visible result readout with the declared literal
- **AND** a readout naming another role or address SHALL fail that step

#### Scenario: Covered control

- **WHEN** a visible control is covered by another element at its centre
- **THEN** a `reachable` assertion expecting true SHALL fail with the step and selector

#### Scenario: Contained horizontal scroll

- **WHEN** a control sits in the last column of a region that scrolls horizontally inside the page
- **THEN** `reachable` SHALL be true and the region's scroll position SHALL be as it was before the observation

#### Scenario: Missing element

- **WHEN** the selector of a `reachable` assertion matches no element
- **THEN** it SHALL NOT satisfy an expected false

#### Scenario: Native select

- **WHEN** a journey step has a `select` input naming one `<select>` inside the target and the value of an enabled option
- **THEN** the option SHALL become selected and the page SHALL receive `input` and `change` as for a user's pick
- **AND** a value that matches no enabled option, or a selector that is not a `<select>`, SHALL fail the step and list the available values

#### Scenario: Invalid typed input

- **WHEN** a `type` input has no selector, an empty string, more than 200 characters or a selector outside the journey target
- **THEN** the journey SHALL be rejected and SHALL NOT pass
