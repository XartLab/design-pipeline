## ADDED Requirements

### Requirement: Film replication records how faithful it is

In film replicate mode, `reference.md` SHALL record the request's fidelity as `faithful` or `adapted` before planning, and the agent SHALL ask once when the request does not settle it. Conflicts SHALL resolve in this order: the measured reference, then what the user said about it, then the agent's own taste. The review SHALL list each intended departure from the reference with its reason.

#### Scenario: Rebuild as it is

- **WHEN** the user asks to replicate a film ("复刻这个", "make the same film")
- **THEN** `reference.md` SHALL record `faithful`, and beats, timing, copy, composition, palette and motion SHALL follow the reference

#### Scenario: Same form for another brand

- **WHEN** the user asks for a film like the reference for their own brand or names what to change
- **THEN** `reference.md` SHALL record `adapted`

#### Scenario: Request does not say

- **WHEN** the request could mean either
- **THEN** the agent SHALL ask one question before planning, and SHALL NOT choose silently

#### Scenario: Own look against the reference

- **WHEN** the agent's default look or a style it prefers contradicts the measured reference
- **THEN** the film SHALL follow the reference, unless the user asked for the change, and any departure SHALL appear in the review with its reason

#### Scenario: Faithful film with a bound analysis

- **WHEN** a `faithful` film's storyboard has `referenceAnalysis`
- **THEN** the storyboard SHALL set `parityStrict: true`

### Requirement: Adapted replication changes only the named content

An `adapted` film SHALL keep the reference's beat structure, rhythm, motion grammar, composition and palette mood, and SHALL NOT carry the reference's words, phrasing, logo, footage, people or places unless the user asks to keep them. A scene that only holds for the reference's brand SHALL be rewritten in the same form for the user's brand or cut, with its time given to a neighbouring scene.

#### Scenario: Reference slogan and logo

- **WHEN** the reference ends on its own slogan and logo
- **THEN** the adapted film SHALL end on the user's copy and mark in the same composition and timing

#### Scenario: Brand-bound scene

- **WHEN** a reference scene explains what the reference brand's name means
- **THEN** the adapted film SHALL rewrite that scene for the user's brand in the same form, or cut it and give its time to a neighbour, and SHALL say which

### Requirement: A reused reference soundtrack is retimed within limits

The reference soundtrack SHALL be reused only when the user states it may be, recorded in `sound.assets` with `source: "reference"`, the licence the user gave and `commercialUse: false` unless the user says otherwise. A film of different length SHALL cut the track at scene boundaries moved to quiet points and retime each piece within 0.8–1.25x for music or 0.95–1.05x with a heard voice; a piece needing more SHALL be trimmed or padded, not stretched.

#### Scenario: Retimed pieces

- **WHEN** a reused soundtrack is cut to the remake's scenes
- **THEN** each piece SHALL change tempo within its limit, pieces SHALL join with 20–50 ms crossfades, and the track SHALL fade in over 0.15 s and out over the last second

#### Scenario: A scene beyond the limit

- **WHEN** a scene would need more tempo change than its limit
- **THEN** its piece SHALL keep its tempo and be trimmed, or padded with its own faded tail, and the review SHALL name the scenes the sound no longer lines up with

#### Scenario: Rights not stated

- **WHEN** the user has not said the reference soundtrack may be reused
- **THEN** the film SHALL NOT use it and SHALL follow the ordinary sound route

#### Scenario: Kept voice, new words

- **WHEN** the kept soundtrack has a voice and the film's copy changed
- **THEN** the review SHALL say that the voice still says the original words
