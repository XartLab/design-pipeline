# Blind viewer

The agent that built a film knows what each frame was meant to show, so it sees the intent instead
of the frame. Before the owner is asked, a viewer who did not build the film watches the checked
draft with nothing but what an audience would have, and writes a short report. `next` reads that
report at the review step.

## Who

A fresh agent (a subagent started with no part of the build conversation), or a person who did not
work on the film. Each round gets a new viewer: one who saw the previous draft compares instead of
watching.

## What it gets, and what it never gets

Give the viewer only:

- the draft video (`out.mp4`, or the newest file under `renders/`);
- `evidence/contact-sheet.png`, `evidence/phone-sheet.png` (390 px wide) and
  `evidence/thumb-sheet.png` (160 px wide), written by `film check`;
- the audio lines of the film check result (loudness, true peak and any sound findings);
- the size and place the film plays (for example 1080x1920 in a phone feed);
- the `Draft: sha256:` line that `next` prints for the current draft.

Never give it `storyboard.json`, the brief, `reference.md`, `qa.md`, the logline or the
conversation. A viewer who knows the point finds it.

## What it does

1. From `thumb-sheet.png` alone, before playing anything, write one sentence on what the film is
   about.
2. Watch the draft once, muted, at its real size, and write one sentence on what it shows.
3. Watch it once with sound at full speed, then step through the contact and phone sheets.
4. Write the three biggest problems, each as `time · what a viewer sees · smallest fix`, and sort
   every problem into red items or polish.
5. Stop at 15 tool calls. A viewer that cannot play or read the draft says `UNVERIFIABLE` and names
   what it lacked.

A red item is a problem a first-time viewer notices that breaks the film's point or its craft:
text that cannot be read in time, a wrong value, a blank or frozen stretch, a cut that hides the
action, sound that buries the voice, a peak nobody can find. Matters of taste go under polish.

## The report

`evidence/critique-<n>.md`, numbered upward; an earlier report is never overwritten.

```markdown
# Critique 1

Draft: sha256:<the 64 hex digits next printed>

## One sentence

Thumbnails: <what the film is about, from thumb-sheet.png alone>
Muted: <what it shows, after one muted watch>

## Three biggest problems

1. 0:04 · <what a viewer sees> · <smallest fix>
2. 0:11 · ... · ...
3. 0:19 · ... · ...

Verdict: APPROVE | FIX | UNVERIFIABLE

Red items:
- 0:04 · <a problem that is fixed before the owner sees the draft>

Polish:
- <worth doing; it does not hold the draft>

Evidence:
- <the frame, sheet cell, time or number each problem was read from>
```

Write `- none` under `Red items:` when there are none.

## How `next` reads it

- Only a report whose `Draft:` line matches the sha256 of the current draft counts; a re-render
  asks for a new report.
- `Verdict:` stands on its own line with one of the three words.
- Red items are the bullets after `Red items:` up to the first line that is not a bullet; `- none`
  is an empty list.
- With `Verdict: APPROVE` and no red items, the review step shows the report beside the draft.
  Otherwise the step names the red items (or the missing verdict), and they are fixed, the draft
  re-rendered and `film check` rerun before the owner is asked.

## After the report

- Compare the two sentences with the brief's point. If they miss it, the problem is the action or
  the order of the beats, not the polish.
- If one red item survives three rounds, stop, record it in `qa.md`, and name it to the owner.
- Show first: the owner sees the draft, the contact sheet, the viewer's report and each open film
  check warning in one plain line. Polish waits for the owner's word.

The viewer's `APPROVE` is advice to the owner. Only the owner's
`decide --stage review --verdict accept` accepts a film.

The blind viewer and its report follow cinecode's reviewer and its silent one-sentence test
(sarpstar/cinecode, MIT), written here in this repository's words.
