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
