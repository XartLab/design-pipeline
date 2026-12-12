## Why

The owner leans to Rive for interactive components (KatanaUI #405) because its data binding lets data drive state and state drive the picture. The pipeline had no design-side way to say that: the `interaction-state-matrix` gate only records which of 13 generic states apply and where the evidence is, and `motion.md`'s state-machine table is free text nobody checks. A quote cell at 10 Hz, a busy button or a halted instrument could be designed with gaps between states, unreachable states, a flash that restarts on every tick, or an effect that can only be baked. Tracking issue #483; the owner approved the approach (A–E in the issue) on 2026-12-12.

## What Changes

- `interaction-state-matrix` moves to v2 and becomes the contract: each entry may carry `contract` with `runtime`, `tokens`, `data[]`, `layers[]` of `states[]` (declarative guards over data, or input-driven), `transitions[]` (token or explicit 0 ms with a reason, interrupt policy, catalog effects), `outputs[]` and `invariants` (geometry, anti-flicker, reversible, press). A v2 interactive entry without a contract blocks; v1 is replaced, not aliased.
- The existing gate (`verify --gate interaction-states`, `check-component-states.cjs`) computes partition over a sampled domain with mandatory worst cases, reachability, transition coverage and durations, rate safety, outputs, invariants, effect resolution with no `bake` on data-driven layers, and one state list between coverage and contract.
- `check-component-states.cjs --map <adapter>` generates the Rive (View Model, layers, converters) and DOM/CSS bindings and the dotLottie and Rust tables; `--motion-table` generates `motion.md`'s state-machine rows.
- Guide `interaction-state-contract.md`, a capability-routing row, `motion-spec.md` (generated table, registry ids in Runtime Binding), a step in the `effects` command.

## Capabilities

- `design-pipeline`: ADDED `Interactive components declare a computed state contract`, `State contracts generate their runtime bindings`.

## Reuse

- The `interaction-states` gate, its coverage fields and blocker shape, the effect resolver and catalog, the adapter registry, and motion tokens. No new gate, receipt schema or CLI command; `--map`, `--motion-table` and `--entry` are options of the existing helper script, not CLI flags.

## Impact

- Matrices written against v1 move to v2; nothing in the repository wrote one. Visual acceptance stays separate and per state.
