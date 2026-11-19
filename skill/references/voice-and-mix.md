# Voice and mix

Narration made on this machine, a voice placed in a medium and a space, and the stems of a film
laid onto one timeline. Nothing here calls a cloud service, asks for a key or uploads audio. The
delivery checks stay in [the audio gate](audio-gate.md).

```bash
designer-pipeline audio voices
designer-pipeline audio speak --script narration.txt --output assets/narration.wav --voice "Microsoft Huihui Desktop"
designer-pipeline film voiceover --project-root . --audio assets/narration.wav --script narration.txt --write
designer-pipeline audio treat --input assets/narration.wav --output assets/radio.wav --medium radio --space room
designer-pipeline audio mix --plan mix.json --output build/mix.wav
designer-pipeline audio master --input build/mix.wav --output assets/score.wav --target web
```

## Speak

`audio speak` uses a speech engine already on the computer:

| Engine | What it runs | Voice | Model |
|---|---|---|---|
| `system` (default) | Windows SAPI through PowerShell, macOS `say`, Linux `espeak-ng` | `--voice` name from `audio voices` | none |
| `piper` | `piper` (`pip install piper-tts`), or `PIPER_PATH` | `--voice` speaker id of a multi-speaker model | `--model <voice.onnx>`, its `.onnx.json` beside it |
| `sherpa` | `sherpa-onnx-offline-tts` (`pip install sherpa-onnx`), or `SHERPA_ONNX_TTS_PATH` | `--voice` speaker id (`--sid`) | `--model <dir>` unpacked from a sherpa-onnx TTS model: Kokoro when `voices.bin` is there, otherwise VITS |

`--engine-path` points at the executable when it is not on PATH. Voice models are downloaded once
by the owner (Piper voices: the `rhasspy/piper-voices` collection; sherpa-onnx: its `tts-models`
release, Kokoro multi-lang for Chinese and English); the pipeline only reads them.

- `--text` speaks one take; `--script` speaks one take per line and joins them with `--gap`
  seconds of silence (0.45 by default, longer than `film voiceover`'s phrase boundary), so the
  file re-measures into the same lines. The result lists each line's span.
- `--rate` is a multiplier on the voice's own pace (0.5 to 2).
- The take is mastered to the voice stem target, -20 LUFS with at most -1 dBTP (`--target voice`
  of `audio master`), quieter than delivery so music and effects fit under it.
- An existing output is refused without `--replace`.
- The result carries an `asset` entry for storyboard `sound.assets`. Pass the voice's licence with
  `--license`, and `--commercial-use` only when the licence allows it: `commercialUse` stays
  `false` otherwise, and `speech-license-unrecorded` warns until a licence is recorded. macOS
  system voices are for personal, non-commercial projects; a Piper voice's licence is in the
  `MODEL_CARD` beside it; Kokoro's weights are Apache-2.0.

Listen to every line before using it: pronunciation of names, numbers and mixed-language words
is not checked. A voice the owner trained or cloned elsewhere comes in as a supplied recording
(`voice.py` fits and levels it, see [offline voice processing](../tools/art-motion/assets-audio.md#process-a-supplied-voice-track)).

## Treat

`audio treat` cleans the voice (high-pass at 70 Hz, light FFT denoise), sends it through a
`--medium` and into a `--space`, then masters it back to -20 LUFS.

| Medium | Sound |
|---|---|
| `none` | clean only |
| `close` | proximity warmth and presence, gentle compression |
| `tape` | 50 Hz-10 kHz, slow wow, soft saturation |
| `radio` | 300 Hz-3.4 kHz, hard compression, soft clip |
| `phone` | 400 Hz-3 kHz through an 8 kHz codec |
| `megaphone` | narrow horn band, 1.8 kHz push, hard clip |
| `underwater` | under 500 Hz, wobble, short echo |
| `chorus` | doubled voices |
| `machine` | robotized (phase flattened) |
| `uncanny` | pitched down 6% at the same length, doubled |

Spaces: `dry`, `room`, `hall`, `nave`, `outdoors` (echo patterns, with the voice padded so the
tail rings out). `--imprint <impulse.wav>` convolves the treated voice with a recorded impulse
response of a real place and blends it back in.

## Mix

`audio mix --plan mix.json` lays every stem onto one timeline:

```json
{
  "fps": 30,
  "durationSec": 12,
  "cuts": [2.0, 5.5],
  "layers": [
    { "file": "assets/narration.wav", "bus": "dialogue", "atSec": 0.5 },
    { "file": "assets/bed.wav", "bus": "music" },
    { "file": "assets/room-tone.wav", "bus": "ambience" },
    { "file": "assets/whoosh.wav", "bus": "sfx", "atSec": 2.0, "gainDb": -3 }
  ]
}
```

- Paths are relative to the plan and stay inside `--root`.
- Each layer is brought to -20 LUFS, then offset by its bus: dialogue 0, foley -1, sfx -2,
  ambience -3, music -4 dB, then its own `gainDb`. A layer under 0.4 s (a hit) keeps its level.
- Music and ambience are ducked under the dialogue (sidechain compression); `duck: false` keeps a
  layer out of it, `duck: true` adds one.
- The sum goes through a -2 dBFS peak limiter and is cut to `durationSec` (the longest layer when
  absent).
- `mix-voice-buried` warns when the dialogue sits less than 8 dB over the ducked bed across its
  span. `mix-layer-near-cut` warns when a layer starts within 0.3 s of a cut but more than a
  frame off it: start it on the cut or move it away.

Master the mix to the delivery target with `audio master`, then let `film check` run the audio
gate. The balance and whether the treatment suits the picture remain for the owner to hear.
