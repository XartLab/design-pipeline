## ADDED Requirements

### Requirement: Chart pack

The skill SHALL draw an explanatory chart from one JSON spec into a self-contained page. The answer
shown SHALL be worked out from the data, and one control SHALL change the figure and the answer
together by pointer and by keyboard. The page SHALL include its data as a table and its source.

#### Scenario: A reader moves the chart

- **WHEN** a reader drags or clicks the figure, or presses an arrow key on its control
- **THEN** the figure and the answer SHALL change to the same value.

#### Scenario: A spec is wrong

- **WHEN** a spec misses its title or source, or its data does not fit the chart type
- **THEN** the tool SHALL name every problem and SHALL NOT write a page.

#### Scenario: A project does not have this skill

- **WHEN** `kit` is run for that project
- **THEN** it SHALL write a module without dependencies, the guide and the font.

### Requirement: Chart pack handoff

Rendering SHALL write a probe for the existing interaction audit and SHALL ask the author for the
weakest part, what was given up and what was not checked. These lines SHALL go to the owner and SHALL
NOT be printed on the page. Passing the audit SHALL NOT be reported as Visual Acceptance.

#### Scenario: The handoff is incomplete

- **WHEN** a spec has no answer for one of the three lines
- **THEN** the result SHALL name the missing line.
