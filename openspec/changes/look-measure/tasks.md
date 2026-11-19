# Tasks

## 1. Change records

- [x] 1.1 proposal.md and the `design-pipeline` spec delta.
- [x] 1.2 `npm exec -- openspec validate look-measure --strict` and `npm run specs:check`.

## 2. Measure

- [x] 2.1 `look-core.cjs`: CIELAB conversion, frames from any image or video, measures, palette, comparison with warnings.
- [x] 2.2 `look measure` and `look compare` in the CLI; `--reference` registered.

## 3. Records and tests

- [x] 3.1 `picture-checks.md#a-look-against-its-reference`, `SKILL.md`, `package-resources.json`.
- [x] 3.2 `tests/look-measure.test.cjs` registered.
- [x] 3.3 `THIRD_PARTY_NOTICES.md` concept credit and CHANGELOG.
- [ ] 3.4 The owner's decision on Lemo-Opuscar's style recipes (the 1.x MIT revision, or a link-only route to the CC BY-NC 2.x docs).

## 4. QA

- [x] 4.1 `npm test` (2026-11-19): 2377 tests, 2357 pass, 9 fail. Seven failed before this work (template-distill, template-style-pack, measured-spec-drift x2, browser-locate, atomic-age-kit, browser-practice-lint). The two ablation tests copy `git ls-files -- skill` and pass (16/16) once the new files are tracked. `npm run specs:check`: 127 passed.
