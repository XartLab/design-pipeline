## ADDED Requirements

### Requirement: Native Shell frontend compatibility
Component discovery SHALL recognize Native Shell through an explicit nsh platform or an nsh.json file at the project root. An explicit platform SHALL take precedence. The stack resolver SHALL support the nsh framework and reject browser-only libraries, styling engines and Vite scaffolding for this target.

#### Scenario: Discover a native control
- **WHEN** an NSH project requests a button
- **THEN** discovery recommends the app-owned NSH control without a web package installation.

#### Scenario: Reuse app components
- **WHEN** a project inventories NSH components
- **THEN** TSX and Rust components are recorded without inferring capabilities from file names.

#### Scenario: Preserve web choices
- **WHEN** a mixed project explicitly requests web
- **THEN** discovery retains the existing web routing behavior.
