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

### Requirement: A raise reopens what its new decisions change

`raiseTier` SHALL record on its `state.raised` row the stage ids the higher tier adds (`added`) and those stages with every stage after the first (`reopened`), removing no record. A reopened stage SHALL count as finished again only when recorded after the raise: a passed gate, a `decide` for its checkpoint, or a change to its evidence files. A project never raised SHALL behave as before.

#### Scenario: A finished quick edit raised to standard redoes its cut under the new style

- **WHEN** a finished quick edit (cut as `mad`, delivered through review) is raised to `standard` and the owner chooses `pv` at the new style checkpoint
- **THEN** `next` SHALL ask for intake, analysis and the style first, then return `cut` (regenerating `edit.json` with `--replace` for `pv`), then render, check and review in order, and SHALL NOT jump to `deliver` while `edit.json` holds the earlier cut
- **AND** the earlier `edit.json`, review record and gate result SHALL stay in the project.

### Requirement: Full-tier work needs an OpenSpec change after a raise

A ui or web project raised to `full` SHALL NOT finish its work (ui `work`, web `build`) until an `openspec/changes/<id>/` directory other than `archive` exists in the project root, and `next` SHALL return the instruction to open one.

#### Scenario: Completed standard ui work raised to full surfaces the OpenSpec step

- **WHEN** a completed standard ui project is raised to `full` and no `openspec/changes/<id>/` directory exists
- **THEN** `next` SHALL return the `work` stage with the instruction to open an OpenSpec change, not `done`
- **AND** once such a directory exists, `next` SHALL return `done`, and the recorded delivery SHALL be unchanged.
