## ADDED Requirements

### Requirement: Keep Light aligned with shared skills
Every shipped Emil skill SHALL have a Light route or an explicit documented exclusion. Light SHALL continue to work without a CLI.

#### Scenario: Two distinct failure modes
- **WHEN** a control jumps during reversal or shifts as late content arrives
- **THEN** Light routes the former to interrupt-ui and the latter to fix-layout-shift

#### Scenario: Bundle gains an unclassified skill
- **WHEN** an upstream update adds a shipped skill without a route or exclusion
- **THEN** the coverage test identifies the missing skill
