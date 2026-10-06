<!-- bmad:context -->
<!-- Managed by bmad-project-context; edits inside this block are replaced on refresh. Keep anything you want preserved outside the markers. -->

# design-pipeline

Design and film workflow (UI, motion web, product films, PV/MAD edits) shipped as a packaged agent skill. Node.js CommonJS with no root `package.json`. Package entry is `skill/SKILL.md`, a short front door; the full stage contracts live in `skill/references/pipeline-reference.md`.

## Commands

- Verify with `node scripts/qa.cjs`; never bare `node --test`, which discovers nested upstream fixtures.
- CLI: `node skill/scripts/designer-pipeline.cjs <command>`; `next` reads `.design-pipeline/state.json` and returns one action, `decide` records user decisions; commands are the `COMMANDS` table in `skill/scripts/cli-core.cjs`.
- Film render tests need `ffmpeg` and `ffprobe` on PATH and skip without them.

## Layout

- `skill/`: the packaged skill; packaging ships all of it.
- `skill/scripts/`: CLI and gate cores.
- `openspec/`: behavior specs and changes.
- `.claude/skills/design-pipeline/SKILL.md`: the Claude Code project router.

## Conventions

- Extend existing v1 gates, contracts and receipt schemas; never add a parallel gate, receipt schema, target resolver or policy digest.
- Keep target, snapshot, policy digest and receipt lineage intact; when an upstream receipt changes, recompute or invalidate downstream evidence.
- Report Component Conformance and Visual Acceptance separately; gate results never claim creative or visual acceptance.
- Preserve unrelated working-tree changes; inspect `git status` before editing and never reset or discard work you did not make.
- Add each new test file to `scripts/test-manifest.json`, or QA never runs it.
- List each load-bearing new file under `skill/` in `required` of `skill/references/package-resources.json`; the list only makes packaging fail when a listed file goes missing.
- Register every new CLI flag in `KNOWN_OPTIONS` or `BOOLEAN_OPTIONS` in `cli-core.cjs`; unlisted flags fail with `UNKNOWN_OPTION`.
- CLI exit codes: 0 passed, 2 gate failed, 1 contract or usage error.

## Change workflow

- Change behavior only through an OpenSpec change under `openspec/changes/<change-id>/`; read `openspec/project.md` and that change first.
- Work on a branch and merge to `main` through a GitHub pull request on `origin`.

<!-- /bmad:context -->

## Agent skills

### Issue tracker

GitHub issues on `2233admin/design-pipeline` (Primary). See `docs/agents/issue-tracker.md`.

### Triage labels

Workspace standard: one category label plus one state label per open issue. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: root `CONTEXT.md` plus the `design.md` files of OpenSpec changes under `openspec/changes/`. See `docs/agents/domain.md`.

## References

- Release and versioning: read `CONTRIBUTING.md`.
- Filing a pipeline observation or skill intake: read `CONTRIBUTING.md` and `skill/references/curation-policy.md`.
