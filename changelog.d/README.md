# Changelog fragments

Each pull request adds one file here instead of editing `CHANGELOG.md`, so parallel pull requests never edit the same lines.

- Name: `<section>-<slug>.md`, section one of `added`, `changed`, `deprecated`, `removed`, `fixed`, `security`; slug in lowercase with hyphens, usually the OpenSpec change id (`added-design-lint.md`).
- Content: the entry as a Markdown list item starting with `- `, written the way it should read in the changelog.
- Preview the next release: `node scripts/changelog.cjs preview`.
- Release: `node scripts/changelog.cjs release --version <x.y.z>` folds every fragment into a `## [x.y.z]` section of `CHANGELOG.md` and deletes the fragments.

CI fails a pull request that edits `CHANGELOG.md` without adding a release heading (`node scripts/changelog.cjs check --base origin/main`).
