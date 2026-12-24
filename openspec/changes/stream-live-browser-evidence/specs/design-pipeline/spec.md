## ADDED Requirements

### Requirement: Live web evidence
The packaged agent-browser adapter SHALL support a declared ready selector for live pages, keep network idle as the default, and identify the wait in the v1 receipt. With a supplied project Playwright module it SHALL stream Chrome tracing from the existing isolated session. Failed waits or missing, dropped or interrupted traces MUST NOT yield complete evidence.

#### Scenario: Continuous updates
- **WHEN** a page keeps polling and the declared element becomes visible
- **THEN** capture proceeds without waiting for global network silence and the probe records the condition.

#### Scenario: Interrupted recording
- **WHEN** Chrome reports lost events or the trace stream ends in error
- **THEN** no completed trace is advertised and evidence cannot pass as complete.

#### Scenario: Other adapters
- **WHEN** a caller supplies a ready selector to a different adapter
- **THEN** capture rejects the option before launching the tool.
