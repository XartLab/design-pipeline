## ADDED Requirements

### Requirement: AI interaction guide covers attention and waiting

The AI interaction guide SHALL state rules for when a product takes a person's attention during
background work, and capability routing SHALL reach them for products with or without a model.

#### Scenario: Surface with background work

- **WHEN** a task involves background work, notifications, waiting, progress or status surfaces
- **THEN** capability routing SHALL name `references/ai-interaction-patterns.md`
- **AND** the guide SHALL give rules, each with a pass and a fail example, for closing running
  items, trustworthy silence, an interruption budget, stated expectations, a change-only return
  view and a complete list of open work.
