## Why

Products built with this pipeline run long background work for people. The AI interaction guide
covers input, wayfinding and trust, but not when a product may take the person's attention or how
silence stays trustworthy. Each surface invents its own notifications and people end up polling (#384).

## What Changes

- `references/ai-interaction-patterns.md` gains `Attention and anticipatory anxiety`: six rules
  (items close, silence means healthy, interruption budget, expectations, change-only return view,
  open-work list), each with a pass and a fail example, and cited sources with reading dates.
- The AI interaction row in `references/capability-routing.md` adds the trigger "background work,
  notifications, waiting, progress or status surfaces".
- The sources are cited as checked: a 2025 meta-analysis found no memory advantage for unfinished
  tasks, so the guide says not to rely on the Zeigarnik memory claim.

Not in scope: new reference files, gates, receipt schemas or checks. Downstream adoption
(Foreman#194, `factory/tools.json`) happens outside this repository.

## Capabilities

### Modified Capabilities

- `design-pipeline`: ADDED `AI interaction guide covers attention and waiting`.

## Reuse

- The existing guide and its capability-routing row. `toast.md` stays the source for toast behaviour.

## Impact

- Two reference documents. No runtime change.
