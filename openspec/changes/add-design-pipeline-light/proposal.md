# add-design-pipeline-light: a light design skill built on emilkowalski/skills

## Why

The owner keeps building small UI pieces (one component, one accordion, one transition, a launch
still) without the design skills: the full `design-pipeline` entry is a 200-line router over a
`next`/`decide` state machine, and even its `quick` tier records decisions and gates. For "make this
accordion feel right" that is too much to load, so nothing gets loaded.

Measured before this change, at `origin/main` `69869ce1`:

- `skills-lock.json` and `.claude-plugin/marketplace.json` each name one skill, `design-pipeline`.
- `grep -rn "light\b\|lite\b" skill/SKILL.md skill/references/stages.md`: no light route.
- `emilkowalski/skills` is vendored at `f1090bec` as one skill (`emil-design-eng`) plus two
  adapted documents (`animation-opportunity-and-review.md`, `motion-vocabulary.md`). Upstream HEAD
  `64eb3deb` has 19 skills; 15 web ones (`animate`, `choreograph`, `review-animations`,
  `improve-animations`, `find-animation-opportunities`, `remove-animations`,
  `animation-performance`, `animation-vocabulary`, `apple-design`, `gestures`, `mobile-native`,
  `break-ui`, `prototype`, `pick-ui-library`, `learn-taste`) are not in the package.
- `pritamux/ui-perspective-shots` (launch video and stills from the real captured UI) is not in
  the package.

## What Changes

- **New packaged skill `design-pipeline-light`** at `skill-light/`: one `SKILL.md` router with no
  CLI, no state file and no gates. Each row names one upstream emil skill (or ui-perspective-shots)
  plus the house rules that override it. Full pages, films, replicas and anything that needs owner
  decisions recorded hand off to `design-pipeline`.
- **House rules** (`skill-light/references/house-rules.md`): what this project changes in the
  upstream advice. Project `DESIGN.md` / `MOTION.md` win; CJK type; reduced motion; playback
  before "done"; owner acceptance is never claimed; upstream `../<skill>/SKILL.md` links resolve to
  the vendored `UPSTREAM-SKILL.md`.
- **Two light references**: `ui-vocabulary.md` (term names from Topinspo Design Vocabulary grouped
  by area, with a "feels cramped / no focus / muddy / stiff / not new" diagnosis table, our own
  wording) and `continuity-motion.md` (accordion and level-change continuity: non-linear height,
  blur or slight top-down entrance for revealed items, animate only the start and end of a level
  shift).
- **Vendored sources** through the existing importer and lock: bundle `emilkowalski-skills` (the
  15 web skills above plus the root `ui-cheatsheet.md` and `performance-cheatsheet.md`) and bundle
  `ui-perspective-shots` (skill, kit and demo project). `emil-design-eng` and
  `emilkowalski-animation-review` stay on the same revision (`f2a50de0`), because entries of one repository
  lock one revision.
- **Packaging**: `scripts/package.cjs` takes `--manifest <package-resources.json>`; the light
  manifest names its package root, archive name and the `skill/vendor` bundles it carries. Release
  uploads `design-pipeline-light-skill.{tgz,zip}`; the marketplace lists a second plugin.

## Capabilities

- New `design-pipeline-light`: light routing, house rules, packaging.
- `design-pipeline`: unchanged behaviour; its emil sources move revision.

## Reuse

- `scripts/import-ui-craft-sources.cjs` `REVIEWED` records, `git-tree-snapshot.cjs`,
  `sources-update.cjs` / `sources-check.cjs`, `upstream-path.cjs` SKILL.md renaming,
  `package-resources.json` schema, `package.cjs` archive writer and reproducibility check,
  `tests/ui-craft-sources.test.cjs`.

## Impact

- New: `skill-light/**`, `openspec/specs/design-pipeline-light/` (on archive),
  `skill/vendor/emilkowalski-skills/`, `skill/vendor/ui-perspective-shots/`,
  `tests/design-pipeline-light.test.cjs`.
- Changed: `scripts/import-ui-craft-sources.cjs` (multi-skill scope and extra paths),
  `scripts/package.cjs`, `scripts/qa.cjs`, `.github/workflows/release.yml`,
  `.claude-plugin/marketplace.json`, `sources.lock.json`, `THIRD_PARTY_NOTICES.md`,
  `skill/vendor/emil-design-eng/`, `scripts/test-manifest.json`.
