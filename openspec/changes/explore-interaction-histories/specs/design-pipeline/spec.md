## ADDED Requirements

### Requirement: Bounded interaction exploration
The capture kernel SHALL explore trusted local fixtures within depth and path limits, preserve distinct histories, report divergent successors and emit candidate v1 journeys. Exploration SHALL NOT grant verification, receipt or visual acceptance.

#### Scenario: A history reveals a hidden choice
- **WHEN** two equal observations yield different successors after the same action
- **THEN** the report identifies both paths and their journeys for replay

#### Scenario: A wide fixture exceeds the budget
- **WHEN** the action count exceeds the remaining budget
- **THEN** the report identifies omitted branches and reserves capacity for deeper actions

#### Scenario: Invalid or incomplete input
- **WHEN** the caller supplies invalid bounds or a remote entry
- **THEN** exploration rejects the request before launching a browser

#### Scenario: Incomplete observation
- **WHEN** a path fails or an action has no usable observed change
- **THEN** the report identifies blocked paths or weak steps without creating passing receipts
