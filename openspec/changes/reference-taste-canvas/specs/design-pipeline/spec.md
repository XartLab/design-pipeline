## ADDED Requirements

### Requirement: A reference's design language is written as a measured canvas

`reference canvas` SHALL write a page with the reference's palette, fonts, type scale, spacing, radius and components, using only measured values from the existing extraction. Each value SHALL name its source or be marked `unmeasured` or `(low confidence)`. The canvas SHALL carry no reference pixels, text or files.

#### Scenario: Page reference

- **WHEN** an extraction of a reference page exists
- **THEN** the canvas SHALL list its measured palette, font families and weights, type scale and spacing, and components built from them

#### Scenario: Screenshot reference

- **WHEN** the reference is a still image with no page
- **THEN** the canvas SHALL show pixel-measured values and mark font family and weight `unmeasured`

#### Scenario: No extraction

- **WHEN** no extraction exists for the target
- **THEN** the command SHALL fail with a contract error naming `reference extract`, and SHALL NOT measure by itself

### Requirement: A canvas is refined against its reference in recorded rounds

`reference refine` SHALL render the canvas or built surface, compare it with the reference using the existing look comparison and measured spec drift, and list each property's delta. Each round SHALL be recorded, and the loop SHALL stop when all deltas are within the existing tolerances, after two rounds without improvement, or at the round limit.

#### Scenario: Deltas outside tolerance

- **WHEN** a round finds a delta above the existing tolerance
- **THEN** the report SHALL name the property, the measured and reference values and the tolerance, and the round SHALL be recorded

#### Scenario: Converged

- **WHEN** every delta is within tolerance
- **THEN** the report SHALL state conformance only and SHALL NOT claim visual acceptance

#### Scenario: Reference changed

- **WHEN** the reference extraction changes between rounds
- **THEN** earlier rounds SHALL be marked stale and the loop SHALL restart from the new measurement
