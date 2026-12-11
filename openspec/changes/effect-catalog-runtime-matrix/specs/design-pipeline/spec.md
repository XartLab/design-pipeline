## ADDED Requirements

### Requirement: Effects are chosen from a catalog and resolved per runtime

The pipeline SHALL hold an effect catalog generated from the locked blender2dkits revision and a runtime matrix in which every catalog effect has a family and needs, every runtime is an adapter of `adapter-registry.json` that the matrix does not redescribe, and every native claim cites a source. The resolver SHALL return native, composed, shader or bake for any catalog effect on any listed runtime or `+` stack of runtimes.

#### Scenario: A stack reaches what one runtime cannot

- **WHEN** chromatic aberration is resolved on `rive-runtime`
- **THEN** the result SHALL be `bake`, and on `rive-runtime+wgpu` it SHALL be `shader`

#### Scenario: A new effect upstream

- **WHEN** the importer adds an effect id that `render-runtimes.json` does not classify
- **THEN** the effect-catalog test SHALL fail until it is classified

#### Scenario: Every cell resolves

- **WHEN** all effects are resolved on all runtimes
- **THEN** every result SHALL be one of the four levels, and the offline toolkit SHALL be native for every effect

### Requirement: Layered compositions follow one scene contract

`layer-scene-contract.md` SHALL define layered compositions as one ordered layer stack whose capabilities enter through four slots (source, effects, drivers, structure), with frame-pixel coordinates from the top left, CSS sRGB colour values, ordered effect stacks whose stages come from the effect catalog, hard-cut keys unless a curve is named, and a scene that can be described, diffed and written back.

#### Scenario: A new import format

- **WHEN** a composition takes a Lottie file, an After Effects effect or a beat grid
- **THEN** each SHALL map to one slot, a source, an effect entry or a driver, without a parallel system

