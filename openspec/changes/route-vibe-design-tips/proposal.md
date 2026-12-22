# Route requests to whole Vibe Design Tips

## Why

The repository studied Kubai's Vibe Design Tips on 2026-12-06 (`docs/research/vibedesign-decomposition.md`)
and split each tip into atoms: rules, parameters and checks. Only the computable part reached the
skill, as functions in `references/math-first-rules.md`. The materials, effects and motion half
had no entry at all, and what did arrive had lost the tip's shape: the questions it asks first,
its concrete defaults, its report, its own check list and its live demo.

Kubai now publishes the tips as an installable skill, `kubai-design-tips` (30 tips and 2 notes at
version 2026.12.14). Each tip is one complete prompt written to be followed whole.

## What changes

- `command-routes.json` gains a fourth practice basis, `companion`. A companion practice names one
  tip file of the installed skill and its action is to read that whole file and follow it. 32
  practices cover every tip and note, attached to the command whose job they belong to.
- The router validates that a companion practice names its tip and that its action points at that
  file, so a tip cannot be retold or shortened here.
- `companion-capabilities.json` lists `kubai-design-tips` as an optional companion with its
  install line. The upstream repository carries no licence file, so its text is not vendored; the
  installed copy is the source and updates with upstream.
- The guide page shows each companion request with a link to the tip's live demo.

## Not changed

Bundled practices keep their place and their order. A command's first practice is still its own;
a companion practice is chosen only when the request names what the tip is about.
