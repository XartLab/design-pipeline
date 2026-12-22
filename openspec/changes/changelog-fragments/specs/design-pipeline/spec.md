## ADDED Requirements

### Requirement: Changelog entries are fragments

Each change SHALL add its changelog entry as `changelog.d/<section>-<slug>.md`, where the section is one of `added`, `changed`, `deprecated`, `removed`, `fixed`, `security`, the slug matches `[a-z0-9][a-z0-9-]*`, and the content is one Markdown list item starting with `- `. Between releases `CHANGELOG.md` SHALL hold only the stub under `## [Unreleased]`.

#### Scenario: Preview renders pending fragments

- **WHEN** `node scripts/changelog.cjs preview` runs
- **THEN** it SHALL print one `###` section per non-empty section in Keep a Changelog order, entries sorted by file name
- **AND** it SHALL print `(no fragments)` when `changelog.d/` holds none.

#### Scenario: A malformed fragment is rejected

- **WHEN** a file in `changelog.d/` other than `README.md` has an unknown section, an invalid slug, or content that does not start with `- `
- **THEN** `check` SHALL name the file and exit 2
- **AND** `release` SHALL refuse without changing `CHANGELOG.md` or deleting a fragment.

### Requirement: Pull requests edit CHANGELOG.md only to release

`node scripts/changelog.cjs check --base <ref>` SHALL exit 2 when `CHANGELOG.md` changes in `<ref>...HEAD` without an added `## [x.y.z]` heading, unless every added line is blank or belongs to the Unreleased stub. CI SHALL run it on every pull request against the pull request's base branch.

#### Scenario: A direct changelog entry fails

- **WHEN** a pull request adds an entry line to `CHANGELOG.md` and no version heading
- **THEN** `check` SHALL exit 2 and point to `changelog.d/<section>-<slug>.md`.

#### Scenario: Fragments, moved entries and a release pass

- **WHEN** a pull request only adds fragments, only removes entries from `CHANGELOG.md` to move them into fragments, or adds a version heading by running `release`
- **THEN** `check` SHALL exit 0.

### Requirement: Release folds the fragments into a version section

`node scripts/changelog.cjs release --version <x.y.z> [--date YYYY-MM-DD]` SHALL replace the `## [Unreleased]` block with the stub followed by `## [x.y.z] - <date>` and the rendered fragments, keep earlier version sections unchanged, and delete the fragments it folded in. The date SHALL default to the current UTC date.

#### Scenario: Release with pending fragments

- **WHEN** fragments are pending and `release --version 1.1.0` runs
- **THEN** `CHANGELOG.md` SHALL contain the stub, then `## [1.1.0] - <date>` with every entry under its section, then the earlier versions
- **AND** `changelog.d/` SHALL hold no fragment afterwards.

#### Scenario: Release is refused

- **WHEN** the version does not look like `1.2.3` or `1.2.3-beta.1`, no fragment is pending, a fragment is malformed, or `CHANGELOG.md` has no `## [Unreleased]` heading
- **THEN** `release` SHALL exit 1 with the reason and change no file.

#### Scenario: Repository QA passes right after a release

- **WHEN** a release has folded every fragment and `npm test` runs
- **THEN** the changelog tests SHALL pass, because they exercise the CLI on a temporary project rather than on the repository's pending fragments.
