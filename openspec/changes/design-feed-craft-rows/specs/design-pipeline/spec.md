## ADDED Requirements

### Requirement: Rules from the followed designers are held as review rows

The UI craft checklist SHALL hold these rules of the followed designers: overlay origin (in
the existing trigger-anchor row), skeleton fidelity, menu width, notification grouping and the base
grid layer. A row whose rule an audit can
measure on a declared element SHALL name that audit. Each row SHALL name the designer it restates, and the QA checklist SHALL name each row.

#### Scenario: A row is added without a QA entry

- **WHEN** a review row is added to the UI craft checklist
- **THEN** the checklist test SHALL fail until `qa-checklist.md` names that row id.
