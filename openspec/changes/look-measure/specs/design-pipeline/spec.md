## ADDED Requirements

### Requirement: A picture's look is measured in CIELAB and compared with its reference

`look measure` SHALL report an image's, a video's or a screenshot's key, contrast, chroma, colourful share, warmth, hue spread and a five-colour Lab palette. `look compare` SHALL warn when the render's key differs by more than 8 L*, its contrast by more than 12, its chroma by more than 8, its warmth by more than 6 b*, or when a reference colour holding 10% or more of the frame has no render colour within 15 ΔE. The result SHALL NOT claim visual acceptance.

#### Scenario: Same clip

- **WHEN** a clip is compared with itself
- **THEN** the status SHALL be `close` with no finding

#### Scenario: Darker, greyer render

- **WHEN** the render is graded darker and less saturated than the reference
- **THEN** the result SHALL warn `look-key-off` and `look-chroma-off`
