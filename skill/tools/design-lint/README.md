# design-lint

Source-level lint for a design system, written for agents: it reads the code, not the rendered page,
so it runs after every edit and finishes in well under a second. Rules come from Emil Kowalski's
design-system posts (2026-11-20, 11-23, 11-25) and the AI for UI course outline.

```sh
node <skill-root>/tools/design-lint/design-lint.cjs --root <project> [--config <file>] [--fix]
node <skill-root>/tools/design-lint/design-lint.cjs --root <project> --explain <Component>
```

Exit 0 when clean, 2 with findings, 1 when the config is unusable. Output is JSON (`design-pipeline.design-lint.v1`):
files scanned, milliseconds, counts per rule, and each finding with file, line, column, the value, the
nearest on-scale value where there is one, and the fix.

## Rules

| Rule | Catches | Needs |
| --- | --- | --- |
| `lint.raw-color` | A literal colour (hex, `rgb()`, `hsl()`, `oklch()` and the other colour functions, Tailwind `bg-[#…]`) outside the token files | nothing |
| `lint.off-scale` | Spacing (margin, padding, gap), radius or font size in px or rem that is not on its scale, in CSS, style objects and Tailwind arbitrary values such as `p-[13px]`; 0 always passes | `scales` |
| `lint.primitive-token` | `var(--…)` naming a primitive outside the token files | `primitive` |
| `lint.raw-element` | A bare HTML tag where the design system has a component (`<button>` when there is a Button), outside that component's own source | `components.<Name>.replaces` |
| `lint.component-limit` | A component used more often in one file than its limit (a second primary button), aliases included | `components.<Name>.limits` |
| `lint.selector-cost` | A selector that restyles far more than changed: `:has()` or a hover, focus or active state before a last part that names nothing, and a list of substring attribute tests on an ancestor before `*` or a bare tag | nothing |
| `lint.scroll-snap` | `scroll-snap-type` other than `none` | `"scrollSnap": "off"` |

`--fix` rewrites what can be rewritten without a decision and lints the file again; `fixed` counts the edits. It puts the
attribute test in front of an attribute list (`:where([data-slot]):is([data-slot^='a'], …) *`), which selects the same
elements with the same specificity, and removes a `scroll-snap-type` the project turned off. The `:has()` and state shapes
need a class on the elements, so they are reported only. To see which selectors cost the most on a running page, use
`scripts/capture-motion.cjs styles`.

In HTML, Vue, Svelte and Astro files, `<style>` blocks and `style="…"` attributes get the CSS checks; `:style` and
`v-bind:style` bindings, `<script>` and the rest of the markup get the code checks.

## `design-lint.json`

```json
{
  "tokens": ["src/tokens.css"],
  "scales": { "spacing": "grid-4", "radius": [0, 4, 8, 12, 16, 9999], "fontSize": [12, 14, 16, 20, 24, 32] },
  "primitive": "^--(gray|sand|ink|blue)-\\d+$",
  "ignore": ["src/legacy/**"],
  "components": {
    "Button": {
      "source": "src/ui/button",
      "whenToUse": "An action on this page.",
      "whenNotToUse": "Going to another page: use Link.",
      "aliases": ["Btn"],
      "replaces": ["button"],
      "limits": [{ "where": "variant=\"primary\"", "maxPerFile": 1 }]
    }
  }
}
```

`tokens` lists token files or folders (a theme folder that maps semantic tokens to primitives counts as one). Scales are a preset from `references/scales.json` (px presets only) or a list of px values; the
on-scale test and the nearest value come from `tools/scale-model` (`onScale`, `snap`). Two-layer tokens:
primitives hold raw values with no meaning and live only in the token files; semantic tokens name a role
(`--content-tertiary`) and point at a primitive per theme. Components use only the semantic ones.

A limit's `where` is an attribute and its literal value, `name="value"`; without `where` the limit counts every use.
It matches that value however it is written: `variant="primary"`, `variant='primary'`, `variant = "primary"`,
`variant={'primary'}`, ``variant={`primary`}`` and unquoted `variant=primary`. A value computed at run time
(`variant={kind}`, Vue `:variant="kind"`) is not seen. Any other `where` is a config error.

## Suppressing a finding

When the scan is wrong, say why on the line: `{/* design-lint-disable-next-line lint.component-limit -- approve and retry are in exclusive branches */}`, or `design-lint-disable-line <rule> -- <reason>` on the same line. A suppression without a reason after ` -- ` is ignored.

## Limits

It scans text, not an AST: a limit counts opening tags in one file, not in one rendered view; colours
built at run time (a template string with `${…}`) and values from props are not seen. Named CSS colours (`red`, `white`) are not
flagged. Test, spec and story files, `node_modules`, build output and minified files are skipped.
