# Browser checks read the same on every machine

## Why

Issue #414: `npm test` was red on a developer machine while CI was green. The 17 failures the issue
lists no longer occur on `main` (4346723a); ten others did. Each came from the host, not the page:

- **GPU canvas.** With hardware acceleration the same drawing gave 5 different pixel results in 5
  loads, 1 with the software canvas. `art-motion` render then rejected correct drawings with "cold/reordered
  frame mismatch", for users too.
- **GPU rasterization.** `template check --browser` read a poster label at 2.6:1 that software
  rasterization reads above 3:1.
- **Dark mode.** Headless Chrome follows the operating system theme, so a page with `light-dark()`
  was checked in whichever theme the machine used.
- **Default font.** On a Chinese Windows `sans-serif` is Noto Sans SC, whose 24px line box alone meets
  the target size three fixtures expected to fail.
- **Wrong cause.** The layout-shift pass blamed a button's own text when a late image pushed it 200px
  while its web font changed its width slightly.

## What changes

- `art-motion` render draws on the software canvas.
- `template check --browser` uses software rasterization and measures the light theme.
- The layout-shift pass reports `pushed` when an element moved further than it grew.
- The ablation variant builder names skill files git does not track instead of leaving them out.
- Test fixtures that depend on font metrics name their font.

## Not included

- A dark-theme pass for `template check --browser`.
- The CI skips tracked in #305.
