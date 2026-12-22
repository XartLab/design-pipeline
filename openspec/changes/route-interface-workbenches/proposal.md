## Why

Every bundled interface-discipline skill has a command since `give every bundled interface skill a
command` (#526). Two steps still fall short of the bundled originals:

- `/break` reads the original only as a second reference at the end, after the worst cases are
  rendered. `break/scenarios.md` is meant to be used before: each axis has a cue, and an axis whose
  cue does not match the component is dropped and named.
- `/prototype` asks every set of versions to be two real axes apart, while the `variant` original it
  points to asks for one primary axis with secondary choices following from it. An agent cannot
  satisfy both for one component.

## What Changes

- `skill/commands/commands.json`: a scenario-selection step in `/break` before the stress run, and
  the axis rule of `/prototype` split into one component (one primary axis) and a whole screen (two
  axes), over the shared `better-interface` floor. Generated command files rebuilt.

No vendored byte, manifest, lock entry, gate, receipt schema, CLI command or flag changes.

## Capabilities

- `design-pipeline`: ADDED `Interface workbench routes`.
