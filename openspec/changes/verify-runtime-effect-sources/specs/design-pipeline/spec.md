## ADDED Requirements

### Requirement: Runtime effect claims are verified at their source

Every native or composed effect claim in `render-runtimes.json` SHALL cite the runtime's own documentation, an effect SHALL be claimed at most once per runtime, and a runtime SHALL list a programmable stage only when its documentation provides one. An effect SHALL resolve to bake exactly when no claim and no stage reaches it, and a `+` stack SHALL resolve to the best level of its members in any order.

#### Scenario: Rive's GPU Canvas

- **WHEN** chromatic aberration is resolved on `rive-runtime`
- **THEN** it SHALL be `shader`, and pixel sorting SHALL stay `bake` because GPU Canvas has no compute stage

#### Scenario: A parsed effect that is not drawn

- **WHEN** Gaussian blur is resolved on `velato`
- **THEN** it SHALL be `bake`, and on `velato+wgpu` it SHALL be `shader`

#### Scenario: A filter pack that needs its host

- **WHEN** glow is resolved on `pixijs-v8` and on `pixijs-v8+pixi-filters`
- **THEN** the first SHALL be `shader` and the second `native`

### Requirement: Motion primitives name runtimes by registry id

Every key of a motion primitive's `runtimeCapabilities` SHALL be an `adapter-registry.json` id with a value of supported, degraded or unsupported, and every primitive SHALL keep `dom-css-waapi`, `animejs` and `gsap` assessed. An adapter missing from a primitive SHALL mean not assessed.

#### Scenario: A key the registry does not know

- **WHEN** a primitive lists `css` or `waapi`
- **THEN** the runtime-capabilities test SHALL fail and name the key
