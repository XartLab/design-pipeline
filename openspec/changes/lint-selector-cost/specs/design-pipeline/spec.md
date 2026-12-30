## ADDED Requirements

### Requirement: Source-level selector cost lint

`tools/design-lint` SHALL report `lint.selector-cost` for a selector whose last part names no class, id or attribute after `:has()` or a hover, focus or active state, and for a list of two or more substring tests of one attribute on an ancestor before `*` or a bare tag. It SHALL report `lint.scroll-snap` only when the config sets `scrollSnap` to `off`.

#### Scenario: A reset written over a list of slot prefixes

- **WHEN** a style sheet has `:where(:is([data-slot^='a'], [data-slot^='b']) *)`
- **THEN** it SHALL be reported, and `--fix` SHALL put `:where([data-slot])` before the list
- **AND** the next run SHALL report nothing for it

### Requirement: Design lint writes the safe rewrites

With `--fix`, `tools/design-lint` SHALL write only rewrites that keep the selected elements and specificity, plus the removal of a `scroll-snap-type` the project turned off. It SHALL leave suppressed findings alone and report what remains.

#### Scenario: A shape that needs a decision

- **WHEN** a style sheet has `.a:has(.b) > *`
- **THEN** it SHALL be reported and `--fix` SHALL leave the source unchanged

### Requirement: Selector cost is measured in the browser

`capture-motion.cjs styles` SHALL run one change with the browser's selector statistics on and report the selectors ranked by matching time. It SHALL fail with `perf.selector-cost` for a selector that takes a tenth or more of at least 1 ms of matching, and SHALL report `unmeasured` when the browser records no statistics.

#### Scenario: One rule dominates

- **WHEN** a click fills a page whose reset runs a slot-prefix list at every ancestor
- **THEN** the report SHALL name that selector with its share and attempts, and the command SHALL exit 2
