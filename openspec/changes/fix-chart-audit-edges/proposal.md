## Why

The independent review of the chart honesty audit (#578) left four reproduced edge cases (#586):

- a hollow dot filled with a tinted near-black or near-white passes with any number of stroke hues;
- a SMIL animation with a finite `repeatDur` is read as over after one simple duration, so a moving
  mark can fail as a distortion;
- a very small value drawn at a minimum bar length is reported as an axis that starts below 0;
- 3000 path marks compared by area take over 10 seconds.

## What Changes

- On a mark whose fill is near black or near white, `audit.chart-hues` also counts the hued stroke or
  border apart and takes the larger count. A mark filled with a category colour counts by its fill, as
  before.
- A SMIL mark counts as moving for its active duration: the shorter of `repeatCount` simple durations
  and `repeatDur`.
- When every bar off the scale is longer than its value, all equally long and at most a tenth of the
  longest, the finding names a minimum length.
- Path and polygon shapes are compared by their data scaled to their own box; outlines are sampled
  only when the data differs.

## Impact

`skill/scripts/interaction/audit-page.cjs` and one row of `skill/references/math-first-rules.md`. No
new code, declaration, threshold or receipt field.
