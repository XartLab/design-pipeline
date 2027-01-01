---
name: design-pipeline
description: Use before changing anything a person sees or touches in an interface, however small the fix and however it is worded. Covers HTML, CSS, JSX, TSX, Vue, Svelte and native UI - layout, spacing, type, colour, motion, gestures, forms, loading and empty states, touch, keyboard and accessibility - including vague complaints such as "it looks off", "feels cheap" or "annoying to use". 改界面、修样式、调动效、排版、交互手感，或用户说“看着别扭”“不顺手”“不好看”时先用它。One command turns the complaint into the one guide section to follow, so a small fix stays small. Also for whole pages, design systems, design reviews, reference studies, images and graphics, motion websites, product films and edits. Not for backend, data or build work with no visible result.
metadata:
  compatibility: "Requires Node.js 22.12+. Evidence gates and captures need a Chromium-based browser; film, edit and audio work needs ffmpeg and ffprobe; 3D film templates need Blender 4.2+; the large MengTo and iart skill libraries download on first use over the network. Run `designer-pipeline doctor` to see what is present."
---

# design-pipeline

Use this entry for the current task only. Resolve `<skill-root>` from this loaded `SKILL.md` path.
The CLI is `node "<skill-root>/scripts/designer-pipeline.cjs"` (below: `designer-pipeline`). Run
it from the user's project, or pass `--root <project>` for project files. Skill scripts and
resources stay relative to `<skill-root>` regardless of the working directory.

## A visible problem in an existing interface

Before editing, run `designer-pipeline route --commands --query "<the user's own words>" --json` once.

- `practice`: read what `practice.action` names, make the smallest change that fits the project, then verify with `practice.check`.
- `confidence: low` (only one topic word matched): keep the command if its summary covers what the user sees; otherwise use the `menu`.
- `menu` without a command: choose the command whose example is closest to what the user sees and route again as `/design-pipeline:<command> <the user's own words>`. Do not ask the user to choose.
- Tied `candidates`: ask one question that tells them apart.

Skip the lookup only when its answer is already in context.

## Product alignment from a single official entry

