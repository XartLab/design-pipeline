## ADDED Requirements

### Requirement: Rive scenes are measured with the existing checks

The package SHALL ship `skill/tools/rive-scene/capture-rive.cjs`, which loads a `.riv` with the caller's `@rive-app/canvas-advanced`, steps its state machine on a fixed timestep and judges hit areas with the `audit.target-size` and `audit.control-gap` thresholds, a reversed transition with `interrupt-core`, and a transition's moving time with `scale-model`, adding no gate, receipt schema or CLI command.

#### Scenario: Hit areas too small at the shown size

- **WHEN** a scene's five pressable areas are mapped through contain fit to a canvas where each is 18px wide
- **THEN** the report SHALL list five `audit.target-size` findings using the audit's default minimum.

#### Scenario: A transition is reversed halfway

- **WHEN** a probe names an input, its forward and reverse values and a node
- **THEN** the node's frames from a full run and a run reversed halfway SHALL be judged by `interrupt-core.analyze`.

#### Scenario: The runtime is missing

- **WHEN** `@rive-app/canvas-advanced` cannot be resolved
- **THEN** the tool SHALL fail with `TOOL_MISSING` and say how to install it.

#### Scenario: A named node or input does not exist

- **WHEN** a probe names a node or input the scene lacks
- **THEN** the tool SHALL fail naming it.

### Requirement: The readable and unreadable runtime surface is recorded

`math-first-rules.md` SHALL state which Rive runtime values the tool reads and which the runtime does not expose, so that no check claims what Rive cannot measure.

#### Scenario: Node bounds

- **WHEN** a probe samples a node without a declared box
- **THEN** the node SHALL be sampled as a point, because the runtime exposes no node bounds.

### Requirement: A reversal that runs on is not interruptible

`interrupt-core.analyze` SHALL report `interrupt.ignored` when, after the reversal, progress keeps rising for two or more frames by more than 0.1 of the span or to 0.9, and SHALL report the return as a jump when it then covers 0.7 of the span within two frames, whatever the closing run's speed; DOM and Rive use the same judge.

#### Scenario: Ignored, then jumped back

- **WHEN** a switch reversed at 0.55 runs on to 1 and returns to 0 in one frame, and its closing run is also a one-frame jump
- **THEN** the result SHALL fail with `interrupt.ignored` and `interrupt.snapped-to-start`.

#### Scenario: A retarget that carries on briefly

- **WHEN** a retargeting transition gains less than 0.1 of the span after the reversal and then returns smoothly
- **THEN** the result SHALL pass.
