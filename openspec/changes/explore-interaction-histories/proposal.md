## Why

A journey author can miss a rule when two operation histories leave the same screen and a later action reveals the difference. A first pass should need only the entry fixture.

## What Changes

- Extend the existing interaction capture kernel with offline exploration of disposable component fixtures.
- Generate reviewable v1 journeys and report incomplete paths, preserving the existing evaluator and receipt lineage.

## Capabilities

### Modified Capabilities

- design-pipeline: discover candidate interaction evidence before verification.

## Impact

The packaged capture kernel, its resource list, interaction reference and capture tests change. No new gate, runtime dependency or receipt.
