## ADDED Requirements

### Requirement: Box insets are derived from the block padding

`skill/tools/room-model/room-model.cjs` SHALL export `boxInsets`, dependency-free, returning zeros instead of throwing for input outside the domain.

#### Scenario: One line of text

- **WHEN** a box sets only its block padding, line height and cap height
- **THEN** the visible space beside its text SHALL equal the visible space above it.

#### Scenario: An icon of any size

- **WHEN** an icon sits before the text with the returned margins and gap
- **THEN** it SHALL have the same space above it, before it and before the text, centred on the first line, and icons of different sizes SHALL share one centre.

#### Scenario: Only an icon

- **WHEN** the box holds only an icon
- **THEN** it SHALL be square.
