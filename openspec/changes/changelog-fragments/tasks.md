## 1. Fragments

- [x] 1.1 Add `scripts/changelog.cjs` with `preview`, `check [--base <ref>]` and `release --version <x.y.z> [--date YYYY-MM-DD]`, and `npm run changelog:check`.
- [x] 1.2 Move the 51 Unreleased entries of `CHANGELOG.md` into `changelog.d/` (44 added, 3 changed, 4 fixed), keep only the stub, and document the format in `changelog.d/README.md` and `AGENTS.md`.

## 2. CI and tests

- [x] 2.1 Run `node scripts/changelog.cjs check --base "origin/<base_ref>"` in `.github/workflows/ci.yml` after the change-record check.
- [x] 2.2 Register `tests/changelog.test.cjs` in `scripts/test-manifest.json`: repository fragments valid with a stub-only Unreleased block; render order; release output, deletion and refusals; `check` on a git fixture for a direct edit, a fragment, moved entries and a release; the CLI on a temporary project (no fragments, preview, exit 2 on a malformed fragment), so the file also passes right after a release.
- [x] 2.3 Focused checks: `node --test tests/changelog.test.cjs` (normally, with an empty `HOME`, and after a simulated release), `node scripts/changelog.cjs check --base origin/feat/issue-534`, `npm run change-record:check`, `npm run specs:check`.
- [ ] 2.4 Repository QA (`npm test`) green in CI once the stacked branches reach `main`.
