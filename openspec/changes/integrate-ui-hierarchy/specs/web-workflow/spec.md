## ADDED Requirements
### Requirement: UI hierarchy review
Local index pages with a declared UI layout SHALL include responsive role checks in interaction verification and bind the layout to the recorded inputs. Findings SHALL remain distinct from visual acceptance.

#### Scenario: Duplicate paths
- **WHEN** two paths repeat the same grouping and task sequence
- **THEN** the verifier rejects the layout before rendering

#### Scenario: Narrow overflow
- **WHEN** a declared page overflows at phone width
- **THEN** the interaction result fails even if desktop fits

#### Scenario: Updated evidence
- **WHEN** the declared layout changes after a pass
- **THEN** the prior check becomes stale
