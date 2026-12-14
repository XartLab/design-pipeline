## ADDED Requirements

### Requirement: Rules from the followed designers are held as review rows

The UI craft checklist SHALL hold the rules of the followed designers that are not already measured
or listed: overlay origin, skeleton fidelity, menu width, notification grouping and the base grid
layer. Each row SHALL name the designer it restates, and the QA checklist SHALL name each row.

#### Scenario: A row is added without a QA entry

- **WHEN** a review row is added to the UI craft checklist
- **THEN** the checklist test SHALL fail until `qa-checklist.md` names that row id.
