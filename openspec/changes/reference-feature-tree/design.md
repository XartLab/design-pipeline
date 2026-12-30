# Design: reference-feature-tree

## Files

- `skill/scripts/crawl-reference.cjs`: the kernel. Network only; four requests at a time, 20 s and 8 MiB each,
  no cookies and no page script. It follows robots.txt and never leaves the entry's origin.
- `skill/scripts/feature-tree-core.cjs`: pure parsing, page selection, tree building, outline and drafts.
- `cli-core.cjs` writes the files. `interaction/semantic.cjs` and `capture-interaction.cjs` learn `draft`.

## Decisions

1. Plain HTTP and a small HTML reader instead of a browser. A page with under 200 characters of text is
   `needs-browser`, never empty. A browser reader can be added behind the same tree.
2. Repetition decides what is site furniture, not a list of class names: the same text, or the same link in the
   same words, on three pages (two on a site of three pages or fewer).
3. Benefit cards stay in the tree with their label, because some sites describe real functions only there. A
   heading with no text keeps its name in the section above, since a list of names is often the only mention.
4. A relation by name needs a product title of two words or a section title of three. Shorter titles such as
   "market data" are common phrases. The quote is kept, so a reviewer can judge it.
5. A relation becomes a `hypothesis` rule. The site can document a sentence, not that two functions share an
   object.
6. A draft's event is a placeholder. The `draft` flag, not the placeholder, keeps it from passing.

## Compatibility

`draft` is optional, so existing maps read as before. There is no migration.

Follow child links under an already-read product path, counting attempts across the whole crawl.
Use the observed discovery URL and URL parent, preserving section parents from heading order.
A draft carries the selected node in the existing semantic map unit; its freeze indexes each
rule and its relation to the original feature IDs. No new acceptance receipt is introduced.

When the selected unit is frozen, the existing semantic result also projects coverage by feature
and by relation. A reviewer binds a relation to a passed case with the existing from contract
and names a shared variable with featureIdentity. The matcher must witness two ordered
observations sharing it to report wired, and all observations to report verified. A file match,
draft, different object or unbound event cannot promote a relation. An unmeasured feature is
unverified; an explicit matched opposite is a demonstrated gap.
