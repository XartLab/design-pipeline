# Footage edit

The owner's own footage (a talking head, a selfie, a screen recording with voice) cut from its
words, on this machine. Nothing is uploaded; the recognizer runs locally.

```bash
designer-pipeline footage transcribe --input take.mp4 --output edit/words.json --lang en
designer-pipeline footage cut --words edit/words.json --output edit
designer-pipeline footage cut --words edit/words.json --output edit --apply F1,F3 --input take.mp4
designer-pipeline footage captions --words edit/words-retimed.json --output edit/captions.srt
```

## Transcribe

| Engine | Runs | Model |
|---|---|---|
| `whisper` (default) | `whisper` from `pip install openai-whisper`, or `WHISPER_PATH` | `--model tiny|base|small|medium|large` (downloaded by whisper itself on first use) |
| `whisper-cpp` | `whisper-cli` from whisper.cpp, or `WHISPER_CPP_PATH` | `--model <ggml-*.bin>` the owner downloaded |

The take is converted to 16 kHz mono first; the source is never changed. `words.json` records the
source's hash, the engine and model, and every word with its start, end and confidence; the result
counts words under 50% confidence. Names and numbers are the recognizer's guesses: read the
transcript against the take.

## Cut

- A pause over 0.55 s is trimmed to a breath: 0.20 s after a sentence end, 0.24 s after a pause of
  more than 2 s, 0.14 s otherwise, 55% of it kept after the previous word. Shorter pauses are the
  speech's own breath and stay.
- The head keeps 0.22 s before the first word and the tail 0.34 s after the last; a piece shorter
  than 0.15 s is dropped (it reads as a jump and a click).
- Stutters (the same word twice), retakes (three or more words said again within 15 s: the
  earlier take is flagged), false starts (one or two words, a pause of 0.4 s or more, a restart on
  the same word) and fillers (um, uh, 嗯, 呃) are listed in `flags.md` with the cut each would
  make. **Nothing flagged is cut until the owner approves it** (`--apply F1,F3`).
- `cut-list.json` holds the kept ranges of the source, `words-retimed.json` every kept word at its
  time in the edit (captions and graphics are timed from it). With `--input` the edit is rendered
  in one ffmpeg pass (10 ms fades at each cut).

## Captions

`footage captions` writes SRT or WebVTT from the words. Lines break at a sentence end, a pause of
0.6 s, 3.5 s on screen, or 32 characters (16 for Chinese); `--mode word` writes one cue per word.
`--lyrics lines.txt` aligns the lines of a lyric to the sung words instead: each line takes the
tightest in-order match after the line before it, and a line the recognizer did not hear is listed
under `unmatchedLines` to time by ear. Read every caption against the take before it ships.

The numbers follow cinecode's footage edit (sarpstar/cinecode, MIT); whether a cut keeps the
speaker's meaning is the owner's to judge.
