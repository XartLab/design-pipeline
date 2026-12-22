## ADDED Requirements

### Requirement: Rive scenes are measured with the existing checks

The package SHALL ship `skill/tools/rive-scene/capture-rive.cjs`, which loads a `.riv` with the caller's `@rive-app/canvas-advanced`, steps its state machine on a fixed timestep and judges hit areas with the `audit.target-size` and `audit.control-gap` thresholds, a reversed transition with `interrupt-core`, and a transition's moving time with `scale-model`, adding no gate, receipt schema or CLI command.

#### Scenario: Hit areas too small at the shown size

- **WHEN** a scene's five pressable areas are mapped through contain fit to a canvas where each is 18px wide
- **THEN** the report SHALL list five `audit.target-size` findings using the audit's default minimum.

#### Scenario: A transition is reversed halfway

- **WHEN** a probe names an input, its forward and reverse values and a node
- **THEN** the node's frames from a full run and a run reversed halfway SHALL be judged by `interrupt-core.analyze`.

#### Scenario: A node turns in place

- **WHEN** the node that travels furthest turns 180 degrees in place, so its box at the end equals its box at the start
- **THEN** its travel and its halfway point SHALL be measured with `interrupt-core`'s `geoStep`, and the run SHALL be reversed near the middle of the turn, not after two frames.

#### Scenario: The runtime is missing

- **WHEN** `@rive-app/canvas-advanced` cannot be resolved
- **THEN** the tool SHALL fail with `TOOL_MISSING` and say how to install it.

#### Scenario: A named node or input does not exist

- **WHEN** a probe names a node or input the scene lacks
- **THEN** the tool SHALL fail naming it.

#### Scenario: The frame rate or hit-test step is not positive

- **WHEN** a probe's `fps` or `targets.step` is zero, negative, not a number or null
- **THEN** the tool SHALL fail naming the field instead of falling back to its default.

### Requirement: The readable and unreadable runtime surface is recorded

`math-first-rules.md` SHALL state which Rive runtime values the tool reads and which the runtime does not expose, so that no check claims what Rive cannot measure.

#### Scenario: Node bounds

- **WHEN** a probe samples a node without a declared box
- **THEN** the node SHALL be sampled as a point, because the runtime exposes no node bounds.

### Requirement: A reversal that waits out the animation or jumps back is not interruptible

`interrupt-core.analyze` SHALL report `interrupt.ignored` when progress keeps rising after the reversal (by more than 0.1 of the span, or to 0.9) and then either holds at 0.98 or more for two frames or returns 0.7 of the span within two frames, which SHALL also be reported as a jump whatever the closing run's speed; DOM and Rive use the same judge.

#### Scenario: Ignored, then jumped back

- **WHEN** a switch reversed at 0.55 runs on to 1 and returns to 0 in one frame, and its closing run is also a one-frame jump
- **THEN** the result SHALL fail with `interrupt.ignored` and `interrupt.snapped-to-start`.

#### Scenario: A momentum carry passes

- **WHEN** an underdamped spring reversed at 0.5 carries on to about 0.72 over four frames, slows and returns smoothly to the start over ten frames
- **THEN** the result SHALL pass.
