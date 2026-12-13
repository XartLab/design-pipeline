# TaskRow

One managed unit per row: code, name and state, its trace over the shift, its value, and a load bar along the row's bottom edge.

## Provide

Unit id, name, state and note, series, value and unit, load 0–100.

## When to use

The unit list of the run center; any list of things that run.

## States

- Hover: `row-sel` fill.
- Over limit: left `bar` in `alert`, trace, value and load bar in `alert`, the note says what and how far.
- Idle with no trace: 尚未开始 in `ink-dim`.
- The load bar is a `meter` with its value.

## Don'ts

- Never an accent in a row: accent is for the one current or actionable thing.
- Never truncate the alert note; let it wrap.
