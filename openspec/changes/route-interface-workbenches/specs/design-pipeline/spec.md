## ADDED Requirements

### Requirement: Interface workbench routes

The `break`, `components`, `prototype`, `measure` and `review` commands SHALL each name the bundled
interface-discipline workbench that supplies their missing method, and the interface-discipline
guide SHALL list every bundled workbench with the command that routes to it or the reason it is not
routed. No vendored workbench script SHALL be run by the pipeline.

#### Scenario: A component is stressed

- **WHEN** `/break` runs on a component
- **THEN** its steps SHALL have the agent keep only the scenario axes whose cue matches the
  component and name the dropped axes before rendering.

#### Scenario: A diff is reviewed

- **WHEN** `/review` is given a diff, branch or pull request
- **THEN** its steps SHALL route to `interface-review` and every finding SHALL carry
  `Introduced`, `Regression` or `Pre-existing`, with project decisions overriding the
  removed-signals table.
