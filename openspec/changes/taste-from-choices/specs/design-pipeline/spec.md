## ADDED Requirements

### Requirement: A direction pick is recorded as a comparison

When the owner takes a direction, the taste verdict SHALL describe the version taken, list each version
passed over, mark the one the art director recommended, and give the occasion from the confirmed
playback or the brief. It SHALL ask the owner nothing more.

#### Scenario: One version is taken

- **WHEN** the owner takes one of three versions
- **THEN** the verdict SHALL describe all three by name, thesis, source and measured look, not by id alone.

#### Scenario: Versions are mixed or all turned down

- **WHEN** the owner mixes versions
- **THEN** the verdict SHALL name the parts and where each came from, and be marked as a mix
- **WHEN** the owner turns all of them down
- **THEN** the verdict SHALL describe what was turned down.

#### Scenario: The owner picks again

- **WHEN** the owner takes another of the same versions later for the same occasion, component, surface and tags
- **THEN** only the latest pick SHALL be offered for distilling and testing.

### Requirement: The user store holds nothing that describes one project's work

A verdict copied to the user store SHALL keep the owner's words and context and SHALL drop what was
passed over, the mix mark and the occasion. A direction verdict's description SHALL be replaced by one
that names only the surface.

#### Scenario: A rule that cites a pick is kept for all projects

- **WHEN** the owner confirms such a rule for every project
- **THEN** the user store and its taste test SHALL hold the owner's reason and SHALL NOT hold the
  occasion or any version's description.

### Requirement: Taste rules are weighed against the occasion

Each rule handed to an agent SHALL say whether the owner said it or it was learned from their answers.
The instruction SHALL ask first what the work is for, allow a learned rule to be left when the occasion
calls for something else, and hand the owner any place where something they said would be left. A rule
that was left SHALL be named with its reason when the work is shown.

#### Scenario: A learned rule does not fit

- **WHEN** the work needs something a learned rule argues against
- **THEN** the agent SHALL do what the work needs, say which rule it left and why
- **AND** record the owner's answer as an outcome of that rule.

#### Scenario: Directions under learned preferences

- **WHEN** three directions are made and preferences are present
- **THEN** one of them SHALL answer something the preferences leave open, and none SHALL be spent on what
  the owner said they do not want.

### Requirement: The taste test asks the owner's own picks

`taste test` SHALL return each standing pick as numbered versions with its occasion, in an order that
does not depend on which was taken, and SHALL grade the number given against the version the owner took.
Mixes and replaced picks SHALL be left out and counted. The grade SHALL state what guessing would score.

#### Scenario: A pick is missed

- **WHEN** the answer names another version than the owner took
- **THEN** the result SHALL give both versions and the owner's reason.
