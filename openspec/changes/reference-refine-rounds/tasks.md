# Tasks

## 1. Change records

- [x] 1.1 proposal.md, design.md and the `design-pipeline` spec delta.
- [x] 1.2 `npm exec -- openspec validate reference-refine-rounds --strict` and `npm run specs:check`.

## 2. Implementation

- [x] 2.1 `reference-refine-core.cjs`: deltas, palette match, rounds record, stop rules, stale rounds.
- [x] 2.2 `reference refine` subcommand; `--render` and `--max-rounds` registered.

## 3. Records and tests

- [x] 3.1 `workflow-web.md` (reference section), `package-resources.json`, CHANGELOG.
- [x] 3.2 `tests/reference-refine.test.cjs` registered in `scripts/test-manifest.json`.

## 4. QA

- [ ] 4.1 Focused test, then `npm test` and `npm run specs:check`.
- [ ] 4.2 Calibrate the tolerances against a reference set.
