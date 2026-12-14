## ADDED Requirements

### Requirement: Show frontend outcomes in context

The guide SHALL show interactive A/B comparisons of frontend changes with a shared input, an available command and a copyable request. The installed skills SHALL keep these demonstrations outside their runtime context.

#### Scenario: Evaluate a component change

- **WHEN** a visitor chooses a frontend capability and triggers its action
- **THEN** the guide shows the original and changed behavior for the same example data and preserves a link to that comparison
- **AND** any reported measurement comes from the rendered example

#### Scenario: Search by symptom

- **WHEN** a visitor confirms a candidate in the search field
- **THEN** the input method retains control during composition
- **AND** a subsequent intentional Enter opens the selected result while Escape returns to the opener
