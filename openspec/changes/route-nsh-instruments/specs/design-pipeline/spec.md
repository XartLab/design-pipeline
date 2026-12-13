## ADDED Requirements

### Requirement: Native instrument discovery
The skill SHALL route NSH chart and signal requests to application-owned drawing primitives and keep visual acceptance separate from geometry checks.

#### Scenario: Mixed native instrument
- **WHEN** an NSH brief requests an order book and an oscilloscope
- **THEN** discovery recommends Canvas and Text for the chart and Canvas and Shader for the signal without a package install

#### Scenario: Explicit browser selection
- **WHEN** a user selects the web platform for the same brief
- **THEN** discovery does not introduce NSH graphics capabilities
