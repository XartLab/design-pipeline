# Proposal: page metadata audit

## Why

A web deliverable can pass every check with an empty `<title>`, two canonical links, a relative
`og:image` or no favicon. The page a person sees when it is shared is part of the design. The
`fixing-metadata` rules of ibelick/skills (37 rules) have no local rule text and no audit code except
`lang` and `theme-color`; 31 rows of `ui-rule-coverage.json` are `pending` on #353.

## What changes

- `audit.page-metadata`: required measured check in the existing `verify interaction` audit. It reads the
  head of the rendered page: one non-empty `<title>`, at most one `description`, `canonical` and
  `robots`, a plain-text description, parseable JSON-LD, and an icon link.
- `audit.share-card`: optional measured check declared with `declare.metadata = { "shareable": true }`.
  For a page meant to be shared it requires description, an absolute `canonical`, `og:title`,
  `og:description`, `og:type`, an absolute `og:image`, `og:url` equal to the canonical, `twitter:card`
  and an `apple-touch-icon`. Without the declaration it reports `not-declared`.
- Rules that cannot be read from the page (noindex intent, staging, invented ratings, one metadata
  system per page, hreflang targets) become review rows in `ui-craft-sources.md`.
- The 31 pending rows of `ui-rule-coverage.json` map to the audit codes or review rows.

## Reused

The audit pass, `declare` validation, the optional-check and `not-declared` pattern, the coverage map
(#356). `fixing-metadata` is already bundled by #430, so no import is added. No new gate, receipt
field, schema id, CLI command or flag.

## Out of scope

Fetching icon, manifest or image URLs (the audit makes no request), judging title wording, and
`hreflang` target existence.
