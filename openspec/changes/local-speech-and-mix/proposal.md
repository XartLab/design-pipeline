# Local speech and mix: narration, voice treatment and the stem mix on this machine

## Why

The art-motion voice notes routed new narration through a cloud voice-cloning service (the
Volcengine Doubao voice-clone 2.0 API notes in `voice-api.md`, with credential and authorization
rules), and the pipeline itself could not speak a line. A film that needed a scratch narration
or a finished voice waited for an account, a key and a paid call. The owner ruled that the cloud
path is unnecessary and local support is best (2026-11-19).

cinecode (sarpstar/cinecode, MIT) showed what a film pipeline does between a dry voice and a
soundtrack: a voice treated through a medium and into a space, and the stems laid on one timeline
with bus levels, ducking under dialogue and a limiter. The pipeline had `audio master` (delivery
loudness) and `film voiceover` (phrase timing) but nothing in between.

## What Changes

- `audio speak (--text | --script) --output <wav>` speaks with a local engine: `system` (Windows
  SAPI through PowerShell, macOS `say`, Linux `espeak-ng`), `piper` (a Piper `.onnx` voice) or
  `sherpa` (a sherpa-onnx Kokoro or VITS model directory). A script is spoken one take per line,
  joined with a fixed pause (`--gap`, 0.45 s) so `film voiceover --script` re-measures the same
  lines, and mastered to a new voice stem target (`TARGETS.voice`: -20 LUFS, -1 dBTP) with
  `masterAudio`. The text reaches every engine through stdin, a UTF-8 file or one argument, never
  a shell. The result carries a `sound.assets` entry; without `--license`, `commercialUse` stays
  false and `speech-license-unrecorded` warns.
- `audio voices [--engine] [--model]` lists the installed engines, the system voices and the
  Piper models in a directory.
- `audio treat --input --output [--medium] [--space] [--imprint]`: clean, then one of ten media
  (close, tape, radio, phone, megaphone, underwater, chorus, machine, uncanny, none), then one of
  five spaces (dry, room, hall, nave, outdoors) with the tail padded to ring out, or a recorded
  impulse response; mastered back to the voice stem.
- `audio mix --plan <mix.json> --output <wav>`: layers on dialogue, foley, sfx, ambience and music
  buses, each to -20 LUFS plus the bus offset (0/-1/-2/-3/-4 dB) and its gain, music and ambience
  ducked under dialogue by sidechain compression, a -2 dBFS limiter, cut to `durationSec`. Warns
  `mix-voice-buried` (voice under 8 dB over the ducked bed across the dialogue's span) and
  `mix-layer-near-cut` (a layer starting within 0.3 s of a cut but more than a frame off it).
- `doctor` gains an optional `speech` item (any local engine found, without running it).
- `voice-api.md` is deleted; `voice-configuration.md` and `13-voice-and-cloning.md` describe the
  local paths; a cloned voice made elsewhere comes in as a supplied recording.
- New guide `skill/references/voice-and-mix.md`.

## Capabilities

- `design-pipeline`: ADDED `Narration is spoken by a local engine`, `A voice is treated and the
  stems are mixed locally`.

## Reuse

- `masterAudio` and the meter `loudness` from `audio-core.cjs` (now exported) for every level.
- The script format of `film voiceover` (one spoken line per line) and its alignment.
- `sound.assets` and the audio gate's licence check; the doctor item and install-hint tables.
- `voice.py` stays the entry for a supplied recording.

## Impact

- New: `skill/scripts/speech-core.cjs`, `skill/scripts/audio-mix-core.cjs`,
  `skill/references/voice-and-mix.md`, `tests/local-speech.test.cjs`.
- Changed: `skill/scripts/audio-core.cjs` (`TARGETS.voice`, `loudness` exported),
  `skill/scripts/cli-core.cjs` (four audio actions, seven flags, help),
  `skill/scripts/doctor-report.cjs`, `skill/scripts/install-hints.cjs`,
  `skill/references/audio-gate.md`, `workflow-film.md`, `art-motion.md`,
  `art-motion/methods/voice-configuration.md`, `art-motion/methods/13-voice-and-cloning.md`,
  `skill/tools/art-motion/methods.md`, `skill/tools/art-motion/assets-audio.md`, `skill/SKILL.md`,
  `package-resources.json`, `tests/install-doctor.test.cjs`, `scripts/test-manifest.json`,
  `THIRD_PARTY_NOTICES.md`, `CHANGELOG.md`.
- Deleted: `skill/references/art-motion/methods/voice-api.md`.
