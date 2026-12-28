## Context

Input authors currently need the path and expectation before browser capture.

## Goals / Non-Goals

Discover candidate histories from one trusted, self-contained HTML fixture. Exclude live sites, fixture generation, semantic equivalence and visual approval.

## Decisions

The existing capture kernel owns browser resolution and journey input. Its exploration module opens a new offline browser context for each prefix, rotates histories at each depth and compares successors of matching visible observations. Repeating the last selector prioritizes reversible actions. A difference is a hypothesis until independently replayed. The existing interaction-probe.v1 validator checks each emitted document. There is no migration.

## Risks / Trade-offs

Fixed waits and changing DOM order can make observations unstable. Structural selectors are local to one build. Weak steps, budget stops and unsupported fields require review. Use only a disposable fixture with simulated side effects. Network blocking is defense in depth, not a sandbox for untrusted code.
