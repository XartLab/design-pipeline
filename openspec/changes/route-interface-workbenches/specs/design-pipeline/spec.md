## ADDED Requirements

### Requirement: Interface workbench routes

The `break` command SHALL have the agent choose its scenarios from the bundled `break/scenarios.md`
before rendering, and the `prototype` command SHALL state one axis rule for versions of a component
and one for versions of a whole screen, neither contradicting the bundled `variant` skill.

#### Scenario: A component is stressed

- **WHEN** `/break` runs on a component
- **THEN** its steps SHALL have the agent keep only the scenario axes whose cue matches the
  component and name the dropped axes before rendering.

#### Scenario: Versions of one component are compared

- **WHEN** `/prototype` runs on one component
- **THEN** its steps SHALL ask for one primary axis with a different position per version, and
  SHALL keep the two-axis rule for versions of a whole screen.
