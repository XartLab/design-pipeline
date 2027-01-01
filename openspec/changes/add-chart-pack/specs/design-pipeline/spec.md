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
- **THEN** it SHALL write a module without dependencies, the guide and the fonts
- **AND** one page that draws the JSON at its top without Node or a build step.

#### Scenario: The owner picks a look

- **WHEN** `gallery` is run with a spec
- **THEN** the page SHALL show that data in every look and let the owner copy the chosen ones.

### Requirement: Chart pack handoff

Rendering SHALL write a probe for the existing interaction audit and SHALL ask the author for the
weakest part, what was given up and what was not checked. These lines SHALL go to the owner and SHALL
NOT be printed on the page. Passing the audit SHALL NOT be reported as Visual Acceptance.

#### Scenario: The handoff is incomplete

- **WHEN** a spec has no answer for one of the three lines
- **THEN** the result SHALL name the missing line.

### Requirement: Contrast on embedded pictures and beside shapes

The interaction audit SHALL measure text on one still, fixed-size embedded `data:` picture, painted at
its own size over an opaque colour, against
the darkest and the lightest point of the two together. It SHALL count an SVG shape as painting over or
under text only where its fill or stroke reaches the text, and SHALL count the whole box when the shape
cannot be placed exactly. Other pictures and gradients SHALL stay indeterminate.

#### Scenario: Text on paper grain

- **WHEN** text sits on an embedded texture and passes against both ends
- **THEN** the check SHALL pass; when it fails against either end, the check SHALL fail.

#### Scenario: A label inside the box of a curve

- **WHEN** a curve's box holds a label that its stroke does not touch
- **THEN** the curve SHALL NOT make the contrast of that label indeterminate.
