## ADDED Requirements

### Requirement: Footage is transcribed locally and cut from its words

`footage transcribe` SHALL run a recognizer on the local machine and SHALL NOT upload the take. `footage cut` SHALL trim pauses over 0.55 s to a breath, keep a head and a tail, and flag stutters, retakes, false starts and fillers; a flag SHALL be cut only when `--apply` names it, and an unknown flag id SHALL be refused.

#### Scenario: Retake flagged, not cut

- **WHEN** a take says "We bake the" and then "We bake the bread" within 15 s and no flag is applied
- **THEN** `flags.md` SHALL list the earlier words as a retake and `cut-list.json` SHALL keep them

#### Scenario: Retake approved

- **WHEN** the same cut runs with `--apply F1`
- **THEN** the earlier words SHALL be removed and `words-retimed.json` SHALL time the kept words in the edit

### Requirement: Captions and lyrics are timed from the words

`footage captions` SHALL write SRT or WebVTT cues that break at a sentence end, a pause of 0.6 s, 3.5 s on screen or the line length, or one cue per word. With `--lyrics` each lyric line SHALL be timed from its in-order match after the previous line, and a line without a match SHALL be listed as unmatched.

#### Scenario: Unheard lyric line

- **WHEN** a lyric line has no sung word in the transcript
- **THEN** it SHALL have no cue and SHALL appear in `unmatchedLines`
