# Words and ideas

How a film or a page gets its idea and its words: past the first ideas everyone has, within a
budget a viewer can take in, without the phrases that make copy read as generated.

## Ideas

The first ideas that come to mind are the ones everyone has. Get past them on purpose:

1. **Write ten angles, then discard the first three.** They are the obvious ones.
2. **Deal sparks.** `designer-pipeline film spark --project-root .` deals three hands, each one
   place, form, medium, constraint and sound from `references/sparks.json`, leaving out what
   this project was already dealt (`evidence/sparks.json`). Cross each hand with the owner's idea;
   never put it in the idea's place. A hand that does not serve the brief is dropped with a reason.
3. **The prediction test.** The maker cannot judge its own surprise. Give a fresh subagent only
   the owner's first message, quoted, and ask for the five films anyone would expect from it, one
   line each (subject, key images, form). A kept angle that shares its subject, key image or form
   with a predicted line is replaced by the next one. Each interpretation offered says in a few
   words what it does that the predictions do not.
4. **The overlap check.** The maker cannot judge its own repeats either. Write the best five
   angles in the project's `reference.md` (logline, key images, places, form) and give a second
   fresh subagent those, the predictions and the owner's earlier films (their `storyboard.json`
   ids and loglines). It marks each angle CLEAR, SHARES (one element repeats: name it and with
   what) or OVERLAP (the idea itself repeats). Offer the three strongest that are not OVERLAP, a
   SHARES one with its shared element changed. What the owner's message names (a brand, a product,
   a place) is theirs and never an overlap on its own.
5. **A cold read before the script is shown.** A fresh subagent gets only the narration lines and
   the on-screen text and writes what happened, in order, and every place it had to guess. Fix
   those first: a gap is cheap in words and dear after the voice is recorded.

The owner's idea and answer always decide. Without an idea from them, ask for one first; invent a
story only when they ask for suggestions.

## Budgets

| Runtime | Narration |
|---|---|
| 15 s | at most 20 words |
| 30 s | at most 40 words |
| 60 s | at most 80 words |
| 90 s | at most 120 words |

About runtime x 4/3 words up to 3 minutes; a film over 3 minutes carried by a narrator runs
110-140 words a minute. Chinese counts 2 characters a word (a 30 s film: about 80 characters).

- One idea per line, at most 9 words (18 characters).
- An on-screen card holds at most 6 words (12 characters) and stays legible for 0.6 s plus
  0.25 s a word (0.125 s a character).
- Pauses are part of the script: 0.45 s between lines (`audio speak --gap`), longer after a key line.

## Words check

```bash
designer-pipeline words check --input narration.txt --duration 30
designer-pipeline words check --input index.html --kind copy
```

- `words-dash` (error, exit 2): an em dash, or an en dash or double hyphen used as a dash, in
  English copy (a range between numbers stays; Chinese `——` is ordinary punctuation, a single
  `—` is not).
- `words-tell` (warn): stock cliches, "not X but Y" (不是……而是, 不仅……更是), staged run-ups and
  questions to the viewer (imagine, let's, 想象一下, 你是否), inflated and sales words (unlock,
  seamless, 赋能, 颠覆, 极致, 立即体验), sayings that sound deep, three-word abstract lists,
  stacked exclamation marks. A tell is a question: a quote, a name or a character's own voice
  keeps it, with the reason in the review.
- `words-line-long`, `words-card-long`, `words-card-short`, `words-narration-over` (warn): the
  budgets above.

`film check` runs the same checks without being asked: the storyboard on narration cues that carry
their line (`film voiceover --script`), the composition step on every text run the layout capture
sees, from its first to its last legible sample. Text that travels across the frame is not timed.
The budgets and the dash rule follow cinecode's writing rules (sarpstar/cinecode, MIT).
