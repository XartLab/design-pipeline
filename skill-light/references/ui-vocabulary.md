# UI vocabulary

Words to diagnose a surface and to brief an agent or designer precisely. The term names come from
Topinspo Design Vocabulary (https://topinspo.design/vocabulary), where each term has an example and a
"Say to AI" prompt; open the term there when you need to see it. The groupings, the diagnosis table
and the short glosses here are this project's own. For motion terms, use `animation-vocabulary`.

## Diagnose by feel

Topinspo filters terms by how a surface feels: New, Cramped, No focus, Muddy, Stiff. The mapping
below is ours.

| The surface feels (用户说) | Look at | Usual fix |
| --- | --- | --- |
| Cramped (太挤) | Padding, Gap, Line Height, Whitespace, Proximity, Divider vs. Space | More inner padding and space between groups; related items close, unrelated far; space before dividers |
| No focus (没重点) | Hierarchy, Button Hierarchy, Font Weight, Accent, Muted Text, Bottom-Aligned CTA | One primary action per view; lower the contrast of secondary text; separate levels by weight, not only size |
| Muddy (脏、糊) | Contrast, Semantic Color, Tint & Shade, Hairline Border, Layered Shadow | Replace solid heavy borders with hairlines or layered translucent shadows; colour only carries meaning |
| Stiff (僵) | Easing, Spring, Stagger, Press State, Exit Motion, Origin-Aware Motion | Ease-out entrances, press feedback, popovers grow from their trigger, real exits (`animate`) |
| Not new (不够新) | Number Ticker, Directional Motion, Shared Element, Edge Fade, Text Balance, Concentric Radius | Roll only changed digits; slide in the direction of navigation; nested radii stay concentric |

## Terms by area

- **Spacing and layout:** Padding, Gap, Line Height, Proximity, Whitespace, Divider vs. Space,
  Key-Value Alignment, Bottom-Aligned CTA, Hierarchy, Aspect Ratio, Sticky Header, Floating Bar,
  Card Stack, Bento Grid, Nested Cards, Layered Shadow, Scrim (gradient behind text on images),
  Edge Fade (fade at the edge of a scroll area).
- **Type:** Font Weight, Tracking, Tabular Numbers (aligned digits in data), Text Balance (even
  headline lines), Line Clamp, Baseline Alignment, Inline Code, Middle Truncation (long IDs and
  paths), Shortcut Hint, Ghost Text (inline completion), Streaming Text.
- **Colour:** Accent, Contrast, Muted Text, Semantic Color, Tint & Shade, Disabled State,
  Destructive Action, Status Dot.
- **Shape and detail:** Border Radius, Concentric Radius (outer radius = inner radius + padding),
  Hairline Border, Optical Alignment, Avatar Stack, Icon Container, Badge Counter, Segmented Bar.
- **Motion:** Easing, Directional Motion, Spring, Stagger, Press State, Shared Element,
  Origin-Aware Motion, Hover Reveal, Loading Button, Exit Motion, Scroll Snap, Drag Lift, Number
  Ticker.
- **Controls:** Button Hierarchy, Touch Target, Range Slider, Switch vs. Checkbox, Tabs vs.
  Segmented, Combobox, Input Affix, Split Button, OTP Input, Inline Edit, Secret Field, Selection
  Card, Step Indicator, Breadcrumb.
- **Feedback and states:** Empty State, Inline Validation, Skeleton, Loading, Undo Toast (undo
  instead of a confirm dialog), Popover vs. Tooltip, Modal vs. Drawer, Progressive Disclosure,
  Command Palette.
- **AI interfaces:** Prompt Composer, Thinking Disclosure, Citation Pill, Slash Command, Diff View,
  Suggested Prompts, Tool Call Steps, Context Chips, Approval Gate, Structured Output.

## Using a term

Name the term, the element and the value: "Concentric Radius on the card: outer 16px, inner 8px with
8px padding", not "make the corners nicer". When the project's `DESIGN.md` defines the value, use its
token name.
