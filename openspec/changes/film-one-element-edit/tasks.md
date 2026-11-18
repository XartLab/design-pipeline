# Tasks

## 1. Change records

- [x] 1.1 proposal.md and the `design-pipeline` spec delta.
- [x] 1.2 `npm exec -- openspec validate film-one-element-edit --strict` and `npm run specs:check`.

## 2. Check

- [x] 2.1 `compareEditScope(before, after, handles)` in `film-timeline-core.cjs`: per-target tween comparison, length, unmeasured handles.
- [x] 2.2 `film check --edit-scope`: baseline kept in `evidence/edit-baseline.json`, reused while handles overlap, removed by a check without the option; findings join the timeline step; compared only with a fresh capture.
- [x] 2.3 Fixes for `edit-scope-spill`, `edit-scope-duration`, `edit-scope-unmeasured`, `edit-scope-no-baseline` in `film-hints.cjs`; `--edit-scope` in `KNOWN_OPTIONS` and the help line.

## 3. Guides

- [x] 3.1 `tunables.md#change-one-element`: finding the element, the tunable route, scope, the check, reporting, and the authoring rules.
- [x] 3.2 Film scaffold comment; `workflow-film.md` and `SKILL.md` pointers.

## 4. Records and tests

- [x] 4.1 `THIRD_PARTY_NOTICES.md` concept credit and CHANGELOG.
- [x] 4.2 `tests/film-edit-scope.test.cjs` registered in `scripts/test-manifest.json`.
- [ ] 4.3 `npm test` green. Run 2026-11-19: 2341 tests, 2323 pass, 7 fail, 11 skipped; the 7 (template-distill, measured-spec-drift x2, template-style-pack, browser-locate, atomic-age-kit, browser-practice-lint) fail the same way on a clean `origin/main` on this machine.
- [ ] 4.4 A real owner request ("move the logo earlier") on a drafted film, checked with `--edit-scope` (needs a drafted film and an owner; not run in this change).
