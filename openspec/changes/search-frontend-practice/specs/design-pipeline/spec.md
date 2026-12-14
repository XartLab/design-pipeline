## ADDED Requirements

### Requirement: Search for a frontend practice in the guide

The documentation guide SHALL link to each exercise by its stable identifier and show its example, source category, change and check. Its search SHALL preserve the existing routes and workflows and respect text composition.

#### Scenario: Find a derived exercise

- **WHEN** someone looks up a component symptom or an exercise identifier
- **THEN** the matching entry opens directly and distinguishes public topics, inferences from public titles and local cases without requiring a new skill

#### Scenario: Confirm input before navigation

- **WHEN** the search field receives a candidate selection key during input composition
- **THEN** the guide leaves the dialog and selection under the input method's control
- **AND** a subsequent deliberate Enter opens the selected result while Escape returns to the opener
