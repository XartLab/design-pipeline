## ADDED Requirements

### Requirement: On-demand access to Emil skills and companion documents
Light SHALL make each bundled Emil skill directly reachable and share the tutorial reference with the main skill. Existing project conventions take precedence.

#### Scenario: A stack-specific job
- **WHEN** a job concerns an existing Sonner toast, Expo animation or Swift component
- **THEN** Light routes to the matching skill without selecting a new stack

#### Scenario: A visual judgment
- **WHEN** a review calls for design judgment
- **THEN** the shared guidance distinguishes source principles, model preferences and owner decisions without adding a gate

#### Scenario: An offline example
- **WHEN** a user needs an example for a single interaction
- **THEN** the installed guide provides a local exercise and links to packaged supporting files without loading all references

#### Scenario: An upstream bundle update
- **WHEN** a skill or companion Markdown file ships without a corresponding route or reference
- **THEN** the coverage test identifies the missing entry
