## MODIFIED Requirements

### Requirement: Replicate mode extracts the reference before it builds

For ui and web, `next --mode replicate` SHALL hold an `extract` step after the reference step. It SHALL return a `run` with findings until the reference evidence, `DESIGN.md`, `MOTION.md`, at standard and full the design-system package, and each taste canvas that exists pass their checks, run by `next` itself. Its instruction SHALL measure a live page with `reference extract` and the packaged `measure.mjs site`. A taste canvas SHALL stay optional.

#### Scenario: Nothing is built from a bare reference note

- **WHEN** a ui or web replicate project has only a filled `reference.md`
- **THEN** `next` SHALL return the `extract` stage as a `run` whose findings name the missing `reference-evidence.json`, `DESIGN.md` and `MOTION.md` with their fixes
- **AND** it SHALL NOT return the build, work or components stage.

#### Scenario: Source Decisions name what is not borrowed

- **WHEN** `DESIGN.md` passes `foundation check` but its Source Decisions section does not say that the reference's content, copy, brand marks and logos are not borrowed
- **THEN** `next` SHALL keep the `extract` stage with a `design-source-decisions-incomplete` finding.

#### Scenario: The reference step is not the film step

- **WHEN** `next` returns the reference stage of a ui or web replicate project
- **THEN** its instruction SHALL name `reference-evidence.json` and the `primary-target` role and SHALL NOT ask for timed frames or a graybox study.

#### Scenario: The instruction measures what reference extract does not

- **WHEN** `next` returns the `extract` stage as a `run`
- **THEN** its instruction SHALL name the packaged `measure.mjs` by its absolute path with the `site` command for a live page and the `image` command for an image
- **AND** it SHALL keep `reference extract` as the only source of `palette-evidence.json`.

#### Scenario: No canvas is needed

- **WHEN** a replicate project at any tier has no `taste/` folder and every other check passes
- **THEN** `next` SHALL return the `extract` ask with no canvas finding.

#### Scenario: An edited canvas script is refused

- **WHEN** a `taste/<slug>/index.html` exists and its `canvas.js` is missing or differs from the packaged `canvas/canvas.js`
- **THEN** `next` SHALL keep the `extract` stage with a `taste-canvas-script-edited` finding and its fix.

#### Scenario: The example template is refused

- **WHEN** a `taste/<slug>/index.html` has the bytes of the packaged `canvas/index.html`
- **THEN** `next` SHALL keep the `extract` stage with a `taste-canvas-template` finding naming that file.

#### Scenario: A missing packaged file is not a skipped check

- **WHEN** a canvas exists and the packaged `canvas/canvas.js` is missing
- **THEN** `next` SHALL fail naming the file and the reinstall fix
- **AND** it SHALL NOT report the extract step finished.

### Requirement: The owner confirms the extraction and later stages stay bound to it

After the checks pass, `next` SHALL ask the owner to confirm the extraction, showing each taste canvas before the design-system previews. `decide --stage extract --by owner` SHALL store the sha256 of `DESIGN.md`, `MOTION.md`, `reference.md`, `reference-evidence.json` and each `taste/<slug>/index.html`. A file changed, added or removed since SHALL reopen the confirmation, and a web interaction pass SHALL bind the canvases too.

#### Scenario: Only the owner confirms

- **WHEN** an agent records `decide --stage extract --by agent`
- **THEN** it SHALL be refused
- **AND** the ask SHALL carry the token summary, the Source Decisions text and the compiled design-system previews when they exist.

#### Scenario: Editing DESIGN.md reopens the confirmation

- **WHEN** `DESIGN.md` changes after the owner confirmed the extraction
- **THEN** `next` SHALL return the `extract` ask again with a `first` naming the changed file
- **AND** after the owner confirms again, a ui delivery and review, a web description approval and a web interaction pass recorded before SHALL be stale.

#### Scenario: A rejection becomes a rule

- **WHEN** the owner rejects the extraction
- **THEN** a rule SHALL hold their words and `next` SHALL return a `run` to revise the files until one changes.

#### Scenario: The ask shows the canvas

- **WHEN** the extract checks pass and the project holds taste canvases
- **THEN** the ask's `show` SHALL list each canvas `index.html` before the design-system previews.

#### Scenario: A changed or new canvas reopens the confirmation

- **WHEN** a canvas `index.html` is edited, added or removed after the owner confirmed the extraction
- **THEN** `next` SHALL return the `extract` ask again with a `first` naming that file
- **AND** after the owner confirms again, a web interaction pass recorded before SHALL be stale.

#### Scenario: A confirmation that never saw the canvas

- **WHEN** the latest confirmation stores no hash for a canvas the project holds
- **THEN** `next` SHALL ask again naming the canvas.

## ADDED Requirements

### Requirement: Replicate builds follow an existing taste canvas

In replicate mode, when the project holds a taste canvas, the ui work step and the web build step SHALL tell the agent to build with it as the packaged extract-taste "Building with a taste" section says. Without a canvas they SHALL NOT mention one.

#### Scenario: A canvas reaches the build

- **WHEN** a replicate project with `taste/ledger/index.html` reaches the ui work step or the web build step
- **THEN** the instruction SHALL name `taste/ledger/index.html` and "Building with a taste".

#### Scenario: No canvas, no canvas instruction

- **WHEN** a replicate project without `taste/` reaches the ui work step
- **THEN** the instruction SHALL NOT mention "Building with a taste".
