## Why

Emil Kowalski's `emilkowalski/skills` moved from `8660ace` to `82d613b` (2026-12-16 to 2026-12-17). It adds `ui-research`, which researches how the best products solve a UI problem and ends in one recommendation or a handoff prompt, and it edits `ask-emil`, `break-ui` and `improve-animations`. The owner asked that the design pipeline follow the update. The commands test already fails on a bundled skill with no counterpart.

## What Changes

- `emil-skills` and `emilkowalski-animation-review` move to `82d613b` through `npm run sources:update`; no vendored byte or hash is edited by hand.
- `commands.json` gains `research`, the counterpart of `ui-research`, in our own steps: the decision first, four kinds of reference, every finding sourced and labelled by how it was known, one recommendation, an optional handoff. It is wired to existing tools (`design-system route`, `evidence refs`, `/lapse`); no new gate, receipt or script. `parity.skills` lists `ui-research`; `command-routes.json` routes "how do the best apps do this" to it.
- `skill/references/emil-skills.md` lists the new skill with the `guided` disposition.

## Capabilities

- `design-pipeline`: ADDED `A skill added to the vendored Emil bundle has a counterpart`.

## Impact

- Generated command pages and request examples are rebuilt by `scripts/build-commands.cjs`. `research` records `ablation: not yet` like its neighbours.
