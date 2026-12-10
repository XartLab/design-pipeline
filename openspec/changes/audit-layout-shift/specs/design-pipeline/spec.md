## ADDED Requirements

### Requirement: Interaction audit measures layout shift

An audit probe MAY declare `layoutShift`. The verifier SHALL then load the page cold at each viewport
with image, font, media and fetch requests held, record every layout shift with the elements that
moved, and report unexplained shifts as `audit.layout-shift` findings with a fix. No gate, state or
schema is added.

#### Scenario: Page shifts while loading

- **WHEN** `verify interaction` runs an audit probe with `layoutShift` on a page whose font swap,
  unsized image or late banner moves a control 4 px or more, or pushes the score above 0.1
- **THEN** each element that moved SHALL be a finding with its selector, distance, count, likely
  cause, viewport and fix
- **AND** the verifier SHALL exit 2 and SHALL NOT record a gate pass.

#### Scenario: Stable page and user-asked movement

- **WHEN** the page holds still after load, or content moves only within 500 ms of an input, or a
  control moves less than 4 px
- **THEN** the coverage SHALL pass at every viewport with the session-window CLS and shift count
- **AND** shifts after input SHALL be listed as `afterInput` and SHALL NOT be findings.

#### Scenario: Unmeasurable movement is declared

- **WHEN** a movement happens in a cross-origin frame, by `transform` only, or off screen
- **THEN** the coverage SHALL list that class under `blind`
- **AND** a pass SHALL NOT claim those were measured.

#### Scenario: Declaration is malformed or absent

- **WHEN** `layoutShift` is not an object, has an unknown key, a `settleMs` that is not a positive
  number of at most 10000, or a `holdMs` outside 0 to 5000
- **THEN** validation SHALL reject it before any browser starts
- **AND** an audit probe without `layoutShift` SHALL capture, summarize and complete as before.
