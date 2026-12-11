## ADDED Requirements

### Requirement: Effects are chosen from a catalog and resolved per runtime

The pipeline SHALL hold an effect catalog generated from the locked blender2dkits revision and a runtime matrix in which every catalog effect has a family and needs and every native claim of a runtime cites a source. The resolver SHALL return native, composed, shader or bake for any catalog effect on any listed runtime or `+` stack of runtimes.

#### Scenario: A stack reaches what one runtime cannot

- **WHEN** chromatic aberration is resolved on `rive`
- **THEN** the result SHALL be `bake`, and on `rive+wgpu` it SHALL be `shader`

#### Scenario: A new effect upstream

- **WHEN** the importer adds an effect id that `render-runtimes.json` does not classify
- **THEN** the effect-catalog test SHALL fail until it is classified

#### Scenario: Every cell resolves

- **WHEN** all effects are resolved on all runtimes
- **THEN** every result SHALL be one of the four levels, and the offline toolkit SHALL be native for every effect
