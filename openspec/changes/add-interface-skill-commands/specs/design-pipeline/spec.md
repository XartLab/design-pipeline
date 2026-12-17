## ADDED Requirements

### Requirement: Account for every bundled interface skill in the command catalog

Each skill in the bundled interface-discipline source SHALL be the counterpart of exactly one command or carry a recorded reason for having none. A command with such a counterpart SHALL name the bundled original among its steps.

#### Scenario: Upstream adds a skill

- **WHEN** a source update brings a skill directory that the parity list does not name
- **THEN** the command tests fail and name that skill

#### Scenario: Ask for a bundled workflow

- **WHEN** a request asks to render every state of a component, sweep every width, fix grouping and alignment, review a branch's interface changes, build from a design file or explain how a site was built
- **THEN** the router selects `states`, `viewports`, `layout`, `review-change`, `from-design` or `explain` respectively
- **AND** existing requests for stress tests, mobile keyboards, layout shift, design reviews and new components keep their commands

#### Scenario: A skill without a command

- **WHEN** a bundled skill describes unattended or cross-session agent work
- **THEN** the catalog records why it has no command and no command claims it
