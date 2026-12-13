# One command per job

## Why

Most of what Emil Kowalski's skills do already exists here, buried in 214 references behind one entry point, or only reachable inside a `next` project (`docs/research/emil-skills-parity.md`). People cannot call a job by name. `docs/research/how-we-do-it.md` sets the method: one command per job, computed results separated from judgment, visible output.

## What Changes

- `skill/commands/commands.json` lists every command: name, stage, summary, output, kind (computed, judged or both), steps, ablation status. Planned commands (`interrupt`, `shift`) are listed without steps.
- `scripts/build-commands.cjs` generates `skill/commands/<name>.md` from it; `--check` fails on missing, stale or orphaned files. The package ships them as the plugin's `commands/`, so Claude Code offers `/design-pipeline:<name>`.
- `tests/commands.test.cjs` keeps the files in sync and checks that every referenced guide exists.
- SKILL.md points to the commands in one line.

## Capabilities

- `design-pipeline`: ADDED the command-layer requirement.

## Boundaries

No new gate, receipt or CLI command. The root SKILL.md stays the only SKILL.md in the package; commands are flat Markdown files, which the plugin format supports alongside skills.
