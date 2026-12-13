# Contributing

`design-pipeline` is a design-first project. Contributions should improve UI, UX, motion, accessibility, design systems, frontend implementation fidelity, QA evidence, or agent-readable design workflow state.

It is not a general-purpose agent skill marketplace.

## Send a pull request

1. Branch from the latest `main`. External contributors can work in a fork. Use a short lowercase name such as `fix/mobile-overflow`, `docs/install-windows` or `feat/font-preview`. Separate words with hyphens. The repository accepts `feat`, `fix`, `docs`, `chore`, `refactor`, `test`, `ci`, `perf`, `build`, `revert`, `wip` and `codex` prefixes.
2. Keep one change per PR. Write a title that describes the outcome, explain why it helps and say what you tested. Documentation, tests and internal moves that preserve behavior need no proposal. For behavior changes, read [the OpenSpec configuration](../openspec/config.yaml) and include a change under `openspec/changes/`. For source imports, see the [curation policy](../skill/references/curation-policy.md).
3. Run the relevant tests locally. CI checks the change record, Windows paths and three QA groups. Resolve review threads and update the branch if main has moved. Maintainers can enable **Auto-merge** for a reviewed PR. GitHub squashes the change and removes the merged branch.

## Repository map

| Path | Purpose |
| --- | --- |
| [skill](../skill) and [skill-light](../skill-light) | Full and lightweight skill packages |
| [skill/scripts](../skill/scripts), [skill/tools](../skill/tools) | Runtime commands and callable helpers |
| [skill/references](../skill/references), [skill/vendor](../skill/vendor) | Guides and schemas, then byte-preserved upstream snapshots |
| [scripts](../scripts), [tools](../tools) | Maintainer tasks and browser automation |
| [tests](../tests), [evals](../evals) | Regression tests and evaluation cases |
| [docs](../docs), [examples](../examples) | Guides and working examples |
| [openspec](../openspec) | Behavior specifications and change history |

## Maintenance branches

