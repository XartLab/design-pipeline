## ADDED Requirements

### Requirement: Honor the selected command and its arguments

The command router SHALL accept its own invocation format, preserve the caller's explicit choice and return at most one relevant implementation and check.

#### Scenario: Paste a command with conflicting cues

- **WHEN** an input begins with an installed `/design-pipeline:<name>` followed by text mentioning other commands
- **THEN** only the named command competes and its arguments can select a narrower topic
- **AND** an unknown explicit command returns a clarification with no recommended command

#### Scenario: Describe a guide example without a slash command

- **WHEN** the router receives the example's title or plain-language request
- **THEN** the result selects the same command and topic as the copied invocation
- **AND** ambiguous requests outside the examples keep the existing clarification behavior
