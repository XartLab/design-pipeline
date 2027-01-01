## ADDED Requirements

### Requirement: The agent forecasts the owner's direction pick

Before the owner is asked which direction to take, `next` SHALL ask the agent to lock the version it expects
them to take, or none, with a reason. The ask SHALL NOT carry the locked guess. The pick SHALL go on without
a forecast, and a project with an art director SHALL have none.

#### Scenario: The owner takes a version

- **WHEN** a forecast was locked for the versions shown
- **THEN** `decide` SHALL say whether it was right and give the agent's reason beside the owner's
- **AND** the forecast SHALL be kept with the verdict and used up.

#### Scenario: The forecast does not answer this question

- **WHEN** the versions changed after the lock
- **THEN** `next` SHALL ask for a new forecast, and the old one SHALL NOT be graded
- **WHEN** the owner mixes versions
- **THEN** the forecast SHALL be kept and counted neither way.

### Requirement: Forecasts are counted across projects without words

Each graded forecast SHALL add to a count in the user's store holding only the date, the hashed project, the
surface, the number of versions and whether it was right. `taste check` SHALL print the count with what
chance would have earned and, past ten, the latest ten apart from the earlier ones.

#### Scenario: The count cannot be written

- **WHEN** the user's store refuses the write
- **THEN** the verdict SHALL be saved and the result SHALL say that the forecast was not counted.

### Requirement: An answer does not repeat itself

The `line` of `next` SHALL name the position and how the step begins, and SHALL NOT repeat the fields beside
it. Help asked on a listed command SHALL be that command's entry.

#### Scenario: Help on an unknown command

- **WHEN** the name is not listed
- **THEN** the whole help SHALL be printed.
