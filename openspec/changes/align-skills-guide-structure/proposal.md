# Align the skills guide with a catalog-and-page structure

## Why

The guide's home lists every skill with a full sentence in a two-column label layout, hides the install command behind a button and never shows how a request is typed. A skill page splits its command, related skills and sources into a side rail, so the command a visitor came for sits below the demo on narrow screens. The reference catalog at interfaces.dev/magazine/skills puts the install command, compact grouped cards, usage and questions on one page, and gives each skill a single column that starts with its command.

## What Changes

- Home: show the skill count and the install command as readable text with a copy control, list each group as compact cards (title and command), then usage (described request and named command) and questions drawn from `docs/install.md`.
- Skill page: one column in the order position, title, purpose, command, comparison, when to use, requests, related skills, sources, previous and next.
- Remove the side rail and the per-skill sentence on the home page; the sentence stays on the skill page.

## Impact

Changes are confined to `docs/skills/` and its regression test. Routes, hashes, search, copied text and the installed skill are unchanged.
