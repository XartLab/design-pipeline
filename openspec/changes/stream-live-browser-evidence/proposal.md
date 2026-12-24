## Why
On an actively polling workspace network silence may never occur. Serializing a large Chrome trace inside agent-browser can also outlive its command connection. The Windows host can then lose the original error while removing a locked profile (#558).

## What Changes
- Allow an explicit readiness selector on the packaged agent-browser adapter and identify the wait in the receipt.
- With the project's Playwright module, stream Chrome's gzip trace from that isolated browser session. Keep the v1 evidence consumer and the default capture deadline.
- Keep browser scratch files outside published evidence.

## Capabilities
### New Capabilities

### Modified Capabilities
- `design-pipeline`: live browser evidence.

## Impact
The evidence CLI, host, agent-browser adapter and tests. No changes to acceptance, provenance, vendor content or stored artifacts.
