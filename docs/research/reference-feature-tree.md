# Reading a reference product into a feature tree

2026-12-30, for [#566](https://github.com/XartLab/design-pipeline/issues/566). Change: [reference-feature-tree](../../openspec/changes/reference-feature-tree/proposal.md).

## Three sites, no site-specific code

| Entry | Products | Sections | Capabilities | Relations | Repeated links left out | Not read |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| https://www.talos.com/ | 20 | 85 | 283 | 11 | 170 | 0 |
| https://tradingtechnologies.com/ (`--limit 60`) | 52 | 535 | 686 | 133 | 9 | 0 |
| https://www.kaiko.com/ | 26 | 143 | 389 | 9 | 50 | 0 |

Counts depend on the day the site is read. They measure reading, not coverage of the product.

2026-12-30 follow-up: the homepage-only crawl after recursive child discovery still reads
20 Talos product pages, 85 sections and 11 documented relationships. It counts 385 capabilities
including 102 page-summary entries the earlier counter omitted. All 170 repeated rail links
remain excluded. The 20 excluded navigation paths are not evidence of absent functions.
The nested-page fixture now tests a three-level branch missing from both sitemap and initial navigation.

```sh
node skill/scripts/designer-pipeline.cjs reference features --url https://www.talos.com/ --output .design-pipeline/talos --json
node skill/scripts/designer-pipeline.cjs reference features --input .design-pipeline/talos/feature-tree.json --id our-solutions/portfolio-construction/portfolio-rebalancer --output .design-pipeline/talos/maps --json
node skill/scripts/capture-interaction.cjs --map .design-pipeline/talos/maps/portfolio-construction-portfolio-rebalancer.json --isolate <KATANAview checkout>
```

The rebalancer draft holds two documented rules and one hypothesis. Against KATANAview dbc5b84a6 its first candidate is `src/panels/rebalance/rebalance.ts`. "Risk decomposition" finds only files that contain the word risk: its two title words are too common, so the reviewer has to add the target's own terms.

## What the sites taught

- Links between product pages are mostly furniture. Talos repeats a rail of the other products on every page.
- Trading Technologies names many functions in headings with no text. Dropping empty headings lost their names.
- "Benefits" may hold slogans (Talos) or real functions such as pre-trade risk controls (Trading Technologies). They stay, with the label shown.
- Some slogans and glossary sections remain. The tree is a reading list for a reviewer, not a feature count.

## Limits

Only public, server-rendered pages of one origin are read. Documentation, blogs and customer pages are skipped unless `--scope` names them. The test site is synthetic and copies the page shape; no page of these products is stored in the repository.
