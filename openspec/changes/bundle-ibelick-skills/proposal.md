## Why

Closes #430.

ibelick/skills at `aa3806d9817883d1c9d7a0a31d14d22d2da06571` (upstream HEAD) has 14 skill
folders and 33 files under `skills/`. The package ships one of them, `fixing-accessibility`, as
`skill/vendor/fixing-accessibility/`. The rules of `baseline-ui`, `fixing-metadata` and
`fixing-motion-performance` are held as this project's audit codes and review rows, but their
files do not ship. The nine skills upstream added after 2026-11-30 (`extract-taste`,
`create-canvas`, `component-canvas`, `create-design-md`, `device-frames`, `filming-software`,
`photographing-software`, `improve-ui`, `session-reels`) and `ui-skills-root` are missing.

The owner tested them on 2026-12-07 and asked for all of them, copied as they are. On
`https://vercel.com`, `extract-taste/measure.mjs site` exited 0 in 43 seconds with Node built-ins
only. It measured 18 text styles with tracking, 6 radii, 6 shadows, 5 gradients, 10 transitions,
4 hover pairs and 9 screenshots. `reference extract --url` on the same page measures palette roles,
type scale, spacing and root variables, but no tracking, radii, shadows, transitions, hover states
or screenshots. The later `extract-taste` steps read that output, so the script has to ship and an
agent has to be allowed to run it from the package.

Upstream adds skills often (`extract-taste` arrived on 2026-12-03). Registering them one by one
does not keep up, so the bundle takes the whole `skills/` folder.

## What Changes

- One bundle per upstream repository: `skill/vendor/ibelick-skills/` holds `LICENSE` and every
  file under `skills/`, byte-preserved, with each `SKILL.md` stored as `UPSTREAM-SKILL.md`.
- `scripts/import-ui-craft-sources.cjs` gains a skill-set record: scope `skills/**` plus root
  files, one manifest skill per `skills/<folder>/SKILL.md`, and a boundary list of the files an
  agent may run. A skill folder that upstream adds is imported without a scope change.
- `skill/vendor/fixing-accessibility/` is merged into the new bundle and deleted. Its lock entry,
  catalog paths, package resources, notice, `.gitattributes` line, vendor index row and ablation
  path move to the new bundle. `fixing-accessibility` leaves the UI craft importer's `REVIEWED`
  table; `ui-craft-sources.md` keeps its key and section, pointing at the new path.
- `sources.lock.json` records one vendored entry for the repository, `ibelick-skills`; the
  `ibelick-ui-skills-rules` adapted reference stays.
- New guide `skill/references/ibelick-skills.md`: one row per skill with when to use it, its entry
  file, the tools it needs and its disposition, plus the execution boundary. `skill/SKILL.md`
  routes to it.
- Counts that the move makes false (`skill/SKILL.md`, `ui-craft-sources.md`,
  `ibelick-ui-skills.md`) are rewritten without a count.

Not in this change: no change to `reference extract`, the replicate workflow, any gate or receipt
schema; no rule of these skills is added to `ui-rule-coverage.json`.

## Capabilities

- `design-pipeline`: MODIFIED `Bundled UI craft sources`; ADDED `Bundled ibelick skills`.

## Reuse

The UI craft importer (license check, frontmatter reader, stage and backup, per-file objects),
`scripts/git-tree-snapshot.cjs`, the stored-name rule in `skill/scripts/upstream-path.cjs`, the
lock and `sources:check`, the exhaustive package-resources rewrite in `sources:update`, and the
existing source tests in `tests/ui-craft-sources.test.cjs`. No new gate, receipt schema, CLI
command, flag or test file.
