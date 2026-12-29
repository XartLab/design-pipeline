# Read a reference product's site into a feature tree

## Why

Refs #566. Given only a product's homepage, the agent reads the site by hand and writes `NAME.json` and
`NAME.freeze.json` for `capture-interaction --map` itself. Sub-features are missed, every feature starts the
reading again, and a link between two pages is written down as two functions that work together. On
https://www.talos.com/ almost every link between product pages sits in an "Other Products" rail that repeats
on every page, so copying links would connect every product to every other one.

## What Changes

- New action `reference features --url <product site> --output <dir> [--scope] [--limit] [--replace]`. It reads
  the pages the site's navigation and sitemap name over plain HTTP and writes `feature-tree.json` and
  `feature-tree.md`: product, section, capability, each with its page, hash and reading date.
- Text and links repeated across pages, promotion, footnotes, navigation and footers are left out and counted.
- Relations come only from sentences that link to or name another product. They have one level, `documented`.
- Pages that could not be read are listed with the reason, as unknown.
- `reference features --input <tree> --id <node> --output <dir>` drafts the existing rule map and its freeze.
- The matcher reports a rule with `draft: true` as `unreviewed`, and an adapter run refuses drafts.

## Capabilities

- `design-pipeline`: ADDED `Reference sites are read into a feature tree` and `Drafted rules are not evidence`.

## Reuse

- The `reference` command family, `runKernel`, `block-page-core.cjs` and the map and freeze formats of
  `interaction/semantic.cjs`. No new gate, receipt or dependency.

## Out of scope

Target status per node, the wired and verified relation levels, the KATANAview start-of-work hint and the
blind run stay open in #566.
