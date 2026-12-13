## ADDED Requirements

### Requirement: Label open pull requests from CI metadata
The repository SHALL use the default branch label rules for pull request CI requests without executing contributor code or consuming artifacts in the labeling job.

#### Scenario: Current pull request head
- **WHEN** CI is requested for a pull request whose head matches an open pull request into main in this repository
- **THEN** the job passes the matching pull request number to the pinned labeler

#### Scenario: Stale or unrelated request
- **WHEN** the run is for a push or the commit has no matching open pull request
- **THEN** the workflow leaves labels unchanged
