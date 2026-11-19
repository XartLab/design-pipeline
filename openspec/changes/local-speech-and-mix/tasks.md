# Tasks

## 1. Change records

- [x] 1.1 proposal.md and the `design-pipeline` spec delta.
- [x] 1.2 `npm exec -- openspec validate local-speech-and-mix --strict` and `npm run specs:check`.

## 2. Speech

- [x] 2.1 `speech-core.cjs`: engines located without running them, `speak` (one take per line, gap, voice stem master, line spans, asset entry, licence warning), `voices`.
- [x] 2.2 `TARGETS.voice` and exported `loudness` in `audio-core.cjs`; piper and sherpa install hints.
- [x] 2.3 Real run with Windows SAPI (Huihui, Chinese and English lines): -19.8 LUFS, -2.9 dBTP, `film voiceover` alignment finds both lines.

## 3. Treat and mix

- [x] 3.1 `audio-mix-core.cjs`: ten media, five spaces, impulse-response imprint; plan mix with bus offsets, ducking, limiter, findings.
- [x] 3.2 CLI actions `audio speak|voices|treat|mix`, flags in `KNOWN_OPTIONS`, help lines.

## 4. Guides and records

- [x] 4.1 `voice-and-mix.md`; `voice-api.md` deleted; voice notes, art-motion, film, audio-gate and SKILL pointers.
- [x] 4.2 doctor `speech` item and its test; `package-resources.json`.
- [x] 4.3 `tests/local-speech.test.cjs` registered (piper and sherpa through a fake executable; system engine where installed).
- [x] 4.4 `THIRD_PARTY_NOTICES.md` concept credit and CHANGELOG.
- [ ] 4.5 A real Piper and a real sherpa-onnx Kokoro run. Neither is installed on the development machine: their arguments are checked against a fake executable, and the flag names against the upstream sources (piper1-gpl `__main__.py`, sherpa-onnx `offline-tts-kokoro-model-config.cc`, 2026-11-19).

## 5. QA

- [x] 5.1 `npm test` (2026-11-19): 2377 tests, 2357 pass, 9 fail. Seven failed before this work (template-distill, template-style-pack, measured-spec-drift x2, browser-locate, atomic-age-kit, browser-practice-lint). The two ablation tests copy `git ls-files -- skill` and pass (16/16) once the new files are tracked. `npm run specs:check`: 127 passed.
