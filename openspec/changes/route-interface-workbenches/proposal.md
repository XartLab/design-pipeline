## Why

The owner shared Jakub Krehel's Interfaces skills (https://interfaces.dev/magazine/skills) on
2026-12-15 and asked for their abilities in the pipeline, then in KatanaUI.

`skill/vendor/interface-discipline/` already holds jakubkrehel/skills `f8457b0` whole, but only the
review protocol is wired (`better-interface`, the six domains and `interface-review`). Nine folders
ship with nothing routing to them. Four of them carry methods the commands lack:

- `/break` stresses with fixed transforms and a worst-case list; it has no rule for which axes a
  component deserves. `break/scenarios.md` gives each axis a cue and names dropped axes.
- `/components` lists generic interaction states; it has no method for product states (loading,
  empty, error, plan, role, flag) fed at the component's data seam. `state-machine` has.
- `/prototype` asks for two real axes; `variant` asks for one primary axis and a shared floor.
- `/measure` checks two widths; `viewport-audit` picks widths from the project's breakpoints and
  separates Broken from Awkward, repairing only by constraint.
- `/review` does not send a diff to `interface-review`, although the guide's protocol does.

## What Changes

- `skill/commands/commands.json`: one step each in `break`, `components`, `prototype`, `measure`
  and `review` naming the bundled file and what to take from it; generated files rebuilt.
- `skill/references/interface-discipline.md`: a Workbench Skills table, one row per routed skill
  and one row for the four left unrouted.

No vendored byte, manifest, lock entry, gate, receipt schema, CLI command or flag changes. The
vendored scripts of `viewport-audit` stay unrun; `/measure` uses its own probe `viewports`.

## Capabilities

- `design-pipeline`: ADDED `Interface workbench routes`.
