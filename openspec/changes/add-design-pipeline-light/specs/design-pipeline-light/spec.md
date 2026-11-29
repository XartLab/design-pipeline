## ADDED Requirements

### Requirement: The light skill routes one UI or motion job to one vendored skill

`skill-light/SKILL.md` SHALL have frontmatter `name: design-pipeline-light` and a route table whose every row names exactly one vendored upstream file that the light package ships, and SHALL tell the agent to apply `references/house-rules.md` on top of it. It SHALL NOT require the `designer-pipeline` CLI, a state file or a gate.

#### Scenario: Every route resolves

- **WHEN** repository tests read the route table
- **THEN** each named file SHALL exist under `skill/vendor/<bundle>/upstream/` and its bundle SHALL be a shared path of the light package manifest
- **AND** a row naming a missing file SHALL fail the tests with the row text.

#### Scenario: The job is a complete deliverable

- **WHEN** the request is a full page, site, film, edit, reference replica or a job whose owner decisions must be recorded
- **THEN** the light skill SHALL hand off to `design-pipeline` and SHALL NOT continue on its own route.

### Requirement: House rules override upstream advice

`skill-light/references/house-rules.md` SHALL state that project `DESIGN.md` and `MOTION.md` win over upstream defaults, that motion is checked by playback before it is reported done, that reduced motion is honoured, that CJK text follows the bundled CJK rules, and that no route claims owner or visual acceptance. It SHALL map upstream `../<skill>/SKILL.md` links to vendored paths.

#### Scenario: Upstream cross-link

- **WHEN** an upstream skill says to read `../choreograph/SKILL.md`
- **THEN** the house rules SHALL name `vendor/emilkowalski-skills/upstream/skills/choreograph/UPSTREAM-SKILL.md` as the file to open.

### Requirement: Light sources are vendored and locked

`emilkowalski-skills` and `ui-perspective-shots` SHALL be `vendored` lock entries imported by `scripts/import-ui-craft-sources.cjs` with MIT license verification, hashed snapshots and package-resource listings. All lock entries of `emilkowalski/skills` SHALL lock one revision.

#### Scenario: Revisions disagree

- **WHEN** `emil-design-eng` and `emilkowalski-skills` lock different revisions
- **THEN** `npm run sources:check` SHALL fail.

#### Scenario: Upstream drops a selected skill

- **WHEN** a re-import finds a selected skill without its `SKILL.md`
- **THEN** the importer SHALL fail and name the missing skill, leaving the previous snapshot in place.

### Requirement: The light skill ships as its own package

`npm run package:skill -- --manifest skill-light/references/package-resources.json` SHALL write `design-pipeline-light-skill.tgz` and `.zip` with exactly one `SKILL.md` at `design-pipeline-light/SKILL.md`, the light references, and only the vendor bundles the manifest names. The release SHALL upload both packages and the marketplace SHALL list both plugins.

#### Scenario: A bundle the manifest does not name

- **WHEN** the light archive is built
- **THEN** it SHALL NOT contain `vendor/mengto-skills`, `scripts/designer-pipeline.cjs` or any other path outside the manifest.

#### Scenario: Two packages in one release

- **WHEN** the release workflow runs
- **THEN** the two packages SHALL be built into separate output roots (`dist`, `dist-light`) and `design-pipeline-skill.zip`, `design-pipeline-light-skill.zip` and both checksum files SHALL be uploaded.
