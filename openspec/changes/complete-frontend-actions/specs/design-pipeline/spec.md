## ADDED Requirements

### Requirement: Implement bounded frontend changes in context

A command for a bounded frontend edit SHALL direct the agent to implement the requested behavior and verify its consumer and an adjacent state. The broader procedure SHALL remain available for an explicit audit or deliverable.

#### Scenario: Add one behavior

- **WHEN** a user asks to add sorting to an existing table
- **THEN** the command preserves the public row action, row identity and original order
- **AND** it does not require a separate specification or a new preview project

### Requirement: Demonstrate the actual interaction

A frontend comparison SHALL allow a visitor to use its named control and observe the resulting state on local example data.

#### Scenario: Operate a component

- **WHEN** a visitor selects a price, changes a sort direction or retries a filtered refresh
- **THEN** the field, row selection and filter reflect the visitor's action and remain available for the next action

#### Scenario: Race or interrupt an action

- **WHEN** a second action arrives before completion or an earlier response arrives late
- **THEN** the improved example preserves the current intent and draft
- **AND** leaving the example cancels pending work

#### Scenario: Find an installed feature

- **WHEN** a visitor searches for an installed command or one of its registered topics
- **THEN** the guide shows its task and expected outcome, copyable requests and any available interactive comparisons
- **AND** the command and topic inventory matches the published registry
