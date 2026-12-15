## ADDED Requirements

### Requirement: Evidence may audit a declared state journey

The pipeline SHALL reuse the interaction journey contract and evidence receipt v1 for opt-in automated accessibility auditing. It SHALL bind the declaration, target and ordered state coverage, run real inputs in one page, verify state assertions before scanning and retain per-state axe results and hashed scene artifacts.

#### Scenario: A defect appears after a user action

- **WHEN** capture receives a valid single-journey probe and explicit project-local Playwright and axe modules
- **THEN** it SHALL assert and scan each reached state in declaration order
- **AND** a defect present only in an error state SHALL be associated with that state
- **AND** the receipt SHALL remain partial while other measurements remain unknown.

#### Scenario: A state is not reached

- **WHEN** a state assertion or audit engine fails
- **THEN** capture SHALL preserve available scene evidence and mark later states unmeasured
- **AND** checking SHALL NOT report the scoped audit as passed.

### Requirement: Audit checks must prove scope and evidence integrity

With `evidence check --probe`, the pipeline SHALL verify declaration identity, state order, coverage, actual target, observations and nested artifact hashes. Only a fully measured declared journey with matching assertions, no violations and no inconclusive results MAY pass the automated scope. This SHALL NOT grant visual acceptance or full accessibility compliance.

#### Scenario: Evidence or declaration changes

- **WHEN** the probe changes, a state is omitted or reordered, an actual URL differs, or a nested file is missing, escaped or changed
- **THEN** checking SHALL reject the evidence and SHALL NOT return a passing exit code.

#### Scenario: Quality and collection have different outcomes

- **WHEN** evidence is valid but contains violations, inconclusive results or unmeasured states
- **THEN** checking SHALL return exit 2 with the corresponding quality findings
- **AND** collection success alone SHALL NOT count as quality acceptance.

#### Scenario: Legacy adapters remain usable

- **WHEN** no state-audit probe is supplied
- **THEN** existing capture and receipt-check behavior SHALL remain compatible
- **AND** an explicitly requested audit with an unsupported adapter or absent engine SHALL fail before producing a passing result.
