# Design

## File ownership

- `skill/scripts/reference-evidence-core.cjs` owns the `footage` block: its shape
  (`validateFootage`, called by `validateReferenceEvidence`) and its comparison with the source's
  measurements (`footageBlocker`, called by `checkReferenceEvidence`).
- `skill/references/reference-evidence.schema.json` publishes the same shape.
- `skill/scripts/workflows/replicate.cjs` owns the replicate requirement: the
  `reference-footage-missing` finding, the `footage-invalid` blocker of the extract step, the video
  sentence of the extract instruction and `footage` in the owner's ask.
- `skill/scripts/reference-video-core.cjs` is read, not changed. Its report already holds
  `durationSec` and `nominalFps`.

## The record

```json
"footage": {
  "sourceFps": 23.976,
  "ranges": [
    { "startSec": 41.2, "endSec": 47.5, "reason": "Inventory screen: the densest interface layout." },
    { "startSec": 63.0, "endSec": 66.4, "reason": "Title card with the logotype and the date line." }
  ]
}
```

- `sourceFps` is the frame rate ffprobe reports as `r_frame_rate`. The agent copies it from
  `nominalFps` in the `analyze-video` report.
- `ranges` are seconds from the first frame, in time order, without overlap. Each has a one-line
  `reason`.
- `wholeSourceReason` is one line saying why the whole video is designed footage, for example that
  the source is already a cut of interface screens.

`footage` is allowed only with `source.kind: video` and a bound `videoAnalysis`. A selected image
frame of a video (`source.kind: image` with `videoAnalysis`) is an image reference and carries none.

## Why the reference evidence

The replicate flow already writes `reference-evidence.json`, `reference check` already validates it,
and the owner's confirmation, the web probe pass and the delivery already bind its hash. A block
there needs no new file, no new hash list and no new invalidation rule.

## What is checked, and against what

`checkReferenceEvidence` runs `checkVideoAnalysis` first. That check re-reads the source with ffprobe
and blocks when the report's `nominalFps` or `durationSec` differ from the reading. After it passes,
the report's two numbers are ffprobe's, so `footageBlocker` reads them from the report and runs no
second probe.

1. `sourceFps` differs from `nominalFps` by more than 0.01. The gap between 23.976 and 24 is 0.024,
   and a rate copied to two decimals differs by less than 0.01.
2. A range ends more than one frame after the source ends.
3. The ranges together cover at least 90% of `durationSec` and `wholeSourceReason` is absent.

The 90% line is a fixed number. Without it, a single range that trims a second off each end of a
trailer would pass as "not the whole video". With it, an agent can still list 89% of a trailer; the
reasons then go in front of the owner.

Shape errors (no range, a reason of several lines, a placeholder, overlapping ranges, `footage` on
an image source) fail validation with the existing `reference evidence:` contract error. The empty
`ranges` message carries the same fix text as the whole-video blocker.

## Where replicate requires it

`findings` in `workflows/replicate.cjs` already runs `checkReferenceEvidence` on every `next`. It adds
`reference-footage-missing` when the checked evidence has a video source and no `footage`, and maps
the `footage-invalid` reason to a finding like the approval and video-analysis reasons. `next`
returns the extract step as a `run` while either stands, so the owner's ask, the build and the
delivery are out of reach. The video sentence of the instruction is added only when the evidence's
source is a video.

The requirement sits in the extract step and not in the shared reference step, because the shared
step also serves film projects, where the whole reference is studied shot by shot.

## The owner sees it

The ask gains `footage` and one sentence telling the agent to read it out. The owner corrected the
footage twice by looking at the result; now the choice is in front of them before the build.

## PR #436

`reference-frame-accurate-video` (per-frame cuts, `track-video`, `measure-pixels`) is not merged.
This change needs only `durationSec` and `nominalFps`, which the current report has. When #436
lands, an agent can take range bounds from its per-shot output; the record and the checks stay as
they are.

## Tradeoffs

- `next` cannot tell whether a listed range really shows designed footage. It forces the choice to
  be written with a reason and shown to the owner. It refuses the two mechanical forms of the
  mistake: no choice at all, and the whole video without a reason.
- The requirement covers `source.kind: video` only. A single frame registered as an image reference
  is measured as an image.
- `footage` needs a bound `videoAnalysis`. Every video reference of a workflow has one before the
  reference step finishes, so this costs nothing there and saves a second ffprobe run.

## Compatibility and migration

Evidence without `footage` validates as before. A replicate project with a video reference that was
past the extract step returns to it once, with `reference-footage-missing`; adding `footage` changes
`reference-evidence.json`, so the owner is asked to confirm again. No stored decision is rewritten.
