## Why

The owner wants an equivalent of every one of Emil Kowalski's skills, the 21 public ones and the 23 named on the aiforui.dev course page, built the pipeline's way (2026-12-12). `docs/research/emil-skills-parity.md` found most of them present but hidden behind the 16 KB entry and the `next` workflow, some partial, and four missing. Emil ships one job per command with a visible result; the pipeline answers with receipts.

## What Changes

- `commands.json` gains `parity` (the 44 source skills, and the one covered in another repository) and a `counterparts` list on each command; every source skill has exactly one counterpart here or a named home elsewhere. Seven existing commands take their counterparts; 34 new commands are added as planned and built module by module.
- Each built counterpart is the pipeline's own: computed where the rule can be measured (geometry, timing, contrast, performance), judged otherwise and labelled so; its result is something to look at or act on (a fix list, a before/after, a switcher, a slowed recording), not only a receipt; it names only the guides and tools its job needs; its ablation is recorded, `not yet` included.
- New knowledge the pipeline lacked (Apple's interface principles, engineering vocabulary, visual vocabulary) is written from primary public sources in our words; nothing from the paid course is used, and only the course's skill names are known.

## Capabilities

- `design-pipeline`: ADDED `Every parity skill has one counterpart`.

## Reuse

- The command layer (`add-command-layer`), its generator and test, the existing guides, `verify interaction`, `verify interrupt`, `verify shift`, the motion vocabulary, the component-source catalog and the effect catalog. No new gate or receipt schema. Two additions where nothing existed: `route --query ... --commands` returns one command (keywords in `skill/commands/command-routes.json`, English and Chinese), and `skill/scripts/capture-motion.cjs` slows and steps Web Animations frame by frame (`lapse`) and counts dropped frames under CPU throttling (`perf`), because no tool could do either. Five new guides: `apple-design.md`, `design-vocabulary.md`, `engineering-vocabulary.md`, `toast.md`, `native-motion.md`.

## Impact

- Four module PRs: motion, visual, interaction, workflow. Ablation per command follows in task 6.
