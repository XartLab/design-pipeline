# Picture checks: what a phone shows, on film renders and on web and poster stills

## Why

The render gate measured cuts, per-beat motion, sync and beat-midpoint composition, but not the
defects a viewer notices first on a phone: a film that is mud from start to end, the blue-to-violet
ground generated design reaches for, a film with no colour, a blank stretch that reads as a broken
file, a one-frame pop, the same picture again later, a stretch where nothing moves, an open that
does not move, an action beat where only the camera moves. Frames that depend on the order the
renderer seeks them in were only found when the render flickered. The owner asked for the render
checks (成片体检) to apply to front-end design as well, locally (2026-11-19).

cinecode (sarpstar/cinecode, MIT) runs these checks on every render (`qc.py`, `scene_check.py`,
`make.py`) with measured thresholds; this change restates them on the pipeline's existing gates.

## What Changes

- New shared module `skill/scripts/picture-qc-core.cjs`: video checks (`picture-too-dark`,
  `ai-palette`, `colourless`, `blank-stretch`, `one-frame-pop`, `picture-repeats`,
  `frozen-stretch`, `slow-open`, `camera-only-action`) and still checks (`picture-too-dark`,
  `ai-palette`), each with a fix. `blank-stretch` is an error; the rest warn.
- The film render gate (`evaluateFilmRender`, so `verify film-render` and `film check`) runs the
  video checks and reports their measures under `picture`; the contact sheet also writes
  `phone-sheet.png` (390 px a frame) and `thumb-sheet.png` (160 px).
- The composition gate runs the still checks on the `ui` and `poster` profiles (web screenshots,
  posters); `frame` leaves them to the film-level checks. Both codes are allowable warnings.
- `film check`'s layout capture shoots three times seeking forward and again backward from the end;
  a frame that differs fails `seek-nondeterministic` in the composition step.
- Storyboard warnings: `sound-risers-many`, `sound-on-every-cut`, `sound-thin`, `end-card-long`.
- Guide `skill/references/picture-checks.md`.

## Capabilities

- `design-pipeline`: ADDED `Renders are checked for what a phone shows`, `The render writes phone
  and thumbnail sheets`, `Still pictures are checked for darkness and the AI palette`, `A frame does
  not depend on the seek order`, `The storyboard budgets designed sounds and the end card`.

## Reuse

- `evaluateFilmRender`, its motion profile, contact sheet and `withFix` findings; the composition
  gate's grid, profiles and `--allow`; `film check`'s layout capture and composition step; the
  storyboard's rhythm warnings. No new gate, receipt or schema.

## Impact

- New: `skill/scripts/picture-qc-core.cjs`, `skill/references/picture-checks.md`,
  `tests/picture-qc.test.cjs`.
- Changed: `film-core.cjs`, `film-hints.cjs`, `film-project-core.cjs`, `film-capture-core.cjs`,
  `references/film-choreography/layout-probe.js`, `composition-core.cjs`, `workflow-film.md`,
  `composition-gate.md`, `SKILL.md`, `package-resources.json`, `tests/film-layout.test.cjs`,
  `tests/film-methods.test.cjs` (the isolated copy of film-core needs its two new modules),
  `tests/product-source-admission.test.cjs` (the shipped example storyboard now warns `sound-thin`),
  `scripts/test-manifest.json`, `THIRD_PARTY_NOTICES.md`, `CHANGELOG.md`.
- A render takes a few more ffmpeg decodes of small frames; `options.picture: false` skips them.
