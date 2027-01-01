## ADDED Requirements

### Requirement: The owner's taste follows them across projects

`designer-pipeline taste verdict` SHALL also keep the verdict, without its artifact path, in the personal store under the user's home or `DESIGN_PIPELINE_TASTE_HOME`, and SHALL NOT do so for a project under the system temp directory unless that variable is set. `taste match` SHALL add matching personal rules marked `scope: personal`, leaving out any the project has or deleted.

#### Scenario: A rule learned elsewhere

- **WHEN** the same kind of rejection was recorded in two projects and distilled with `--personal`
- **THEN** `taste match` in a third project SHALL return that rule with `scope: personal`

#### Scenario: A scratch project

- **WHEN** a verdict is recorded in a temp-directory project with no override
- **THEN** the personal store SHALL NOT change
