## ADDED Requirements

### Requirement: Browser measurements do not depend on the host

Browser-based render and template checks SHALL give the same result for the same input regardless of
the machine's GPU and operating system theme.

#### Scenario: Correct drawing on a machine with a GPU
- **WHEN** `art-motion` render draws the same time twice on a machine with hardware acceleration
- **THEN** both frames are byte-identical and the render is not rejected

#### Scenario: Operating system in dark mode
- **WHEN** `template check --browser` measures a page that supports both themes
- **THEN** it measures the light theme

### Requirement: A pushed element is reported as pushed

The layout-shift pass SHALL report the cause `pushed` for an element that moved further than its own
size changed, unless it is unsized media.

#### Scenario: Web font and late image arrive together
- **WHEN** a late image pushes a button down while the button's text changes width slightly
- **THEN** the button's likely cause is `pushed`
