## Context

Three importers could carry the bundle. `import-film-sources.cjs` takes a whole repository with one
entry skill. `import-scoped-snapshot.cjs` takes its scope from a manifest that already exists, so a
new bundle needs a hand-written seed, and it keeps the `skills` list by hand and writes no
per-file Git blob ids. `import-ui-craft-sources.cjs` writes the whole manifest from a clean
checkout: per-file mode, Git blob id, size and SHA-256, a checked license record and skill
metadata from frontmatter. It already holds the reviewed ibelick/skills MIT record. Its records
take one skill folder each.

The component-source completeness test requires one catalog record per repository URL, and that
record's `localPaths.manifest` must equal the manifest of every bundle from that URL. Two bundles
from ibelick/skills cannot both pass it.

## Decisions

- **Extend the UI craft importer with skill sets.** A new `SKILL_SETS` table sits beside
  `REVIEWED`. A set record names the repository, root files, license and the files an agent may
  run. The importer takes `skills/**` plus the root files and records one skill per
  `skills/<folder>/SKILL.md`, sorted by folder. It fails when a folder has no `SKILL.md`, when a
  frontmatter name differs from its folder, when the license changes or when a runnable file is
  missing. `REVIEWED` keeps the four single-skill UI craft bundles.
- **Manifest shape.** Schema `design-pipeline.ibelick-skills-source.v1` (the film importer's
  per-bundle naming), with the UI craft fields: `name`, `source` (scope `skills/**`, `LICENSE`),
  `licenses`, `snapshot.objects`, `skills` and `boundary`. The boundary keeps the UI craft
  flags (the pipeline installs, executes and fetches nothing) and adds `agentMayRun`, the upstream
  paths an agent may run from the packaged copy: `skills/extract-taste/measure.mjs`. The precedent
  is the Taste suite's optional scripts in `taste-skill.md`.
- **Guide covers every skill.** `references/ibelick-skills.md` has one table row per manifest
  skill. A test fails when a manifest skill has no row, when a row's entry path does not resolve
  in the package, or when the scripts the execution boundary names differ from `agentMayRun`. A
  weekly bump that brings a new skill folder therefore stays red until someone gives it a row and
  a disposition; the scope itself never changes.
- **Dispositions.** Guided: `extract-taste`, `create-canvas`, `component-canvas`,
  `create-design-md`, `device-frames`, `filming-software`, `photographing-software`,
  `improve-ui`, `fixing-accessibility`. Rules held as audit codes, file kept for comparison:
  `baseline-ui`, `fixing-metadata`, `fixing-motion-performance` (see `ibelick-ui-skills.md`).
  Shipped, not routed: `session-reels`, `ui-skills-root`.
- **No new evidence.** `extract-taste` writes its canvas to the project's `taste/<slug>/`. It is
  not a gate, receipt or Visual Acceptance input; replicate keeps `reference extract` and
  `palette-evidence.json`.
- **Ablation.** The `ui-craft` layer removed the whole `fixing-accessibility` bundle folder. It now removes
  `vendor/ibelick-skills/upstream/skills/fixing-accessibility/`; `variants.mjs` matches nested
  prefixes, and no check requires each vendor folder to belong to a layer.

## File ownership

| Path | Owner |
| --- | --- |
| `skill/vendor/ibelick-skills/` | `scripts/import-ui-craft-sources.cjs --name ibelick-skills` only |
| `sources.lock.json` entry `ibelick-skills` | written once by hand from the generated manifest, then `sources:update` |
| `skill/references/package-resources.json` bundle lines | exhaustive listing, rewritten by `sources:update` |
| `skill/references/ibelick-skills.md` | maintained guide |
| `skill/references/component-source-catalog.json` record `source/ibelick/skills` | by hand; `contentHash` follows the lock through `sources:update` |

## Migration

The `fixing-accessibility` bundle folder under `skill/vendor/` is deleted. Every reference moves to
`vendor/ibelick-skills/upstream/skills/fixing-accessibility/…`: `.gitattributes`,
`THIRD_PARTY_NOTICES.md`, `evals/ablation/layers.json`, the catalog record,
`package-resources.json`, `ui-craft-sources.md` and `tests/ui-craft-sources.test.cjs`. The lock
entry `fixing-accessibility` is replaced by `ibelick-skills` at the same revision. No alias,
redirect or compatibility path remains. The skill's bytes and Git blob id do not change.

## Compatibility

An agent that opened the skill at its old bundle path finds it under
`vendor/ibelick-skills/upstream/skills/fixing-accessibility/`. Guides and catalog results return the new path.
No CLI command, flag, gate, receipt or artifact shape changes.
