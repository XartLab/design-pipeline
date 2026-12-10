## ADDED Requirements

### Requirement: A CI shard's time limit exceeds its measured runtime

The `qa-and-package` job SHALL have a time limit above the runtime of its slowest shard on the default branch, so a shard that is slow but progressing finishes instead of being cancelled.

#### Scenario: A slow shard finishes

- **WHEN** a shard's tests need more than 25 minutes but are still passing
- **THEN** the job SHALL run to completion within its limit and report its result
- **AND** a shard that makes no progress SHALL still be stopped at the limit.
