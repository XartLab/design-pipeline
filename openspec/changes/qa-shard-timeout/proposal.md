## Why

`CI / qa-and-package (3)` has been cancelled at its 25-minute limit on every run of `main` since 2026-12-07 (six consecutive runs, including the merges of #434 and #436), so `main` has no complete green CI and pull requests cannot show one either. The job is not hung: its log shows tests passing until the limit stops it.

Measured on run 48473082376 (head `551ffb59`): shard 3 had run 1627 s of tests when it was cancelled at 1516 s of wall time. Almost all of that time is one file, `tests/interaction-audit.test.cjs` (2676 lines, 67 tests), whose browser tests take 20-97 s each and run one after another inside the file. Round-robin partition by manifest position puts that file in shard 3 today; on 2026-12-07 it sat in shard 2, which took 1446 s of its 1500 s limit. A limit that sits this close to the runtime of one file fails whenever the file grows or moves.

## What Changes

- `.github/workflows/ci.yml`: `qa-and-package` `timeout-minutes` goes from 25 to 60, so the shard that holds `interaction-audit.test.cjs` can finish and show its real result.
- Task 2.3 of `shard-qa-ci` (record per-shard times and rebalance) is closed by recording the measurement above and the follow-up: split `interaction-audit.test.cjs` into several files so the partition can balance it.

## Impact

- No QA code, gate, receipt, schema or test file changes. A shard that really hangs is still stopped, 35 minutes later than before.
- The limit is a stopgap. The durable fix is splitting the file; it needs its own change because it moves 67 tests and the shared helpers they use.
