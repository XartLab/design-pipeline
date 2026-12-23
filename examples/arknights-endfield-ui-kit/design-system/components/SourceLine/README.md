# SourceLine

The status bar: the latest event on the left line, the data source on the right with a stale marker when a feed is late.

## Provide

The latest event; source text; optional stale source and time.

## When to use

At the bottom of every data screen.

## States

- Stale: `caution` lamp and words 过期 · time · source.
- Fresh: the source line alone.

## Don'ts

- Never clear or fake values when a feed is late: keep them and mark the source.
