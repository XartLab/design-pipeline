## ADDED Requirements

### Requirement: A skill added to the vendored Emil bundle has a counterpart

Every skill in the vendored `emil-skills` bundle SHALL be listed in `parity.skills` of `commands.json`, so an upstream bump that adds a skill is not complete until a command claims it.

#### Scenario: Upstream adds a skill

- **WHEN** `sources:update` brings a skill into the `emil-skills` bundle that `parity.skills` does not list
- **THEN** the commands test SHALL fail and name it
