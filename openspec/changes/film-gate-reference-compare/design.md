## Context

`reference analyze-video --shots` writes per-shot frames, motion and sound events (reference-shot-segments,
#196). `verify film-render` checks the rendered MP4 against its storyboard. The storyboard `reference`
field is a free-text description and is not machine-checked.

## Decisions

1. Add `referenceAnalysis: {path, sha256}` to the storyboard. The path is project-relative and must point
   at the analysis JSON; the sha256 binds it, so a changed analysis invalidates the comparison.
2. Compare in `verify film-render`, using the same output directory. The comparison writes its own
   section of the evidence report, separate from the existing structural checks.
3. Tolerances are explicit constants in the spec: cut pairing within 1 frame at the render fps; sound-event
   window ±2 frames; per-shot motion reported when the ratio differs by more than 2x. Changing a tolerance
   is an OpenSpec change.
4. Output is structural: `alignment`, `motion`, `sync` findings. The report states "structural difference
   from reference; not a creative or visual acceptance" in every run.

5. Frame pairs use the reference source named in the analysis report and recheck its sha256. Both videos are
   decoded with FFmpeg at the same presentation times and scaled to the render's size; when the aspect
   ratios differ, frame pairs are `unmeasured` with the two sizes, and the other checks still run.
6. Default times: every 0.5 s across the render, plus every render frame from 2 frames before to 2 frames
   after each paired cut. `--start/--end/--fps` replace the grid for one range. A run is capped at 1200
   pairs (a 100 s film with 90 cuts needs about 650 by default); over the cap the report names the skipped range and the narrower command that covers it.
7. Each pair writes `pairs/t<seconds>.png` (reference left, render right) and a difference image via
   `compareComposition`; `pairs/index.html` shows all pairs in time order with the five largest mean
   differences first. Scores are evidence for ranking only: a correct beat two frames late scores high and
   a shifted shape can score low, so no score threshold exists and frame pairs never change the exit code.

8. One binding for the reference. The cut sheet (change `reference-cut-sheet`) already named the same
   `--shots` report as a plain `referenceCuts` path. `referenceAnalysis: {path, sha256}` replaces it:
   parity and the render comparison read it through one loader (`loadReferenceAnalysis` in
   `film-reference-core.cjs`), a hash mismatch is reported by both and the file is not read, and
   `film cut-sheet --from-reference` writes the new field. No alias is kept. `parityStrict` now needs
   `referenceAnalysis` instead of `cuts`, and also sets the severity of the render comparison.
9. Severity follows parity: alignment, motion and sync findings are warnings unless `parityStrict` is
   true, so a homage can depart from its reference on purpose and the departure stays visible. A hash
   mismatch or an unreadable analysis is always an error.
10. Render time 0 is the analysis `sampling.startSec`; reference cuts are the starts of the detected
    shots after the first. Render cuts for alignment come from the same detector the analysis used, with
    its recorded `sampling.cutThreshold` and `sampling.minShotSec` (defaults 0.18 and 0.25 s): on the
    99.8 s, 90-shot PV of #192 the render gate's own cuts (threshold 0.3 plus planned-cut checks) left 17
    reference and 21 render cuts unpaired when the render was the reference itself; the shared detector
    pairs all 89 at offset 0.
13. A visual change at a sound event is a cut, or a native-rate frame step that changes at least 0.5% of
    a 160x90 grey frame and at least twice the typical step within 4 frames around it, within 2 frames
    (plus half a frame of timestamp slack). The render is judged only on events where the reference
    video itself shows such a change: on the same PV, 90 of 149 sound events (held voice, music under a
    still shot) have none in the reference, and judging them would flag a perfect copy. Those events are
    listed as `referenceStillSec`. Without the reference video every event is judged and the report says
    so in `sync.basis`. Grey frames for this are decoded in one pass (100 s at 24 fps is 35 MB); longer
    films are read in windows, 40 per pass, because ffmpeg rejects a select expression with hundreds of
    terms.
11. Frame pairs reuse `motionMap` (the difference core of `compareComposition`) on frames decoded straight
    to RGBA, one ffmpeg seek per time and video; writing a `compareComposition` directory per pair would
    add a report and a viewer to each of up to 1200 pairs. Pairs keep the render's aspect at most 640 px
    wide a side, so a 650-pair run stays reviewable; the mean difference is measured at that size. Each
    run replaces `<output>/pairs/`.
12. `film check` runs the cut, motion and sync comparison but not frame pairs (hundreds of decodes on
    every check); it says frame pairs come from `verify film-render --output`. The reference source is
    resolved from the project, then from `--root`.

## Risks

- Motion and sound-event matching depends on analysis quality. A reference analysis that is `pending`
  or lacks sound events makes that part `unmeasured`, not passed.
- Generated or photographic references carry blur and noise that a vector rebuild does not, so scores stay
  above zero on correct frames; the report says to open the pairs, not to minimise the number.
- Frame-accurate cut pairing fails on frame-rate mismatch; the comparison resamples both to the render fps
  and records the conversion.
