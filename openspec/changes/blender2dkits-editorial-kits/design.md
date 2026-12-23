# Design

## Sources

blender-2d-kits-beta at `7a8ed928941167715eb587adea4f5b1e9e55f668`: `packs/editorial-motion/editorial_motion/`
(`techniques.json`, `all-these-nights.json`, `schema.json`), `docs/techniques.md`, `docs/recreation-workflow.md` and the
five `docs/kits_*.md`. MIT for this use by the owner's agreement of 2026-12-11.

## Choices

- The editorial pack is already machine-readable, so it is copied as data by the importer, not restated. The one
  addition is `slot` on every primitive (source, effects, drivers or structure), which ties the library to
  `layer-scene-contract.md`; the importer fails on a primitive without a slot.
- The kits are prose with Blender and NumPy details, so they are restated as data by hand: only the parts that
  carry to any renderer (use, layer order, palette rule, laws, effects). Laws that are numbers carry a metric, a
  range and a unit so a composition check can measure them.
- The recreation workflow's medium table, asset check, independent acceptance and detail checklist go into the
  guide; its tool commands (breakdown, review, gate certificates) stay with blender2dkits.
- Not adopted: the second-use admission rule, kit colour defaults as rules, and the Blender-specific material
  settings.
