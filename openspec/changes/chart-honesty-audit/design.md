# Design

## Decisions

- **Declared, not detected.** The page does not say which shapes are bars or what they stand for, and a
  guess would fail honest pages. The probe names the marks and the attributes with their number and
  category, as every other optional check does. An entry that would measure nothing is refused.
- **The largest value sets the scale.** Every other mark is compared with it, so one chart gives one
  finding. When a least-squares line fits all bars of one sign within the tolerance, its zero is
  where the axis starts and the finding says so; otherwise it names the mark furthest off.
- **Visible length counts.** Plot libraries often draw a bar from 0 and cut it with a clip-path, which
  misleads as much as a shifted axis. Overflow and one-rectangle clip-paths are intersected; any other
  shape is indeterminate. A scroll container cuts nothing, since its content can be reached.
- **Area is compared by its square root**, so the tolerance is in px as for length. Width times height
  stands for the area only among marks of one shape; rectangles may differ in proportion. Paths
  and polygons count as one shape when their outlines match as shares of their boxes, since a matching
  box alone does not fix the area. A cut rectangle counts by what shows; any other cut shape is indeterminate.
- **Hues, not colours.** Shades of one hue and greys do not tell categories apart by hue. Only marks
  with a declared category are counted, so a sequential heatmap scale is not judged. A mark counts
  by the first of fill and stroke that has a hue: a hollow dot carries its category in the stroke.
- **A chart that is wholly cut off** (a collapsed panel, a slide off screen) is indeterminate, not dishonest.
- **Tolerances**: length max(1px, 1%), area max(2px, 2%, for gutters and strokes). They are part of the
  contract; `maxCategoryHues` is a threshold a probe may set.
- What cannot be read is `indeterminate` and fails the audit, as elsewhere in the probe.

## Not covered

The truth of the declared number, printed labels, axis ranges of line charts, pie angles, canvas
charts, and script animations still running at the measurement.

## Files

`skill/scripts/interaction-audit.cjs` holds the contract, `skill/scripts/interaction/audit-page.cjs` the
measurement. The OKLab conversion of `audit.neutral-gray` is now shared by both colour checks.
