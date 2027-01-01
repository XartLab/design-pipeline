## ADDED Requirements

### Requirement: Confirming a rule keeps the user store valid and complete

`taste confirm --scope user` SHALL validate the resulting user store before writing and SHALL write nothing when it would not load or when the project's copy lacks a confirmed `unless` or `check`. The refusal SHALL name the difference or problem and a fix that uses `--scope user`.

#### Scenario: A stale copy is confirmed

- **WHEN** a project confirms a copy of a shared rule that no longer fits its cited verdicts, or lacks its exception
- **THEN** the command is refused and neither store changes

### Requirement: Taste redaction keeps ordinary words

Taste text SHALL keep a short plain word that follows a `password:`-style label, and SHALL redact paths, tokens, `key=value` assignments and other values after such a label.

#### Scenario: A label is described

- **WHEN** a reason says `label Password: above the field`
- **THEN** it is stored unchanged

### Requirement: Taste writers share one lock

The write lock's location SHALL depend only on the user store's location.

#### Scenario: Writers have different temporary folders

- **WHEN** 16 processes with different `TEMP` values record outcomes on a shared rule at once
- **THEN** the user store holds all 16
