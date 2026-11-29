# Design: add-design-pipeline-light

## Shape

`design-pipeline-light` is a second packaged skill, not a tier of `design-pipeline`. Its entry is a
route table: one row per job, each naming one vendored upstream file. The agent opens that file,
applies `references/house-rules.md` on top, and finishes with the house-rule checks. No CLI, state
file, receipt or gate: those belong to the full pipeline, and the light skill hands off to it for
whole deliverables instead of imitating its stages.

The customisation lives in three files we own, so the upstream skills stay byte-preserved and move
with `sources:update`:

- `house-rules.md`: precedence (user, then project `DESIGN.md` / `MOTION.md` and tokens, then house
  rules, then upstream), upstream link mapping, motion rules, CJK rules taken from
  `skill/references/cjk-typography.md`, the check-before-done rule and acceptance honesty.
- `continuity-motion.md`: accordion, disclosure and level-change continuity.
- `ui-vocabulary.md`: Topinspo term names grouped by area and a feel-based diagnosis table, in our
  own words; the site is linked, not copied.

## File ownership

- `skill-light/` holds only light-owned files. It must not contain `vendor/`.
- Vendor bytes live once under `skill/vendor/`. The light manifest's `shared` block names the three
  bundles it carries (`emil-design-eng`, `emilkowalski-skills`, `ui-perspective-shots`); the packager
  copies them to the same relative path inside the light archive, so `vendor/...` paths in the light
  skill resolve in the package. The full package also ships the two new bundles; its guide
  `ui-craft-sources.md` lists them.
- `scripts/import-ui-craft-sources.cjs` keeps one record per bundle; a record may now list several
  `skills` and extra `paths`, and may override the boundary. Only `ui-perspective-shots` sets
  `executesUpstreamCommands` and `installsUpstreamDependencies`, because its skill copies `kit/` into
  a separate shots project and installs `playwright-core` there. The package itself installs and runs
  nothing.

## Packaging

`scripts/package.cjs` takes `--manifest`; without it the manifest is
`skill/references/package-resources.json` and the output is byte-identical to before (checked by
building both versions and comparing `checksums.txt`). A manifest may set `package` (name, archive
name, checksums file name, plugin description, install lines) and `shared` (root and paths). The
packager refuses a shared path that is missing or also present in the package root. The light
manifest generates `PACKAGE.json` and `.claude-plugin/plugin.json` but not `scripts/install-local.cjs`,
which installs the full skill.

`publishArtifacts` still replaces its output root atomically, so the release builds the two
packages into `dist` and `dist-light` and uploads both. The marketplace lists both plugins; each
plugin's archive root is its plugin root with `skills: "./"`.

## Compatibility

- `design-pipeline` behaviour does not change. `emil-design-eng` and `emilkowalski-animation-review`
  move from `f1090bec` to `64eb3deb` through `sources:update`, which regenerated the adapted
  documents, catalog records and pins; the bump is reviewed through the green test suite.
- Installing only the light plugin gives no `designer-pipeline` CLI; its hand-off names the full
  skill, which the user installs separately.
