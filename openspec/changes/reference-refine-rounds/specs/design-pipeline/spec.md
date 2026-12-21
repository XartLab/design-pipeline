## ADDED Requirements

### Requirement: A render is compared with its reference still in recorded rounds

`reference refine` SHALL measure a reference still and a render with the template bank's pixel measures, list each property's delta against its tolerance, and record the round. It SHALL stop as `converged` when all deltas are within tolerance, `stalled` after two rounds without improvement, and `round-limit` at `--max-rounds`. It SHALL edit nothing and SHALL NOT claim visual acceptance.

#### Scenario: Delta outside tolerance

- **WHEN** a render's ground is darker than the reference by more than the tolerance
- **THEN** the report SHALL name the property, both values, the tolerance and what to change, and the round SHALL be recorded

#### Scenario: Missing reference colour

- **WHEN** no render colour is within the palette tolerance of a reference colour with 5% or more of the picture
- **THEN** the report SHALL name that colour and the nearest render colour

#### Scenario: Converged

- **WHEN** every delta is within tolerance
- **THEN** the status SHALL be `converged`, and `creativeAcceptance` and `visualAcceptance` SHALL remain `not-assessed`

#### Scenario: Reference changed

- **WHEN** the reference file differs from the one the earlier rounds used
- **THEN** earlier rounds SHALL be marked stale and the round count SHALL restart at 1

#### Scenario: Invalid round limit

- **WHEN** `--max-rounds` is not an integer from 1 to 50
- **THEN** the command SHALL fail with `OPTION_INVALID`
