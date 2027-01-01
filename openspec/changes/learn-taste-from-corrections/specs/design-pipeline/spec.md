## ADDED Requirements

### Requirement: Taste rules can apply to every project of the owner

The `taste` command SHALL support a user-level store with the same files, schemas and validation as the project store, at `~/.design-pipeline/taste/` or the folder `DESIGN_PIPELINE_TASTE` names. A rule SHALL enter it only through `taste confirm --scope user` with the owner's answer. User rules SHALL NOT be written to a project's files or the package.

#### Scenario: A rule goes to the user level

- **WHEN** the owner answers that a project rule holds everywhere and it is confirmed with that answer
- **THEN** the user store SHALL hold the rule, its cited verdicts without project paths, and the answer as a stated verdict
- **AND** `taste match` in another project SHALL return it with scope `user`.

#### Scenario: No answer

- **WHEN** `taste confirm` runs without the owner's answer
- **THEN** it SHALL be refused and both stores SHALL stay unchanged.

#### Scenario: The user store is unreadable

- **WHEN** the user store cannot be parsed
- **THEN** `taste match` SHALL still return the project rules and SHALL report the user store's error
- **AND** the broken file SHALL NOT be reset.

### Requirement: Project taste overrides user taste

`taste match` SHALL return project and user rules together, each with its scope. When a project rule has the same `when` and the reverse choice of a user rule, only the project rule SHALL apply, and the user rule SHALL be listed as overridden with the id of the project rule.

#### Scenario: A project differs

- **WHEN** a user rule prefers square buttons over pills and a project rule with the same `when` prefers pills over square buttons
- **THEN** `taste match` SHALL return the project rule and list the user rule under `overridden`.

### Requirement: Rules the owner did not word wait as candidates

Verdicts SHALL accept the sources `edit`, for a value the owner changed or reverted without saying why, and `notes`, for a preference read from notes. A rule whose cites are all from these sources SHALL be stored as a candidate, and `taste match` SHALL NOT return it among the rules to apply until the owner confirms it. Other project rules SHALL apply without confirmation.

#### Scenario: A silent edit

- **WHEN** the owner changes a duration from 400 to 200 twice and a rule is distilled from both edits
- **THEN** the rule SHALL be a candidate, listed with the changed values, and SHALL decide nothing.

#### Scenario: A candidate is confirmed

- **WHEN** the owner agrees and `taste confirm` records the answer
- **THEN** the rule SHALL become active and SHALL cite the answer.

#### Scenario: The owner declines

- **WHEN** the owner declines a candidate and it is deleted
- **THEN** it SHALL stay out until newer verdicts support it.

### Requirement: Taste context names the surface

Verdicts, rules and `taste match` SHALL accept a `surface`, the deliverable a judgement is about. An owner record through `decide` SHALL store the deliverable as `surface`, not as `command`, and `match` SHALL default to the deliverable in the project state.

#### Scenario: A workflow statement reaches a command

- **WHEN** the owner states "no pill buttons" at the web concept stage and a rule is scoped to surface `web`
- **THEN** `taste match --command build` in a web project SHALL return the rule.

#### Scenario: Another surface

- **WHEN** the same rule exists and the project's deliverable is a film
- **THEN** the rule SHALL NOT be returned.

### Requirement: Taste is read before a surface is made

`workflow next` SHALL return the matching rules and samples for a stage that makes a surface, and every generated make command SHALL run `taste match` as its first step. At delivery `next` SHALL list the candidates and the number of verdicts that no rule cites, for one question to the owner. An empty or broken taste store SHALL NOT block a stage.

#### Scenario: A new project

- **WHEN** a project without a taste store reaches a making stage and the user store has a matching rule
- **THEN** the `next` packet SHALL contain that rule.

#### Scenario: More rules than fit

- **WHEN** more than 20 rules match
- **THEN** the narrowest and then latest 20 SHALL be returned with the number left out.

### Requirement: Taste rules can carry an exception and a check

A rule SHALL accept `unless`, the case where it does not hold, and `check`, an existing audit or design-lint code. `match` SHALL return both. A `check` that names no existing code SHALL be refused. Where the check has measured an item, its result SHALL decide the item.

#### Scenario: A market convention

- **WHEN** a rule asks for colours that stay apart, unless they are the market's red and green
- **THEN** `taste match` SHALL return the exception with the rule.

#### Scenario: An unknown check

- **WHEN** a proposal names the check `audit.pretty`
- **THEN** the proposal SHALL be refused.

### Requirement: Judged work can be kept as a taste sample

`taste verdict --artifact <file> --keep-sample` SHALL copy the file into the store under its SHA-256, and `taste match` SHALL return up to three accepted samples and one rejected sample for the context with the owner's reasons. Files over 5 MB and unsupported types SHALL be refused.

#### Scenario: Accepted work

- **WHEN** the owner accepts a chart that is kept and the source file changes later
- **THEN** `taste match` for that context SHALL still return the chart as it was accepted.

#### Scenario: The verdict is deleted

- **WHEN** a verdict with a sample is deleted and no other verdict uses the file
- **THEN** the sample SHALL be removed from the store.

### Requirement: Later verdicts show whether a taste rule works

A verdict SHALL accept the rule it concerns and the outcome `broken` or `overruled`, and `taste check` SHALL report both counts per rule since the rule became active or was last confirmed, across projects for a user rule. A rule overruled twice SHALL be contested: `taste match` SHALL return its items to the owner. Counts SHALL NOT claim Visual Acceptance.

#### Scenario: A mistake comes back

- **WHEN** the owner rejects a pill button after a rule against pills became active
- **THEN** the verdict SHALL count as one `broken` for that rule.

#### Scenario: A shared rule is overruled where it came from

- **WHEN** a rule confirmed for every project is overruled twice, in its original project or others
- **THEN** it SHALL be contested in every project.

#### Scenario: A contested rule

- **WHEN** the owner has overruled a rule twice
- **THEN** `taste match` SHALL mark it contested and SHALL NOT let it decide an item.
