# Emil Kowalski's skills

Every public skill of Emil Kowalski's emilkowalski/skills ships byte-preserved in the `emil-skills`
bundle, with his two cheatsheets. They are the taste reference for the commands that are their
counterparts: the command measures what can be measured, and his skill is what the rest is judged
against. Open only the row the command names.

- Source: [emilkowalski/skills](https://github.com/emilkowalski/skills/tree/8191efe18fc813cc77854c0b7dc10960d18130fa), MIT, `Copyright (c) 2026 Emil Kowalski`.
- Integrity: `vendor/emil-skills/manifest.json` lists every file with its size, Git blob id and
  SHA-256, and `sources.lock.json` pins the revision; `npm run sources:update` follows upstream.
- Cheatsheets: `vendor/emil-skills/upstream/ui-cheatsheet.md` (interface details: problem, fix) and
  `vendor/emil-skills/upstream/performance-cheatsheet.md` (performance: problem, fix).
- His paid course is not here: for its skills only the names are known, and the counterparts judge
  by the cheatsheets and the pipeline's own guides.

## Tutorials

Use [Emil tutorials and local references](emil-tutorials.md) for the matching worked exercise and original reading. Keep the existing command as the entry point.

## Skills

Dispositions:

- `guided` means a pipeline command sends you to the skill as its taste reference.
- `rules held` means the pipeline holds the skill's content as its own data; the file ships for comparison.
- `not routed` means nothing routes to the skill.

| Skill | Use it when | Entry | Needs | Disposition |
| --- | --- | --- | --- | --- |
| `animate` | Building one animation and deciding purpose, trigger, curve and duration in order; the taste reference for `/motion`. | `vendor/emil-skills/upstream/skills/animate/UPSTREAM-SKILL.md` | The page or source the command is working on. | `guided` |
| `animate-expo` | Motion in React Native or Expo; the taste reference for `/native-motion`. | `vendor/emil-skills/upstream/skills/animate-expo/UPSTREAM-SKILL.md` | React Native or Expo source. | `guided` |
| `animation-performance` | Keeping motion inside the frame budget; the taste reference for `/motion-perf`. | `vendor/emil-skills/upstream/skills/animation-performance/UPSTREAM-SKILL.md` | The page or source the command is working on. | `guided` |
| `animation-vocabulary` | Its glossary is held as `motion-vocabulary.json`; open it to check a term against the original. | `vendor/emil-skills/upstream/skills/animation-vocabulary/UPSTREAM-SKILL.md` | Nothing. | `rules held` |
| `apple-design` | Fluid, physical, gesture-driven motion on the web; the taste reference for `/apple`. | `vendor/emil-skills/upstream/skills/apple-design/UPSTREAM-SKILL.md` | The page or source the command is working on. | `guided` |
| `ask-emil` | Routes among this repository's skills; the pipeline's `/ask` routes among its own commands instead. | `vendor/emil-skills/upstream/skills/ask-emil/UPSTREAM-SKILL.md` | The page or source the command is working on. | `not routed` |
| `ask-sonner` | Toasts built with the Sonner library; the taste reference for `/toast` when the project uses Sonner. | `vendor/emil-skills/upstream/skills/ask-sonner/UPSTREAM-SKILL.md` | A project using `sonner`. | `guided` |
| `break-ui` | Worst-case data against one piece of UI; the taste reference for `/break`. | `vendor/emil-skills/upstream/skills/break-ui/UPSTREAM-SKILL.md` | The page or source the command is working on. | `guided` |
| `choreograph` | Several elements moving as one group; the taste reference for `/choreograph`. | `vendor/emil-skills/upstream/skills/choreograph/UPSTREAM-SKILL.md` | The page or source the command is working on. | `guided` |
| `emil-design-eng` | The design-engineering bar for polish, components and motion decisions; the taste reference for `/craft`. | `vendor/emil-skills/upstream/skills/emil-design-eng/UPSTREAM-SKILL.md` | The page or source the command is working on. | `guided` |
| `find-animation-opportunities` | Where motion is missing and where it must not be added; the taste reference for `/find-motion`. | `vendor/emil-skills/upstream/skills/find-animation-opportunities/UPSTREAM-SKILL.md` | The page or source the command is working on. | `guided` |
| `fix-layout-shift` | Content that jumps as fonts, images or data arrive; the taste reference for `/shift`. | `vendor/emil-skills/upstream/skills/fix-layout-shift/UPSTREAM-SKILL.md` | The page or source the command is working on. | `guided` |
| `gestures` | Drag, swipe and sheets that track the finger; the taste reference for `/gestures`. | `vendor/emil-skills/upstream/skills/gestures/UPSTREAM-SKILL.md` | The page or source the command is working on. | `guided` |
| `improve-animations` | An ordered audit of every animation in a codebase; the taste reference for `/improve-motion`. | `vendor/emil-skills/upstream/skills/improve-animations/UPSTREAM-SKILL.md` | The page or source the command is working on. | `guided` |
| `interrupt-ui` | Animations interrupted halfway; the taste reference for `/interrupt`. | `vendor/emil-skills/upstream/skills/interrupt-ui/UPSTREAM-SKILL.md` | The page or source the command is working on. | `guided` |
| `learn-taste` | Turning a session's corrections into rules; the taste reference for `/learn`. | `vendor/emil-skills/upstream/skills/learn-taste/UPSTREAM-SKILL.md` | The page or source the command is working on. | `guided` |
| `mobile-native` | A web app that should feel installed on a phone; the taste reference for `/mobile`. | `vendor/emil-skills/upstream/skills/mobile-native/UPSTREAM-SKILL.md` | The page or source the command is working on. | `guided` |
| `pick-ui-library` | Choosing a library instead of hand-building; the taste reference for `/pick-library`. | `vendor/emil-skills/upstream/skills/pick-ui-library/UPSTREAM-SKILL.md` | The page or source the command is working on. | `guided` |
| `prototype` | Several versions of one piece behind a picker; the taste reference for `/prototype`. | `vendor/emil-skills/upstream/skills/prototype/UPSTREAM-SKILL.md` | The page or source the command is working on. | `guided` |
| `remove-animations` | Motion an interface does not need; the taste reference for `/quiet`. | `vendor/emil-skills/upstream/skills/remove-animations/UPSTREAM-SKILL.md` | The page or source the command is working on. | `guided` |
| `review-animations` | A strict review of motion code; the taste reference for `/review-motion`. | `vendor/emil-skills/upstream/skills/review-animations/UPSTREAM-SKILL.md` | The page or source the command is working on. | `guided` |
| `write-swift` | Writing Swift for a native app; no pipeline command uses it yet (`/swift` is planned). | `vendor/emil-skills/upstream/skills/write-swift/UPSTREAM-SKILL.md` | Swift source. | `not routed` |

## Precedence

A measured result wins over the reference: when a check passes and his skill would judge it
differently, report both, and the owner decides. A judgment taken from his skill says so (`after
emil-skills/<skill>`). His wording stays in his files: summarize, never paste it into project
documents.

## Execution boundary

The pipeline runs none of these files, and an agent runs none either: every file in the bundle is
read-only data. No command, gate, receipt or check depends on them.
