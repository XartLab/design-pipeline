## ADDED Requirements

### Requirement: Type and elevation follow computed curves

`scale-model` SHALL provide `tracking`, `leading` and `elevation`, returning a neutral value outside their domain. `audit.type-curve` SHALL compare declared text's letter-spacing and line-height with those curves at its computed size and report `not-declared` without `declare.typeCurve`.

#### Scenario: Tracking never rises with size

- **WHEN** `tracking` receives two sizes and a curve with `b >= 0` and `c < 0`
- **THEN** the larger size SHALL NOT get more letter-spacing, and the result SHALL NOT fall below `floor`

#### Scenario: Elevation keeps one light

- **WHEN** `elevation` builds several levels
- **THEN** every level SHALL fall at the given angle and no level's height or blur SHALL be below the level beneath it

#### Scenario: Text off the curve

- **WHEN** a declared heading's letter-spacing or line-height is further from the curve than the tolerance
- **THEN** `audit.type-curve` SHALL fail it with the expected and actual values; `line-height: normal` SHALL be indeterminate

#### Scenario: An impossible curve

- **WHEN** a probe declares a tracking curve with `c >= 0` or a display leading looser than the body
- **THEN** the probe SHALL be rejected before any browser starts

### Requirement: Shift reports LCP, INP and bytes

`verify shift` SHALL report per width the LCP time with its element and the bytes transferred; with `--inp` it SHALL click the matching controls, never links or submit buttons, and report INP with its element. A width SHALL fail only when a `--max-lcp` or `--max-inp` limit is given and exceeded.

#### Scenario: No limit given

- **WHEN** `verify shift` runs without `--max-lcp`
- **THEN** LCP SHALL be reported and SHALL NOT change the exit code

#### Scenario: A handler that blocks

- **WHEN** `--inp auto --max-inp 200` is given and a button's click handler blocks for 250 ms
- **THEN** that width SHALL fail and name the button; `--max-inp` without `--inp` SHALL be rejected

#### Scenario: Limit exceeded

- **WHEN** `--max-lcp 2500` is given and a width's LCP is 3100 ms
- **THEN** that width SHALL fail and the command SHALL exit 2

### Requirement: Exports match their destination and product briefs cite principles

`tools/export-presets` SHALL export a capture to a named preset and exit 2 when ffprobe or the MP4 box order shows a difference. `/product` SHALL tag each judgment with a principle from `product-principles.md`.

#### Scenario: A 4:3 clip for a vertical feed

- **WHEN** a 640 by 480 clip is exported with `vertical-9x16`
- **THEN** the file SHALL be 1080 by 1920, 60 fps, H.264 yuv420p with `moov` before `mdat`, and the tool SHALL exit 0

#### Scenario: Unknown preset

- **WHEN** the preset name is not listed
- **THEN** the tool SHALL write nothing and exit 1
