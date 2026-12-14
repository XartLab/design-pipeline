## ADDED Requirements

### Requirement: Demonstrate each focused frontend command

Each command that offers a focused UI edit SHALL have at least one interactive comparison in the frontend guide. Its title, request and copied instruction SHALL resolve to the same command and topic.

#### Scenario: Compare an action

- **WHEN** a visitor drags a reminder, moves the highlight with arrow keys, changes an inset, opens a dialog or confirms a local removal
- **THEN** both examples display the outcome of that input
- **AND** a visitor can repeat or undo the action without reloading the page

#### Scenario: Cancel a drag

- **WHEN** a pointer action is interrupted or the visitor presses Escape before release
- **THEN** the reminder returns to its starting position without archiving
- **AND** keyboard activation remains available

### Requirement: Distinguish arrow keys from design direction

The command router SHALL distinguish keyboard navigation and delayed keyboard feedback from requests for design directions.

#### Scenario: Ask for keyboard behavior

- **WHEN** a request concerns navigating a list with arrow keys or removing highlight delay
- **THEN** the router selects keyboard access or motion reduction as applicable
- **AND** a separate request for several design directions still routes to direction selection
