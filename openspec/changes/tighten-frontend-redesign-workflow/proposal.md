# Tighten frontend redesign workflow

## Why

ShinkaEvolve frontend work exposed a gap between the documented design process and the UI
entry point. The user had to supply granularity and style decisions late, identify missed bugs,
and reject the visual result after broad technical checks. Opening 23 views and passing checks
did not establish that the interface improved.

## What Changes

- Replace the UI entry's film questions with frontend scope, workflow, direction and constraints.
- Route UI implementation to a short redesign guide: inspect the baseline, reuse known answers,
  make a representative page, compare it under matching conditions, then expand in bounded batches.
- Use existing design-plan.v1 tasks, visual.review, artifact.v1 snapshots and dependency invalidation
  for the representative sample; use the existing state-coverage gate for declared interactions.
- Record route/state coverage, actual before/after observations and remaining gaps separately from
  Component Conformance and owner Visual Acceptance.

## Capabilities

### Added

- `frontend-redesign-workflow`: UI intake and existing-surface redesign guidance.

## Impact

The change owns workflow-core.cjs UI actions, the frontend guide and its entry links, stage/QA
guidance, package resource registration and focused workflow tests. Film/edit/web runtime behavior,
public CLI flags, state/receipt schemas, target resolution and policy digests remain unchanged.
Legacy project-root delivery is guidance, not a new enforced acceptance gate; native visual tasks
already enforce the sample checkpoint when the declared plan uses visual.review and dependencies.
No host skill installation or ShinkaEvolve UI changes are part of this change.
