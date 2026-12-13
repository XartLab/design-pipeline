# Remove the Matt skills compatibility guide

## Why

A blinded ablation (18 runs, two maintenance tasks, three text conditions) found that no run opened
`docs/agents/matt-skills.md`, and removing the maintainer text beyond `AGENTS.md` changed no score.
The guide restates `sources.lock.json` (locked revision) and the archived
`2026-10-15-review-matt-skills-v1-3` review, and it ages with every weekly `sources:update`. Its
requirements in `matt-skills-guidance` describe only that guide.

## What Changes

- Delete `docs/agents/matt-skills.md` and its link in `docs/README.md` and `docs/agents/domain.md`.
- `matt-skills-guidance` keeps the single-glossary requirement and drops the provenance-review and
  bounded-evidence requirements.
- The archived review under `openspec/changes/archive/` stays as historical evidence.

## Impact

No code, CLI, schema or packaged-skill change. The `docs/agents/{domain,issue-tracker,triage-labels}.md`
consumer files are untouched.
