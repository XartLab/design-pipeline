## Why

Every pull request inserted its entry at the top of `CHANGELOG.md` under `## [Unreleased]`, so parallel pull requests edited the same lines and collided on every merge. Before this change 51 unreleased entries sat in that one block.

## What Changes

- Changelog entries live in `changelog.d/<section>-<slug>.md`, one file per change. The section is one of `added`, `changed`, `deprecated`, `removed`, `fixed`, `security`; the slug is lowercase with hyphens, usually the OpenSpec change id; the content is one Markdown list item starting with `- `. `changelog.d/README.md` documents the format and is not a fragment.
- `CHANGELOG.md` keeps only a stub under `## [Unreleased]` that points to `changelog.d/`.
- `scripts/changelog.cjs`:
  - `preview` prints the pending sections in Keep a Changelog order, or `(no fragments)`.
  - `check [--base <ref>]` (`npm run changelog:check`) exits 2 when a fragment is misnamed or is not a list item and, with `--base`, when the diff edits `CHANGELOG.md` without adding a version heading, unless every added line belongs to the stub (entries moved out into fragments).
  - `release --version <x.y.z> [--date YYYY-MM-DD]` replaces the Unreleased block with the stub and a `## [x.y.z] - <date>` section holding the rendered fragments, then deletes those fragments. It refuses a malformed version, a malformed fragment, an empty `changelog.d/` or a `CHANGELOG.md` without the Unreleased heading, and then writes nothing.
- `.github/workflows/ci.yml` runs `check --base origin/<base_ref>` on pull requests, after the change-record check.
- The 51 Unreleased entries move into fragments (44 added, 3 changed, 4 fixed); `AGENTS.md` states the convention.

## Impact

- A pull request that adds an entry to `CHANGELOG.md` directly fails CI; open pull requests that already do must move the entry into a fragment.
- `release` deletes the fragments it folds in; the release commit carries the new version section and those deletions together.
- `tests/changelog.test.cjs` joins the test manifest. It runs the CLI on a temporary project, so `npm test` (also in `.github/workflows/release.yml`) passes with or without pending fragments, including right after a release.
- The packaged skill is unchanged: neither `CHANGELOG.md` nor `changelog.d/` is in `package-resources.json`.
