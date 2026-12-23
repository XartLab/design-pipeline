## ADDED Requirements

### Requirement: Shot detection reads every decoded frame

`reference analyze-video --shots` SHALL detect cuts from the change between consecutive decoded frames. A change at or above `--cut-threshold` SHALL count only when it stands out from the changed frames around it; hits of one transition SHALL give one cut; a flash that returns to the same picture SHALL give none. A strong change that does not stand out SHALL be listed on its shot as an unresolved change. Window mode SHALL keep its detector.

#### Scenario: Hard cuts between holds

- **WHEN** the source is three solid-colour shots
- **THEN** the report SHALL have three `detected-shot` segments whose bounds fall within one source frame of the cuts.

#### Scenario: A flash is not a shot

- **WHEN** a single white frame interrupts an otherwise continuous shot
- **THEN** the report SHALL keep one segment across the flash
- **AND** no segment SHALL start at the flash or at the frame after it.

#### Scenario: Repeated frames do not hide or invent cuts

- **WHEN** a 60 fps stream carries a moving 24 fps picture with one hard cut
- **THEN** the report SHALL have exactly two segments, split at the cut.

#### Scenario: Busy motion without a clear cut

- **WHEN** a strong change sits among neighbouring changes of similar size
- **THEN** it SHALL NOT split the shot
- **AND** when it is a local peak its time SHALL appear in that segment's `unresolvedChangesSec` and one sampled frame SHALL sit on it while the budget allows.

#### Scenario: Invalid unresolved change in a report

- **WHEN** a report lists an unresolved change outside its segment
- **THEN** `reference check` SHALL reject the report with a contract error.

### Requirement: Shot analysis keeps a frame for every shot

In shot mode every detected shot SHALL keep at least its middle frame over the whole sampled interval while the 400-frame bound allows. Without `--max-frames` the budget SHALL follow the shot count; a smaller explicit budget SHALL be raised to the shot count and the report SHALL say so. Shots left without three frames SHALL be named in one limitation with the rerun. Past 400 shots the kept frames SHALL spread over the interval and the uncovered shots SHALL be named.

#### Scenario: Default budget

- **WHEN** shot mode runs without `--max-frames`
- **THEN** every segment SHALL list at least three frames while three per shot fit the 400-frame bound, including the last segment
- **AND** `sampling.maxFrames` SHALL record the budget in force, at least 160.

#### Scenario: Explicit budget below the shot count

- **WHEN** `--max-frames 2` is given and three shots are detected
- **THEN** every segment SHALL still list its middle frame
- **AND** the limitations SHALL state that the budget was raised from 2 to 3
- **AND** one limitation SHALL name the shots that kept fewer than three frames, with `sampling.budgetLimited` true.

#### Scenario: Budget order

- **WHEN** the budget covers all middle frames and part of the rest
- **THEN** first and last frames SHALL go to the longest shots first.

### Requirement: Detected shots report their picture cadence

Each detected shot SHALL carry `cadence`: its decoded frame count, the number of frames that show a new picture, the histogram of spacings between them, and `contentFps` when at least four spacings exist, otherwise null. The cadence SHALL describe pixel repetition only and SHALL NOT be read as the production frame rate of the artwork.

#### Scenario: 24 fps picture in a 60 fps stream

- **WHEN** a moving 24 fps picture is carried in a 60 fps stream
- **THEN** the shot's spacings SHALL be 2 and 3 frames and `contentFps` SHALL be within 1 of 24.

#### Scenario: Held picture

- **WHEN** a shot never changes
- **THEN** its `contentFps` SHALL be null and its changed-frame count SHALL be 0.

### Requirement: Regions of a video can be tracked frame by frame

`reference track-video` SHALL measure named pixel regions on every decoded frame of a range, each frame identified by its source frame index and verified against the decoded timestamps. It SHALL write the per-frame series, the holds and changes of each series with frame numbers, the cadence of the range, and a contact sheet labelled with source frame numbers. Its output SHALL be measurement only: no observation, receipt or acceptance.

#### Scenario: A fade and a growing bar

- **WHEN** a region fades from black to white over 30 frames starting at frame 20 while a bar on one row grows for 60 frames
- **THEN** the region's luma segments SHALL include a change whose start and end are within one frame of 20 and 50
- **AND** the row's ink-right segments SHALL include a change whose length is within one frame of 60.

#### Scenario: A flash inside a change

- **WHEN** a series steps up in a 2-3 frame stair and one three-frame step stands far above both neighbours
- **THEN** the stair SHALL be one change and that step SHALL be listed in its `blips` with its first frame, last frame and value.

#### Scenario: A flash that interrupts a hold

- **WHEN** a series holds 0 for eight frames, reads 255 for three frames and holds 0 again
- **THEN** the change between the two holds SHALL list those three frames in its `blips` with the value 255.

#### Scenario: An eased change

- **WHEN** a value follows an ease-out cubic of 87 frames and stops moving a pixel before that
- **THEN** the change SHALL carry a `fit` naming `out-cubic` with a length within 2 frames of 87.

#### Scenario: Single rows on subsampled video

- **WHEN** a 1-pixel-high region is tracked on a 4:2:0 limited-range source
- **THEN** the command SHALL succeed and a black frame SHALL read luma 0.

#### Scenario: Frame identity

- **WHEN** a range is tracked on a source whose first timestamp is not zero
- **THEN** each series entry SHALL carry the same source frame index and time that `analyze-video` reports for that frame.

#### Scenario: Range given in content frames

- **WHEN** the tracked range carries a 24 fps picture in a 60 fps stream
- **THEN** each change SHALL also give its length in content frames.

#### Scenario: Invalid track requests

- **WHEN** a region leaves the frame, a name repeats, no range or two ranges are given, the range exceeds 20,000 frames, or the output directory is not empty
- **THEN** the command SHALL exit 1 with a contract error and write nothing.

### Requirement: Stills and single frames are measured at pixel precision

`reference measure-pixels` SHALL measure a PNG or one frame of a video without resampling: the most frequent exact colours, saturated accents counted at full resolution with their share, the ink bounding box, and run lengths and gaps along rows and columns under a stated ink rule. It SHALL write no file and SHALL NOT change vendored tools.

#### Scenario: A one-pixel line keeps its colour

- **WHEN** a region holds a 1 px line of one colour on a flat background
- **THEN** the exact colours SHALL list that colour unblended and the row runs SHALL report a run of length 1.

#### Scenario: A small accent survives

- **WHEN** a saturated colour fills 0.1% of the image
- **THEN** the accents SHALL list it with its share.

#### Scenario: Bars and gaps

- **WHEN** a row holds three bars separated by gaps
- **THEN** the column runs SHALL give each bar's start, length and the gap before it in source pixels.

#### Scenario: Invalid measure requests

- **WHEN** the region leaves the image, a video is given without one frame, or a frame is given with a PNG
- **THEN** the command SHALL exit 1 with a contract error.
