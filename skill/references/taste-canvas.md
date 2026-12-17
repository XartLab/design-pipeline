# Taste canvas route

Use this route to study a visual reference (site, image, video footage or app) and turn it into a
canvas of real code pieces, then carry what it teaches into the target library. It sits on the
vendored `extract-taste` and `refine-taste` skills of [ibelick/skills](ibelick-skills.md); open
their `UPSTREAM-SKILL.md` for the steps. This file only records what this project changes.

## When

- The owner points at a reference and wants its look as working pieces, not a description.
- The reference is footage or a set of stills with designed shots (interface graphics, title
  cards, timers). Choose the footage first ([extract-taste from a video](ibelick-skills.md#extract-taste-from-a-video)).
- A canvas already exists in `taste/<slug>/` and the owner asks for changes: use `refine-taste`.

Not for a plain page replication (use `next --mode replicate`) or for components with no reference.

## Adaptations

1. **Report in Chinese.** The skill's closing report and the canvas notes the owner reads are in
   Chinese. Measured values, token names and code stay as the skill writes them.
2. **The canvas is a study artifact.** It is not the deliverable. The reusable output is components
   in the target library (for KatanaUI, `src/motion/instrument/`; for this project's template bank, a
   style pack plus one screen component per distinct piece, see [template-bank.md](template-bank.md)), built from the canvas's measured
   values and rules. Name each canvas piece that becomes a component and the PR that carries it.
3. **Copyrighted references stay out of the repository.** Reference images and video frames are kept
   private (ignored `.design-pipeline/` or a private folder), as the crisis-command kit does. Only
   measurements, the canvas's own original code and source URLs are committed. Name no work, studio
   or character in paths, file names or page text; the header says "the show".

## Output checks

- The canvas runs on an unchanged copy of the packaged `canvas.js` and `annotate.js`.
- No reference image or frame is among the committed files.
- The source list holds URLs only, with the licence of each code source stated. Do not copy GPL code
  or footage.

Worked example: [`examples/monitor-taste-canvas/`](../../examples/monitor-taste-canvas/); its pieces are
the `monitor-graphics` style pack and its 16 components in the template bank.
