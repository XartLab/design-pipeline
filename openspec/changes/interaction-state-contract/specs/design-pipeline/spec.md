## ADDED Requirements

### Requirement: Interactive components declare a computed state contract

An `interaction-state-matrix` v2 entry for an interactive component SHALL carry a contract of data fields, layers of states, transitions, outputs and invariants, and the `interaction-states` gate SHALL block when a data layer's guards leave a gap or overlap over the sampled domain, a state is unreachable, a transition lacks a duration or interrupt policy, a transition outlasts its data's update period without retargeting, or an effect bakes on a data-driven layer.

#### Scenario: A quote cell misses a state

- **WHEN** the market layer has states for rising and falling prices but none for an unchanged price
- **THEN** the gate SHALL block with `GUARD_GAP` and name a sample that matches no state

#### Scenario: A tick outruns a transition

- **WHEN** a price updates at 10 Hz and a transition it drives lasts 160 ms with interrupt `finish`
- **THEN** the gate SHALL block with `RATE_UNSAFE`, and with interrupt `retarget` it SHALL pass

#### Scenario: Worst cases are not optional

- **WHEN** a number field declares only its bounds
- **THEN** the sampled domain SHALL still include 0 and a value with eight decimals, and a string field its empty and longest values

#### Scenario: One state list

- **WHEN** coverage marks focus applicable and no contract state covers it
- **THEN** the gate SHALL block with `CONTRACT_STATE_MISSING`

### Requirement: State contracts generate their runtime bindings

The helper SHALL generate a Rive binding (View Model properties by direction, converters, one state-machine layer per contract layer) and a DOM binding (one data attribute per layer, ARIA where one exists, token durations, one event per output) from a contract, SHALL generate dotLottie and Rust tables marking what the app must derive, SHALL print `motion.md`'s state-machine rows, and SHALL refuse a runtime it cannot map.

#### Scenario: A guard dotLottie cannot express

- **WHEN** a state's guard uses `delta`
- **THEN** its dotLottie transition SHALL carry no guard and SHALL say the app derives the state
