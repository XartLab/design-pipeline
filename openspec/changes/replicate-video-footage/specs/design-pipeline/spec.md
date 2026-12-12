## ADDED Requirements

### Requirement: Reference evidence records the measured footage of a video source

`reference-evidence.json` SHALL accept an optional `footage` block only with a video source and a bound `videoAnalysis`: `sourceFps`, time-ordered `ranges` of `{startSec, endSec, reason}` with a one-line reason each, and an optional one-line `wholeSourceReason`. `reference check` SHALL report `footage-invalid` with its fix when the block disagrees with the adopted video analysis report.

#### Scenario: The frame rate is the one ffprobe reads

- **WHEN** `footage.sourceFps` differs by more than 0.01 from the `nominalFps` of the adopted report
- **THEN** `reference check` SHALL be blocked with `footage-invalid`, naming the rate ffprobe reads and the report that holds it.

#### Scenario: The whole video needs a reason

- **WHEN** the ranges together cover at least 90% of the source duration and `wholeSourceReason` is absent
- **THEN** `reference check` SHALL be blocked with `footage-invalid`
- **AND** the message SHALL say to list only the designed shots or to state in `wholeSourceReason` why the whole video is designed footage.

#### Scenario: A stated reason admits the whole video

- **WHEN** the ranges cover the whole source and `wholeSourceReason` is one non-empty line
- **THEN** the footage SHALL NOT block `reference check`.

#### Scenario: A range outside the source is refused

- **WHEN** a range ends more than one frame after the source ends
- **THEN** `reference check` SHALL be blocked with `footage-invalid` naming that range and the source duration.

#### Scenario: A malformed block is a contract error

- **WHEN** `footage` has no range, a range without a reason, a reason of several lines or a placeholder, or ranges out of time order or overlapping
- **THEN** validation SHALL fail naming the field.

#### Scenario: Footage belongs to a video

- **WHEN** `footage` is recorded with an image or live-page source, or without `videoAnalysis`
- **THEN** validation SHALL fail.

#### Scenario: Evidence without footage is unchanged

- **WHEN** reference evidence carries no `footage` block
- **THEN** `reference check` SHALL return what it returned before this change.

### Requirement: Replicate requires the measured footage of a video reference

For ui and web, when the reference evidence of a `--mode replicate` project has a video source, the `extract` step SHALL stay a `run` until `footage` is recorded and passes `reference check`. Its instruction SHALL tell the agent to record the footage before measuring and to extract only those ranges at `sourceFps`. The owner's ask SHALL carry `footage`.

#### Scenario: A video with its designed shots passes

- **WHEN** the evidence has a video source and `footage` lists part of the video with a reason per range at the rate ffprobe reads, and every other check passes
- **THEN** `next` SHALL return the `extract` ask with `footage` in it.

#### Scenario: A video without footage is refused

- **WHEN** the evidence has a video source and no `footage`
- **THEN** `next` SHALL return the `extract` stage as a `run` with a `reference-footage-missing` finding
- **AND** its fix SHALL say to list the designed shots with a reason each and the source frame rate, or to state why the whole video is designed footage.

#### Scenario: The whole video without a reason is refused

- **WHEN** `footage` covers the whole video and states no `wholeSourceReason`
- **THEN** `next` SHALL return the `extract` stage as a `run` with a `reference-footage-invalid` finding carrying the fix.

#### Scenario: Choosing other footage asks the owner again

- **WHEN** `footage` changes after the owner confirmed the extraction
- **THEN** `next` SHALL return the `extract` ask again naming `reference-evidence.json`.

#### Scenario: Image and live-page references are unaffected

- **WHEN** the evidence has an image or live-page source
- **THEN** `next` SHALL report no footage finding
- **AND** the instruction and the ask SHALL NOT mention footage.
