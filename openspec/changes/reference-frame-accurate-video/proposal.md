# Reference video is measured frame by frame

## Why

On 2026-12-07 two taste canvases were made from official trailers: a 1920x886, 60 fps, 252 s game PV and a
1080p, 24 fps anime trailer. Both canvases were finished, but most of the numbers on them came from scripts
the agents wrote on the spot, because the packaged tools could not measure a video at frame precision:

- `reference analyze-video --shots` with the default budget of 160 frames covered the PV only up to 157.5 s;
  the last 94 s had no frame. The default `--cut-threshold 0.18` produced 1030 candidate cuts and 259 shots
  with a median of 0.25 s, which is the `--min-shot` floor, and 523 limitation lines.
- The FFmpeg scene score that decides a cut fires on strobes, on animation shot on twos and on motion blur,
  and stays silent on a cut between two dark shots. Both agents wrote a spike-ratio detector and checked it
  by eye.
- Nothing follows one pixel, row, column or region over frame numbers. Title-card hold lengths, fade curves,
  the growth of a bar and dissolve progress were read with `ffmpeg rawvideo | node` one-offs. Two traps cost
  time: a 1-pixel-high crop fails on yuv420 until the format is converted, and in limited range Y = 16 is
  black.
- The vendored `measure.mjs` averages 3x3 pixels in `pick`, so a 1 to 3 px line reads paler than it is, and
  clusters a 220 px thumbnail in `image`, so an accent that fills under 1% of the frame disappears (a yellow
  bar and white type came out as #dbd780).
- A 24 fps animation carried in a 60 fps stream shows a new picture every 2 or 3 frames. Frame counts taken
  from the stream were off by 1 to 2 frames and had to be converted by hand, and hand-made contact sheets
  carried no frame numbers.

## What Changes

- Shot detection in `reference analyze-video --shots` reads every decoded frame. A change counts as a cut
  when it reaches `--cut-threshold` and stands out from the changes around it; hits that belong to one
  transition merge; a flash that returns to the same picture is dropped; a strong change that does not stand
  out (action, strobe) is listed on its shot as an unresolved change and gets a sampled frame.
- The frame budget in shot mode follows the shot count: every shot keeps at least its middle frame across
  the whole interval, the default budget grows to three frames per shot up to the 400-frame bound, and one
  limitation line says which shots were cut short and what rerun covers them.
- Each detected shot reports its picture cadence: how many decoded frames carry a new picture, the spacing
  between them and the content frame rate that follows.
- New `reference track-video` follows named pixels, rows, columns or regions over a frame range at the
  source frame rate and writes the per-frame series, the holds and changes of each series with frame
  numbers (short flashes inside a change and the closest standard easing with its length are named), the
  cadence of the range, and a contact sheet whose tiles carry source frame numbers.
- New `reference measure-pixels` measures a still or one video frame at pixel precision: exact colours
  without averaging, small accents kept, ink bounding box, and run lengths and gaps along rows and columns.
- The reference guide says to sample a video reference at its source frame rate for timing work.

Window mode (without `--shots`) and the render gate keep the scene-score detector. Shot candidates still do
not fill the confirmed `shots` inventory, and none of the new measurements is an observation, a receipt or
an acceptance.

Not in this change (see design.md, "Later phases"): timed screenshots of a rebuilt canvas with reduced
motion switched off, a side-by-side sheet of source frames against a rebuild, and the line in the
`ibelick-skills` guide, whose file lands with PR #434.

## Capabilities

- `design-pipeline`: reference video analysis (existing requirements "Locally distributed video inspection
  candidates" and, from change `reference-shot-segments`, "Reference video analysis can segment by detected
  shot" and "Shot analysis spends its frame budget per shot").

## Impact

- `skill/scripts/reference-frames-core.cjs` (new: frame-exact decoding, frame changes, cut detection,
  cadence, `track-video`, `measure-pixels`), `skill/tools/visual-diagnostics/pixels.cjs` (new: pixel
  measurements and series segmentation), `skill/scripts/reference-video-core.cjs` (shot detection, budget,
  report fields and validation), `skill/scripts/cli-core.cjs` (two actions, new flags, help), `skill/references/reference-spec.md`,
  `skill/tools/visual-diagnostics/README.md`, `skill/references/package-resources.json`, tests.
- Report shape: optional segment fields `cadence` and `unresolvedChangesSec` on detected shots. In shot mode
  `sampling.maxFrames` records the budget in force. Reports written before this change validate unchanged.
- `--cut-threshold` keeps its scale (mean luma change over 100, as in the scene score) and its 0.18 default;
  the same value now yields fewer, steadier cuts because a hit must also stand out from its neighbours.
