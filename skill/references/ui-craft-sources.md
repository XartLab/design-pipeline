# UI Craft Rules

This is the project-owned UI craft rule index. The pipeline applies these rules itself; no
installed skill or network access is needed. The [measured audit](#measured-audit) checks what can
be measured on the rendered page: it runs in `verify interaction` and is required in the web `probe`
stage. The [review checklist](#review-checklist) covers the rest. The vendored originals and the
lintapple adaptation are provenance and detail: read one only when a rule needs its original
context, and only the file that rule cites. Upstream personas, "Initial Response" scripts,
slash commands and output formats are not pipeline behavior. Every result goes into the existing
review record in `qa.md` as Component Conformance evidence, never as Visual Acceptance.

Source keys used below. `LA` is a lintapple rule id, adapted in `scripts/interaction/audit-page.cjs`
(see [lintapple](#lintapple)). The other keys are vendored paths under the packaged skill root:

| Key | Vendored path |
| --- | --- |
| `EM` | `vendor/emil-skills/upstream/skills/emil-design-eng/UPSTREAM-SKILL.md` |
| `MI/` | `vendor/make-interfaces-feel-better/upstream/skills/make-interfaces-feel-better/*.md` |
| `FA` | `vendor/ibelick-skills/upstream/skills/fixing-accessibility/UPSTREAM-SKILL.md` |
| `ID/` | `vendor/interface-discipline/upstream/skills/*/*.md` (domain skill, then file) |
| `SC/` | `vendor/shadcn/upstream/skills/shadcn/rules/*.md` (only in a shadcn project) |

Five more keys name pinned upstream rule lists; the section cited after the key is a heading in
that file. `WIG` is `command.md` of Vercel's Web Interface Guidelines (`README.md` where the row
says so; [record](web-interface-guidelines.md)), which is not vendored. `BU` is
`skills/baseline-ui/SKILL.md` of ibelick/skills, `FMP` is
`skills/fixing-motion-performance/SKILL.md` and `FM` is `skills/fixing-metadata/SKILL.md` of the same repository ([record](ibelick-ui-skills.md));
all three files ship in the `ibelick-skills` bundle for comparison.
`UIW` is the pinned rule inventory of raphaelsalaja/userinterface-wiki, one file per rule
([record](userinterface-wiki-rules.md)). `DF` is the public posts of the designers the owner follows
(Emil Kowalski, Kevin, Marvin Schwaibold; record in `docs/research/design-feed-sources.md` of the repository), restated as project rules; the person is named in the row.
[Rule coverage](#rule-coverage) maps every rule of those lists to a row here.

## Measured audit

Add one entry with `"kind": "audit"` to the `probes` of `interaction.json`
(`design-pipeline.interaction-probe.v1`); [workflow-web.md](workflow-web.md) gives the shape. Copy
thresholds from the project `DESIGN.md` tokens; a list replaces its default rather than merging.
A token may raise a floor, never lower it below the WCAG values (24px targets, 4.5:1 and 3:1).

The table lists the 50 codes read on the page at rest. The audit then opens every tab and scrolls
every list, reads the four overflow codes again there, and on a board also reads `audit.blank-area`
and `audit.cut-item` over the declared tiles; see `views` in [workflow-web.md](workflow-web.md).

| Code | Measures on every audited viewport | Default | Override (`DESIGN.md` token → probe input) | Sources |
| --- | --- | --- | --- | --- |
| `audit.font-family` | First computed family of visible text (code excluded) is a declared family | none; `thresholds.fonts` is required | `typography` families → `thresholds.fonts` | LA `font-family`; `ID/better-typography/choosing-fonts.md`, `MI/typography.md` |
| `audit.font-loading` | No `document.fonts` face reports `error` | none | none | LA `font-loading`; `ID/better-typography/UPSTREAM-SKILL.md` (load intended weights) |
| `audit.font-size` | Visible and generated text is at least `minFontPx`; with `fontSizes`, on that scale within 0.1px | 12px | `typography` scale → `thresholds.fontSizes`, `thresholds.minFontPx` | LA `font-size`; `ID/better-typography/spacing-and-sizing.md` |
| `audit.tabular-numbers` | Digits 0-9 of declared numbers and inferred numeric cells render at equal advance within 0.5px | none | `declare.numbers` | LA `tabular-numbers`; `MI/typography.md`, `ID/better-typography/variable-fonts-and-opentype.md`; [math-first-rules.md](math-first-rules.md) (`digitRoom`) |
| `audit.numeric-alignment` | Inferred numeric table cells align to the end edge | none | none | LA `numeric-alignment`; `ID/better-layout/grouping-and-alignment.md` |
| `audit.text-contrast` | WCAG 2 ratio of visible and generated text over a resolved solid background (generated text over its own background, or the one behind its box, placed by its insets and margins); gradient, image, translucent, shadowed or overlapped paint, generated text that is transformed, relatively offset, sticky or unplaceable, even on its own background, and opacity, a filter or blending on the text or any ancestor, are `indeterminate` | 4.5:1; 3:1 at ≥24px or bold ≥18.67px | `colors` roles are what is measured; stricter targets → `thresholds.contrastNormal`, `contrastLarge`; a cap on full contrast → `thresholds.contrastMax` (no default) | LA `text-contrast`; `FA`, `ID/better-colors/contrast.md` |
| `audit.root-background` | The root paints an opaque background color | none | `colors` background | LA `root-background` |
| `audit.horizontal-overflow` | The document is no wider than the viewport | 1px | none | LA `horizontal-overflow`; `ID/better-accessibility/motion-and-zoom.md` (reflow) |
| `audit.viewport-bounds` | Visible boxes and text stay inside the viewport horizontally, overlays also vertically | 1px | none | LA `viewport-bounds`; `ID/better-interface/UPSTREAM-SKILL.md`, `ID/better-layout/spacing-and-adaptivity.md` |
| `audit.content-clipping` | Text is not cut by an `overflow: hidden` or `clip` ancestor without an inner scroller | 1px | none | LA `content-clipping`; `ID/better-typography/wrapping-and-punctuation.md` (truncation) |
| `audit.content-overflow` | Text stays inside each declared content box unless it scrolls | 1px | `declare.contentBoxes` | LA `content-overflow`; `ID/better-interface/UPSTREAM-SKILL.md` |
| `audit.target-size` | Each control's hit area (box plus an absolute `::before`/`::after` placed by its insets and margins; an over-constrained one widens nothing) is at least `minTargetPx` each way; a link inside a sentence (beside visible, painted text in its own inline formatting context with no `<br>` or in-flow block box between them; text in a transparent color counts only when a stroke, a shadow or a background clipped to text paints it), and a link that is the only content of its paragraph, are exempt | 24px | `components` control sizes → `thresholds.minTargetPx` (≥24) | LA `control-size` (15px default rebased); `ID/better-accessibility/hit-areas.md`, `MI/surfaces.md`, `FA` |
| `audit.control-gap` | Hit areas of controls in one group are at least `minControlGapPx` apart edge to edge, diagonals included, and never overlap | 8px | `spacing` → `thresholds.minControlGapPx` | LA `control-gap`; `ID/better-accessibility/hit-areas.md` (collision rule) |
| `audit.control-inset` | Controls inside declared containers keep `minControlInsetPx` from each padding edge | 8px | `declare.controlContainers`; `spacing` → `thresholds.minControlInsetPx` | LA `control-inset`; `ID/better-layout/spacing-and-adaptivity.md` (inset from edges) |
| `audit.layout-gap` | Visible children of declared stacks are at least `minLayoutGapPx` apart edge to edge, diagonals included | 8px | `declare.stacks`; `spacing` → `thresholds.minLayoutGapPx` | LA `layout-gap`; `ID/better-layout/grouping-and-alignment.md` (group with space) |
| `audit.layout-alignment` | Items of a declared group share the start, center or end edge of their boxes, or with `"measure": "text"` of their rendered text (a hover box pulled out with a negative margin keeps its text on the column) | 1px | `declare.alignGroups` | LA `layout-alignment`; `ID/better-layout/grouping-and-alignment.md` (shared edges) |
| `audit.nested-radius` | Inner radius equals `nestedRadius` of room-model for declared pairs with even insets: `max(0, outer - inset)` up to half the outer radius, then the floor and the declared `own` radius | 1px | `radius` tokens; `declare.radiusPairs` | LA `nested-radius`; `ID/better-ui/surfaces.md`, `MI/surfaces.md`; [math-first-rules.md](math-first-rules.md) (`nestedRadius`) |
| `audit.line-length` | The widest rendered line of declared running text, divided by the width of `0` in its font (1ch), is at most `maxLineCh` | 80ch | `typography` measure → `thresholds.maxLineCh`; `declare.bodyText` | [reading sources](#reading-motion-and-state-sources); `ID/better-typography/spacing-and-sizing.md` |
| `audit.line-height` | Declared running text has a line-height of at least `minLineHeight` times its font size (`normal` is measured from the font) | 1.3 | `typography` leading → `thresholds.minLineHeight`; `declare.bodyText` | [reading sources](#reading-motion-and-state-sources) |
| `audit.heading-levels` | In document order, no heading (`h1`-`h6`, `role="heading"` with `aria-level`, screen-reader-only ones included; `hidden`, `display: none` and `aria-hidden` ones excluded) is more than one level below the heading before it | none | none | [reading sources](#reading-motion-and-state-sources); `FA` |
| `audit.reduced-motion` | Loaded once with `prefers-reduced-motion: reduce` and once without, both read 1s after load: no content (text or media) visible without the preference at that moment is hidden under it by opacity 0, `visibility`, or a transform or clip that puts it out of view or to zero size, and no running animation or transition moves anything but opacity or color; motion on or inside `role="status"`, `role="progressbar"`, `role="alert"` or `aria-busy="true"` (spinners, progress, skeletons) is essential motion and exempt | 1s | none | [motion sources](#reading-motion-and-state-sources); `FA`, `ID/better-accessibility/motion-and-zoom.md` |
| `audit.state-contrast` | With `:hover` and `:focus-visible` forced on every control (CDP `CSS.forcePseudoState`), text whose color or background color the state changes meets the text-contrast floors, and each focusable control shows a `:focus-visible` outline, ring, border or background change of at least `contrastFocus` against what it sits on (the browser's two-tone `outline-style: auto` ring passes). A state drawn with a filter, translucency or a gradient that cannot be measured is listed under `notMeasured` in the coverage and does not fail. `:active` is not measured: it lasts only as long as a press, and an unstyled link's `:active` is the browser's activelink red | 3:1 | `colors` roles; stricter → `thresholds.contrastFocus`, `contrastNormal`, `contrastLarge` | [state sources](#reading-motion-and-state-sources); `FA`, `ID/better-accessibility/focus-and-keyboard.md` |
| `audit.motion-properties` | No element (the document element included), `::before` or `::after` has a timed `transition-property: all` or a timed transition of a layout property (`width`, `height`, the four insets, `margin`, `padding`, their longhands and logical forms); transitions are read from computed style, so one that never fires is still judged. No keyframe or script animation the document holds a second after load animates a layout property; no infinite one animates `filter` or `backdrop-filter` `blur()`; no infinite one is running on an element wholly outside the viewport at that reading (paused, or skipped by `content-visibility: auto`, passes; a loop on a pseudo-element, whose box cannot be read, is listed under `notMeasured` and does not fail). Motion on or inside `role="status"`, `role="progressbar"`, `role="alert"` or `aria-busy="true"` is exempt. `min-`/`max-` sizes, border widths and grid tracks are not judged | none | none | `BU` Animation; `FMP`; `WIG` Animation; [compositor cost](animation-opportunity-and-review.md#5-compositor-cost) |
| `audit.state-room` | A declared control's box, and each direct child's, stay within `roomPx` across its declared states (transitions off, after fonts load); an element with a `transform` is indeterminate | 0.5px | `declare.stateRooms` | [math-first-rules.md](math-first-rules.md); not covered by Cumulative Layout Shift, which ignores shifts within 500 ms of input |
| `audit.feedback-entry` | The declared entry for telling the maker about a problem exists, is visible, lies wholly inside the viewport, has nothing over its centre (`elementFromPoint`) and has an accessible name (aria-labelledby, aria-label, a button's value, an input's label, its content, then title); the declared panel, when it is in the document, holds at most one `required` or `aria-required="true"` control. It clicks nothing: reaching the entry in one click and the panel's wording stay review items | `boundsPx` 1px | `declare.feedbackEntry` | [feedback-loop.md](feedback-loop.md); the entry's size is `audit.target-size`'s |
| `audit.overlay-room` | A declared overlay, after its trigger gets the declared action (`hover`, `focus` or `click`, sent as events from the page; transitions off), lies inside the viewport and overlaps no declared sticky bar by more than `roomPx`; a `transform` on the overlay or its trigger is indeterminate; a selector that matches nothing, or an overlay that never appears, fails | 0.5px | `declare.overlays` | [math-first-rules.md](math-first-rules.md) (`placeOverlay`); a CSS-only `:hover` is not sent by script and reads as not opened |
| `audit.scale-adherence` | Every computed value of a declared property (`font-size`, `gap`, `padding`, `border-radius`, `transition-duration`) on the declared elements (all visible ones, or those under `selector`) lies within the tolerance of a step of the declared scale; `0`, `auto`, `normal`, percentages and units other than px (ms) are skipped; a finding names the longhands, the value, the nearest step (the lower on a tie) and the deviation. A selector that matches nothing fails. It reads computed style and changes nothing. The scale is the owner's: none is assumed, and the presets in `scales.json` apply only when a probe lists their values | 0.5px, 1ms | `declare.scales` | [math-first-rules.md](math-first-rules.md) (`snap`, `onScale`); the choice of scale is not judged |
| `audit.primary-count` | Each visible declared zone holds exactly one visible match of its `primary` selector; none, or two or more, fails by the count. A zone, or a `primary`, that matches nothing fails | whole count | `declare.primaryZones` | [math-first-rules.md](math-first-rules.md) (Page style checks); reads the DOM only |
| `audit.neutral-gray` | The OKLCH chroma of a declared surface's background colour and drawn border colours is at most the declared `maxChroma`; chroma is computed in the check from the computed sRGB colour, alpha is not composited, a transparent colour is skipped | the probe's `maxChroma` (no default) | `declare.neutralSurfaces` | [math-first-rules.md](math-first-rules.md) (Page style checks); hue is not read |
| `audit.text-wrap` | The computed `text-wrap` of a declared element is the expected `balance` or `pretty` | exact match | `declare.wrapText` | [math-first-rules.md](math-first-rules.md) (Page style checks) |
| `audit.last-line` | The last rendered line of a declared heading, placed character by character with a `Range`, holds at least `minLastLineChars` characters (graphemes, spaces not counted); a transform, a vertical writing mode, no rendered text or more than 2000 characters is indeterminate | the probe's `minLastLineChars` (no default) | `declare.headings` | [math-first-rules.md](math-first-rules.md) (Page style checks) |
| `audit.touch-hover` | Every `:hover` rule that can restyle a declared element is inside `@media (hover: hover)` (read from the style sheets, nothing is hovered); with `expectTapHighlight: "none"`, `-webkit-tap-highlight-color` has alpha 0; a sheet from another http(s) origin is indeterminate | alpha 0 | `declare.touch` | [math-first-rules.md](math-first-rules.md) (Page style checks) |
| `audit.transition-continuity` | A declared state change (`click`, `hover` or `focus`, sent as events from the page) starts an animation; the animations are paused and seeked to 0, 1/20, ... 1 of the longest end time and the declared boxes read at each (a transform is sampled, not refused); a box that changes needs an animation of a transform, a size or a position, not opacity alone; no neighbour steps more than `maxStepPx` between two moments; optionally the neighbours end `endShiftPx` away and unclipped, the transform origin is within `originMaxPx` of the anchor, entering curves ease out, the way back retraces within `retrace` px, and reversing half way steps no more than `maxStepPx`. Script-driven motion (no seekable animation), a transform left at the end of an origin reading and an unreadable easing are indeterminate; a selector that matches nothing fails | the probe's `maxStepPx` (no default); 0.5px for the end shift | `declare.transitions` | [math-first-rules.md](math-first-rules.md) (Path continuity); [ui-transition-rules.md](ui-transition-rules.md) (Measured parts); UC-03, UC-04, UC-05; the third check that changes the page (`audit.metamorphic` runs after it, last) |
| `audit.metamorphic` | A declared relation holds between the page and itself under a change the probe names: `theme-invariant` (setting the root attribute to each value moves no match by more than the slack), `idempotent` (two reads, and a third two frames later, give the same boxes), `text-fits` (each of the probe's strings leaves every match inside its container and overlapping no sibling) and `density-ordered` (height, gap or padding never falls as the density gets roomier); a transform on a `text-fits` container, nested matches or an unreadable gap are indeterminate; a selector or container that matches nothing fails | 0.5px (`tolerances.roomPx`); the values and strings are the probe's | `declare.metamorphic` | [math-first-rules.md](math-first-rules.md) (Box relations); the fourth check that changes the page, last |
| `audit.page-metadata` | The rendered head has one non-blank `<title>`; at most one meta description, canonical link and meta robots; a description with no `<` or `>`; a canonical with an href; JSON-LD scripts that parse; one `rel=icon` link with an href. Attributes are read, nothing is fetched | exact | none (required) | [ibelick-ui-skills.md](ibelick-ui-skills.md) (`fixing-metadata`) |
| `audit.share-card` | A page declared shareable has a meta description, an absolute canonical, `og:title`, `og:description`, `og:type`, an absolute `og:image`, `og:url` equal to the canonical, `twitter:card` and an `apple-touch-icon` link, each once | exact | `declare.metadata` (`{ "shareable": true }`) | [ibelick-ui-skills.md](ibelick-ui-skills.md) (`fixing-metadata`) |
| `audit.dead-zone` | Along each line of a declared list's items, points 1px apart from the first item's start to the last item's end, through the middle of the band the items share, each hit an item (`elementFromPoint`; a `::before` answers as its element); the list is scrolled into view and put back; a line that does not fit on screen is indeterminate | 0 dead px | `declare.hoverLists` | Haz (H-04); [math-first-rules.md](math-first-rules.md) (Haz's measured rules) |
| `audit.boundary-contrast` | The edge a declared part is recognised by (its drawn border, else its fill) against the surface it sits on is at least `contrastBoundary`; with `within`, the part keeps at least 1px from both inline edges of that container; a control the browser draws (`appearance` not `none`), a gradient or no border and no fill is indeterminate | 3:1 | `declare.boundaries`; `thresholds.contrastBoundary` | WCAG 1.4.11; Haz (H-10, H-15) |
| `audit.focus-obscured` | Each item of a declared scrolling row, once focused (at most 50), overlaps no visible declared cover by more than `roomPx` and, with `fadePx`, keeps out of the fade at each edge the row can still scroll towards; focus and scroll are put back; a row that does not scroll is not read; an item that takes no focus is indeterminate | 0.5px | `declare.scrollers` | WCAG 2.4.11; Haz (H-14) |
| `audit.label-proximity` | In a declared form, each visible label is nearer its own control (gap between nearest edges) than any other control of the declaration; two pairs at least | strictly nearer | `declare.fieldGroups` | Haz (H-18); Gestalt proximity |
| `audit.cursor` | The computed `cursor` of each declared element is the declared keyword | exact match | `declare.cursors` | Haz (H-36) |
| `audit.even-inset` | The space beside a declared box's first text equals the space above its capitals (baseline from the character box and the font's ascent, cap height from the ink of "H"); with an icon first, the space before the icon equals the space above it; a transform, a vertical writing mode, no text or a character box that does not match the font is indeterminate | 1px | `declare.evenBoxes` | Haz (H-06, H-08); [math-first-rules.md](math-first-rules.md) (`boxInsets`) |
| `audit.type-curve` | Letter-spacing and line-height of declared text sit on the declared `tracking` and `leading` curves at the computed font size (em and ratio, `normal` leading indeterminate) | 0.005 em, 0.02 | `declare.typeCurve` | rsms Inter Dynamic Metrics; Emil Kowalski `typography` (course title) |
| `audit.view-transition-names` | No two visible elements share one computed `view-transition-name`; the name is read from computed style, so a stylesheet rule counts. `none` and the root element's browser-assigned `root` name are not authored participants, and `match-element` is unique per element by definition, so none count as collisions. A page that names no element reports `not-applicable` | none | none | `UIW` Pseudo-elements, native styling, and View Transitions |
| `audit.error-reference` | A rendered control with `aria-invalid="true"` has unique targets for the IDs supplied in `aria-errormessage` and `aria-describedby`. An active error target is visible. Hidden descriptions are allowed | none | none | [WAI-ARIA](https://www.w3.org/TR/wai-aria-1.2/#aria-errormessage) |
| `audit.skeleton-match` | A declared element's border box in its loading state (classes or attributes set, transitions off) against its loaded state: the height is within `max(4px, 5%)` and the top-left corner within 1px; a transform is indeterminate | 4px or 5% | `declare.skeletons` | [math-first-rules.md](math-first-rules.md); not covered by Cumulative Layout Shift, which sees the jump only when the data arrives |
| `audit.keyboard-walk` | Real Tab presses from the top (at most 80 stops): every visible interactive element in scope receives focus, each stop's own style changes to show it, consecutive stops follow reading order (row by row, start to end), and focus is not trapped; an element too small to draw its own indicator is not measured | 4px inline slack | `declare.keyboard` | WCAG 2.1.1, 2.1.2, 2.4.3, 2.4.7; [math-first-rules.md](math-first-rules.md) |
| `audit.accessible-name` | Every node of the Chrome accessibility tree with a control role (button, link, checkbox, radio, switch, tab, menuitem, textbox, combobox, slider, spinbutton, option...) that is not ignored has a non-blank computed name | none | `declare.a11yTree` | WCAG 4.1.2, 2.5.3; [Accessibility.getFullAXTree](https://chromedevtools.github.io/devtools-protocol/tot/Accessibility/); [math-first-rules.md](math-first-rules.md) |
| `audit.role-match` | An element that behaves like a control has the role of one: no generic or none element with a click listener, `tabindex` of 0 or more or its own pointer cursor (a scroll container and a wrapper of a real control pass), no non-focusable element with a control role (an item inside a focusable `aria-activedescendant` container passes), no `aria-expanded`, `aria-pressed`, `aria-checked` or `aria-selected` on a role that does not support it | none | `declare.a11yTree` | WCAG 4.1.2; [WAI-ARIA 1.2](https://www.w3.org/TR/wai-aria-1.2/); `DOMDebugger.getEventListeners` |
| `audit.state-announced` | In each declared state the tree shows the declared `expanded`, `checked`, `pressed`, `selected`, `busy` or `disabled` value (and not already in the first state), and a declared message sits in a live region (role status, alert or log, or `aria-live`; the nearest one decides, so `aria-live="off"` silences it) | none | `declare.announce` | WCAG 4.1.2, 4.1.3; [Accessibility.getPartialAXTree](https://chromedevtools.github.io/devtools-protocol/tot/Accessibility/) |

`audit.font-family` and every check without a `declare` input (`audit.page-metadata` too) always run; `thresholds.fonts` is
required. The optional selector checks are `audit.tabular-numbers` (declared numbers, plus inferred
numeric cells), `audit.content-overflow`, `audit.control-inset`, `audit.layout-gap`,
`audit.layout-alignment`, `audit.nested-radius`, `audit.state-room` (`declare.stateRooms`), `audit.feedback-entry` (`declare.feedbackEntry`), `audit.overlay-room` (`declare.overlays`), `audit.scale-adherence` (`declare.scales`), `audit.primary-count` (`declare.primaryZones`), `audit.neutral-gray` (`declare.neutralSurfaces`), `audit.text-wrap` (`declare.wrapText`), `audit.last-line` (`declare.headings`), `audit.touch-hover` (`declare.touch`), `audit.transition-continuity` (`declare.transitions`), `audit.metamorphic` (`declare.metamorphic`), `audit.share-card` (`declare.metadata`), `audit.dead-zone` (`declare.hoverLists`), `audit.boundary-contrast` (`declare.boundaries`), `audit.focus-obscured` (`declare.scrollers`), `audit.label-proximity` (`declare.fieldGroups`), `audit.cursor` (`declare.cursors`), `audit.even-inset` (`declare.evenBoxes`), `audit.type-curve` (`declare.typeCurve`), `audit.skeleton-match` (`declare.skeletons`), `audit.keyboard-walk` (`declare.keyboard`), `audit.accessible-name` and `audit.role-match` (`declare.a11yTree`), `audit.state-announced` (`declare.announce`), and `audit.line-length` and `audit.line-height`
(running text is a role only the author knows: labels, captions, table cells and hero lines are
not). `audit.heading-levels`, `audit.reduced-motion`, `audit.state-contrast`,
`audit.motion-properties`, `audit.view-transition-names` and `audit.error-reference` need no declaration and always run. A
declared selector that matches nothing is a failed finding.

While a native modal dialog blocks the page, visibility and forced state checks cover
its active controls and content. An ordinary open dialog or `aria-modal` alone leaves
background checks in place. A clipped sibling counts as overlapping paint only where
its box can still draw. If the page already focused a field, the audit checks any
visible outline or ring against the contrast floor. A sufficient ring is recorded in
`notMeasured` for the missing unfocused comparison. The audit leaves focus in place.

The audit also classifies every request the page made at any viewport. A CDN or dev-server URL, or
a file outside the project, fails the verifier's existing `external-request` finding once per
probe, because the gate cannot hash it: self-host fonts, styles and scripts. This rule comes from
the project's evidence lineage, not from a vendored source.

Each check reports `passed`, `failed`, `not-declared`, `not-applicable` (nothing visible in scope)
or `indeterminate`, with a `checked` count; `checked: 0` is never `passed`. The audit fails on any
`failed` or `indeterminate` result at any viewport. An optional check without declarations reports
`not-declared` in the coverage; it is never counted as passed, and the review names the surfaces it
leaves unmeasured. No probe field skips a subtree or waives a result: fix the page, for example by
putting text on a measurable solid surface or scrim. Findings carry code, selector, viewport,
measured value, threshold and fix. A passing audit is Component Conformance evidence; it never
stands in for Visual Acceptance.

### Keep the report

Deliver the audit in chat first: the score per dimension, the findings with their evidence and the
recommended actions. Then keep a copy in the change's `qa.md` review record (outside a change, in
the file the owner names) so the findings outlive the conversation. Saving never replaces
delivering. When the brief or `PRODUCT.md` says not to keep audit reports, keep nothing and say
nothing about it. There is no separate report store and no setting of its own.

### Right-to-left pages

Check the responsive dimension on right-to-left pages only when the page declares `dir="rtl"` on
`<html>` or `<body>`. `lang` alone does not set direction; an RTL-script `lang` (`ar`, `fa`, `ur`,
`he` and the like) without `dir` is worth one note. Each item below is a reason to look at the
rendered page, not a defect by itself; report only what renders wrongly.

- Physical `margin`, `padding`, `border`, `float`, `text-align` and `left`/`right` offsets where a
  logical property (`*-inline-start/end`, `text-align: start/end`, `inset-inline-*`) is expected.
  A `[dir="rtl"]` override is right only when it also clears the base side. `left: 50%` with
  `translateX(-50%)` centers in both directions; do not replace it.
- Arrows, chevrons and navigation icons that point against the reading order. An asset already
  drawn for RTL needs no flip; look at the render.
- Take one point off the responsive score when rendered RTL failures are pervasive.

## Review checklist

Rules the audit does not measure. During web `review` and Stage 6, record each `UC-` id in `qa.md`
as passed, a finding (with `Introduced` / `Regression` / `Pre-existing` status) or not applicable
with a reason, under Component Conformance. Not restated here: the web treatment rules W1-W7
([web-direction.md](web-direction.md#review-rules-w1-to-w7), recorded only under Visual Acceptance
in [qa-checklist.md](qa-checklist.md)) and the review protocol (scope, six domains, severity,
finding status, removed signals) in [interface-discipline.md](interface-discipline.md#operating-protocol).

| Id | Check | Sources |
| --- | --- | --- |
| UC-01 | Motion earns its place: each animation names one purpose; keyboard-initiated, frequent and data-dense interactions get little or none; motion that adds nothing is removed. | `EM`, `MI/animations.md`, `ID/better-motion/SKILL.md`, [motion gate](animation-opportunity-and-review.md) |
| UC-02 | A readable pose or composition is established before competing movement begins; overlapping actions are separated when their order matters and overlap only when simultaneity is the point. | [animation thinking](animation-thinking.md#direct-the-change) |
| UC-03 | Timing uses project motion tokens and stays in budget (see [Precedence](#precedence)); exits are faster than entrances; similar elements share timing; ease-out to enter and exit, ease-in-out to move on screen, linear only for constant-rate fills. | `EM`, `MI/animations.md`, [motion gate](animation-opportunity-and-review.md) |
| UC-04 | Motion never blocks input: rapid toggles retarget instead of queueing, controls stay operable mid-animation, and controls at their default state do not animate on mount. | `EM`, `MI/animations.md`, `ID/better-motion/transitions.md` |
| UC-05 | Trigger-anchored surfaces grow from their trigger and modals from center; scale entrances start at 0.9 or more, never 0; exits are softer, with a small offset. Declared as an `anchor` with `originMaxPx`, `audit.transition-continuity` measures the origin against the centre of the anchor. | `EM`, `MI/animations.md`, `ID/better-motion/enter-exit.md`; `DF` Emil Kowalski, Kevin |
| UC-06 | Reduced motion reduces, not removes: no non-essential movement, parallax, autoplay, smooth scroll or auto-rotation; spinners and state changes stay; anything moving over 5s can be paused. `audit.reduced-motion` measures lost content and CSS or Web Animations still moving; script-driven motion and pausing stay a review. | `FA`, `ID/better-accessibility/motion-and-zoom.md`, `MI/animations.md` |
| UC-07 | Changed motion is replayed slowed to about 10% through every state, then under rapid repeat, keyboard, reduced motion, mobile width, slow device and interruption. | `MI/UPSTREAM-SKILL.md`, `ID/better-ui/UPSTREAM-SKILL.md`, [motion gate](animation-opportunity-and-review.md) |
| UC-08 | Every control and pointer path works from the keyboard in visual order, with one consistent visible focus indicator that overflow and motion never hide; no positive `tabindex`. `audit.state-contrast` measures that the indicator exists and its contrast. | `FA`, `ID/better-accessibility/focus-and-keyboard.md` |
| UC-09 | Composite widgets (tabs, menus, toolbars, listboxes, comboboxes) are one Tab stop with their arrow-key model; an ARIA widget role is fully implemented or not used. | `ID/better-accessibility/semantics-and-aria.md`, `ID/better-accessibility/focus-and-keyboard.md` |
| UC-10 | Dialogs take focus on open and return it to the opener; a modal traps focus over an inert page; Escape closes the newest layer first; toasts never take focus; a route change moves focus to the new view. | `FA`, `ID/better-accessibility/focus-and-keyboard.md`, `ID/better-accessibility/screen-readers.md` |
| UC-11 | Native elements first (`button` acts, `a href` navigates); every control has a name containing its visible text; decorative icons are hidden; one `main`, unskipped headings (measured by `audit.heading-levels`) and `lang` set. | `FA`, `ID/better-accessibility/semantics-and-aria.md`, `ID/better-accessibility/screen-readers.md` |
| UC-12 | Fields keep a visible programmatic label (a placeholder is not one); hints show before the mistake; errors are text beside the linked field and submit focuses the first one; correct `autocomplete`, `type` and `inputmode`; paste allowed; mobile inputs ≥16px. | `FA`, `ID/better-accessibility/forms.md`, `SC/forms.md` |
| UC-13 | Alt text states what an image adds or names a functional image's action; decorative images are silent. | `ID/better-accessibility/screen-readers.md` |
| UC-14 | Buttons start with a verb that names the real action; no bare OK or Yes on consequential actions. | `ID/better-writing/UPSTREAM-SKILL.md` |
| UC-15 | One term per object and action across the product. | `ID/better-writing/UPSTREAM-SKILL.md` |
| UC-16 | Errors say how to fix the problem next to the field; decisions state the consequence first; destructive actions confirm, offer undo or look distinct, with initial focus on the safe choice. | `ID/better-writing/UPSTREAM-SKILL.md`, `ID/better-interface/UPSTREAM-SKILL.md`, `ID/better-accessibility/focus-and-keyboard.md` |
| UC-17 | Copy keeps actor, scope, limits, uncertainty and unchanged state, never widens a claim, uses plain words and flexes tone with stakes ([plain-language.md](plain-language.md)). | `ID/better-writing/UPSTREAM-SKILL.md` |
| UC-18 | Every component has the empty, loading, error, disabled and narrow states that apply; an empty state says what the place is and offers one next action. | `ID/better-writing/UPSTREAM-SKILL.md`, `ID/better-interface/UPSTREAM-SKILL.md`, `ID/interface-review/UPSTREAM-SKILL.md` |
| UC-19 | No hidden-only paths: a toast is never the only carrier of critical information or undo; toasts with an action or error stay until dismissed, timed ones last 5s or more and pause on hover or focus; collapsed content shows a cue. | `ID/better-layout/spacing-and-adaptivity.md`, `FA`, `ID/better-accessibility/screen-readers.md` |
| UC-20 | Color never carries state or meaning alone, and load-bearing color follows each locale's convention. | `FA`, `ID/better-colors/color-usage.md`, `ID/better-accessibility/forms.md` |
| UC-21 | Group with space first, background second, separators last; the key fact leads with room around it; each section has one dominant element. | `ID/better-layout/grouping-and-alignment.md` |
| UC-22 | A border that only shows depth uses the project elevation token instead. | `MI/surfaces.md`, `ID/better-ui/surfaces.md` |
| UC-23 | Type fits the surface and density; truncation is a product decision, never cover for an undersized component; CJK fallbacks are verified per platform ([cjk-typography.md](cjk-typography.md)). | `ID/better-typography/UPSTREAM-SKILL.md` |
| UC-24 | A control added to one surface is added to sibling surfaces carrying its peers; the primary workflow is visible without explanation text. | `ID/interface-review/UPSTREAM-SKILL.md` |
| UC-25 | Context menus appear at once and animate only their exit. Check: no entrance transition or keyframe on the context-menu surface; an exit fade, if any, stays in the UC-03 budget. | from the former 12-principles bundle (raphaelsalaja/skill, archived upstream) |
| UC-26 | Values that fade toward zero (volume, glow, momentum, inertial scroll) decay exponentially, not linearly. Check: Web Audio uses `exponentialRampToValueAtTime` (or `setTargetAtTime`) toward a small positive floor, and scripted decay multiplies by a factor per frame instead of subtracting a constant. | from the former 12-principles bundle (raphaelsalaja/skill, archived upstream) |
| UC-27 | Squash, stretch and press deformation stays subtle: every scale axis stays within 0.95-1.05 (press feedback comes in 1px per axis, [Precedence](#precedence)). Check: no `scale`, `scaleX` or `scaleY` keyframe or `whileTap` value outside that range on UI elements. | from the former 12-principles bundle (raphaelsalaja/skill, archived upstream) |
| UC-28 | Layout, not motion: a modal or dialog dims what is behind it so focus goes to the layer. Check: the backdrop has a visible tint from a project token (not `transparent`), and a non-modal popover does not dim. | from the former 12-principles bundle (raphaelsalaja/skill, archived upstream) |
| UC-29 | Layout, not motion: animated layers sit on the project's z-index scale, so tooltips, popovers, toasts and modals never render behind content while entering, moving or exiting. Check: each animated overlay takes a named stacking token (no ad hoc numbers), and a transform or `will-change` on an ancestor does not trap it in a lower stacking context. | from the former 12-principles bundle (raphaelsalaja/skill, archived upstream) |
| UC-30 | React hydration: an input with `value` has `onChange` (or uses `defaultValue`); dates, times and other values that differ between server and client are rendered so both produce the same markup; `suppressHydrationWarning` sits only on the one node whose mismatch is intended, never to silence a general warning; hydration never resets a typed value or moves focus out of a field. | `WIG` Hydration Safety; `ID/better-accessibility/forms.md` |
| UC-31 | Render cost: a list over 50 items is virtualized or uses `content-visibility: auto`; inputs are uncontrolled unless a controlled value is needed, and a controlled one stays cheap per keystroke; layout is not read during render (`getBoundingClientRect`, `offsetHeight`, `offsetWidth`, `scrollTop`) and DOM reads are batched before writes; long tasks run in a Web Worker, not on the main thread. | `WIG` Performance; `WIG` `README.md` Performance |
| UC-32 | Media: moving pictures are `<video autoplay muted loop playsinline>` with a still alternative, not an animated GIF; a short non-essential loop also offers an H.264 MP4 `<picture>` source for Safari and a still under reduced motion (UC-06); meaningful media has captions, a transcript or a description; media controls work from the keyboard, and decorative media is hidden from assistive technology. | `WIG` Performance, Accessibility; `FA`, `ID/better-accessibility/screen-readers.md` |
| UC-33 | Field attributes: `autoFocus` is rare, desktop only, on the single primary input of the view, and never on mobile, where the keyboard shifts the layout; a field that is not a credential but attracts the password manager sets `autocomplete="off"`. | `WIG` Touch & Interaction, Forms |
| UC-34 | Platform-proof source: a native `<select>` sets `background-color` and `color` explicitly (Windows dark mode); an SVG transform sits on a `<g>` wrapper with `transform-box: fill-box; transform-origin: center`; layout comes from flex, grid and intrinsic sizing, not from JavaScript measurement; while an element is dragged, text selection is off and the dragged element is `inert`. | `WIG` Dark Mode & Theming, Animation, Safe Areas & Layout, Touch & Interaction |
| UC-35 | Locale: the language comes from `Accept-Language` or `navigator.languages`, never from IP or location; brand names, code tokens and identifiers carry `translate="no"`. | `WIG` Locale & i18n; `ID/better-accessibility/semantics-and-aria.md` |
| UC-36 | Sentence form: active voice ("Install the CLI", not "The CLI will be installed"); counts are numerals ("8 deployments"); `&` replaces "and" only where space is tight. | `WIG` Content & Copy |
| UC-37 | Component source: keyboard and focus behavior comes from the project's existing accessible primitives, never rebuilt by hand; one interaction surface uses one primitive system; what render logic can express is not written in `useEffect`. | `BU` Components, Performance; `ID/better-accessibility/semantics-and-aria.md` |
| UC-38 | Emphasis: one accent color per view, on the primary action, with its peers neutral; hover, active and focus states are more prominent than rest, never less. | `BU` Design; `WIG` Hover & Interactive States; `ID/better-colors/UPSTREAM-SKILL.md` |
| UC-39 | Ellipsis as a promise: a menu item or button that opens a follow-up step before it acts ends with `…` ("Rename…"), and so does in-progress copy ("Saving…"). | `WIG` `README.md` Interactions; `WIG` Typography; `ID/better-writing/patterns.md` |
| UC-40 | Writes: a submission carries an idempotency key and repeat clicks are ignored while it runs, so a retry cannot apply twice; a `POST`, `PATCH` or `DELETE` is budgeted to finish within 500ms, and a slower one shows feedback by the [waiting rule](interface-defaults.md#waiting). | `WIG` `README.md` Forms, Performance; `ID/better-accessibility/forms.md` |
| UC-41 | Loading hints: a below-fold image sets `loading="lazy"`; the critical above-fold image sets `fetchpriority="high"` (or the framework's `priority`); critical fonts are self-hosted, preloaded with `<link rel="preload" as="font">` and use `font-display: swap`. | `WIG` Images, Performance; [cjk-typography.md](cjk-typography.md) |
| UC-42 | Source-level, scroll-linked motion: nothing animates from `scrollTop`, `scrollY`, a `scroll` listener or a polled scroll position; a scroll or view timeline drives it where the browser has one, and an IntersectionObserver decides visibility and pausing; scroll-linked motion changes `transform` or `opacity` only on a large surface. Check: grep the motion code for `scroll` listeners and `requestAnimationFrame` loops that read scroll position. | `FMP` Never patterns, Scroll; [UI transition rules](ui-transition-rules.md) |
| UC-43 | Source-level, loops: an effect runs once unless the loop itself carries meaning; a loop pauses when its element leaves the viewport (`audit.motion-properties` measures loops that are off screen when the page is read, not ones that scroll out later); a large image or a full-screen surface is not animated as a whole. | `BU` Animation; `FMP` Choose the mechanism, Scroll; [motion gate](animation-opportunity-and-review.md#6-subtract-pass) |
| UC-44 | Source-level, mechanism: a View Transition is not used where the change must be interruptible or cancellable, and a size change inside one is budgeted as layout work; a layout-like effect measures once and plays as a transform (FLIP); one component uses one animation API, never a half-migrated mix. | `FMP` Measurement, View transitions, Tool boundaries; [runtime decision](capability-routing.md#runtime-animation-decision) |
| UC-45 | Source-level, metadata: the page's metadata comes from one system and is the same on every load; dynamic strings are escaped; the title format is the same across the site and short; the description is a plain sentence; the canonical is the preferred URL and one per locale or page of a series; `noindex` only on private, duplicate or staging pages and robots matches that intent; `og:type` and `twitter:card` fit the page and the image has its stable size; the manifest is valid and linked; icon paths are stable; JSON-LD maps to real page content, never an invented rating, review, price or organisation, one block unless required; `og:locale` and `hreflang` only where those pages exist; the project's existing metadata pattern is followed | `FM` Correctness and duplication, Title and description, Canonical and indexing, Social cards, Icons and manifest, Structured data, Locale and alternates, Tool boundaries; [record](ibelick-ui-skills.md) |
| UC-46 | View Transitions: the API is used for a navigation-level change the browser and the project's router support and that need not be interrupted or cancelled; each element that takes part carries its own name, the name is set and cleared at the transition boundary, `::view-transition-*` pseudo-elements carry any custom styling, and an interaction-heavy animation system is not replaced by it. `audit.view-transition-names` measures the duplicate-name defect on the rendered page. | `UIW` Pseudo-elements, native styling, and View Transitions; [UI transition rules](ui-transition-rules.md) |
| UC-47 | Presence and exit: a conditional exiting child sits inside the presence boundary with a stable unique key; the entrance is a guide to the exit, but the exit is lighter and uses the project exit token rather than a literal reverse pose or ease-in; the presence hook is called in the child that consumes it; interactions are disabled while the child exits; `safeToRemove` runs only after asynchronous cleanup finishes; `mode="wait"` is budgeted per phase, `mode="sync"` is checked for layout conflicts, `popLayout` is used for reordered lists, and nested boundaries propagate with coordinated timing. | `UIW` Exit and presence behavior; [interface defaults](interface-defaults.md#motion-details-not-in-the-motion-rules) |
| UC-48 | Container-size motion: a two-node structure observes the content and animates the outer container; `ResizeObserver` measures instead of repeated synchronous layout reads; a callback ref follows a changing node; the initial zero measurement falls back to an automatic or intrinsic size; `overflow: hidden` applies only during the transition; a follow-up delay is used only when it helps content catch up; size animation stays limited to controls and compact interactive panels. | `UIW` Container-size motion; [interface defaults](interface-defaults.md#motion-details-not-in-the-motion-rules) |
| UC-49 | Laws of UX: reduce simultaneous choices and reveal advanced options progressively; group content into scannable chunks without prescribing a universal chunk size; show progress in multi-step flows, give slow work feedback, end with a clear success state and keep unfinished work visible when a person must return. | `UIW` Laws of UX in interface review; [interface defaults](interface-defaults.md#waiting) |
| UC-50 | Oldstyle numerals blend figures into prose; use lining or tabular figures when data needs alignment. Select the feature only when the chosen font supports it. | `UIW` Typography and visual treatment; `ID/better-typography/variable-fonts-and-opentype.md` |
| UC-51 | Keep contextual alternates (`calt`) enabled when the selected font supports them, so adjacent glyph pairs can use their contextual forms. | `UIW` Typography and visual treatment; `ID/better-typography/variable-fonts-and-opentype.md` |
| UC-52 | Use diagonal fractions for actual fractional values when the selected font provides the feature; do not force a decorative fraction into copy that does not call for one. | `UIW` Typography and visual treatment; `ID/better-typography/variable-fonts-and-opentype.md` |
| UC-53 | Use `::marker` when styling a list's bullet or number, and keep the result legible and consistent with the list's hierarchy. | `UIW` Pseudo-elements, native styling, and View Transitions |
| UC-54 | Give pseudo-elements an explicit layer from the local z-index scale so decorative paint does not cover a control or its content. | `UIW` Pseudo-elements, native styling, and View Transitions |
| UC-55 | Prefer a pseudo-element over an extra DOM node for decoration when it needs no independent semantics, focus, interaction or content. | `UIW` Pseudo-elements, native styling, and View Transitions |
| UC-56 | Morphing icons: morphing is used only when the project draws linear icons and the two states read as the same object; every icon shares one viewBox and the same three-line structure, an unused line collapses to one constant, rotational variants reuse one group, stroke line caps are round, rotation uses the project spring primitive, reduced motion falls back to the end state, and the icon is `aria-hidden` while the control keeps its own name. | `UIW` Morphing icons; [interface defaults](interface-defaults.md#motion-details-not-in-the-motion-rules) |
| UC-57 | Predictive prefetching: prefetching happens only where latency is noticeable and the framework supports it safely; intent is predicted from pointer trajectory or an approaching keyboard focus rather than from every visible link or hover; a hit-slop option widens the prediction area; touch devices use a bounded fallback; navigation still works when the speculative work is unavailable or cancelled. | `UIW` Predictive prefetching |
| UC-58 | Visual depth: elevation and spacing tokens come first; shadows share one light direction, use layered low-opacity depth rather than a single dark smudge, and stay subordinate to readable contrast; a semi-transparent border adapts to both themes; a shadow is animated through a pseudo-element opacity layer; the six-layer button anatomy is used only as an optional authored style where the surface and contrast contract support it. | `UIW` Typography and visual treatment; [interface defaults](interface-defaults.md#surfaces) |
| UC-59 | Skeleton fidelity: a skeleton block takes the size of the real element, measured from the loaded UI at each audited width, and the swap moves nothing. Declare it in `declare.skeletons` and `audit.skeleton-match` compares the height and the top-left corner; check the width by eye, and run `verify shift` across the swap for what moves around it. | `DF` Emil Kowalski (skeleton prompt) |
| UC-60 | Menu width: a dropdown is as wide as its longest label plus 16px to the edge; short labels use a minimum width, very long ones a maximum width and truncate with the full text still reachable (see the truncation rule in `interface-defaults.md`). | `DF` Kevin |
| UC-61 | Concurrent background tasks share one notification with a count and a per-task state reachable by pointer, keyboard and touch; progress may collapse, an error never does and offers a retry at once. | `DF` Kevin |
| UC-62 | Layout grid layer: a base grid step is declared (8px unless the project says otherwise) and padding, radius and gaps are multiples of it, except an inner radius that follows the nested-radius rule; the safe-area padding and the content area are named separately. When a model generates the layout it is given the grid and the bounds, and the result is verified to land on the grid afterwards. | `DF` Marvin Schwaibold |

## Precedence

1. User decisions, project `DESIGN.md` and `MOTION.md`, and existing v1 contracts.
2. Pipeline protocols: [interface discipline](interface-discipline.md) (`better-interface`
   orchestrates review; findings keep `Introduced` / `Regression` / `Pre-existing` status in
   `qa.md`), the [animation opportunity and review gate](animation-opportunity-and-review.md),
   [Good CSS](good-css.md) for style authoring, `component-source-catalog.json` with
   `design-system route` for component sources, and `verify interaction` (including the measured
   audit) for interaction evidence.
3. Bundled craft detail: `emil-design-eng`, `make-interfaces-feel-better`,
   `fixing-accessibility` and, only in a shadcn project or for a selected shadcn-registry route,
   `shadcn`.

Resolved conflicts:

- Contrast: the WCAG 2 ratio decides pass or fail; the APCA levels in
  `ID/better-colors/contrast.md` are advisory. Large bold text uses the exact 14pt
  value, 18.67px.
- Targets: 24×24px is the floor (`audit.target-size`). 40px desktop and 44px touch are advice that
  product density may waive; 48dp is not adopted.
- Nested radius: concentric (`outer - inset`, the inset counting the border) while the layers share a
  visible, even inset of at most half the outer radius; past that the inner corner keeps half the
  outer radius and moves to its own radius token at twice the outer radius (24px for a 12px card).
  `DESIGN.md` radius tokens fix the own radius. The arithmetic is `nestedRadius` in
  [math-first-rules.md](math-first-rules.md).
- Control insets: set the block padding and derive the rest. The inline padding is
  `py + (1lh - 1cap) / 2`, so a label shows the same space on all four sides; an icon sits at
  `align-items: start` with `margin-block: (1lh - size) / 2` and `margin-inline: (1cap - size) / 2`;
  the gap equals the inline padding; a button with only an icon is square. A rounded end adds
  `pillInsets`' label edge. The arithmetic is `boxInsets` in [math-first-rules.md](math-first-rules.md).
- Hover lists: the space between the items of a navigation bar, menu or tab list belongs to an item
  (`audit.dead-zone`), handed over by a `::before` as wide as the gap. For the items of a declared
  `hoverLists` entry, `audit.control-gap` keeps their visible boxes `minControlGapPx` apart instead of
  their hit areas, since the bridge only gives the gap to the neighbour; their target size still counts it.
- Contrast cap: with `thresholds.contrastMax` set (the owner's number, no default), text above it fails
  `audit.text-contrast`; pure white on pure black is unreadable for many people.
- CJK text: [cjk-typography.md](cjk-typography.md) overrides the Latin measure, line height,
  tracking and emphasis-weight rules for CJK text; Latin text keeps them.
- Press feedback: immediate feedback is required, a press scale is optional per component; when
  used the control comes in 1px on each axis (`pressScale` in [math-first-rules.md](math-first-rules.md)),
  which is 0.95-0.98 for a 20-50px control and less for a wider one, and it is gated by reduced motion.
- Duration: user-initiated UI motion finishes under 300ms; longer modal or explanatory motion must
  state why it needs the extra time ([animation-opportunity-and-review.md](animation-opportunity-and-review.md)).
- Curves: project motion primitives win; Emil's curves are a fallback only when no primitive fits,
  recorded as an authored extension.
- Exit easing: use the project's exit token; without one, use ease-out, never ease-in.
- Stagger: Emil's 30-80 ms range yields to the project's stagger token; without one, the whole
  cascade stays inside the duration rule above.
- Any bundled rule that conflicts with a higher level is recorded as not applicable, with the
  governing source named, not as a finding.

## Stage integration

- **Stage 0 and 3:** detect `components.json`, React, the styling system, a motion runtime and
  `playwright-cli` use (an absent trigger loads nothing); make motion decisions inside the motion
  gate's opportunity screen and record the tokens the audit will copy.
- **Build:** choose components through `component-source-catalog.json` and `design-system route`
  (SmoothUI's `npx shadcn@latest add <registry url>` is the shadcn-registry case; [Animate UI](animate-ui.md)
  is the package case, an import swap on primitives the project already has) and express craft
  details in the existing styling system. **Probe:** pass the audit. **Review:** walk the checklist.

## Execution boundary

- **shadcn:** run the shadcn CLI only when the project has `components.json`, or after the user
  approves a selected component route that installs from a shadcn registry, and always through
  the project's package runner. Never run the `!` context-injection line at the top of
  `vendor/shadcn/upstream/skills/shadcn/UPSTREAM-SKILL.md` automatically; run `info` deliberately when the
  context is needed. Without that approval, never introduce shadcn into a project that does not
  use it; keep the existing component owner.
- **playwright-cli:** an optional exploratory driver only when the project already uses it or the
  user approves running it; a copy installed elsewhere on the machine is not approval. Its
  snapshots and screenshots are not receipts; interaction evidence stays with
  `verify interaction`.
- **react-doctor:** an optional, user-approved run in React projects as described in
  [react-doctor.md](react-doctor.md).

No source adds a gate, receipt field or CLI flag, or changes how Component Conformance and Visual
Acceptance are reported. Vendored scripts, evals and agent metadata are never executed, except the
one script the [ibelick skills guide](ibelick-skills.md#execution-boundary) names.

## Provenance

The sources below, except React Doctor and lintapple, are pinned snapshots; all but
`ui-perspective-shots` are inert. Each bundle's
`manifest.json` records the reviewed repository, revision, scope, license and per-file hashes,
and its `upstream/` holds the byte-preserved files. `fixing-accessibility` is one skill folder of
the `ibelick-skills` bundle; each of the others has a vendor directory named after it.

### emil-design-eng

Emil Kowalski's design-engineering judgment on whether and how to animate, springs, press feedback,
gestures and reduced motion: [`SKILL.md`](../vendor/emil-skills/upstream/skills/emil-design-eng/UPSTREAM-SKILL.md).
It is a different skill from the four Emil motion skills distilled in the motion gate.

### emilkowalski-skills

The fifteen web skills of the same repository and revision as `emil-design-eng` (`animate`,
`choreograph`, `review-animations`, `improve-animations`, `find-animation-opportunities`,
`remove-animations`, `animation-performance`, `animation-vocabulary`, `apple-design`, `gestures`,
`mobile-native`, `break-ui`, `prototype`, `pick-ui-library`, `learn-taste`) and the root
`ui-cheatsheet.md` and `performance-cheatsheet.md`. Each skill's entry is its
`UPSTREAM-SKILL.md` under [`skills/`](../vendor/emil-skills/manifest.json) of the bundle,
for example [`animate`](../vendor/emil-skills/upstream/skills/animate/UPSTREAM-SKILL.md). The light package
`design-pipeline-light` routes to them; this package reads them only when a rule needs one.

### ui-perspective-shots

Pritam Paul's launch-video and stills method: the real UI captured from a running app, framed on a
tilted plane with a 3D camera and rendered frame by frame:
[`SKILL.md`](../vendor/ui-perspective-shots/upstream/skills/ui-perspective-shots/UPSTREAM-SKILL.md),
its `kit/` and `examples/`. It is the one source here that runs upstream code: the skill copies
`kit/` into a separate shots project and installs `playwright-core` there, never in the product.

### make-interfaces-feel-better

Jakub Krehel's interface details (radii, alignment, shadows, numbers, wrapping, hit areas, icons,
exits): [`SKILL.md`](../vendor/make-interfaces-feel-better/upstream/skills/make-interfaces-feel-better/UPSTREAM-SKILL.md),
then one of `typography.md`, `surfaces.md`, `animations.md`, `icons.md` or `performance.md`.

### fixing-accessibility

Julien Thibeaut's prioritized accessibility rules:
[`SKILL.md`](../vendor/ibelick-skills/upstream/skills/fixing-accessibility/UPSTREAM-SKILL.md). Report
through the interface-discipline accessibility domain, not its standalone report shape.

### shadcn

The official shadcn/ui skill: CLI workflow, styling, forms, composition, registries, customization
and design-system pages, used only under the [execution boundary](#execution-boundary). Start at
[`SKILL.md`](../vendor/shadcn/upstream/skills/shadcn/UPSTREAM-SKILL.md), then `rules/*.md` or the matching
file. Its DESIGN.md flow never replaces the project's own foundation.

### playwright-cli

Microsoft's agent-facing Playwright command line for exploratory driving, used only under the
[execution boundary](#execution-boundary). Start at
[`SKILL.md`](../vendor/playwright-cli/upstream/skills/playwright-cli/UPSTREAM-SKILL.md) and read one
`references` file only for the task it names.

### react-doctor

A third-party React health-scan CLI with a 0-100 score, cited through the pinned record
[react-doctor.md](react-doctor.md). Its modified MIT license permits copying and distribution but
requires the copyright holder's prior written permission to use it as AI training or evaluation
data or as input to an automated pipeline that improves an AI system, so this project chooses not
to bundle it.

### lintapple

The measured audit adapts the in-page visibility, geometry and page-design rule logic of
[gholtzap/lintapple](https://github.com/gholtzap/lintapple) at revision
`90ddc736af6f2712903d53dd9a463445e109f586` (MIT, `Copyright (c) 2026 Gavin Holtzapple`), rewritten
as CommonJS in `scripts/interaction/audit-page.cjs` with its notice. It is adapted, not vendored: no
lintapple file, policy file, CLI, Playwright helper or axe-core dependency ships. Changes: thresholds
come from probe inputs, selectors replace `data-ui-*` markers, the target floor is 24px instead of
15px, tabular digits are measured, and the `copy` rule and axe-backed rules are not ported.

### Rule coverage

[`ui-rule-coverage.json`](ui-rule-coverage.json) lists every rule of four upstream rule lists
(Vercel's Web Interface Guidelines `command.md`, and ibelick/skills `baseline-ui`,
`fixing-metadata` and `fixing-motion-performance`) with where this project holds it: an `audit.*`
code, a `UC-` row, project or vendored text, `pending` with the issue that will add it, or
`not-adopted` with the reason. It is comparison data for tests and maintenance: not a gate, not a
receipt field and not something a review records. The two record documents,
[web-interface-guidelines.md](web-interface-guidelines.md) and
[ibelick-ui-skills.md](ibelick-ui-skills.md), carry the pinned revision and the hash of the rule
files. Neither source is installed or fetched at run time. The three ibelick rule files ship in
the `ibelick-skills` bundle for comparison; Vercel's file is not vendored.

See [the additional userinterface-wiki rules](userinterface-wiki-rules.md).

Not adopted, with the governing rule: Title Case for headings and buttons (sentence case is the
default, `ID/better-writing/UPSTREAM-SKILL.md`); `<link rel="preconnect">` for asset hosts (an
external request fails the audit, see [Measured audit](#measured-audit)); `baseline-ui`'s stack
prescriptions (Tailwind defaults, `motion/react`, `tw-animate-css`, `cn`, Base UI, the Tailwind
shadow scale, `size-*`), because craft details are expressed in the project's existing styling
system ([Stage integration](#stage-integration)); and five userinterface-wiki values: exits use the
project exit token and are softer than their entrances, never ease-in or a literal reverse; press
feedback is 100-160ms, not 120-180ms; targets keep the measured 24px floor, not a 32px minimum; and
the stagger token allows 30-80ms rather than imposing a 50ms cap ([Precedence](#precedence),
[animation opportunity](animation-opportunity-and-review.md)). The userinterface-wiki audio
feedback and sound synthesis rules stay `pending` on #360.

### Reading, motion and state sources

`audit.line-length`, `audit.line-height`, `audit.heading-levels`, `audit.reduced-motion` and
`audit.state-contrast` are this project's own code in `scripts/interaction/audit-page.cjs`; no upstream
file is vendored or copied. Their rules follow
[Nutlope/hallmark](https://github.com/Nutlope/hallmark) `skills/hallmark/scripts/sloplint-render.mjs`
(running-prose measure; MIT) and [pbakaus/impeccable](https://github.com/pbakaus/impeccable) rules
`line-length`, `tight-leading` and `skipped-heading` (Apache-2.0) for reading, and
[plugin87/ux-ui-agent-skills](https://github.com/plugin87/ux-ui-agent-skills)
`scripts/verify_reduced_motion.mjs` (render twice, content lost under reduce, motion still running)
and `scripts/verify_states.mjs` (contrast per interaction state; MIT) for motion and states.
Revisions read: hallmark `04977e15f3dfd6ee4b74c887dac3eb52665d6c92`, impeccable
`6a5c946804d4429fbc04662917b5f1d1cd276be9`, ux-ui-agent-skills
`def84a70fadc3490d80901295a4f1951fdb2cc69`. Changes from them: the state pass forces pseudo-classes
through the DevTools protocol instead of focusing one element at a time, only text a state changes
is measured again, the browser's `outline-style: auto` ring counts as an indicator, and reduced
motion compares the two renderings element by element instead of declaring a missing media query a
failure.

`audit.motion-properties` is this project's own code as well. Its rules are the measurable ones of
`baseline-ui` and `fixing-motion-performance` ([record](ibelick-ui-skills.md)) and of the
[compositor cost](animation-opportunity-and-review.md#5-compositor-cost) section; no source text is
copied. The source-level rules of those lists that a rendered page cannot show are `UC-42` to
`UC-44`.

## Maintaining the snapshots

Import or refresh a vendored source only from a clean local checkout at its reviewed revision:

```bash
npm run sources:import:ui-craft -- --name <name> --source <clean reviewed checkout> --reviewed-at YYYY-MM-DD
```

Then run `tests/ui-craft-sources.test.cjs`, keep `references/package-resources.json` listing
exactly the vendored files, and update the third-party notices. Never execute vendored code,
hand-edit `upstream/` bytes or refresh a manifest by rehashing arbitrary source. A lintapple update
is a reviewed port at a new revision with its notice and the audit tests, never a dependency.

The rule lists behind [Rule coverage](#rule-coverage) move with `npm run sources:update`, which
rewrites the revision and the rule-file hash in each record document. When that hash changes,
`tests/ui-rule-coverage.test.cjs` fails until the pinned rule list is regenerated from a clean
checkout at the locked revision and every new or reworded rule has a row:

```bash
node scripts/refresh-ui-rule-fixture.cjs --source <source id>=<clean checkout>
```
