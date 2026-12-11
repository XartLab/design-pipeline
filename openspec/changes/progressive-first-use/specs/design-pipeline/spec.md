## ADDED Requirements

### Requirement: Start light and move up on need

A new project whose tier is omitted SHALL start at `quick`, except a film with a bound Stage 0 plan, which SHALL start at `standard`. `next --tier standard|full` on an existing project SHALL raise its tier, keep its decisions, gates and rules, and record the step; it SHALL NOT lower a tier. The entry skill SHALL tell agents to take the lightest rung that delivers the ask and to run no setup a step does not need.

#### Scenario: A first ask starts quick

- **WHEN** `next --deliverable ui` runs in a project with no state and no `--tier`
- **THEN** the state SHALL record tier `quick`.

#### Scenario: A quick project grows without losing decisions

- **WHEN** `next --tier standard` runs on a quick project with recorded decisions
- **THEN** the tier SHALL become `standard`, the decisions SHALL remain and `state.raised` SHALL name `quick` to `standard`
- **AND** `next --tier quick` afterwards SHALL fail with a fix naming `--replace`.

#### Scenario: A planned film keeps its size

- **WHEN** a film binds a Stage 0 job plan and `--tier` is omitted
- **THEN** the state SHALL record tier `standard`.
