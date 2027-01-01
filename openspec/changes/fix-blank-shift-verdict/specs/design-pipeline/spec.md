## ADDED Requirements

### Requirement: Shift verification does not pass a page that painted nothing

`verify shift` SHALL report a width that painted no content as `unmeasured` and SHALL list the page's
uncaught errors for every width.

#### Scenario: Script throws before painting

- **WHEN** a width has no largest-contentful-paint, no first-contentful-paint and no visible characters
- **THEN** that width SHALL be `unmeasured` with a reason saying the page painted nothing
- **AND** the report SHALL be `unmeasured` unless another width failed, and the command SHALL exit 2.

#### Scenario: Page without text

- **WHEN** a page draws only images or a canvas
- **THEN** it SHALL NOT be `unmeasured` for lacking characters.

#### Scenario: Uncaught errors

- **WHEN** the page throws an uncaught error while it is measured
- **THEN** the message SHALL appear in that width's `errors`.
