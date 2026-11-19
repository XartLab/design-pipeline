# Film blind viewer: a report from someone who did not build the film, before the owner is asked

## Why

The agent that built a film reviews its own draft frame by frame, but it knows what every frame
was meant to show and sees the intent instead of the picture. The review guide asked for a reader
who did not build the film to say what it shows in one sentence, with no record and nothing that
held the draft when that sentence missed the point. cinecode (sarpstar/cinecode, MIT) hands the
draft to an independent reviewer that sees only the cut, its frame sheets and the audio numbers,
never the plan, and holds the final until that report exists and its red items are fixed. The owner
asked to take what fits from cinecode (2026-11-19).

## What Changes

- `skill/references/film-viewer.md`: who the viewer is (a fresh agent or a person, new each round),
  what it gets (the draft, `contact-sheet.png`, `phone-sheet.png`, `thumb-sheet.png`, the audio
  lines, the size and place it plays, the draft's sha256) and never gets (storyboard, brief,
  reference, qa, logline, conversation), its steps (a sentence from the thumbnails, a sentence after
  a muted watch, a watch with sound, the three biggest problems as `time · what a viewer sees ·
  smallest fix`, at most 15 tool calls) and the report format `evidence/critique-<n>.md`.
- `skill/scripts/workflows/film.cjs`: the review step reads the newest report whose `Draft:` line
  matches the current draft bytes. Without one, `first` asks for it and names the next file and the
  hash. With red items, a missing verdict or `UNVERIFIABLE`, `first` names them to fix, re-render
  and re-check before the owner is asked. An approving report is added to `show` and returned as
  `viewer`. Each case ends with the show-first line: the owner sees the draft with the report and
  each open warning in one plain line.
- `workflow-film.md#review` points at the guide in place of the unrecorded one-sentence reader.

## Capabilities

- `design-pipeline`: ADDED `Film review asks for a blind viewer's report on the current draft`.

## Reuse

- The existing review step and the owner's `decide --stage review` verdict; no new gate, receipt
  or stage. The report is advice: the owner's verdict alone accepts the film, with or without it.

## Impact

- New: `skill/references/film-viewer.md`.
- Changed: `skill/scripts/workflows/film.cjs`, `skill/references/workflow-film.md`, `SKILL.md`,
  `package-resources.json`, `tests/workflow-next.test.cjs`, `THIRD_PARTY_NOTICES.md`,
  `CHANGELOG.md`.
