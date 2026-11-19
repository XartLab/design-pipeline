# Tasks

## 1. Change records

- [x] 1.1 proposal.md and the `design-pipeline` spec delta.
- [x] 1.2 `npm exec -- openspec validate footage-edit --strict` and `npm run specs:check`.

## 2. Footage

- [x] 2.1 `footage-core.cjs`: word formats, local transcription, flags, cut plan, render, captions, lyric alignment.
- [x] 2.2 `footage transcribe|cut|captions` in the CLI; `--words`, `--apply`, `--lyrics` registered.

## 3. Records and tests

- [x] 3.1 `footage-edit.md`, `SKILL.md`, `package-resources.json`.
- [x] 3.2 `tests/footage-edit.test.cjs` registered (recognizers through a fake executable; ffmpeg for real).
- [x] 3.3 `THIRD_PARTY_NOTICES.md` concept credit and CHANGELOG.
- [ ] 3.4 A real take through openai-whisper or whisper.cpp (neither is installed on the development machine).

## 4. QA

- [x] 4.1 `npm test` (2026-11-19): 2377 tests, 2357 pass, 9 fail. Seven failed before this work (template-distill, template-style-pack, measured-spec-drift x2, browser-locate, atomic-age-kit, browser-practice-lint). The two ablation tests copy `git ls-files -- skill` and pass (16/16) once the new files are tracked. `npm run specs:check`: 127 passed.
