## ADDED Requirements

### Requirement: Notch, press and keycap arithmetic

`skill/tools/room-model/room-model.cjs` SHALL export `checkNotch`, `pressScale` and `keycap`, dependency-free, returning a neutral value instead of throwing for input outside the domain.

#### Scenario: A check in a notched corner

- **WHEN** a card's corner is cut around a check with `polygon(round radius, …)` at the returned offset
- **THEN** both inner vertices SHALL keep the full radius, centred on the check, so the cut stays `gap` from the check and runs from edge to edge as one smooth curve.

#### Scenario: A pressed control

- **WHEN** a control of any size is pressed with the returned scales
- **THEN** each axis SHALL come in by the inset, 1px unless given.

#### Scenario: A keycap from one colour

- **WHEN** a key is drawn from one OKLCH face colour
- **THEN** the lip and the dish SHALL follow the source's steps, keep the face's chroma and hue and change continuously with its lightness, and the text SHALL be the one of white and black with the higher WCAG 2 contrast against the face.
