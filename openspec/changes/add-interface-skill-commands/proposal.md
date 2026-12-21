# Give every bundled interface skill a command

## Why

The package ships all seventeen skills of `jakubkrehel/skills` under `vendor/interface-discipline`, but only Emil Kowalski's catalog is held to the command parity check. Nine of the seventeen overlap an existing command that never names them, six have no command at all (`state-machine`, `viewport-audit`, `better-layout`, `interface-review`, `build-design`, `explain-interface`), and two (`afk`, `upskill`) are carried without a recorded decision. A skill upstream adds arrives in the package with no check asking where it belongs.

## What Changes

- Extend the existing parity list and its tests to the interface-discipline bundle: every bundled skill has one counterpart command or a named reason it has none.
- Name the bundled original as a second reference in the nine overlapping commands.
- Add six commands that follow the bundled original: `states`, `viewports`, `layout`, `review-change`, `from-design` and `explain`, each with routing cues, a guide entry and a link to its source.
- Record `afk` and `upskill` as host-agent workflows without a pipeline command.

## Impact

`skill/commands/`, the generated command files and guides, `docs/skills/`, `skill/references/interface-discipline.md` and their tests. No new gate, schema or resolver; vendored bytes are untouched. Viewport screenshots go to the project's ignored `.design-pipeline/` directory instead of the desktop the original names.
