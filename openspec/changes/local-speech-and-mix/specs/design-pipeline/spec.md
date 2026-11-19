## ADDED Requirements

### Requirement: Narration is spoken by a local engine

`audio speak` SHALL synthesize speech with an engine on the local machine (`system`, `piper` or `sherpa`) and SHALL NOT call a network service. A script SHALL be spoken one take per line, joined with a fixed pause of at least 0.15 s, and the result SHALL list each line's span. The output SHALL be mastered to the voice stem target (-20 LUFS, at most -1 dBTP).

#### Scenario: Script spoken

- **WHEN** `audio speak --script lines.txt --output vo.wav` runs with two non-empty lines
- **THEN** the engine SHALL be called once per line and the result SHALL list two spans separated by the gap

#### Scenario: Engine missing

- **WHEN** the engine's executable is not found
- **THEN** the command SHALL fail with `TOOL_MISSING` and the engine's install command

#### Scenario: Existing output

- **WHEN** the output exists and `--replace` is absent
- **THEN** the command SHALL fail with `OUTPUT_EXISTS` and leave the file unchanged

### Requirement: Spoken narration records its licence

The result of `audio speak` SHALL carry a `sound.assets` entry for the take. Its `commercialUse` SHALL be true only when `--commercial-use` is passed, and without `--license` the result SHALL warn `speech-license-unrecorded`.

#### Scenario: No licence given

- **WHEN** `audio speak` runs without `--license`
- **THEN** the asset SHALL have `commercialUse: false` and the findings SHALL include `speech-license-unrecorded`

### Requirement: A voice is treated through a medium and a space

`audio treat` SHALL apply a clean step, one named medium and one named space (or a supplied impulse response), pad the voice so the space's tail rings out, and master the result to the voice stem target. An unknown medium or space SHALL be refused.

#### Scenario: Hall tail

- **WHEN** a voice is treated with `--space hall`
- **THEN** the output SHALL be at least 0.9 s longer than the same voice treated `dry`

### Requirement: Stems are mixed from a plan

`audio mix --plan` SHALL bring each layer to -20 LUFS plus its bus offset (dialogue 0, foley -1, sfx -2, ambience -3, music -4 dB) and its gain, duck music and ambience under dialogue, limit the sum to -2 dBFS and cut it to the plan's length. Layers shorter than 0.4 s SHALL keep their own level. Layer paths SHALL stay inside `--root`.

#### Scenario: Voice buried

- **WHEN** the ducked bed sits less than 8 dB under the dialogue across the dialogue's span
- **THEN** the result SHALL warn `mix-voice-buried`

#### Scenario: Layer just off a cut

- **WHEN** a non-dialogue layer starts within 0.3 s of a cut but more than one frame from it
- **THEN** the result SHALL warn `mix-layer-near-cut` naming the cut
