# monitor-graphics-template-bank: the monitor taste canvas as a style pack and screen components

## Why

The owner approved the look of `examples/monitor-taste-canvas` (35 pieces) and wants its pieces in the
material library, the template bank. Today they exist only as one-off canvas code (and as React
components in KatanaUI #493), so a design or film task cannot render them by id, with states and the
render-time check.

## What Changes

- New style pack `styles/monitor-graphics/style.json`, registered like `crisis-command`: the measured
  palette (both sets), font roles with open substitutes, layout grammar, materials, motion grammar
  (cuts on the 2s and 3s, one-on one-off blink) and checks, from the canvas header comment. The
  palette, fonts and type-scale cards become this entry, not templates.
- 16 screen components (`kind: "component"`, own `layout.cjs`), generic names, no work named:
  `hud.monitor-crosshair-field` (double and grid), `hud.monitor-tick-ruler`, `ui.monitor-label`,
  `texture.monitor-channel-traces`, `texture.monitor-distortion-contours`, `ui.monitor-sync-bars`,
  `hud.monitor-sector-dial`, `texture.monitor-hex-fill` (fill and alarm-wall modes),
  `ui.monitor-analysis-sheets`, `hud.monitor-neural-map`, `ui.monitor-decision-board`,
  `hud.monitor-cross-grid`, `card.monitor-stamp-plate`, `ui.monitor-voice-monoliths`,
  `hud.monitor-aiming-reticle`, `banner.monitor-emergency-band`. Motion key frames are `states`.
- Existing elements are extended, not duplicated: `type.eva-segment-readout` gains states `amber`
  and `amber-danger` (and palette roles `amber`, `red`); the countdown bezel, title card, three-trace
  graph and stamped alarm wall stay `ui.crisis-countdown`, `card.crisis-title-card`,
  `ui.crisis-sync-graph`, `ui.crisis-alert-wall`.
- Shared primitives in `tools/template-bank/monitor-kit.cjs` (cross fields with hollow double
  crosses, tick rulers with ticks 4 units off the base line, boxed labels, hexagon grids, seeded
  traces, glow), the same geometry as KatanaUI #493.

Reuses the component contract (`template-bank-screen-components`), the existing render and check
(static and `--browser`), lettering faces and package resources. No new gate, schema, command or flag.
