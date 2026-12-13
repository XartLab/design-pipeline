## Why
The installed Skill Creator rejects the top-level compatibility field. Schema files are mixed with human guides, and the two skill packages need distinct discovery metadata.
## What Changes
Place runtime requirements in metadata, ship interface labels and group the full skill JSON Schemas under references/schemas. Preserve validator semantics, stable schema identifiers and CLI paths.
## Impact
Consumers using direct schema paths must insert schemas/ after references/. Existing workflow decisions and generated artifacts stay unchanged.

## Dependency compatibility

Rebuild the two packages from the current lock. Keep downloaded source packs inert and opt-in. Preserve license checks and verify the measured font catalog before moving its revisions.

The film adapter still uses Cinetic's starter files and Python audio tools. The taste guide still calls draw, inspect, lint, assets and scenes. The project scaffold uses the HyperFrames 0.8 workflow names tracked in #262. Migrate and test these consumers before replacing those three snapshots.
