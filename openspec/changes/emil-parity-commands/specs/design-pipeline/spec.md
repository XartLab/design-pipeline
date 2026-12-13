## ADDED Requirements

### Requirement: Every parity skill has one counterpart

`commands.json` SHALL list the parity source's skills, and each SHALL be the counterpart of exactly one command or SHALL name the repository that covers it. A built counterpart SHALL state its output and record its ablation, and SHALL name only guides that exist.

#### Scenario: A source skill without a counterpart

- **WHEN** a skill in `parity.skills` is claimed by no command and has no `elsewhere` entry
- **THEN** the commands test SHALL fail and name it

#### Scenario: Two commands claim one skill

- **WHEN** two commands list the same counterpart
- **THEN** the commands test SHALL fail and name both
