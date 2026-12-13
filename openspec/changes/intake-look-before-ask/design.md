## Decisions

1. **Look is a `first`, not a new stage.** `first` is already the agent-before-asking step after a
   correction; the opening reuses it, so no new action type, receipt or gate.
2. **Read-only and scoped.** The look names its sources (conversation, given links and files, README,
   pages, `DESIGN.md`, `project inspect`) and forbids file changes and design approval, as #66 asks.
3. **Purpose before taste.** The playback card's first intent line is what the page expresses and
   for whom; asking purpose first feeds it directly. The reference-site question needs a described
   page to be answerable.
4. **Already-answered rule.** When the look answers the opening, the agent asks the one gap that
   would change the direction, so the owner is not asked what the project already shows.
5. **Wording is the only contract change.** The owner-facing question keeps one `?`, the skip line
   and the `record`, `correction`, `skip` and `default` commands unchanged.
