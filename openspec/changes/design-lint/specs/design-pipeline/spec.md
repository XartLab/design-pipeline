## ADDED Requirements

### Requirement: Source-level design-system lint

`tools/design-lint` SHALL report, from source files and a project `design-lint.json`, literal colours outside the token files, spacing, radius and font sizes off their scale with the nearest step, primitive tokens outside the token files, bare HTML tags a component replaces outside that component's source, and component uses beyond a per-file limit, each with file, line and a fix; it SHALL exit 2 with findings, 0 when clean and 1 for an unusable config.

#### Scenario: A second primary button through an alias

- **WHEN** a file renders `<Button variant="primary">` and `<Btn variant="primary">`, Btn is an alias of Button, and Button allows one primary per file
- **THEN** the second SHALL be reported as `lint.component-limit`

#### Scenario: A one-off value

- **WHEN** a style sets `padding: 13px` and the spacing scale is `grid-4`
- **THEN** it SHALL be reported as `lint.off-scale` with nearest 12

#### Scenario: Comments and tokens

- **WHEN** a literal colour appears in a comment or in a configured token file
- **THEN** nothing SHALL be reported
