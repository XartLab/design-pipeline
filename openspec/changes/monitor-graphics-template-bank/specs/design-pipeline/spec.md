## ADDED Requirements

### Requirement: Taste canvas pieces enter the template bank as a style pack and components

When an owner-approved taste canvas is organised into the template bank, its palette, fonts and type
scale SHALL become a style pack entry, each distinct reusable piece SHALL become one screen component
of that style with generic names, and a piece the bank already holds SHALL become a state of the
existing template or be named as covered, never a second template.

#### Scenario: The monitor canvas is in the bank

- **WHEN** `template list --style monitor-graphics` runs
- **THEN** it SHALL list 16 components whose renders pass `template check --browser` at their defaults, states and listed sizes
- **AND** `type.eva-segment-readout --state amber` SHALL render the canvas's amber digits.

#### Scenario: A duplicate is refused

- **WHEN** a canvas piece matches an existing template (countdown bezel, title card, sync graph, alarm wall)
- **THEN** no new template with that role SHALL be added and the style pack or spec SHALL name the existing one.
