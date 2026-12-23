# Native Shell frontend

Use this route for an NSH app. Look for `nsh.json`, TSX imports from `nsh` or `nsh/base`, or NSH dependencies in Cargo.toml. TSX alone does not identify a framework. Work in the app directory and retain its TSX, Rust or mixed structure.

## Select the app layer

- Read the app theme and UI library first. Reuse declared controls and semantic Theme Tokens for typography, color, spacing, radius and motion.
- The [Native Shell design guide](https://nsh.dev/docs/design-guides/) covers hierarchy, density and interaction. Follow the [coding guide](https://nsh.dev/docs/coding-guides/) for state, input, keys and lifecycle.
- Use `framework: "nsh"` in the existing frontend stack request. It defaults to `nsh-theme` and `nsh-base`. These identify the host styling and component layers. They do not install packages.
- Use the existing NSH toolchain even for its HTML target. Keep React DOM, Expo, browser CSS processors, Vite and shadcn registry installs out of the shared UI.

## Find a control

Run from the app root. A root-level `nsh.json` selects NSH automatically for route, search, providers and inventory. In another directory, pass `--platform nsh` to discovery or `--framework nsh` to component commands. An explicit selection wins.

```sh
designer-pipeline design-system route --query "Button, Switch and Dialog" --json
designer-pipeline component inventory --json
```

For example, use the app's styled switch for a notification preference. If it has none, wrap the unstyled Switch from `nsh/base` in the app theme. Preserve its accessible state and actual interaction. For a card, compose View and Text from `nsh`. A filename only identifies a candidate. Verify its public contract before reuse.

## Design a dense instrument

Start with the decision the viewer needs to make. On a depth screen, let the eye move from the current price to nearby liquidity, then to the exact ladder row. On a scope, make the newest sweep visible against older traces. Use one dominant plot and quieter supporting marks. Keep color meanings consistent across panels and pair them with position, labels or shapes.

- **Reuse the model.** Check the project library for portable calculations before drawing. For example, KatanaUI separates OrderBook and DepthChart calculations from React. Inspect imports and license first. Feed one snapshot to the ladder, plot and text summary. Label simulated values and distinguish aggregated rows from raw levels.
- **Choose the renderer.** Prefer an existing native chart when it fits. Use Canvas for dense geometry, Text for a readable summary and native controls for pause, scale and focus. A Shader can add persistence or a scan line. Preserve a readable plot without the effect and freeze all moving layers together. Keep essential labels outside distortion.
- **Check geometry before capture.** Measure label bounds with the actual font at the smallest supported viewport and largest expected value. Reserve the current-price label first. Suppress an axis tick label if their rectangles intersect. Align shared timestamps and price transforms. Test empty, one-sided and crowded data. Check sorted levels, monotone cumulative totals and the mid against the same snapshot.
- **Judge the result on the target.** Inspect one representative dense state in motion and paused. Can the viewer locate the current value, tell the two sides apart and read nearby detail without following the brightest effect? If glow swallows a thin trace, lower the halo before changing the layout. Recheck the affected state after a fix. Keep the user's accepted design when the hierarchy holds.

Use existing tests and preview tools. Report model timing separately from drawing or frame rate. No additional user artifact is needed.

## Verify the actual target

Run `nsh check` and `nsh test` with the project's SDK. Check narrow and wide layouts, text scaling, focus, disabled states and touch targets. Exercise platform-specific overlays and safe areas on each requested host. Browser results cover the HTML target only. Record unavailable runtimes as untested. Keep visual acceptance separate from passing these checks.
