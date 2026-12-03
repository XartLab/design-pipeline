## Why

An initial-page scan misses defects revealed by error, recovery and expanded UI states. The existing evidence capture records accessibility as unknown and cannot prove a declared journey was audited.

## What Changes

- Extend `evidence capture` with the existing interaction `--probe` document and an explicit project-local `--axe-core-module`.
- Run Playwright inputs and assertions in one page, then axe-core at every reached state. Preserve failed and unmeasured states, per-state screenshots, DOM and hashes.
- Extend `evidence check --probe` to evaluate declared coverage and accessibility quality with existing exit conventions. Keep receipt v1 and overall partial status.
- Reuse Playwright, axe-core, interaction validation and the existing evidence pipeline. Do not add a general workflow platform or claim full WCAG or visual acceptance.

## Capabilities

### Modified Capabilities

- `design-pipeline`: opt-in, state-aware automated accessibility evidence and validation.

## Impact

Capture/check scripts, Playwright adapter, a small artifact evaluator, CLI options, package resources, documentation and real-browser regression tests. Existing custom adapters and non-audit receipt checks remain compatible. axe-core is an explicit maintenance dependency, not vendored in the distributed skill.
