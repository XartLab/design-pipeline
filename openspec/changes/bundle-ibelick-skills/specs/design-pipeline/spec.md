## MODIFIED Requirements

### Requirement: Bundled UI craft sources

The pipeline SHALL ship locked, scoped, byte-preserved and license-attributed snapshots of
`emil-design-eng`, `make-interfaces-feel-better`, `shadcn` and `playwright-cli`, readable without a
global skill install or network access, and SHALL route them, with the `fixing-accessibility`
skill of the bundled ibelick skills, through one maintained guide.

#### Scenario: Fresh standalone installation builds a web page

- **WHEN** a user installs only `design-pipeline` and `next` reaches the web `build` stage
- **THEN** the returned guide section SHALL route to the bundled UI craft guide
- **AND** every bundled source that guide names SHALL exist in the package with its manifest and
  license evidence, while each reference-only source SHALL resolve to its packaged, pinned
  reference record.

#### Scenario: A snapshot drifts or is incomplete

- **WHEN** a vendored file is changed, removed or added, or a manifest is rehashed without matching
  bytes
- **THEN** the source integrity test SHALL fail
- **AND** the importer SHALL reject a dirty checkout, a missing entry or root file, a changed license
  or an invalid review date without replacing the existing snapshot.

#### Scenario: Upstream guidance conflicts with pipeline contracts

- **WHEN** a bundled source disagrees with project tokens, the interface review protocol, the motion
  gate or Good CSS
- **THEN** the project and pipeline contract SHALL govern, and the conflicting rule SHALL be recorded
  as not applicable rather than as a finding
- **AND** upstream persona text, slash-command usage and output formats SHALL NOT replace the
  existing review record.

#### Scenario: An upstream deletes a bundled skill without a successor

- **WHEN** an upstream removes a bundled skill without a successor
- **THEN** the bundle, its lock entry, catalog entry, package resources and notice SHALL be removed,
  every route SHALL cite existing coverage, and each rule without coverage SHALL be restated in the
  maintained guide with its former source named
- **AND** no shipped guide, lock entry or vendor directory SHALL still name the removed bundle.

## ADDED Requirements

### Requirement: Bundled ibelick skills

The pipeline SHALL ship the `LICENSE` and every file under `skills/` of ibelick/skills
byte-preserved in one locked bundle, imported only by the UI craft importer, and one maintained
guide that gives each skill its use, entry file, tools and disposition. An agent MAY run only the
files the manifest boundary lists; the pipeline SHALL run none, and no skill SHALL produce gate or
receipt evidence.

#### Scenario: Upstream adds a skill folder

- **WHEN** `sources:update` imports a revision with a new `skills/<folder>/SKILL.md`
- **THEN** the bundle SHALL hold the folder's files and the manifest SHALL list the skill without a
  scope change
- **AND** the guide test SHALL fail until the guide gives the skill a row and a disposition.

#### Scenario: The import meets an unreviewed shape

- **WHEN** a skill folder has no `SKILL.md`, a frontmatter name differs from its folder, the license
  changes, or a file the boundary lets agents run is missing
- **THEN** the import SHALL fail and the prior snapshot SHALL remain.

#### Scenario: The snapshot drifts

- **WHEN** a vendored byte changes, a file is added or removed, or the manifest is rehashed to match
  edited bytes
- **THEN** `sources:check` SHALL fail.

#### Scenario: An agent extracts the taste of a reference

- **WHEN** an agent follows `extract-taste` for a URL
- **THEN** it MAY run `measure.mjs` from the packaged copy and SHALL write the canvas under the
  project's `taste/<slug>/`
- **AND** the replicate workflow SHALL still take `palette-evidence.json` from `reference extract`,
  and the canvas SHALL NOT count as gate, receipt or Visual Acceptance evidence.

#### Scenario: A shipped skill has no route

- **WHEN** a task matches `session-reels` or `ui-skills-root`
- **THEN** the pipeline SHALL NOT route to it or run its scripts, and its files SHALL stay read-only
  data in the package.
