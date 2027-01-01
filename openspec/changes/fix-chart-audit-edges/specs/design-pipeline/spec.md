## ADDED Requirements

### Requirement: Chart honesty edge cases

The chart checks SHALL count the hued stroke or border of a mark filled near black or near white
apart from the fill, SHALL treat a SMIL mark as moving only during its active duration, SHALL name a
minimum bar length as the cause when it is one, and SHALL compare 3000 path marks of one shape within
2 seconds.

#### Scenario: Tinted hollow dots

- **WHEN** dots filled with one tinted near-black carry more stroke hues than `thresholds.maxCategoryHues`
- **THEN** `audit.chart-hues` SHALL fail.

#### Scenario: Finite repeatDur

- **WHEN** a mark's SMIL animation is within a finite `repeatDur`
- **THEN** `audit.chart-scale` SHALL be indeterminate for that chart
- **AND** once `repeatDur` has passed the chart SHALL be judged.

#### Scenario: Minimum bar length

- **WHEN** only very small values are off the scale, drawn longer than their values and all equally long
- **THEN** the finding SHALL name a minimum length and SHALL NOT report where the axis starts.

#### Scenario: Many path symbols

- **WHEN** 3000 paths of one shape are declared with `encoding: "area"`
- **THEN** the chart SHALL be judged within 2 seconds.
