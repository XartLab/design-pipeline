# Tasks

## 1. Change records

- [x] 1.1 proposal.md and the `design-pipeline` spec delta.
- [x] 1.2 `npm exec -- openspec validate film-blind-viewer --strict` and `npm run specs:check`.

## 2. Viewer

- [x] 2.1 `film-viewer.md`: who, what it gets and never gets, steps, report format, how `next` reads it.
- [x] 2.2 `workflows/film.cjs`: the review step reads the report on the current draft bytes, names red items, shows an approving report.

## 3. Records and tests

- [x] 3.1 `workflow-film.md#review`, `SKILL.md`, `package-resources.json`.
- [x] 3.2 `tests/workflow-next.test.cjs`: no report, red items, approve, no verdict, unverifiable, re-render, owner accepts without a report.
- [x] 3.3 `THIRD_PARTY_NOTICES.md` concept credit and CHANGELOG.
- [ ] 3.4 A real draft reviewed by a fresh subagent, with its report read back through `next`.

## 4. QA

- [x] 4.1 `npm test` (2026-11-19): 2377 tests, 2357 pass, 9 fail. Seven failed before this work (template-distill, template-style-pack, measured-spec-drift x2, browser-locate, atomic-age-kit, browser-practice-lint). The two ablation tests copy `git ls-files -- skill` and pass (16/16) once the new files are tracked. `npm run specs:check`: 127 passed.
