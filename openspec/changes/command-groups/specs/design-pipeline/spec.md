## ADDED Requirements

### Requirement: Commands have one classification

Every command in `commands.json` SHALL carry a `group`, and the docs page SHALL list the command under that same group.

#### Scenario: A command is grouped differently on the docs page

- **WHEN** `commands.json` and `docs/skills/commands.js` give a command different groups, or the page omits or duplicates a command
- **THEN** the commands test SHALL fail and name the command
