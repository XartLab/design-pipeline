# Words and ideas: budgets, a words check and fresh ideas for films and page copy

## Why

Film narration and page copy were written without a budget or a check: a 15 s film could carry 60
words, an on-screen card could flash past before it was read, and the phrases that make copy read
as generated (unlock, seamless, "not just X, it's Y", 赋能, 不仅……更是) reached the owner's review.
Concepts started from the first ideas anyone has. cinecode (sarpstar/cinecode, MIT) keeps a word
budget per runtime, a dash rule, a tells list and an idea process (discard the first three, a
prediction test and an overlap check by fresh helpers, dealt sparks). The owner asked to take what
fits (2026-11-19).

## What Changes

- `skill/scripts/words-core.cjs`: `checkWords(entries)` for narration, on-screen cards and page
  copy, in English and Chinese. `words-dash` fails; `words-tell`, `words-narration-over`,
  `words-line-long`, `words-card-long`, `words-card-short` warn. Chinese counts 2 characters a word.
- `words check --input <lines.txt|page.html> [--kind] [--duration] [--lang]`: exit 2 on a dash.
- `film check`: the storyboard checks narration cues that carry their line; the composition step
  checks every text run the layout capture sees as a card (first to last legible sample).
- `film spark --project-root <dir> [--hands] [--seed] [--dry-run]` deals hands of place, form,
  medium, constraint and sound from `skill/references/sparks.json` (written here), seeded by the
  project and the date, leaving out what `evidence/sparks.json` records.
- Guide `skill/references/words-and-ideas.md` (the idea process, budgets, the check) and a pointer
  in `workflow-film.md#concepts`.

## Capabilities

- `design-pipeline`: ADDED `Words are checked for dashes and generated tells`, `Words keep to
  the narration, line and card budgets`, `Sparks are dealt fresh for each project`.

## Reuse

- The storyboard's findings and narration cues (`film voiceover --script`), the layout capture
  and composition step of `film check`; no new gate or receipt.

## Impact

- New: `skill/scripts/words-core.cjs`, `skill/scripts/spark-core.cjs`,
  `skill/references/words-and-ideas.md`, `skill/references/sparks.json`,
  `tests/words-and-ideas.test.cjs`.
- Changed: `cli-core.cjs` (`words check`, `film spark`, `--lang`, `--hands`), `film-core.cjs`,
  `film-project-core.cjs`, `workflow-film.md`, `SKILL.md`, `package-resources.json`,
  `scripts/test-manifest.json`, `THIRD_PARTY_NOTICES.md`, `CHANGELOG.md`.
