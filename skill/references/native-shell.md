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

## Verify the actual target

Run `nsh check` and `nsh test` with the project's SDK. Check narrow and wide layouts, text scaling, focus, disabled states and touch targets. Exercise platform-specific overlays and safe areas on each requested host. Browser results cover the HTML target only. Record unavailable runtimes as untested. Keep visual acceptance separate from passing these checks.
