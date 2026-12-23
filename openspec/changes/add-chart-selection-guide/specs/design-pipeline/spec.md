## ADDED Requirements

### Requirement: Chart selection guidance

The chart composition reference SHALL guide the choice of a single chart from the shape of the data
and the reader's question, for every `vector-data` runtime, and SHALL cover honest encoding, the
number of charts, interaction and the meaning of colour. It SHALL leave styling to the project's
`DESIGN.md` and accepted chart library.

#### Scenario: An agent chooses a chart

- **WHEN** an agent plans a chart for a dataset
- **THEN** the reference SHALL offer a starting family for the data shape and the condition for
  switching to another
- **AND** it SHALL ask for the reason when more than one family fits.

#### Scenario: An encoding would mislead

- **WHEN** a bar chart would break its axis or a circle's radius would follow the raw value
- **THEN** the reference SHALL reject that encoding and name an honest alternative.

#### Scenario: The ideas source is non-commercial

- **WHEN** guidance adopts an idea from `lieflat-charts`
- **THEN** its provenance record SHALL pin the canonical upstream revision and license
- **AND** no upstream code, template, text, palette or image SHALL enter the repository.
