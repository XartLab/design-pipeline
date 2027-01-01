## ADDED Requirements

### Requirement: Chart encoding audit

The audit probe of `verify interaction` SHALL accept declared charts and SHALL measure, on the rendered
page, whether bar lengths and mark areas are proportional to the values the marks carry and whether
categories are told apart by no more hues than the threshold. Without a declaration both checks SHALL
report `not-declared`.

#### Scenario: The bar axis does not start at 0

- **WHEN** a declared chart's bars are drawn from a value other than 0, or their ends are cut off
- **THEN** `audit.chart-scale` SHALL fail with one finding for the chart
- **AND** the finding SHALL name the value the axis starts at when the bar lengths determine it.

#### Scenario: A radius follows the raw value

- **WHEN** the areas of a declared chart's marks are not proportional to their values
- **THEN** `audit.chart-scale` SHALL fail.

#### Scenario: An area mark is cut off

- **WHEN** an ancestor or a clip-path cuts an area mark
- **THEN** a rectangle SHALL be measured by the area that shows
- **AND** any other shape SHALL be `indeterminate`.

#### Scenario: Area marks share a box but not a shape

- **WHEN** area marks that are not rectangles have different outlines
- **THEN** `audit.chart-scale` SHALL be `indeterminate`, even when their bounding boxes match.

#### Scenario: Too many hues

- **WHEN** the declared categories use more hues than `thresholds.maxCategoryHues`
- **THEN** `audit.chart-hues` SHALL fail
- **AND** greys and shades of one hue SHALL NOT raise the count.

#### Scenario: A chart cannot be read

- **WHEN** a declared chart is drawn on a canvas, or a mark's value, size or colour cannot be read
- **THEN** the check SHALL be `indeterminate` with the reason, never passed.

#### Scenario: A declaration would measure nothing

- **WHEN** a chart entry lacks the value, axis or category its encoding needs
- **THEN** the probe SHALL be rejected before a browser starts.
