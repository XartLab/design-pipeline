## ADDED Requirements

### Requirement: Focused component changes
The skill SHALL support local edits using the existing public interface, one caller and targeted tests. It SHALL keep unrelated design material outside the working context.

#### Scenario: Locate a named component
- **WHEN** a caller requests component locate for OrderBook
- **THEN** the CLI returns up to five filename candidates with at most five nearby files each, without loading their source or creating project state

#### Scenario: No filename matches
- **WHEN** discovery finds no matching file
- **THEN** the result suggests checking exports, aliases and composition before building a new component
