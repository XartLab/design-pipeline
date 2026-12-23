# Visual diagnostics

For still graphics, layout, frontend screenshots and rendered frames. No dependencies beyond
the pipeline's Node runtime/PNG codec; video sampling uses the existing FFmpeg/FFprobe tools.
Run commands from the project root, with the installed skill's CLI path.

## Compare two images

```sh
designer-pipeline composition compare --source reference.png --image qa/screenshot.png --output qa/comparison-01
```

Both PNGs must be inside the project, have identical dimensions, and be at most 16 megapixels
each. Output must be a new directory. To capture a browser surface first:

```sh
designer-pipeline composition capture --composition index.html --width 1280 --height 800 --output qa/capture
```

Open `qa/comparison-01/index.html` and inspect the actual PNGs: `side-by-side.png` retains the
reference at left and candidate at right at original pixel scale; `difference.png` uses black
for unchanged, red through yellow for larger changes. `report.json` contains input/output hashes,
dimensions, changed-pixel fraction and maximum/mean channel differences. The comparison does
not resize, register, color-manage or score a design. Compare like viewports, crops, UI states,
fonts and times. An intended redesign can correctly differ in every pixel.

The difference uses premultiplied RGBA: hidden RGB does not count, changed transparency does.
Rasterization differences count even if imperceptible. Inspect hierarchy, focal point, optical
alignment, typography, crop and material purpose yourself; use the existing composition gate
for its applicable technical checks. Keep Component Conformance and Visual Acceptance separate.

## Inspect sampled motion

```sh
designer-pipeline reference analyze-video --path reference.mp4 --output qa/reference-01
```

Each timed window with at least two distinct source samples receives a map in `windows/`.
Open its HTML or the `motionMap.path` returned with the observation action. A map is the maximum
pixel change across adjacent samples inside that window, downsampled to fit 320×180. Its record
names frame IDs, pair count, dimensions, SHA-256 and limits. The existing reference validator
checks source frames and maps; edits invalidate the old binding. Old reports remain readable.

Look at the source frames beside the map. Camera movement, cuts, texture noise and an object's
motion all change pixels. A still pose may be intentional; a low map value is not a failure.
Fast events can disappear between samples. Resample an uncertain range using existing
`--start`, `--end`, `--fps` and `--max-frames` options into a new directory, then update the existing
reference binding. Write actual object/property observations yourself; maps do not supply them.

## Measure exact pixels and follow them over frames

```sh
designer-pipeline reference measure-pixels --path qa/frame.png --region 0,380,960,100 --ink 48 --gap 3
designer-pipeline reference track-video --path reference.mp4 --output qa/track-01 --frames 14240-14400 --track word=615,400,689,61 --track bar=0,431,600,1
```

`measure-pixels` reads one PNG or one video frame (`--frames <n>`) at its own resolution: exact
colours by frequency, saturated accents with their share, the ink bounding box, and runs with
gaps along columns and rows. `track-video` measures the same things on every decoded frame of a
range and writes the series, their holds and changes by source frame number, the picture cadence
and a contact sheet with numbered frames. See the video section of
[reference-spec.md](../../references/reference-spec.md) for flags and how to read the output.
Neither resamples, registers or scores anything.

## In code

`pixels.cjs` works on `{width, height, data}` with 3 bytes per pixel and has no I/O:
`parseRegion`, `inkRule`, `measureRegion`, `inkRuns`, `exactColors`, `accentColors` and
`seriesSegments(values, {tolerance, minHold})`, which splits a per-frame series into holds and
changes with blips and an ease fit.


`diagnostics.cjs` exports `sampleImage(image, {maxWidth, maxHeight})`, `motionMap(images)` and
`compareComposition(root, {source, image, output})`. An image is `{width, height, data}` with a
Node RGBA Buffer. Sampling uses integer box averages over white, preserves aspect and never
upscales. `motionMap` accepts 2–400 equal-sized images within 64 million total sampled pixels;
it returns `{image, pairCount, changedPixels, peakDifference, meanDifference}`. Video uses
already selected PTS frames; no second sampler, gate or acceptance receipt is introduced.
