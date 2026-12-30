## ADDED Requirements

### Requirement: Discover native acceptance runners

Semantic mapping SHALL expose native runner discovery from the trusted project and candidate test paths with source hashes, without executing arbitrary commands or treating candidates as evidence.

#### Scenario: Supported runner
- **WHEN** a project declares an installed Vite+ or Vitest runner
- **THEN** native discovery SHALL report its ready state and candidate bindings

#### Scenario: Unknown or missing runner
- **WHEN** no supported installed runner can be resolved
- **THEN** discovery SHALL report unsupported or missing and auto SHALL stop without browser fallback

### Requirement: Bind native acceptance to fresh passing cases

Native auto SHALL run reviewed unique case bindings via the installed runner and bind only actual machine-reported passing cases and fresh scalar event projections to the existing semantic matcher, without a project adapter or human reporter parser.

#### Scenario: Two markets
- **WHEN** two reviewed cases independently pass with the matching file, full name, source hash and fresh events
- **THEN** each SHALL be bound to its own trace, not joined to the other

#### Scenario: Stale or unproven
- **WHEN** a case fails, is ambiguous, changes source, lacks a fresh projection or provides invalid events
- **THEN** auto SHALL refuse to promote any of those observations

#### Scenario: Unreviewed scope
- **WHEN** draft or unbound claims coexist with reviewed bound rules
- **THEN** they SHALL remain unreviewed or unmeasured respectively


#### Scenario: A frozen feature leaf contains several capabilities
- **WHEN** a reviewed bound rule is observed but does not explicitly cover the entire frozen leaf
- **THEN** its witness SHALL remain observed and leaf coverage SHALL default to partial, with review scope and extent preserved; full requires an explicit reviewed extent
