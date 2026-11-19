# Tasks

## 1. Change records

- [x] 1.1 proposal.md and the `design-pipeline` spec delta.
- [x] 1.2 `npm exec -- openspec validate words-and-ideas --strict` and `npm run specs:check`.

## 2. Words

- [x] 2.1 `words-core.cjs`: dashes, English and Chinese tells, budgets, HTML copy, layout cards.
- [x] 2.2 `words check` CLI; storyboard narration cues; composition-step cards in `film check`.

## 3. Ideas

- [x] 3.1 `spark-core.cjs`, `sparks.json`, `film spark`.
- [x] 3.2 `words-and-ideas.md` (discard the first three, sparks, the prediction test, the overlap check, the cold read, budgets, the check); pointers in `workflow-film.md` and `SKILL.md`.

## 4. Records and tests

- [x] 4.1 `tests/words-and-ideas.test.cjs` registered; `package-resources.json`.
- [x] 4.2 `THIRD_PARTY_NOTICES.md` concept credit and CHANGELOG.
- [ ] 4.3 The prediction test and the overlap check on a real owner brief (they run as subagents in a session, not in the test suite).

## 5. QA

- [x] 5.1 `npm test` (2026-11-19): 2377 tests, 2357 pass, 9 fail. Seven failed before this work (template-distill, template-style-pack, measured-spec-drift x2, browser-locate, atomic-age-kit, browser-practice-lint). The two ablation tests copy `git ls-files -- skill` and pass (16/16) once the new files are tracked. `npm run specs:check`: 127 passed.