When a brief gives a reference product or website and asks to match its functions, begin with
`designer-pipeline reference features --url <homepage> --output .design-pipeline/reference --json`.
Before changing the target, run `node "<skill-root>/scripts/capture-interaction.cjs" --isolate PROJECT --native preflight`.
Read the preflight's required blockers and conditional build/browser inventory; use the target's documented setup or matching verified CI artifacts, not an unrelated runner. Presence is not proof of native load. Recheck after any setup.
Read the resulting feature-tree.md and follow one branch and its links in feature-tree.json.
Use `reference features --input .design-pipeline/reference/feature-tree.json --id <node> --output .design-pipeline/reference/maps`
to draft a map. Then follow [cross-product semantic mapping](references/interaction-state-contract.md#cross-product-semantic-mapping):
check existing issues and code, reuse the target's components and programmatic cases. For actual acceptance, **start with the native runner discovery**:
`node "<skill-root>/scripts/capture-interaction.cjs" --map MAP.json --isolate PROJECT --native discover`.
For new alignment runs, declare the required market literals in the map's `acceptance.markets`. Native discovery automatically expands primary, negative, boundary and (when the frozen reference contains relations) linkage cells for each market. Add source-relevant scenarios as needed. Review the gaps, extend tests where needed, bind distinct exact cases and source with `rule.acceptance: {market, scenario}` and actual market-tagged events. Invoke the same command with
`--native auto`; it automatically rechecks the environment and binds machine reports to observed events. Incomplete cells fail the command. Read the matrix and independently review actual assertions, edge cases, component wiring and diff; fix review findings, rerun, and preserve the final evidence. Do not treat a complete scoped matrix as full reference parity.
Do not write a one-off adapter, parse a human test reporter, or substitute browser automation when this supported native route exists.
A source link, candidate file or draft rule never proves a feature works.

## When invoked with no request

If the skill is loaded with nothing to do yet, reply in the user's language with one line on what it
makes and three example asks (one answer, one supporting tool, one deliverable), then wait. Run no
command.

## Start light, move up on need

Take the lowest rung that delivers what was asked. Climb only when the work shows the need, and say
in one line why. On first use in a project (no `.design-pipeline/state.json`) run nothing heavier
than the rung needs: no `doctor`, browser install, bundle download, OpenSpec change or full
reference read up front. Run `doctor` only when a command reports a missing tool.

| Rung | The ask | What runs | Move up when |
| --- | --- | --- | --- |
| 0 Answer | A question or a critique of a snippet ("which curve for this dropdown?") | one guide section: `designer-pipeline skill --reference <name> --section <heading>` | the user wants it built |
| 1 One tool | One supporting job: a drawing, fitted text, a template render, a comparison | the matching `tools/README.md` row or `template render` | it becomes a deliverable to review |
| 2 Quick | One component, motion, shot or fix to deliver | `next --deliverable <kind>` (tier omitted = `quick`) | the owner wants directions, a design system or a review round |
| 3 Standard | One whole page, screen set, film or edit | `next --tier standard`: keeps every decision already made | the work is shared, multi-part or needs a spec |
| 4 Full | Large shared work | `next --tier full`: adds the OpenSpec change | |

A done `quick` project returns its `raise` command; use it rather than `--replace`, which starts over. A raise keeps every record but reopens the stages the new tier adds and all after them until they are recorded again; a ui or web project raised to full also needs an `openspec/changes/<id>/` directory.
Not sure which route fits: `designer-pipeline route --query "<the ask>"` names one; open only that.

## Focus a frontend change

A local edit in existing code can stay on rung 1 when no guided deliverable is requested. If already in a workflow, keep its decisions. For a bounded edit, start with the named component, its public inputs and one caller. If its path is unknown, use the project's symbol search or `designer-pipeline component locate --query OrderBook` with the actual component name. This optional lookup returns paths only. A missing filename proves nothing about exports or aliases.

- Use a prop, slot or callback at the call site when it already expresses the change. Extend the component for a missing state of the same control. Compose existing pieces first. Create a separate component for a distinct responsibility with its own behavior and reuse needs.
- Even for a functional fix, follow the next user action. Pick one risk that the change introduces. A request must respect the latest intent, a dismissed panel must leave focus somewhere useful and a changing number must keep the next target steady. Test the changed behavior and that adjacent state together. Stop when they hold.
- For a design decision use the matching original passage before choosing the change. [The lookup above](#a-visible-problem-in-an-existing-interface) selects one topic. Follow `practice.action` for the original chapter or a local action. When it returns a heading list choose the relevant heading. Use `practice.supplement` only for a local tradeoff and `practice.check` separately when verifying. [Offline topic index](references/frontend-practice.md).
- For a sluggish toolbar, use `designer-pipeline skill --reference emil/emil-design-eng --section tooltips-skip-delay-on-subsequent-hovers` and the [local intent decision](references/design-engineering.md#toolbar-intent). For a review alone give Before, After and Why without editing. Keep full audit procedures out of local edits.

## Route the task

For Native Shell (NSH) apps, including projects with `nsh.json`, NSH imports or Rust NSH crates, read [Native Shell](references/native-shell.md) before selecting a frontend stack. Keep the existing app target.

Pick one row, open what it names, and open nothing else until the task needs it.

| The task | Start here | Then |
| --- | --- | --- |
| A complete deliverable (UI, web page, film, edit) | `designer-pipeline next --project-root <project>` (starts at rung 2, quick) | [Follow `next`](#follow-next-for-a-complete-deliverable) |
| The user gave a reference page or screenshot to follow | `designer-pipeline next --project-root <project> --deliverable web\|ui --mode replicate` | [Follow `next`](#follow-next-for-a-complete-deliverable) |
| One supporting job: drawing, image placement, text fitting, comparison, motion maps | `tools/README.md` | one selected guide → its implementation/example |
| Cover, key visual, title card, banner, UI panel or title-card cut from a style pack template; a screen component (texture, HUD ring) to layer into one | `references/template-bank.md` | `template list [--style] [--kind component]` → `template render <id> [--state <name>]` (checked on render; `template check --browser` for any SVG or HTML) |
| Product UI (dashboard, settings, form, table, modal) where the brief names tactile-design or asks for a tactile, layered, quiet look | `references/tactile-product-ui.md` | opt-in direction: project `DESIGN.md` governs → decision order → parent-borrowed surfaces → remap tokens → `verify interaction` |
| Poster, information sheet or archive card about a real subject in an industrial document style ("a poster about the Tay Bridge collapse", 圭表测影信息图, Arknights / Endfield, 舟工业, 工业 VI) | `references/industrial-document-sheets.md` | at most four questions → document test → dialect → density → sheet kit spec, hand-built sheet or an `arknights-endfield` template → `template check --browser` |
| A new house style from a set of reference images (style pack draft) | `references/template-bank.md` | `template distill <provenance.csv> --images <dir> -o <dir>` (measured thresholds, archetypes, font roles, gaps; `--compare`, `--ablate`) |
| Workflow stages, UI, references, implementation and review | `references/stages.md` | the stage the task is in |
| New website, redesign, app screen (dashboard, admin, settings), visual critique | `references/taste-skill.md` | the selected route's original source |
| No direction yet: style library with rendered specimens, three-direction method, brand-asset protocol, critique guide | `references/design-direction-library.md` | the style entry or handbook it names (reference only) |
| Learn from real design systems: DESIGN.md examples and 198 brand design systems (tokens, components), compare palettes and type | `references/design-md.md` | `designmd search` / `inspect` results (inspiration only) |
| The brief names a real brand or product (logo, colours, product facts) | `references/brand-facts.md` | `DESIGN.md` Product Context and `design-system/tokens.json` |
| CSS authoring or review in any stack | `references/good-css.md` | its matched source entries |
| An existing surface to critique, polish, distill (too much on it) or make quieter (too loud) | `references/refine-intents.md` | the one section `route` names → the existing review record in `qa.md` |
| UI polish, accessibility, motion principles, shadcn/ui, browser driving | `references/ui-craft-sources.md` | a source only when a rule needs it |
| Build or review using Emil Kowalski's original skills | `references/emil-skills.md` | `skill --reference emil/<skill-name> --list` then one `--section`, or open the relevant original heading directly |
| Capture a reference's taste as a canvas, a component or idea canvas, device frames, a product photo or film of software, a UI improvement plan, `DESIGN.md` from a repository or URL | `references/ibelick-skills.md` | the one matching row → its `UPSTREAM-SKILL.md` |
| Study a visual reference (footage, stills, a site) as a canvas of real code pieces, then carry it into a component library | `references/taste-canvas.md` | `ibelick-skills.md` → `extract-taste` or `refine-taste` |
| Web treatment, section briefs, review rules W1-W7 | `references/web-direction.md` | `references/workflow-web.md` |
| Animation decisions | `references/animation-thinking.md` | see [Animation](#animation) |
| Film direction, storyboards and runtime | `references/product-film-direction.md` | see [Film and edit](#film-and-edit) |
| Reference analysis, reconstruction, scene/runtime contracts | `references/reference-spec.md` | `references/reconstruction-spec.md`, `references/scene-runtime-spec.md` |
| Captured runtime review and developer handoff | `references/runtime-review.md` | its schemas |
| Improving a design prompt or skill instruction offline | `references/gepa.md` | frozen cases and reviewable candidates |
| Installation, upgrade and skill location | `references/installation.md` | |
| Route, CLI, gate and receipt contracts | `references/pipeline-reference.md` | `designer-pipeline --help` |

To read one part of a guide, not the whole file:
`designer-pipeline skill --reference <name> --section <heading-or-anchor>` (`--list` shows the
headings; a row that says to open a file still means the whole file).
`designer-pipeline describe <command>` prints one command's usage.

Left alone, the model's default aesthetic is a warm cream background, a serif headline and a
terracotta accent. The direction stage exists to get past it: it makes real directions from designers,
real work and a style roulette, and checks them against the user's recent deliveries
([design-direction-library.md](references/design-direction-library.md)). That look is not banned;
it must be chosen, not defaulted to.

When a direction or review needs a judgment call, use [Design judgment](references/emil-tutorials.md#design-judgment). Bring your own eye to the work. Separate the source principle, your preference and the owner’s decision.

## Follow `next` for a complete deliverable

Start with `designer-pipeline next --project-root <project>`. It returns one action at a time: do
the returned `run`, ask the returned `ask` question and record the reply with its `record` command,
or report the returned `done` evidence. An ask's `first`, when present, is a step to do before
asking `question`; its `correction` command records the owner's "no" (it becomes a rule) and its
`skip` command records a skip you stated. A `run` action's `command` is only an executable command,
already spelled `node <absolute path>/designer-pipeline.cjs ...` (the CLI is not on PATH); its
`instruction` is the prose to follow, and a `run` with no `command` is an instruction alone. Obey
prior user rejections in `rules`; apply each gate finding's `fix` and rerun its check before
showing a draft. A returned `blocked` action (exit 2) names what is missing in `blocker` and
`instruction`; ask the user for it and never work around it.

- **Owner taste:** start from the `taste` that `next` returns and weigh it against what this work is for.
  Whenever the owner takes one version over another, says they like something, or corrects how it looks,
  moves or reads, record it in the same turn with `designer-pipeline taste verdict`, in their words, inside
  or outside the workflow: `--over` for what they passed over, `--occasion` for what it is for, `--stated`
  when they said it as a rule. Corrections alone teach what to avoid and never what is good. Before showing
  them two or more versions in conversation, lock which one they will take with `taste forecast`
  ([taste-rules.md](references/taste-rules.md)).

For a new complete deliverable, choose its kind and tier from the request; let the user override.
Omitted, the tier is `quick` (a film with a bound Stage 0 plan is `standard`); raise it with
`next --tier standard|full` when the work needs more.
Use `--mode replicate` when reproducing a supplied reference: for ui and web, `next` first has you
extract the reference into DESIGN.md and MOTION.md (and the design-system package), checks them
itself, and asks the owner to confirm what is borrowed before anything is built. `quick` covers one
motion, shot, component or fix; `standard` covers one whole deliverable with its applicable brief,
concept and draft decisions; `full` adds the expanded planning and evidence workflow, including the
OpenSpec change required by `next`. In this repository,
behavior changes always use an OpenSpec change. Preserve any stronger change process required by a
user project. If a new project needs a deliverable or tier, answer the `next` question and use the
`record` command it returns to initialize the existing workflow.

Keep using `next` and `decide` as returned. Native implementation subtasks use
`next --change-root <change> --plan <tasks-plan>` and the matching `decide`; technical task
completion remains separate from the owner's visual acceptance. See
`references/stages.md#stage-4-tasks` for task inputs, output snapshots, checks, and receipt lineage.
The `film`, `edit` and `web` workflows selected by `next` each have a matching
`references/workflow-*.md`.

For a supporting task, stop when the requested support is complete in its current workflow. These
tools do not require a film project, narration, a fixed canvas, or a particular subject or style.

## Keep evidence and acceptance honest

- Follow the [QA verification method](references/qa-checklist.md#run-verification) before completion.
- Inspect the actual requested surface and relevant evidence. Motion also needs playback; a
  screenshot alone does not verify it.
- Gates report technical checks such as component conformance and fidelity evidence. They never
  grant creative or visual acceptance. Ask the owner about the actual output at the workflow's
  review points and record accept/reject only from their reply.
- Every `decide` names its recorder: `--by owner` only for the owner's own words in this
  conversation, `--by agent` only where the delegation `next` shows hands you that checkpoint.
  A `selfCheck` run is yours to check and record; ask the owner during it only about a trade-off
  they have not settled, and record their answer with `--by owner --tradeoff`. Never record a
  "no" yourself. Speak to the owner in the action's `language`. Final acceptance is always the
  owner's, at every tier. Before that review, say what is weakest, what you gave up, what you
  cannot judge and what you took away (`next --weakest … --gave-up … --unsure … --removed …`) and tell the owner. Start a deliverable with
  `next ... --assisted-by <your tool and model>`; reaching done renders
  `.design-pipeline/diligence.md`, the record of who decided what (`designer-pipeline diligence`).
- Preserve source, snapshot, policy digest, receipt and downstream evidence lineage. Changed or
  failed evidence stays open or invalidates dependent evidence under the existing workflow.
- Record asset licenses; non-commercial material does not ship in commercial work.

## Find a missing method

During planning, production and rendered review, identify unmet visual goals and missing methods.
Use the project and bundled tools first; when they do not cover the need, proactively follow
[design capability discovery](tools/open-source-design.md) to find and inspect relevant open-source
implementations, test a bounded study and integrate the useful part. Do not wait for the user to
name a repository. This is triggered by the work's needs, not a required search for every edit.

## Route details

### Taste, CSS and UI craft

- **Built-in Taste skill:** `references/taste-skill.md` routes new websites, existing-project
  redesign, app screens and critique to the one packaged tasteskill v2 source. Read the selected
  route's original source; no external Taste installation is required. Project/user design,
  accessibility and CJK rules govern adaptation; its inspector findings about taste are advisory.
- `references/good-css.md` is the complete built-in CSS practice library, with project adaptations
  and offline specimens.
- `references/ui-craft-sources.md` is the project rule index: the measured page audit
  (`verify interaction`, required in web `probe` and for every dashboard or board; it opens each
  tab and scrolls each list), the `UC-` review checklist and the pinned
  sources plus React Doctor as provenance.
- Complex explanation, architecture, decision comparison or handoff that benefits from diagrams:
  `tools/answer-me-with-html/README.md` for an offline doc/paper explanation and manual feedback.
  Use only when helpful, not for every answer; disclose embedded source before sharing.

### Web components

Web component-source choice before build and source manifest: `references/workflow-web.md#components`
and `#build`; index routing/search: `references/pipeline-reference.md#design-system-knowledge-and-adoption`.
Load only returned component-source entries and their needed pointers, not the whole catalog.

### Animation

Start with `references/animation-thinking.md` and, when required by the route,
`references/animation-opportunity-and-review.md`. For ordinary UI state changes, also read
`references/ui-transition-rules.md` before selecting effects and during rendered review.
To name an effect from a loose description ("what's it called when…", 这个动效叫什么), use
`references/motion-vocabulary.md`; `route` selects it as the `motion-vocabulary` job.
When the project already uses shadcn/ui, Radix UI, Base UI, React Aria or reka-ui, or the brief
names Animate UI, read `references/animate-ui.md` before writing motion by hand: it lists the
animated primitives and registry components that install into the project.
For scenario/mechanism discovery, use `references/motion-recipes/README.md`: the full offline
gallery covers basic/web/game/text/scene studies alongside the four state-owned specimens.

### Film and edit

- Direction and storyboards: `references/product-film-direction.md` and
  `references/film-choreography/`.
- Built-in Cinetic/Product Film methods: `references/film-methods.md` for explicit film/loop
  selection, real brand/component discovery, full technique recipes and the maintained
  `film methods` preparation/motion adapter. Keep ordinary UI/CSS on its existing route.
- Prompt Motion template library: `references/prompt-motion/README.md` for indexed cases,
  curated recipe inputs and invariants; `film templates` provides offline read-only search/detail.
- Runtime and audio: `references/hyperframes.md`, `references/film-blender.md`,
  `references/film-score.md`, `references/audio-gate.md`, `references/composition-gate.md`.
  You cannot hear: report the audio gate's numbers, and for effects or listening use earshot when
  `doctor` lists it (`references/audio-gate.md#listening-and-effects-with-earshot-optional`).
- PV/MAD edits: `references/film-edit.md`.

### Editable values

When the owner should tune durations, colours, copy or looks without editing code, in a film or
a page: `tunables init|check|set|probe|panel` and `references/tunables.md`.

### Captured runtime review

`runtime-review build|check|record` uses `references/runtime-review.md` with
`references/schemas/runtime-review.schema.json` and `references/schemas/runtime-review-feedback.schema.json`.
A captured review is not live verification, a hash match does not certify the producer, and a
recorded Feedback is not resolved.

### Upstream bundles

Follow the selected route in `references/pipeline-reference.md#companion-skills` and the capability
registry; load only the returned source needed for this task. Bundled source remains reference
material unless an existing governed route permits adaptation or execution.

Every command: `designer-pipeline --help`.

For product screens (forms, tables, panels, dialogs), read
[task, structure and hierarchy](references/ui-structure.md) first: write a task card per task,
rank the screen from it, prove behaviour with journey and audit probes, and judge prominence on
the real render. Leaving a screen that already reads correctly unchanged is a valid result. Keep
the current tier and scope; for a quick fix apply only the affected part.
