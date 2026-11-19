# Footage edit: the owner's own takes cut from their words, with a local recognizer

## Why

The pipeline edited footage it made (films, PV/MAD edits from music) but not the owner's own
takes: a talking head or a screen recording with voice was cut by hand, its long pauses, retakes
and false starts found by listening, its captions typed. cinecode (sarpstar/cinecode, MIT) cuts
such takes from Whisper word timestamps with measured breath lengths, flags what it would remove
for approval, retimes the words for captions and aligns lyrics. The owner asked for local support
and to take what fits (2026-11-19).

## What Changes

- `skill/scripts/footage-core.cjs`:
  - `transcribe` runs openai-whisper or whisper.cpp on a 16 kHz mono copy and writes `words.json`
    (`design-pipeline.footage-words.v1`: source hash, engine, model, timed words).
  - `cutFootage` trims pauses over 0.55 s to a breath (0.20 / 0.24 / 0.14 s), keeps a 0.22 s head
    and 0.34 s tail, flags stutters, retakes, false starts and fillers, cuts only flags named by
    `--apply`, and writes `cut-list.json`, `words-retimed.json`, `flags.md` and, with `--input`,
    the rendered edit.
  - `writeCaptions` writes SRT or WebVTT as lines or words, or lyric lines aligned to sung words.
- CLI `footage transcribe|cut|captions`; flags `--words`, `--apply`, `--lyrics`.
- Guide `skill/references/footage-edit.md`.

## Capabilities

- `design-pipeline`: ADDED `Footage is transcribed locally and cut from its words`, `Captions and
  lyrics are timed from the words`.

## Reuse

- ffmpeg as elsewhere; `--lang`, `--model`, `--engine-path` and `--mode` from the speech and audio
  commands. No gate or receipt; the edit is the owner's to approve.

## Impact

- New: `skill/scripts/footage-core.cjs`, `skill/references/footage-edit.md`,
  `tests/footage-edit.test.cjs`.
- Changed: `cli-core.cjs`, `SKILL.md`, `package-resources.json`, `scripts/test-manifest.json`,
  `THIRD_PARTY_NOTICES.md`, `CHANGELOG.md`.
