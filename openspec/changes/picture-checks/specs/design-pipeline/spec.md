## ADDED Requirements

### Requirement: Renders are checked for what a phone shows

The film render gate SHALL measure the rendered video for a picture too dark throughout, a blue-to-violet ground over much of the film, a film without saturated colour, blank stretches inside the film, one-frame pops, repeated pictures, frozen stretches outside planned holds, a still open and action beats moved only by the camera. A blank stretch SHALL fail the render step; the other findings SHALL be warnings with a fix, and the measures SHALL be reported under `picture`.

#### Scenario: Blank stretch

- **WHEN** a render holds 0.6 s of black with nothing bright on it between two shots
- **THEN** the render step SHALL fail with `blank-stretch` naming the stretch

#### Scenario: Camera-only action

- **WHEN** an action beat whose transformation is not `camera-move` only pans across a still picture
- **THEN** the render step SHALL warn `camera-only-action` for that beat

#### Scenario: Planned hold

- **WHEN** the picture holds still only inside a title-hold or brand-hold beat
- **THEN** no `frozen-stretch` SHALL be reported

### Requirement: The render writes phone and thumbnail sheets

The render gate's contact sheet SHALL also be written at 390 px a frame (`phone-sheet.png`) and at 160 px a frame (`thumb-sheet.png`).

#### Scenario: Sheets written

- **WHEN** `verify film-render` runs with `--output`
- **THEN** `phone-sheet.png` and `thumb-sheet.png` SHALL exist beside `contact-sheet.png`

### Requirement: Still pictures are checked for darkness and the AI palette

The composition gate SHALL warn `picture-too-dark` and `ai-palette` on the `ui` and `poster` profiles and SHALL NOT run them on the `frame` profile. Both codes SHALL be allowable.

#### Scenario: Violet UI screenshot

- **WHEN** a UI screenshot sits on a blue-to-violet ground over more than 40% of its area
- **THEN** the composition gate SHALL warn `ai-palette`

### Requirement: A frame does not depend on the seek order

When `film check` captures the composition's layout it SHALL also capture three frames seeking forward from the start and again seeking backward from the end, and the composition step SHALL fail `seek-nondeterministic` when a frame differs in more than 0.2% of its pixels.

#### Scenario: Accumulating update

- **WHEN** an onUpdate callback keeps the widest value it has seen
- **THEN** the frames reached backward SHALL differ and the step SHALL fail `seek-nondeterministic`

### Requirement: The storyboard budgets designed sounds and the end card

The storyboard check SHALL warn `sound-risers-many` above `max(2, round(duration / 30))` riser cues, `sound-on-every-cut` when four or more planned cuts are over 70% sounded by impact, accent or riser cues, `sound-thin` for a scored film with fewer impact or accent cues than `max(3, round(duration / 4))`, and `end-card-long` when a film of 90 s or less ends on a hold longer than 4 s.

#### Scenario: Thin sound plan

- **WHEN** a 12 s scored film plans one accent cue
- **THEN** the storyboard SHALL warn `sound-thin`
