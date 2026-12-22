# design-pipeline

Design and film workflow (UI, motion web, product films, PV/MAD edits) shipped as a packaged agent skill. Runtime scripts use Node.js CommonJS; the root `package.json` is a private maintenance workspace for `evals/cases` and `tools/browser-automation`, separate from the packaged skill. Package entry is `skill/SKILL.md`; stage contracts live in `skill/references/stages.md`, with route guidance in `pipeline-reference.md`; behavior specs and changes live in `openspec/`.

## Policy

- Change behavior only through an OpenSpec change under `openspec/changes/<change-id>/` (`npm run change-record:check` verifies it); read `openspec/config.yaml` first. Internal module moves with only matching import, reference and package path updates pass automatically. Keep the public CLI entry fixed. Run the affected tests and packaging checks.
- Extend existing gates, contracts and receipt schemas; never add a parallel gate, receipt schema, target resolver or policy digest. Delete superseded paths instead of keeping compatibility aliases or migrations.
- Keep target, snapshot, policy digest and receipt lineage intact; when an upstream receipt changes, recompute or invalidate downstream evidence.
- Upstream sources track latest: `sources.lock.json` records every upstream, `npm run sources:update` moves them to upstream HEAD (npm runtimes to the latest release) and regenerates manifests, hashes and derived pins; the bump PR with green tests is the review. Never hand-edit vendored bytes or hashes. A source that needs a redesign is `held` in the lock with its follow-up issue, never left silently old.
- Report Component Conformance and Visual Acceptance separately; gate results never claim creative or visual acceptance.
- Preserve unrelated working-tree changes; inspect `git status` before editing and never reset or discard work you did not make.

## Verifying

- Run `npm ci`, then `npm test`; never bare `node --test`, which discovers nested upstream fixtures.

## Conventions that differ from defaults

- Changelog entries go in `changelog.d/<section>-<slug>.md`, one file per change, never in `CHANGELOG.md` directly (CI checks it; `changelog.d/README.md` has the format). A release folds them in with `node scripts/changelog.cjs release --version <x.y.z>`.
- Put maintained guides in `docs/`, historical drafts in `docs/archive/`, change records in `openspec/changes/<change-id>/`, local captures and scratch output in ignored `.design-pipeline/`. Shared dotpaths need an explicit `.gitignore` exception.
- Research and distillation work ends in the repository: write the findings under `docs/research/`, link them from `docs/README.md`, open or update the tracking issue, and push the branch. Findings left only in a chat, a scratch directory or a local machine are lost.

## Repository documents

- Project `DESIGN.md` follows the [Google DESIGN.md format](https://github.com/google-labs-code/design.md/blob/main/docs/spec.md): visual tokens and design rationale in the official section order. Treat Product Context and Source Decisions as local provenance extensions. Keep engineering process and QA reports in change documents, not in visual component guidance.
- Keep original source bundles in `skill/vendor/`, maintained callable helpers in `skill/tools/`, and task guides in `skill/references/`. Preserve upstream bytes and update consumers when moving a source bundle.

## Agent skills

### Issue tracker

Work is tracked in GitHub issues and pull requests on `XartLab/design-pipeline`. See `docs/agents/issue-tracker.md`.

### Triage labels

Use the canonical triage roles and workspace categories. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: reuse `docs/GLOSSARY.md` and existing OpenSpec decisions. See `docs/agents/domain.md`.
