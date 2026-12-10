# Design

## Ownership

- `skill/scripts/reference-frames-core.cjs` (new) owns everything that reads source frames one by one: the
  decoded timeline (moved here from `reference-video-core.cjs`), frame-exact decoding, per-frame change
  measures, cut detection, cadence, `track-video` and `measure-pixels`.
- `skill/tools/visual-diagnostics/pixels.cjs` (new) owns pixel arithmetic with no I/O: regions, ink rules,
  exact colours, accents, bounding boxes, runs, and the split of a series into holds and changes. Both
  commands call it, so a still and a tracked frame are measured by the same code.
- `skill/scripts/reference-video-core.cjs` keeps the report, its validation and the sampling budget. In shot
  mode it asks the frames core for cuts instead of `detectCuts`.
- The vendored `measure.mjs` is not touched. It is not on `main` yet (PR #434); nothing here depends on it.

## Frame identity

A frame is named by its index in decoded presentation order, the same index `analyze-video` already writes
as `sourceFrameIndex` and selects with `eq(n, index)`.

Decoding a range seeks first (`-ss` before the input, 2 s early, with `-copyts`) and then selects frames by
their source timestamps, halfway between neighbours. `showinfo` prints the timestamp of every frame that
comes out, and each one must equal the indexed frame's timestamp, in order and in number; otherwise the
range is decoded again from the start, and if that also disagrees the command fails. Seeking makes the end
of a 252 s film as quick to read as its start (0.5 s against a full decode), and the check makes the frame
number a measured fact, including for sources whose first timestamp is not zero.

Pixels are converted to full-range RGB before any crop, so a 1-pixel row or column works on 4:2:0 sources
and black reads 0 on limited-range sources. Luma is Rec. 709 from that RGB.

Decoding is chunked to 64 MB of raw pixels per FFmpeg call, so memory does not grow with the length of the
range. A track is limited to 20,000 frames and its combined probe area to 4 MB per frame; shot detection to
200,000 frames per run.

The timeline index (`ffprobe -show_frames`) now decodes with four frame threads: 37 s became 9 s on the PV
with byte-identical output. `analyze-video` and `reference check` use the same index and gain the same.

## Cut detection

One pass decodes every frame of the interval to a 96x54 grey thumbnail (78 MB for the 15,107-frame PV, 16 s).
Two measures compare each frame with the one before:

- change: mean absolute luma difference over 100, the scale of FFmpeg's scene score, so `--cut-threshold`
  keeps its meaning;
- layout: half the L1 distance between 32-bin luma histograms of the four quadrants. Motion inside a
  quadrant barely moves it; a new picture does.

Steps:

1. Repeated pictures. A frame whose change is at most the larger of 0.05 levels and a tenth of the largest
   change within three frames either side repeats the picture before it. The rest are changed frames. On the
   PV the two groups are well apart: 8,795 frames under 0.1 levels, 5,944 over 0.4.
2. Hits. A changed frame with change at or above the threshold is a hit when its change is at least three
   times the median change of up to four changed frames either side within 0.5 s, or when its layout
   distance is at least 0.3 and at least 2.5 times the median layout distance of the same neighbours.
   Neighbours are reached in steps of at most six frames; a longer gap is a held picture, and a held side
   counts as four zeros. A cut out of or into a still therefore stands out, also in a montage of stills
   where the nearest changed frames are the other cuts.
3. Transitions. Hits no more than three changed frames and 0.25 s apart, with no held picture between
   them, are one transition; the cut is its last hit (the first frame fully in the new picture).
4. Flashes. A transition with several hits whose picture before and picture after are closer than 0.3 in
   layout is a flash or strobe inside one shot and gives no cut.
5. Unresolved changes. A changed frame at or above the threshold that is a local layout maximum of at least
   0.3, and is not part of a hit, is recorded on its shot in `unresolvedChangesSec`. Flashes from step 4
   and cuts merged away by `--min-shot` join the same list, so nothing detected is dropped unseen.

Calibration on the PV (thumbnails checked by eye on contact sheets): the plain threshold marks 1,083 frames;
steps 1 to 4 give 70 cuts with a median shot of 2.4 s and a shortest of 0.42 s, with the 8-frame object wipes
and the glitch into the title card each counted once and two strobes dropped. Known misses: inside action
bursts with a cut every 8 content frames (about 4,400 to 4,700, 7,600 to 7,700, 12,200 to 12,400 and 12,900
to 13,100 of the PV), a cut and a fast move measure the same on both scales (1.0 to 1.7 times their
neighbours for either), so those cuts land in `unresolvedChangesSec` instead. This is why the list exists and
why its frames are sampled: the analyst sees them and decides.

The thresholds 3, 2.5, 0.3 and the 0.5 s neighbourhood are constants, not flags. One film set them; a second
calibration film should come before they are exposed.

Window mode and the film render gate keep `detectCuts` (scene score). Changing the gate's detector would
change recorded passes and is a separate decision.

## Frame budget in shot mode

- Without `--max-frames` the budget is three frames per shot plus one per unresolved change, at least 160 and
  at most 400. With `--max-frames` below the shot count the budget is raised to the shot count (bounded by
  400) and a limitation says so; `sampling.maxFrames` records the budget in force.
- Order of spending: every shot's middle frame; then the frame at each unresolved change; then first and
  last frames, longest shots first, a shot at a time.
- More than 400 shots: middles go to shots spread evenly over the interval, and the shots without a frame are
  named with the `--start`/`--end` reruns that split the interval.
- One limitation line lists the shots that kept fewer than three frames (ids compacted into ranges) with the
  rerun, replacing one line per shot (523 lines on the PV).
- The regular `--fps` cadence fills what is left, as before; `requestedFrames` and `budgetLimited` keep their
  meaning.

## Cadence

For a set of frames, cadence is read from the changed frames of step 1: the count of changed frames, the
histogram of spacings between consecutive changed frames (spacings over six frames are holds and are left
out), and `contentFps` = stream rate over mean spacing when at least four spacings exist, else null. A
24 fps animation in a 60 fps stream gives spacings 2 and 3 and 24 fps. A slow fade in a true 60 fps passage
changes every frame by a similar small amount, so no frame is a repeat and the spacing is 1.

Each detected shot carries `cadence`; `track-video` carries it for its range and uses it twice: the default
minimum hold is twice the mean spacing plus one (at least four frames), so the 2-3 stair of a pulled-down
ramp is not read as holds, and each change also gives its length in content frames.

## `reference track-video`

```text
designer-pipeline reference track-video --path ref.mp4 --output evidence/track-title \
  --frames 14240-14400 --track word=615,400,689,61 --track bar=0,431,960,1 [--ink 96 | --dark-ink | --ink-color #fef501 --ink-tolerance 48] [--min-hold 6]
```

- Range: `--frames a-b` (source frame indices) or `--start`/`--end` seconds; one of the two.
- `--track name=x,y,w,h`, repeatable, in source pixels. A 1x1 region is a pixel, height 1 a row, width 1 a
  column.
- Ink rule, one per run: luma at or above `--ink` (default 96), luma at or below it with `--dark-ink`, or
  within `--ink-tolerance` (default 48, RGB distance) of `--ink-color`.
- Per frame and probe: mean colour, mean, minimum and maximum luma, ink pixel count, and the ink bounding box
  as left, right, top, bottom.
- `track.json` holds the series and, for each series, its segments: a hold (first frame, last frame, value)
  or a change (`startFrame` is the first frame that left the hold, `endFrame` the first frame of the next
  hold, `frames` their difference, 0 for a step, with `from`, `to` and `contentFrames`). Tolerances: 2 luma
  levels for the mean, 4 for the maximum, 1 pixel, 0.2% ink share. Holds at one level split by jitter of at
  most twice the tolerance are one hold.
- A change lists `blips`: plateaus inside it that stand above or below both neighbours by a quarter of the
  change's range (a flash, a one-frame black field, a three-frame band). The holds either side of the
  change count as neighbours, so a flash that interrupts a held value is the blip of a change from that
  value back to itself.
- A change that reaches a hold carries `fit`: of nine standard easings (linear, in/out/in-out quad and
  cubic, out-quart, out-expo) the one whose curve is closest to the samples, with its length, when the
  error is within 5% of the change. The reason is physical: an ease-out cubic of 87 frames over 262 px moves
  less than half a pixel in its last 11 frames, so the edge stops at about 77 frames and only the whole
  curve tells the authored length. The fit is a description; `next` shows how close the runner-up is.
- `track.csv` has one row per frame; `sheet.png` shows up to 60 evenly spaced frames, each tile labelled
  with its source frame number and outlined probes.
- The output directory must be new or empty, like `analyze-video`. No receipt, no report binding: the files
  are measurements to read and cite, as `study.json` is.

## `reference measure-pixels`

```text
designer-pipeline reference measure-pixels --path frame.png [--region x,y,w,h] [ink flags] [--gap 2]
designer-pipeline reference measure-pixels --path ref.mp4 --frames 14346 --region 0,420,960,24
```

Reads a PNG with the existing decoder, or one frame of a video through the frame-exact decoder. Prints:
mean colour and luma range; the most frequent exact colours with counts (no averaging, so a 1 px line keeps
its colour); accents, the most frequent saturated colours counted at full resolution in 5-bit bins with
their share even under 0.1%; the ink bounding box and centre; and runs along columns and rows with their
lengths and the gaps between them (`--gap` is the smallest empty span that separates two runs). Result on
stdout, nothing written.

## Compatibility

- Shot-mode reports gain optional segment fields; the validator accepts reports with or without them.
- A report produced before this change with `cutThreshold: 0.18` reruns with the same flag and gets the new
  detector; cut times move toward fewer, longer shots. `film cut-sheet --from-reference` and cut parity read
  the same segment fields as before.
- The per-shot limitation wording changes from one line per shot to one grouped line.

## Later phases

1. Canvas motion evidence. Headless Chrome on this machine reports `prefers-reduced-motion: reduce`, so the
   upstream `check` and `shot` capture only the still fallback, and neither can capture at a chosen time.
   Plan: extend `composition capture`, which already takes `--seek <sec>` for one time, to force
   `prefers-reduced-motion: no-preference` (as `interaction-capture-core.cjs` does per pass) and to accept
   several times measured from page load, so CSS and script animation are caught, not only a seekable
   timeline; then pair each capture with the source frame of the same time through the existing
   `composition compare`. No upstream file changes. It is a browser change with its own failure modes
   (timer drift, fonts, pages without a timeline), so it gets its own change.
2. `skill/references/ibelick-skills.md` gets the source-frame-rate line once PR #434 lands; the upstream
   skill's `fps=10` row drops 1-frame black fields and 3-frame flashes of 24 fps content. This change puts
   the rule in `reference-spec.md`, which exists today.
3. Cuts inside action bursts: needs a second calibration film and probably a longer comparison than
   neighbouring frames.
4. Colour-keyed ink per probe and several rules in one run, if tracking needs outgrow one rule per run.

## Alternatives rejected

- A new detector flag beside `--cut-threshold`: two knobs for one decision, and old reruns would keep the
  detector that failed.
- Decode-from-start with `eq(n, …)` for tracking: correct, but about 20 s per call at the end of the PV, and
  tracking is run many times on short ranges.
- Extending the tracked report into `report.json`: tracks are measurements over arbitrary probes, not
  sampled frames with observations; adding them would widen a receipt-bound schema for data no gate reads.
