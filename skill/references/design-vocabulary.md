# Design Vocabulary

The exact word for a visual or layout effect described loosely, so the next prompt or review can
use it. One line per term: the term, what people say instead, the definition, and where the
pipeline checks it. Motion terms live in [motion-vocabulary.md](motion-vocabulary.md). "Audit" means
`verify interaction` (ids in [ui-craft-sources.md](ui-craft-sources.md#measured-audit)); "composition"
means `verify composition` ([composition-gate.md](composition-gate.md)); "judged" means no tool
measures it.

## Layout

- **Grid** (栅格, columns) — the columns and gutters content snaps to. Check: audit `layout-alignment` (declared groups); judged for the grid itself.
- **Gutter** (栏间距) — the fixed space between grid columns. Check: audit `layout-gap` and `scale-adherence` (`gap`).
- **Margin / safe area** (页边距, 安全区) — the space between content and the viewport edge or device cut-outs. Check: audit `viewport-bounds`, `horizontal-overflow`; composition `edge-crowding`.
- **Measure** (行长, 一行太长) — characters per line of running text. Check: audit `line-length` (`maxLineCh`, default 80ch); CJK ranges in [cjk-typography.md](cjk-typography.md).
- **Rhythm** (节奏, 间距乱) — repeated spacing from one scale, so like things sit at like distances. Check: audit `scale-adherence` (`gap`, `padding`) and `layout-gap`.
- **Proximity** (分组, 挨得近的是一组) — related items sit closer to each other than to unrelated ones. Check: judged; audit `layout-gap` measures the declared stacks.
- **Alignment axis** (对齐线, 没对齐) — the shared edge several items line up on. Check: audit `layout-alignment`; composition `alignment-near-miss`.
- **Optical alignment** (视觉对齐) — nudging a shape off the mathematical edge or centre so it looks aligned (a play icon, a round letter). Check: judged; `reference measure-pixels` gives the ink box to compare.
- **Inset** (内边距, padding) — the space inside a surface between its edge and its content. Check: audit `control-inset` (declared containers), `scale-adherence` (`padding`).
- **Density** (密度, 太挤 / 太空) — how much content fits per screen at a given size. Check: audit `metamorphic` `density-ordered` across density modes; judged for the right level.
- **Whitespace / negative space** (留白) — empty area used on purpose. Check: composition `dead-band` warns; judged.
- **Above the fold** (首屏) — what shows before any scroll. Check: judged on the 1280 and 390 audit captures.
- **Bleed** (出血, 铺满) — an image or band that runs to the viewport edge past the content column. Check: judged; audit `horizontal-overflow` catches an accidental one.
- **Sticky / pinned** (吸顶) — an element that stays while content scrolls under it. Check: audit `overlay-room` (`sticky` bars); [interface-defaults.md](interface-defaults.md#surfaces) for its edge.

## Hierarchy and composition

- **Visual hierarchy** (主次, 层级) — the order the eye reads things in, set by size, weight, colour and position. Check: composition `flat-hierarchy`; audit `heading-levels`, `primary-count`; scored in [design-review-dimensions.md](design-review-dimensions.md).
- **Focal point** (视觉焦点) — the one place the eye lands first. Check: composition `no-focal-point`.
- **Primary action** (主按钮) — the one control per zone styled as the main thing to do. Check: audit `primary-count` (declared zones).
- **Visual weight / balance** (重心, 偏) — how heavy each side of a layout feels. Check: composition `off-balance`.
- **Clutter** (乱, 东西太多) — more competing elements than the space carries. Check: composition `clutter`.
- **Progressive disclosure** (渐进展开) — show the essential first, the rest on demand. Check: judged.
- **Affordance** (看起来能点) — a look that tells what an element does. Check: judged; audit `state-contrast` for hover and focus states.

## Type

- **Type scale** (字号阶梯) — the fixed set of sizes, usually a ratio apart. Check: audit `font-size` (`fontSizes` threshold), `scale-adherence` (`font-size`); composition `type-scale-sprawl`; presets in [scales.json](scales.json).
- **Leading** (行高, 行距) — line height. Check: audit `line-height` (`minLineHeight`, default 1.3).
- **Tracking** (字距) — even spacing added across a run of letters; **kerning** is a pair's own adjustment. Check: judged; CJK body tracking stays 0 ([cjk-typography.md](cjk-typography.md)).
- **Tabular figures** (等宽数字, 数字跳) — digits of equal width so columns and counters do not jitter. Check: audit `tabular-numbers`, `numeric-alignment`.
- **Rag** (右边参差) — the uneven line ends of left-aligned text. Check: audit `text-wrap` (`pretty`); judged.
- **Widow / orphan** (孤字, 最后一行就一个字) — a lone word on a heading's or paragraph's last line. Check: audit `last-line` (declared headings), `text-wrap` (`balance`).
- **Optical size** (光学尺寸) — a font's design adjusted for the size it is set at. Check: judged; audit `font-family` confirms the family loaded.
- **Fallback / FOUT** (字体闪, 换字体) — text drawn first in a fallback face, then swapped. Check: audit `font-loading`; `verify shift` names a font-swap shift.
- **Glyph coverage** (缺字, 豆腐块) — whether the font has every character. Check: `fonts query`, `template check --browser`.

## Colour

- **Colour role** (语义色) — a colour named by its job (ink, surface, accent, danger), not its hue. Check: `design-system check` (role tokens in [design-system-package.md](design-system-package.md)).
- **Contrast ratio** (对比度, 看不清) — WCAG luminance ratio of text or mark to its ground. Check: audit `text-contrast`, `state-contrast`; `design-system check` per theme; composition `text-contrast`.
- **Neutral / tinted grey** (灰带色) — a grey with a little hue in it, on purpose or by accident. Check: audit `neutral-gray` (OKLCH chroma under the declared `maxChroma`).
- **Accent budget** (点缀色) — how much of the screen the accent may cover. Check: `template check`; composition `palette-sprawl`.
- **Tonal ramp** (色阶) — one hue in ordered lightness steps. Check: judged; lightness steps read with `reference measure-pixels`.
- **Gamut** (色域, P3) — the range of colours a screen can show. Check: `design-system check` reports `out-of-gamut` oklch values.
- **Colour alone** (只靠颜色区分) — state or category carried only by hue. Check: judged; fix with a shape, icon or label.

## Surfaces and depth

- **Surface / layer** (面, 层) — a filled area that holds content at one depth. Check: [tactile-product-ui.md](tactile-product-ui.md#3-surfaces-take-their-look-from-their-parent) layer stack; judged.
- **Elevation** (高度, 浮起来) — how far a surface seems to sit above the one beneath, shown by shadow in light themes and lightness in dark ones. Check: judged; lightness steps with `reference measure-pixels`.
- **Hairline** (细线, 1px 边) — a one-device-pixel border or divider. Check: judged; [interface-defaults.md](interface-defaults.md#surfaces).
- **Ring** (描边环) — an outline drawn as the first `box-shadow` layer instead of a border. Check: judged; [interface-defaults.md](interface-defaults.md#surfaces).
- **Concentric radius** (内外圆角同心) — an inner corner whose radius is the outer one minus the inset. Check: audit `nested-radius` (declared pairs); `innerRadius` in [math-first-rules.md](math-first-rules.md).
- **Well / inset field** (凹下去) — a surface that sinks below its parent (a text field). Check: judged.
- **Scrim** (遮罩) — the translucent layer between a modal and the page. Check: audit `text-contrast` on what sits above it.
- **Material / backdrop blur** (毛玻璃) — a translucent surface that blurs what is behind it. Check: composition `text-contrast` against the worst 5% of the ground.

## Components

- **Anatomy** (组成部分) — the named parts of a component (container, label, icon, indicator). Check: judged; recorded in the component README ([design-system-package.md](design-system-package.md)).
- **Variant** (变体) — a designed alternative of one component (primary, secondary, ghost). Check: `design-system check` (component previews).
- **State** (状态) — hover, focus, pressed, selected, disabled, loading, error. Check: audit `state-contrast`, `state-room`; `verify components --matrix`.
- **Hit area** (热区, 点不到) — the box that takes a click or tap, can be larger than what is drawn. Check: audit `target-size` (`minTargetPx`), `control-gap`.
- **Layout shift** (跳动) — content moving after it first appears. Check: `verify shift`; audit `state-room` for state changes.
