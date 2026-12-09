## ADDED Requirements

### Requirement: Color rules are measured by optional checks

The interaction audit SHALL provide optional checks `audit.greyscale-rank`, `audit.color-area`, `audit.color-roles`, `audit.shadow-tint`, `audit.dark-surface` and `audit.color-alone`, each declared in its own `declare.*` key, each holding no default number, reading style, geometry or one screenshot only, and reporting `not-declared` without a declaration.

#### Scenario: Hierarchy lost in greyscale

- **WHEN** a declared `above` element's luminance contrast is less than `minRatio` times that of its declared `below`
- **THEN** `audit.greyscale-rank` SHALL fail naming both elements and both contrasts.

#### Scenario: Area share out of range

- **WHEN** a declared color role covers a share of the declared region outside its `[min, max]`
- **THEN** `audit.color-area` SHALL fail naming the role and the measured share.

#### Scenario: Reserved color used as decoration

- **WHEN** a visible element outside a role's `allowed` selector paints the role's color within tolerance
- **THEN** `audit.color-roles` SHALL fail naming the element, the role and the property.

#### Scenario: Grey shadow on a colored surface

- **WHEN** a declared shadow's chroma is below `minChroma` or its hue is outside `hueTolerance` of its backdrop
- **THEN** `audit.shadow-tint` SHALL fail naming the shadow color and the backdrop hue.

#### Scenario: Pure black dark mode

- **WHEN** under emulated dark color scheme the declared base is darker than `minLightness`, or a raised layer is not lighter than the layer below
- **THEN** `audit.dark-surface` SHALL fail naming the surface and its lightness.

#### Scenario: Status carried by color alone

- **WHEN** a declared status element has no text, no `aria-label` and no image descendant
- **THEN** `audit.color-alone` SHALL fail naming the element.

#### Scenario: A selector matches nothing

- **WHEN** any declared selector of these checks matches no element
- **THEN** the check SHALL fail for that selector.

#### Scenario: The page is left as found

- **WHEN** any of these checks runs, including the dark scheme emulation
- **THEN** the page's HTML, styles and color scheme SHALL be as before afterwards.

### Requirement: Neutral surfaces may declare a tint

A `declare.neutralSurfaces` entry of `audit.neutral-gray` MAY add `hue`, `hueTolerance` and `minChroma`; the surface's OKLCH chroma SHALL then lie between `minChroma` and `maxChroma` and its hue within `hueTolerance` degrees of `hue`. An entry without them keeps the clean-grey meaning.

#### Scenario: A neutral off the declared tint

- **WHEN** an entry declares a tint and the surface's chroma is below `minChroma` or its hue is outside the tolerance
- **THEN** `audit.neutral-gray` SHALL fail naming the colour, its chroma and its hue.

#### Scenario: Incomplete tint declaration

- **WHEN** an entry declares `hue` without `hueTolerance` and `minChroma`
- **THEN** the probe SHALL be rejected as a declaration error.

### Requirement: Scale adherence covers color ramps

`audit.scale-adherence` SHALL accept `property: "color"` with a ramp of CSS colors and an OKLab distance tolerance, read on text, background and drawn border colors in the default state and in each state `audit.state-room` forces, and SHALL reject a ramp whose OKLCH lightness is not strictly monotone.

#### Scenario: A hover shade off the ramp

- **WHEN** a matched control's forced hover background is further than the tolerance from every ramp step
- **THEN** `audit.scale-adherence` SHALL fail naming the element, the state and the nearest step.

#### Scenario: A ramp that folds back

- **WHEN** a declared color ramp's lightness rises then falls
- **THEN** the probe SHALL be rejected as a declaration error.
