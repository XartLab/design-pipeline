# Tasks

## 1. Change records

- [x] 1.1 proposal.md, design.md and the `design-pipeline` spec delta.
- [x] 1.2 `npm exec -- openspec validate reference-frame-accurate-video --strict` and `npm run specs:check`.

## 2. Behaviour

- [x] 2.1 `skill/tools/visual-diagnostics/pixels.cjs`: regions, ink rules, region measurement, exact colours, accents, runs, series segments.
- [x] 2.2 `skill/scripts/reference-frames-core.cjs`: decoded timeline (moved), frame-exact chunked decoding with timestamp check, frame changes, cut detection, cadence.
- [x] 2.3 `reference-video-core.cjs`: shot mode uses the new detection; budget follows the shot count; grouped limitation; `cadence` and `unresolvedChangesSec` written and validated.
- [x] 2.4 `reference track-video`: series, segments, cadence, `track.json`, `track.csv`, numbered `sheet.png`.
- [x] 2.5 `reference measure-pixels`: PNG or one video frame.
- [x] 2.6 `cli-core.cjs`: both actions, `--track`, `--frames`, `--region`, `--ink`, `--dark-ink`, `--ink-color`, `--ink-tolerance`, `--min-hold`, `--gap` registered and in help.

## 3. Docs and tests

- [x] 3.1 `skill/references/reference-spec.md` video section: new shot behaviour, source-frame-rate rule, `track-video`, `measure-pixels`; `skill/tools/visual-diagnostics/README.md`; `package-resources.json`; CHANGELOG.
- [x] 3.2 `tests/reference-frames.test.cjs` registered in `scripts/test-manifest.json`: pixel measures, series segments, cut detection on synthetic change series, flash, pulled-down cadence, track on a synthesized fade and bar, non-zero time origin, rejections.
- [x] 3.3 `tests/reference-video.test.cjs` updated for the budget and limitation wording.
- [x] 3.4 Focused run: `node --test` on `reference-frames`, `reference-video`, `reference-analysis-entry`, `art-motion-tools`, `returned-command-audit`, `workflow-next`, `workflow-replicate`, `plain-language`, `film-score`, `composition-structure`, `source-governance`, `install-doctor`, `coderabbit-findings`, `coderabbit-round-two`, `game-ui-lens-and-code-video` and `job-route`: 339 tests, 336 pass. The 3 failures are `install-doctor` reporting `vendor/mengto-skills/upstream/**` incomplete, which `main` has without this change (PR #433 restores the files).
- [x] 3.5 `npm test` on the maintainer machine: repository tests 2,602, 2,568 pass, 23 fail, none in a file this change touches. 17 fail because the MengTo snapshot on `main` is incomplete (PR #433), five are that machine's known failures (`measured-spec-drift` two, `atomic-age-kit`, `template-style-pack`, `template-distill`), one is `browser-locate` finding a system browser already running. QA stops on those, so `npm run test:browser` was run on its own: both self-tests pass.
- [x] 3.6 Run on the 252 s PV: 71 shots, 260 frames, last frame at 251.77 s, at least three frames per shot. End title card from `track-video` against the hand measurement: cut to black at frame 14255 (same); band on frames 14270 to 14272, 15 frames after the cut (hand: same frames, "about 18"); word 45 frames to its plateau, linear fit 46 (hand: 45, linear); bar edge stops after 80 frames, best fit out-quart 120.5 frames, out-cubic 95.5 (hand: out-cubic 87). The bar is outside the 2-frame target: the hand curve matches the first 17 frames and is up to 11 px off mid-way (470 px measured at frame 14320, 481 predicted).
