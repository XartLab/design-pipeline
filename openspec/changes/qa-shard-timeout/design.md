# Design

## Why raise the limit instead of rebalancing now

The partition is by manifest position modulo 3, and one file holds most of the browser time. No assignment of whole files can balance a single 25+ minute file: the shard that holds it is at least as slow as the file. Rebalancing therefore needs the file split first.

## Why 60 minutes

Observed: 1446 s (shard 2, 2026-12-07) and more than 1627 s (shard 3, 2026-12-10, still running when stopped). The file's remaining tests were not measured. 60 minutes leaves room for those and for slower runners; the first run after this change records the real shard times, and the limit is lowered to about twice the slowest shard once the file is split.

## What stays

- `fail-fast: false`, the three-way matrix, the concurrency group that cancels superseded pull-request runs, and `windows-path-regressions` (30 minutes) are unchanged.
- A shard that hangs is still bounded; the limit only moves.
