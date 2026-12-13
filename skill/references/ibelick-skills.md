# ibelick skills

Every skill of Julien Thibeaut's ibelick/skills ships byte-preserved in the `ibelick-skills`
bundle. Pick the row below that matches the task and open its entry file. Open nothing else from
the bundle until that skill asks for it.

- Source: [ibelick/skills](https://github.com/ibelick/skills/tree/9cbc21ecaadc099e4ba6478b051b615cbe9d066a), MIT, `Copyright (c) 2026 Julien Thibeaut`.
- Integrity: `vendor/ibelick-skills/manifest.json` lists every file with its size, Git blob id and
  SHA-256, and `sources.lock.json` pins the revision.

## Skills

Each row has one of three dispositions:

- `guided` means the pipeline sends you to the skill when the task matches. Follow its entry file
  under the [execution boundary](#execution-boundary) and the [precedence](#precedence) below.
- `rules held` means this project holds the skill's rules as its own audit codes and review rows
  ([record](ibelick-ui-skills.md)). The file ships for comparison only.
- `not routed` means the skill ships with the bundle, but nothing routes to it and the pipeline
  runs none of its files.

| Skill | Use it when | Entry | Needs | Disposition |
| --- | --- | --- | --- | --- |
| `extract-taste` | Capture the taste of a reference (site, image, video or app) as a canvas in real code: palette, fonts, type scale, a signature piece and key elements. Also for building in the style of a reference, or from a canvas already in `taste/`. | `vendor/ibelick-skills/upstream/skills/extract-taste/UPSTREAM-SKILL.md` | Node 18+ and a Chromium-based browser (Chrome, Edge, Brave, Chromium or `CHROME_PATH`) for `measure.mjs`. ffmpeg for a video source. Without a browser the skill reads values by eye and says so. | `guided` |
| `create-canvas` | Explore, compare and iterate on ideas on a freeform canvas of live previews inside the project. | `vendor/ibelick-skills/upstream/skills/create-canvas/UPSTREAM-SKILL.md` | The project's framework, components and design tokens. Ask before adding a dependency or changing shared code. | `guided` |
| `component-canvas` | Show existing components and their variants on a pan-and-zoom canvas without changing the components. | `vendor/ibelick-skills/upstream/skills/component-canvas/UPSTREAM-SKILL.md` | The project's framework and components, unchanged. Ask before adding a dependency or a component. | `guided` |
| `create-design-md` | Write or update `DESIGN.md` from an existing product repository, or draft one from a public URL. | `vendor/ibelick-skills/upstream/skills/create-design-md/UPSTREAM-SKILL.md` | Repository mode needs the repository. URL mode needs a browser that renders the page at desktop and mobile widths. `npx @google/design.md` runs `spec`, `lint`, `export` and `diff`. | `guided` |
| `device-frames` | Put a screenshot, recording, page or component in a phone, foldable, tablet, watch, laptop, monitor or browser frame. | `vendor/ibelick-skills/upstream/skills/device-frames/UPSTREAM-SKILL.md` | The project's tools: CSS and SVG, and an image or video renderer when the output is a file. The skill checks what is available first. | `guided` |
| `filming-software` | Make a product film of software: real pages on a real screen, camera moves and hard cuts, rendered frame by frame to MP4. | `vendor/ibelick-skills/upstream/skills/filming-software/UPSTREAM-SKILL.md` | Headless Chrome and ffmpeg with libx264. Frames are built with `photographing-software` and `device-frames`. | `guided` |
| `photographing-software` | Make a product photo of software on a laptop, display, tablet or phone, with depth of field, room light and a film finish. | `vendor/ibelick-skills/upstream/skills/photographing-software/UPSTREAM-SKILL.md` | A WebGL renderer such as three.js in a headless browser, which also captures the page. Ask before adding it. | `guided` |
| `improve-ui` | Audit one product surface against its own design evidence and write implementation plans for another agent. | `vendor/ibelick-skills/upstream/skills/improve-ui/UPSTREAM-SKILL.md` | The product repository, read only. Rendered evidence only when the user gives it or asks for it. Plans go under `design-plans/`. | `guided` |
| `fixing-accessibility` | Add a control, form or dialog, or review WCAG issues: labels, keyboard, focus, contrast and form errors. | `vendor/ibelick-skills/upstream/skills/fixing-accessibility/UPSTREAM-SKILL.md` | The page or component source. Report findings the way [UI craft](ui-craft-sources.md#fixing-accessibility) says, not in the skill's own report shape. | `guided` |
| `baseline-ui` | Check a held rule against its original text. | `vendor/ibelick-skills/upstream/skills/baseline-ui/UPSTREAM-SKILL.md` | Nothing. | `rules held` |
| `fixing-metadata` | Check a held rule against its original text. | `vendor/ibelick-skills/upstream/skills/fixing-metadata/UPSTREAM-SKILL.md` | Nothing. | `rules held` |
| `fixing-motion-performance` | Check a held rule against its original text. | `vendor/ibelick-skills/upstream/skills/fixing-motion-performance/UPSTREAM-SKILL.md` | Nothing. | `rules held` |
| `refine-taste` | Compare a saved taste canvas with its source and save requested refinements as a new version. | `vendor/ibelick-skills/upstream/skills/refine-taste/UPSTREAM-SKILL.md` | An existing canvas and its source reference. | `guided` |
| `session-reels` | Turn past coding-agent sessions into a local web feed of short reels, one per session, with MP4 export. | `vendor/ibelick-skills/upstream/skills/session-reels/UPSTREAM-SKILL.md` | Node 22.18+ (or 23.6+) on macOS or Linux. Export also needs Chrome and ffmpeg. | `not routed` |
| `ui-skills-root` | Pick UI skills through the `ui-skills` CLI. | `vendor/ibelick-skills/upstream/skills/ui-skills-root/UPSTREAM-SKILL.md` | `npx ui-skills`, which fetches the CLI package over the network. | `not routed` |

## Execution boundary

The pipeline runs none of these files, and no gate or receipt depends on them. One `next` step
reads them: the replicate extract step names `measure.mjs` by its path, compares a taste canvas
with the packaged `canvas/` files, and stops with a reinstall fix when a file it needs is missing
([extract-taste output](#extract-taste-output)).

An agent may run one file from the packaged copy:
`vendor/ibelick-skills/upstream/skills/extract-taste/measure.mjs`. It uses Node built-ins only and
starts a local Chromium-based browser. Run it from the project root as
`node <skill-root>/vendor/ibelick-skills/upstream/skills/extract-taste/measure.mjs <command> ...`,
where `<skill-root>` is the installed `design-pipeline` folder. Its commands are `site`, `image`,
`grid`, `crop`, `pick`, `check` and `shot`. Run it with no command to print their arguments.

- Write its scratch output under the project's ignored `.design-pipeline/`, for example
  `.design-pipeline/taste-measure/<slug>`.
- If it finds no browser, set `CHROME_PATH` to the browser that `designer-pipeline doctor`
  reports.
- `extract-taste` copies `canvas/canvas.js` and `canvas/index.html` into the canvas folder. The
  copies run in the browser that opens the canvas. Never edit the packaged files.

Every other file in the bundle is read-only data. The `session-reels` scripts and test ship with the
bundle, and nothing runs them. The `npx ui-skills` commands of `ui-skills-root` are not run.
Several skills ask before adding a dependency. Keep that rule: install nothing without the user's
approval.

The source test fails when the script named in this section differs from `boundary.agentMayRun`
in the bundle manifest.

## extract-taste output

The skill writes its canvas to `taste/<slug>/` at the project root (`index.html` and `canvas.js`),
unless the user names another folder. An image reference is kept beside it as `source.<ext>` with a
`.gitignore`, so it is not committed. Keep that layout.

The canvas is direction input. It is not gate evidence, a receipt or Visual Acceptance. It does
not replace the replicate workflow: for `--mode replicate`, `next` still has you run
`reference extract` and complete `palette-evidence.json` from it.

Replicate uses the skill directly ([workflow-web.md](workflow-web.md#extract)). For a live page, its
extract step has you run `measure.mjs site` after `reference extract`. For an image, it has you run
`measure.mjs image`. For a video, it requires the [footage record](#extract-taste-from-a-video)
before you measure. You write the draft `DESIGN.md` and `MOTION.md` from the measured values. A
canvas is optional there. When one exists in `taste/<slug>/`, it must run on an unchanged copy of
`canvas.js`, and its `index.html` must not be the unchanged example. The owner sees the canvas, and
the extraction confirmation binds it. Editing, adding or removing a canvas asks the owner again.

## extract-taste from a video

A canvas holds only what its footage shows. Choose the footage before you measure it.

- **Measure the designed shots.** Use the stretch where design is on screen: interface screens,
  title cards, graphics and type. A trailer of character and scenery shots yields a few title
  cards and little else. Measure a cut of the designed shots (20 seconds is enough) or their time
  ranges, never the whole trailer.
- **Replicate requires the choice in writing.** In `--mode replicate`, `next` keeps the extract
  step open for a video reference until `reference-evidence.json` holds `footage`: `sourceFps`,
  and `ranges` of `{startSec, endSec, reason}` with a one-line reason each. Ranges over the whole
  video need `wholeSourceReason`. The owner sees the footage when they confirm the extraction
  ([workflow-web.md](workflow-web.md#extract), [reference-spec.md](reference-spec.md#measured-footage)).
- **One canvas per edition.** A series and its later films, or a game's trailer and its interface,
  are different looks. Give each its own canvas and name the edition in the title.
- **Source piece.** Save a contact sheet of the chosen stretch at 2 fps as `source.png`. One
  frame does not show a video.
- **Frame rate.** Extract at the source frame rate (`ffprobe` reports `r_frame_rate`), not the
  `fps=10` of the skill's Video row. In replicate, `footage.sourceFps` records it and
  `reference check` refuses a rate ffprobe does not read. At 10 fps a one-frame flash in 24 fps
  footage is usually missed, and every timing rounds to 100 ms. Before counting frames, look for
  repeated or blended
  frames: 29.97, 48 and 60 fps uploads often carry 24 fps content. Give timings in source frames.
- **Flashing.** Slow any loop that flashes more than three times a second in the source to below
  that, and put the source frame counts in its caption.
- **More than 14 pieces.** `check` accepts 6 to 14 pieces. Split a larger reference into several
  canvases by subject, each with its own signature.
- **Motion is not checked.** `check` and `shot` capture one frame, and a browser that reports
  reduced motion renders the loops still. Record the loops or say that motion was not checked.

## Reading the upstream text

- Each upstream `SKILL.md` is stored as `UPSTREAM-SKILL.md` with unchanged bytes. An upstream link
  to `SKILL.md`, such as `../create-canvas/SKILL.md` in `extract-taste`, means the
  `UPSTREAM-SKILL.md` in that folder.
- A link to `ui-skills.com/skills/ibelick/<name>` names a skill in this bundle. Read its folder
  here instead of fetching the page.

## Precedence

- User decisions, the project `DESIGN.md` and `MOTION.md`, and the stage contracts that `next`
  returns govern these skills.
- In a complete deliverable, write `DESIGN.md` when the `next` action asks for it, and follow that
  action over the steps of `create-design-md`.
- A product film keeps the pipeline's film route: [product film direction](product-film-direction.md),
  `next` and its gates. `filming-software`, `photographing-software` and `device-frames` supply
  methods inside it.
- Record results in the existing review or QA record. Report Component Conformance and Visual
  Acceptance separately. No skill output grants either.

## Keeping it current

`npm run sources:update` moves the `ibelick-skills` lock entry to upstream HEAD and imports the
whole `skills/` folder again. A skill folder that upstream adds is imported without a scope change.
The source test then fails until the folder has a row in the table above with a disposition. An
upstream change that removes a file this guide cites stops the update.
