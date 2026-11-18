## ADDED Requirements

### Requirement: A one-element film edit is checked for scope

`film check --edit-scope <handles>` SHALL compare the timeline captured after an edit with the timeline from before it, and the timeline step SHALL fail when a target outside the handles changed its tweens or the film's length changed. A handle SHALL match a timeline target written as the bare name, `#<name>` or `[data-film-id=<name>]`. A passing edit scope SHALL NOT be reported as visual or creative acceptance.

#### Scenario: Only the named element changed

- **WHEN** the edit changed only the tweens of `[data-film-id=headline]` and the check names `headline`
- **THEN** the timeline step SHALL report `editScope.status: "passed"` with `changedTargets: ["[data-film-id=headline]"]` and no edit-scope finding

#### Scenario: A neighbour moved

- **WHEN** the edit of `headline` also changed the start of `#price`
- **THEN** the timeline step SHALL fail with `edit-scope-spill` naming `#price`, with a fix that restores it or names it as bound

#### Scenario: Bound element named

- **WHEN** the check names `headline,#price`
- **THEN** both changes SHALL be in scope and the step SHALL NOT report a spill

#### Scenario: Film length changed

- **WHEN** the film's length differs from the baseline by more than a frame tolerance
- **THEN** the timeline step SHALL fail with `edit-scope-duration`

#### Scenario: Handle not in the timeline

- **WHEN** no timeline target carries a named handle (a copy or colour edit, or a canvas film driven by one clock)
- **THEN** the step SHALL warn `edit-scope-unmeasured` for that handle

### Requirement: The edit-scope baseline lasts for one edit

The first `film check --edit-scope` SHALL keep the previous check's `timeline.json` as `evidence/edit-baseline.json`. Later checks whose handles overlap the kept ones SHALL compare with that baseline, and a check without `--edit-scope` SHALL remove it. The comparison SHALL run only against a fresh capture.

#### Scenario: Fixing a spill

- **WHEN** a spilled edit is fixed and `film check --edit-scope headline` runs again
- **THEN** the comparison SHALL use `evidence/edit-baseline.json` from before the edit, not the spilled `timeline.json`

#### Scenario: No earlier timeline

- **WHEN** `--edit-scope` is given and no `timeline.json` from an earlier check exists
- **THEN** the timeline step SHALL fail with `edit-scope-no-baseline`

#### Scenario: Edit ended

- **WHEN** `film check` runs without `--edit-scope`
- **THEN** `evidence/edit-baseline.json` SHALL be removed, and the next edit SHALL start from the timeline that check wrote

#### Scenario: Capture failed

- **WHEN** the composition could not be captured
- **THEN** the step SHALL report `editScope.status: "skipped"` and SHALL NOT compare the baseline with an old `timeline.json`
