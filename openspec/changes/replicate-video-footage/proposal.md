# Replicate records which footage of a video reference is measured

## Why

Depends on `replicate-taste-canvas`, which has the replicate extract step measure with the packaged
`extract-taste` and bind an optional taste canvas.

Whatever is measured from a video holds only what the measured frames show. In two style tests
(Evangelion, and Arknights: Endfield) the canvas was measured from the whole trailer and came out as
a few sparse title cards. A canvas measured from a 20 second cut of interface screens was dense and
matched the reference. The agent chose the wrong footage both times and the owner corrected it both
times.

The rule exists only as prose, in the "extract-taste from a video" section of
`references/ibelick-skills.md`: measure the designed shots, and extract at the source frame rate.
Nothing in `next` asks which footage will be measured, so the same choice can be made silently
again. The skill's own Video row extracts at a fixed 10 fps, which misses one-frame flashes in
24 fps footage, and nothing records the rate that was used.

## What Changes

- `reference-evidence.json` gains an optional `footage` block for a video source: `sourceFps`, and
  `ranges` of `{startSec, endSec, reason}` with a one-line reason each, plus `wholeSourceReason` when
  the ranges take in the whole video.
- `reference check` compares a recorded `footage` with the adopted `analyze-video` report, which it
  has just compared with ffprobe's reading of the source. It reports `footage-invalid` when
  `sourceFps` is not the source's frame rate, when a range ends after the source, and when the
  ranges cover at least 90% of the source without `wholeSourceReason`. Each message says how to fix
  it.
- In `--mode replicate`, the extract step requires `footage` for a video source
  (`reference-footage-missing`) and keeps the step open on `footage-invalid`. Its instruction says to
  record the footage before measuring and to extract only those ranges at `sourceFps`.
- The owner's extraction ask carries `footage`, so the owner sees which stretches were measured. The
  confirmation already binds `reference-evidence.json`, so choosing other footage afterwards asks
  again.
- The guide section points at this requirement and drops the sentences it replaces.

## Capabilities

- `design-pipeline`: ADDED `Reference evidence records the measured footage of a video source` and
  `Replicate requires the measured footage of a video reference`.

## Boundaries

No new gate, receipt schema, target resolver, CLI command or option. `footage` is an optional block of
the existing reference evidence and is checked by the existing `reference check`. Image and live-page
references, and video references outside replicate mode, are unchanged. `next` extracts no frames and
does not judge whether a listed range really is designed footage; the reason is recorded for the
owner, who confirms the extraction. Nothing here grants Visual Acceptance.
