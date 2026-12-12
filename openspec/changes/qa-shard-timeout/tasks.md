## 1. CI

- [x] 1.1 Raise `timeout-minutes` of `qa-and-package` in `.github/workflows/ci.yml` from 25 to 60.
- [ ] 1.2 Record per-shard job times from the first run after the change in `shard-qa-ci` task 2.3 and tick it.

## 2. Follow-up (own change)

- [ ] 2.1 (#451) Split `tests/interaction-audit.test.cjs` into several registered files so the partition can balance it; then lower the limit to about twice the slowest shard.