`main` is the integration branch. `beta` holds preview work. GitHub Pages publishes the [guide](../docs/skills/index.html) and badge from `gh-pages`. Recover individual historical tips from the [branch archive](https://github.com/XartLab/design-pipeline/tree/archive/2026-12). Never merge that branch into main.

Dependabot groups compatible npm and GitHub Actions updates. Renovate is disabled to avoid duplicate PRs.

## Weekly updates

[Track latest upstream](https://github.com/XartLab/design-pipeline/actions/workflows/sources-update.yml) runs with read-only access. It uploads the patch, base commit, source report and check results as `track-latest-upstream`. It never pushes a branch or opens a PR.

For a change worth submitting, download the artifact from a trusted run on main. Review its scope, license changes and any failed checks. In a clean clone, point `report` at the extracted directory.

```bash
report=/path/to/track-latest-upstream
git fetch origin main
git switch -c chore/refresh-sources origin/main
git apply --stat "$report/track-latest.patch"
git apply --check "$report/track-latest.patch"
git apply --index "$report/track-latest.patch"
git diff --cached --stat
```

If main has advanced since `base-commit`, verify the updated tree before publishing. Resolve any failed checks and open a normal PR. An empty patch needs no branch.

## Local verification for maintainers

Run these checks when preparing a release or reproducing the complete CI suite.

```bash
npm ci
npm test
npm run specs:check
```

The private root npm workspace (Node version: `engines` in `package.json`) locks the maintenance dependencies for
`evals/cases` and `tools/browser-automation`; it is not part of the packaged skill or downstream
project dependencies. `npm test` runs `scripts/qa.cjs` and the browser-tool self-tests. Do not use
bare `node --test`, which discovers nested upstream fixtures. Use `npm run browser:install` to
prepare Playwright Chromium and the HyperFrames browser.

Font-subset regressions also need Python with `fonttools==4.69.1`. Set `FONTTOOLS_PYTHON` to
that environment's Python executable, or make it available as `python` on PATH. CI and release
jobs prepare an isolated environment; no global Python package installation is required.

The root `package.json` is the source of truth for maintenance commands:

| Command | Purpose |
| --- | --- |
| `npm run deps:check` | Report available workspace dependency updates. |
| `npm run specs:check` | Run strict OpenSpec validation for the repository. |
| `npm run capabilities:check` | Audit existing source-evidence; missing evidence remains `UNKNOWN`, with no network refresh. |
| `npm run sources:check` | Verify that `sources.lock.json` agrees with every derived pin and that each vendored snapshot matches its hashes (offline). `-- --upstream` also lists sources behind upstream as warnings. |
| `npm run sources:update [-- --only <id>] [--license-reviewed <id>]` | Move every upstream (or one, with its repository and bundle siblings) to upstream HEAD or the latest release: fetch into a temporary directory, re-import, regenerate hashes, derived pins and the lock. Upstream code is never run. |
| `npm run sources:import:mengto -- --source <clean-checkout> --reviewed-at YYYY-MM-DD` | Import a reviewed local MengTo revision. |
| `npm run sources:import:iart -- --source-root <checkout-directory> --reviewed-at YYYY-MM-DD` | Import reviewed local iArt checkouts. |
| `npm run sources:import:designmd -- --source <clean-checkout> --reviewed-at YYYY-MM-DD` | Import a reviewed local DESIGN.md revision. |
| `npm run sources:import:goodcss -- --source <clean-checkout> --reviewed-at YYYY-MM-DD` | Import the complete reviewed good-css Git tree. |
| `npm run sources:import:taste -- --source <clean-checkout> --reviewed-at YYYY-MM-DD` | Import the complete reviewed Taste-Skill Git tree. |
| `npm run sources:import:film -- --name <cinetic\|product-film-skill> --source <clean-checkout> --reviewed-at YYYY-MM-DD` | Import one complete reviewed film-method Git tree. |
| `npm run sources:import:gepa -- --source <clean-checkout> --reviewed-at YYYY-MM-DD` | Import the complete official GEPA source skill and metadata from its reviewed revision. |
| `npm run art-motion:build` | Regenerate `skill/tools/art-motion/runtime.js` from the owned engine. |
| `npm run test:browser` | Run browser-tool self-tests. |
| `npm run test:art-motion` | Run the focused Art Motion tests with a scoped `fonttools==4.69.1`. |
| `npm run package:skill` / `npm run install:skill -- --root <skills-root> --target <skill-target>` | Build or locally install the skill. |

Upstream sources track latest. `sources.lock.json` is the single record of each upstream's
revision (or npm release), commit time and review date; `npm run sources:update` moves them and the
weekly `Track latest upstream` workflow uploads a patch and reports for [maintainer review](#weekly-updates). A source whose upstream
moved or removed a cited file, or changed a cited license text, fails loudly and stays put until a
guide, route or importer is fixed. A changed license is read by a person, then moved with
`npm run sources:update -- --only <id> --license-reviewed <id>`, which waives only the license
findings and keeps every other check; a source that needs a redesign is `held` in the lock with its
follow-up issue. The `sources:import:*` commands remain for one importer on a local checkout.
When a bump changes a tracked UI rule file (`web-interface-guidelines`, `ibelick-ui-skills-rules`),
`tests/ui-rule-coverage.test.cjs` fails until
`node scripts/refresh-ui-rule-fixture.cjs --source <source id>=<clean checkout>` regenerates the
pinned rule list and each changed rule has a row in `skill/references/ui-rule-coverage.json`.
An `npm` entry may name an importer for data derived from the release (the Astryx snapshot); its
`{pack:<package>}` arguments are tarballs fetched with `npm pack --ignore-scripts` and only read.
Runtime pins (GSAP, HyperFrames, Playwright, pixelmatch) are lock entries of kind `npm`. Comparison v1 reports now identify the installed pixelmatch version, OKLab/HyAB
metric and actual options. Scores from v7 require recalibration before comparison with v8. Do not
regenerate or re-approve existing golden HTML or video as part of a dependency refresh.

For a local Blender install, `.env.local` may set `BLENDER_PATH=<path-to-blender.exe>` for QA; an
externally set environment variable takes precedence. Keep machine-specific paths in that ignored
file only. QA resolves Chrome through the shared resolver and passes it into its isolated test run.

## Reporting A Pipeline Or Companion Gap

Use the bundled recorder to create a local, redacted, deduplicated draft:

```powershell
node skill/scripts/record-feedback.cjs `
  --kind companion-gap `
  --source user `
  --skill <skill-name> `
  --title "<short title>" `
  --summary "<what happened and why it matters>" `
  --evidence "<reproducible evidence>"
```

Review the generated `.design-pipeline/feedback/drafts/` file before opening an Issue. The script does not publish remotely. Use the **Pipeline observation** template and include the `dpf-*` id. Bug reports and skill intake use their own templates; blank issues are disabled.

## Change Types

Use a verb-led `change-id`:

- `add-motion-evidence-standard`
- `update-self-check-registry`
- `refactor-agent-interface`
- `remove-duplicate-skill-source`

Each change should include:

```text
openspec/changes/<change-id>/
  proposal.md
  tasks.md
  design.md              # when structure, architecture, or workflow changes
  specs/<capability>/spec.md
```

Use the workspace-pinned [OpenSpec](https://github.com/Fission-AI/OpenSpec) CLI with
`npm exec -- openspec <command>`; validate with `npm run specs:check`. To upgrade the CLI, review a
specific version, install it exactly with `npm install -D -E @fission-ai/openspec@<reviewed-version>`,
then run `npm exec -- openspec update` to refresh already configured local agent integrations. For a
fresh Codex checkout, use `npm exec -- openspec init --tools codex`; the generated
`.agents/skills/openspec-*` files stay local and ignored. Keep personal workflow-profile settings.
The Codex initializer replaces legacy global `opsx-*` prompts with local skills and removes the
matching old prompts after installation succeeds. Use the generated skills in configured projects.

The default workflow offers explore, propose, apply and archive actions. Artifacts can be revised
when evidence changes; the schema determines dependencies, not a requirement to repeat every phase.
Use `npm exec -- openspec status --change <change-id>` and
`npm exec -- openspec instructions <artifact> --change <change-id>`
to see what the installed schema requires. Run `npm run specs:check` before
delivery. Delta specs use `## ADDED Requirements` (or MODIFIED/REMOVED/RENAMED),
`### Requirement:` and `#### Scenario:`. Put detailed examples in scenarios and keep requirement
statements below 500 characters. Completed checkboxes do not authorize archival: verify results and
review first. Archived changes remain historical records.

The repository's OpenSpec requirement governs development of this tool. Installing the skill or
using one drawing, text or image helper in another project does not impose this contributor workflow.

## Skill Intake Policy

Do not add a GitHub skill repo just because it exists.

Every external skill source must be classified as:

- `accepted`
- `accepted-optional`
- `rejected-duplicate`
- `rejected-out-of-scope`
- `watchlist`

Use `skill/references/curation-policy.md` for the full criteria.

Add accepted compatibility knowledge to `skill/references/companion-capabilities.json`. Keep marker changes source-backed and add a deterministic checker test. Avoid adding new hard-coded companion arrays to `check-deps.cjs`.

## Quality Bar

Pull requests must preserve:

- Optional dependency fallback behavior.
- Headless agent state via `state.json`, `events.jsonl`, and `handoff.md`.
- Motion documentation requirements for non-trivial animation.
- OpenSpec-aligned artifacts.
- Open-source readiness gates.

## Validation

Required:

```bash
npm test
npm run specs:check
```

When touching dependency detection:

```bash
node skill/scripts/check-deps.cjs --json
```

Feedback changes must also prove redaction, deduplication, draft routing, and the no-remote-publication boundary.

When touching release criteria, review:

```text
skill/references/open-source-readiness.md
```

## Naming Conflicts

If an imported skill conflicts with an existing important skill name, rename the imported skill with a clear prefix rather than overwriting the established workflow.

Examples:

- `code-review` -> `matt-code-review`
- `tdd` -> `matt-tdd`
