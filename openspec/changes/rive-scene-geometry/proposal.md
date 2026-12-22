# Proposal: read geometry, timing and state out of a Rive scene

## Why

The interaction checks read the DOM and computed style. KatanaUI is moving components into its own
render pipeline with vector animation, leaning to Rive. Once a component is drawn into a canvas the
DOM checks see nothing and only pixel diffs remain. The pure functions (`scale-model`,
`room-model`, `rule-model`, `interrupt-core`) do not care where numbers come from; what is missing
is a layer that pulls the numbers out of a Rive scene. Refs #533.

## What changes

- `skill/tools/rive-scene/capture-rive.cjs`: a runnable tool. It loads a `.riv` with the low-level
  web runtime `@rive-app/canvas-advanced` (2.60.0, the newest release) in Node, from the caller's
  project, and steps the state machine on a fixed timestep. No browser: geometry, state and timing
  come from the runtime's WebAssembly, not from pixels.
- `skill/tools/rive-scene/rive-core.cjs`: the pure part (layout mapping, hit regions, edge
  distance, node samples, settle time) and the judges, which are the existing ones:
  - hit areas against `audit.target-size` / `audit.control-gap` with `AUDIT_DEFAULTS`
    (`minTargetPx`, `minControlGapPx`) read from `interaction-audit.cjs`;
  - a state transition reversed halfway, judged by `interrupt-core` `analyze`;
  - the transition's moving time against a duration scale through `scale-model`
    `durationScale` / `onScale`, reported with the `audit.scale-adherence` code.
- `interrupt-core.analyze`: a reversal that runs on and then holds at the end or returns in a jump
  is `interrupt.ignored` (the jump is also reported, even when the closing run itself jumps); a
  momentum carry that returns smoothly passes (web pages and Rive alike).
- `tests/rive-scene.test.cjs` with two MIT Rive example scenes from `rive-app/rive-wasm`
  (`tests/fixtures/rive/`, provenance and licence beside them).
- `@rive-app/canvas-advanced` as a maintenance devDependency, recorded in `sources.lock.json`.
- `math-first-rules.md` section and a row in `tools/README.md`.

## What is reused, what is not added

Thresholds, finding codes and judges are the DOM audit's and `verify interrupt`'s. No new gate,
receipt, schema id, CLI command or flag: the public CLI is unchanged, and the tool prints the
existing `design-pipeline.cli-result.v1` envelope. A `verify` subcommand is a later change once the
probe shape has been used on KatanaUI scenes.

## What the runtime exposes (2.60.0, checked by running it)

Readable: artboards, bounds and size; state machine names, inputs (name, type, value) and setting
them; the states entered after each advance (`stateChangedNameByIndex`); reported Rive events;
animation duration, fps and loop on the `LinearAnimation` definition; node, bone and
transform-component lookup by name and its world transform (`worldTransform()`: position,
rotation, scale); the layout matrix for a fit and alignment (`computeAlignment`); whether a
pressable listener lies under a point (`listensToButtonAt`), pointer down/move/up/exit; text runs by
name; view models and their properties (data binding); focus traversal; and, when the file carries
semantics, a semantic tree with role, label and bounds (`enableSemantics` / `drainSemanticsDiff`).

Not readable: a node's bounding box or a shape's path; node or shape opacity, colour or paint; a
list of node names (lookup is by name only); which listener owns a hit area; the duration of a
state-machine transition (only entered states and animation lengths); hover-only listener areas
(`listensToButtonAt` answers for presses). The typings also drift from the runtime:
`LinearAnimationInstance` has no `duration`/`fps`/`name` and `StateMachineInstance` has no `name`
in 2.60.0 (they live on the definitions).

## Out of scope

Pixel evidence (existing capture and diff), a `verify` subcommand, semantics-based checks (no
openly licensed fixture carries semantics yet), choosing Rive over the other runtimes (#405 in
KatanaUI).
