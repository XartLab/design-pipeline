# One-element film edits: find the element, change only it, and check that nothing else moved

## Why

After a film is drafted the owner's requests are usually about one thing: a bigger headline, a logo
that arrives earlier, another price. Nothing in the pipeline says how to find that element, what may
change with it, or how to show that the rest of the film stayed as it was. An agent asked to "move
the logo" retimes the neighbours to make room, lengthens the film, or edits the wrong one of two
similar titles, and the next `film check` passes because every gate judges the new film on its own.

Tunables cover values the owner may change by design (`tunables set`), but most one-off requests
touch an element no tunable names.

OpenDesign's motion replication guide (nexu-io/open-design, Apache-2.0,
`skills/motion-design/references/replicate.md` at `5a0c47777975ddb91d09c1c16b423a3ef74bf572`, section
"Author editable source") answers the authoring half: every element a person may point at carries a
stable handle (`data-od-id`), copy and colours live in one configuration, event times come from one
list of scenes and cues, and each scene keeps ambient motion written as a function of time. Ideas
only; the text below is written here, and the pipeline's handle is the element `id` or
`data-film-id` its timeline probe already reports.

## What Changes

- `tunables.md#change-one-element`: find the element (the named handle, a matching tunable, the
  quoted visible text, then what the owner points at in a frame or an `evidence refs` number; the
  most prominent of two candidates, said aloud), change a tunable through `tunables set`, otherwise
  change only that element and what is bound to it, keep the neighbours' timing and the film's
  length, render to the same output, and report what changed. Authoring rules so the change is a
  one-place edit: handles on pointable elements, copy and colours in tunables or one configuration,
  event times from scenes and cues, ambient motion as a function of time.
- `film check --edit-scope <handle>[,<handle>]` extends the timeline gate. It compares the timeline
  captured after the edit with the one from before it and adds timeline findings:
  `edit-scope-spill` (error) for a target outside the handles whose tweens changed,
  `edit-scope-duration` (error) when the film's length changed, `edit-scope-unmeasured` (warn) for a
  handle no timeline target carries (copy, colour and canvas edits), `edit-scope-no-baseline`
  (error) when no timeline from before the edit exists. Each carries a fix. The timeline step
  reports `editScope` with the handles, the changed in-scope targets, the spilled targets and both
  lengths.
- Baseline: the first `--edit-scope` check keeps the previous check's `timeline.json` as
  `evidence/edit-baseline.json`; later checks whose handles overlap the kept ones compare with it,
  so a fixed spill is measured against the film as it was. A check without `--edit-scope` ends the
  edit and removes the file. The comparison runs only against a fresh capture.
- Handles match a timeline target written as the bare name, `#id` or `[data-film-id=…]`.
- The film scaffold's composition comment names the element id as the handle a later edit uses.
- No new gate, receipt, schema or command: findings join the timeline step of `film check`, and the
  option is registered in `KNOWN_OPTIONS`.

## Capabilities

- `design-pipeline`: ADDED `A one-element film edit is checked for scope`.

## Reuse

- The timeline gate, `timeline.json` and the probe's target naming (`film-choreography/timeline-probe.js`).
- Tunables (`tunables set`, `data-tn-text`) for values meant to change.
- `evidence refs` for pointing at an element by number.

## Impact

- `skill/scripts/film-timeline-core.cjs` (`compareEditScope`), `skill/scripts/film-project-core.cjs`
  (baseline, timeline step), `skill/scripts/film-hints.cjs`, `skill/scripts/cli-core.cjs`
  (`--edit-scope`, help).
- `skill/references/tunables.md`, `skill/references/workflow-film.md`, `skill/SKILL.md`.
- `tests/film-edit-scope.test.cjs`; `THIRD_PARTY_NOTICES.md` concept credit; CHANGELOG.
