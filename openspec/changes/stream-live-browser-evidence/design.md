## Context
A 5,000-instrument dashboard took about 26 seconds waiting for network idle; a 413 MB trace file appeared after the client lost its reply. Real-time subscriptions keep sending updates.

## Goals / Non-Goals
Keep the exact page and workload. Never accept failed actions, a dropped trace or a timeout as complete. No new mandatory tool or visual acceptance rule.

## Decisions
The public host validates a caller-selected ready element for the shipped agent-browser adapter. The default remains network idle. The adapter can use an explicit project Playwright module to consume Chrome's ReturnAsStream data in the same isolated session, without a second navigation for tracing, unpacking the whole trace into objects or trusting a leftover file. Other callers keep native agent-browser tracing. The host keeps browser-owned temporary files separate from staged evidence. Use the existing v1 target, artifact hashes, state provenance and probe.

During repository QA, route only loopback HTTP fixtures around the isolation proxy. Windows can assign Fetch-blocked ports to those fixtures, so bind the affected servers in the dynamic/private range before issuing a request. No change to external network access or product proxy settings.

## Risks / Trade-offs
The caller must select meaningful readiness. A visible element does not certify the whole workflow. A missing module, socket or trace must not yield a complete receipt. No stored data migration.
