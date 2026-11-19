# Tasks

## 1. Change records

- [x] 1.1 proposal.md and the `design-pipeline` spec delta.
- [x] 1.2 `npm exec -- openspec validate picture-checks --strict` and `npm run specs:check`.

## 2. Checks

- [x] 2.1 `picture-qc-core.cjs`: video and still checks with fixes and measures.
- [x] 2.2 Render gate: picture findings and `picture` measures; phone and thumbnail sheets; the `film check` render step carries them.
- [x] 2.3 Composition gate: still checks on `ui` and `poster`, allowable.
- [x] 2.4 Seek order: `layout-probe.js` `seekTo`, `captureLayout` determinism, `seek-nondeterministic` in the composition step.
- [x] 2.5 Storyboard: riser, cut-sound, thin-sound and end-card warnings with hints.

## 3. Guides and records

- [x] 3.1 `picture-checks.md`; pointers in `workflow-film.md`, `composition-gate.md`, `SKILL.md`; `package-resources.json`.
- [x] 3.2 `tests/picture-qc.test.cjs` registered; the seek-order browser test and the composition-step test in `tests/film-layout.test.cjs`.
- [x] 3.3 `THIRD_PARTY_NOTICES.md` concept credit and CHANGELOG.
- [ ] 3.4 The thresholds on a real drafted film and a real web build (recalibrate if they flag what the owner accepts).

## 4. QA

- [x] 4.1 `npm test` (2026-11-19): 2377 tests, 2357 pass, 9 fail. Seven failed before this work (template-distill, template-style-pack, measured-spec-drift x2, browser-locate, atomic-age-kit, browser-practice-lint). The two ablation tests copy `git ls-files -- skill` and pass (16/16) once the new files are tracked. `npm run specs:check`: 127 passed.
