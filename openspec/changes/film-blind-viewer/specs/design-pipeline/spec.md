## ADDED Requirements

### Requirement: Film review asks for a blind viewer's report on the current draft

The film review step SHALL read the newest `evidence/critique-<n>.md` whose `Draft:` line matches the sha256 of the current draft. Without one it SHALL ask for a report from a viewer given only the draft, its sheets and the audio numbers. A report with red items, no verdict or `UNVERIFIABLE` SHALL be named to fix before the owner is asked. The report SHALL NOT accept the film; only the owner's verdict does.

#### Scenario: Red items named before the owner is asked

- **WHEN** the report on the current draft says `Verdict: FIX` with two red items
- **THEN** the review action SHALL name both red items and return the report as `viewer`

#### Scenario: Re-rendered draft

- **WHEN** the draft is re-rendered after a report was written
- **THEN** the earlier report SHALL NOT count and the action SHALL ask for the next numbered report

#### Scenario: Owner accepts without a report

- **WHEN** the owner records `decide --stage review --verdict accept` before any report exists
- **THEN** the review SHALL be accepted
