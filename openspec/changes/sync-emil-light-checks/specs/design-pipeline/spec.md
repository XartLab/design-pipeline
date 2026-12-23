## ADDED Requirements

### Requirement: Verification reflects observed evidence
The interruption tool SHALL require at least one measured reversal for a pass. Layout shift verification SHALL apply the default noise floor to the largest session total.

#### Scenario: Nothing to reverse
- **WHEN** the capture has no measured reversal
- **THEN** it reports unmeasured with guidance and exits 2

#### Scenario: Small shifts in one session
- **WHEN** two shifts of 0.0006 occur 80 ms apart without recent input
- **THEN** their 0.0012 session fails by default and both shifts appear in the report
- **AND** a positive explicit max-cls is respected
