## Why

#481 brought blender2dkits' effects and core contract into the pipeline. The owner asked for the rest of
its design material as well (#484): the editorial-motion method library measured from a real film, the five
visual kits with their numeric composition laws, and the recreation workflow. Its owner agreed to MIT use on
2026-12-11.

## What Changes

- `scripts/import-blender2dkits.cjs` also writes `editorial-motion.json`: the pack's method library (12 methods,
  22 primitives), the *All These Nights* study (17 cues with measurements) and the upstream schema, with
  each primitive tagged with its scene-contract slot.
- `visual-kits.json`: five kits (analytical grid, chromatic studio, industrial slice, inspection boxes, reion)
  with use and avoid cases, layer order, palette rule, laws with metric, range and unit, and catalog effects.
- `visual-library.md`: the method table, slot map, override and evidence rules, the whole-frame measurement
  recipe, the kit laws, the medium-per-layer table and the recreation checklist.
- Capability-routing row, lock document, package resources, notices, CHANGELOG, test.

## Capabilities

- `design-pipeline`: ADDED `Editorial methods and visual kits are reusable data`.

## Impact

Guidance and data only; no gate, receipt or CLI change. Builds on #481.
