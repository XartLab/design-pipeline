## ADDED Requirements

### Requirement: Preflight native acceptance before execution
Native acceptance SHALL report the installed runner, writable report storage, package lock metadata, conditional native build prerequisites, optional browser availability and reviewed exact case listing. Auto SHALL refuse required blockers and preserve machine-readable diagnostics without installing or running unrelated tools.

#### Scenario: Browser or compiler absent
- **WHEN** primary native cases can run without a browser or compiler
- **THEN** preflight SHALL report conditional or optional availability separately and SHALL NOT assert artifact provenance or force a browser fallback

#### Scenario: Missing exact case
- **WHEN** a reviewed binding cannot be found in the runner listing (except a parameterized template deferred to runtime)
- **THEN** auto SHALL stop with a machine-readable blocked result

### Requirement: Extend native market acceptance coverage
A declared target acceptance scope SHALL expand into per-market primary, negative, boundary, applicable linkage and additional scenario cells. Only distinct reviewed cases with literal market constraints, fresh native report and trace hashes, and complete matcher witnesses SHALL cover cells.

#### Scenario: A market or boundary is missing
- **WHEN** any required cell is missing, shared, contradicted or unverified
- **THEN** native auto SHALL exit nonzero with the cells and candidate paths, without promoting candidate tests to evidence

#### Scenario: Scoped acceptance succeeds
- **WHEN** every cell has a distinct observed case
- **THEN** the matcher SHALL report observed scoped coverage separately from reference extent and retain review required

#### Scenario: Large valid map and listing
- **WHEN** a scoped map contains more than 12 distinct cases within the 64-rule limit, or an exact binding lies beyond 200 displayed candidates
- **THEN** preflight SHALL check the complete machine listing, native auto SHALL execute the reviewed cases in bounded independent processes with progress and a combined result
