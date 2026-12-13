## ADDED Requirements

### Requirement: Template bank holds parametric screen components

A template manifest MAY declare `kind: "component"`. A component SHALL render as a pure function of
its parameters, slots, size, seed and palette roles to one still SVG checked by `template check`,
SHALL map every measured element in `parts` to a parameter, a slot, `"art-slot"` or
`"fixed:<reason>"`, and SHALL state `provenance.confidence` as `measured` or `estimated`. Manifests
that break these keys SHALL fail at load.

#### Scenario: A component renders and passes

- **WHEN** `template render texture.ef-contour-field -o a.svg` runs
- **THEN** the render SHALL pass the check, exit 0, and repeat byte for byte for the same inputs
- **AND** the root SHALL carry `data-no-text="1"` because the component drew no text.

#### Scenario: A parts entry names nothing

- **WHEN** a component's `parts` maps an element to a name that is neither a parameter nor a slot nor `"art-slot"` nor `"fixed:<reason>"`
- **THEN** loading the manifest SHALL fail with a message that lists the valid names.

#### Scenario: The filmed-screen look is left out

- **WHEN** a component's `parts` maps glow, blur, scan lines, colour fringe, vignette, grain or dust to `"fixed:<reason>"`
- **THEN** loading the manifest SHALL fail and name `parts/finish.cjs` and a `finish` parameter as the fix.

#### Scenario: A wrong kind or confidence

- **WHEN** a manifest declares `kind: "widget"`, or a component omits `provenance.confidence` or gives a value other than `measured` or `estimated`
- **THEN** loading the manifest SHALL fail and name the key.

### Requirement: Named states preset a template's parameters

A manifest MAY declare `states`, each a lowercase name mapped to parameter values or
`palette.<role>` colours validated at load like `--param`. `template render <id> --state <name>`
SHALL start from that preset; an explicit `--param` SHALL win over it. An unknown state SHALL be a
usage error (exit 1) that lists the declared states.

#### Scenario: A state with an override

- **WHEN** `template render texture.ef-contour-field --state overlay --param levels=10 -o a.svg` runs
- **THEN** the render SHALL use the `overlay` preset with `levels` 10 and report `state: "overlay"`.

#### Scenario: An unknown state

- **WHEN** `--state nope` is given
- **THEN** the command SHALL exit 1 with code `OPTION_VALUE_INVALID` and a fix naming the declared states, and SHALL write no file.

### Requirement: Free-aspect templates accept any size inside a range

A manifest MAY declare `aspect: "free"` with `aspectRange: [min, max]` (width over height) and
`minSize: "WxH"`. `--size` SHALL then accept any size whose ratio lies in the range and that is at
least `minSize`, and SHALL reject others with exit 1 and a fix. The canvas and every listed size
SHALL lie inside, and `aspectRange` or `minSize` without `aspect: "free"` SHALL fail at load.

#### Scenario: Inside and outside the range

- **WHEN** a component with `aspectRange` [0.25, 4] and `minSize` 320x320 renders at 360x1440 and at 2000x400
- **THEN** 360x1440 SHALL render and 2000x400 SHALL exit 1 with code `OPTION_VALUE_INVALID` and the allowed range.

### Requirement: A template folder may carry its own layout

The bank SHALL read layouts from the shared `layouts*.cjs` tables and from `templates/<id>/layout.cjs`.
An id defined in two places SHALL fail with a message naming both files, and a manifest without a
layout SHALL fail at load naming the file to add.

#### Scenario: A duplicate layout id

- **WHEN** a shared table and a template folder both define `texture.x`
- **THEN** the registry SHALL fail with `layout texture.x is defined twice, in <shared file> and in <folder file>` and a fix.

### Requirement: Template list shows kinds, parts and states

`template list` SHALL give each entry's `kind` (`layout` or `component`), and for a component its
`parts`, state names and aspect range. `--kind layout|component` SHALL filter; another value SHALL
be a usage error. Pack summaries SHALL count layout templates and components separately.

#### Scenario: Listing components

- **WHEN** `template list --kind component` runs
- **THEN** every entry SHALL be a component with its parts and states, and the pack summaries SHALL keep their layout counts.

### Requirement: A lettering slot may name the face it is set in

A `lettering` slot MAY declare `face`: an open font shipped with its licence and set as outline paths, or seven-segment bars. A `face` on another slot kind, or an unregistered one, SHALL be a load error that lists the registered faces. A slot without `face` SHALL render as before.

#### Scenario: Unknown face

- **WHEN** a manifest declares `face` on a text slot or names a face that is not registered
- **THEN** loading the template SHALL fail with a message that names the registered faces.

#### Scenario: Copy the face cannot draw

- **WHEN** a render sets a face-lettered slot to a string with a character outside the face
- **THEN** the character SHALL be left out of the drawing and `template check` SHALL report `lettering-fallback` naming the character, with a fix that lists what the face draws.

#### Scenario: Slots without a face

- **WHEN** the layout templates render after this change
- **THEN** every SVG SHALL be byte-identical to its render before the change.

### Requirement: Renders are still frames and motion is a parameter

The static check SHALL fail `<animate>`, `<animateTransform>`, `<animateMotion>`, `<animateColor>`,
`<set>`, `<script>` and CSS `animation`, `transition` or `@keyframes` as `unsupported-geometry` with
a fix that says to expose what moves as a parameter (such as `progress`, `phase` or the seed) and
render one file per frame.

#### Scenario: Animation markup in a render

- **WHEN** a render is edited to contain `<animate>` or a `<style>` with `@keyframes`
- **THEN** `template check` SHALL report `unsupported-geometry` with that fix and status `failed`.

#### Scenario: Layout renders are unchanged

- **WHEN** the 78 layout templates render at every listed size after this change
- **THEN** every SVG SHALL be byte-identical to its render before the change.
