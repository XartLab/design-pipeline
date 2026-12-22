# Design

## Why a taste store and not an existing one

| Existing record | What it holds | Why verdicts do not fit |
| --- | --- | --- |
| `record-feedback` (`.design-pipeline/feedback/`) | defects and gaps for maintainers, deduplicated by fingerprint, drafted as issues or PRs, published under a gate | a verdict is not a defect; each verdict counts separately, carries an artifact hash and measured values, and is never published |
| workflow `state.rules` (`.design-pipeline/state.json`) | the owner's "no"s inside one `next`/`decide` run, retired when their object is accepted | it exists only for a workflow deliverable; standalone commands (`review`, `polish` ...) have no state, and rules there carry no command, component or verdict provenance |
| adaptation ledger | candidates against a skill file, promoted after replay and held-out comparison | made for changes to a skill text with a validation ratchet, too heavy for one owner answer |

So the taste store is new, but it reuses `record-feedback`'s redaction and the CLI's containment, and it
lives in the same ignored `.design-pipeline/` as the other per-project records. It is not a receipt and
no gate reads it.

## Files

`.design-pipeline/taste/verdicts.json` (`design-pipeline.taste-verdicts.v1`): `{ id: tv-<12 hex>, at,
verdict, by: owner, source: owner|critique, about, reason, context: { command, component?, tags[] },
artifact?: { path, sha256 }, measured?, stated?, finding? }`. The id is a hash of the content and the
time, so recording the same verdict twice returns the first. The artifact is resolved with the CLI's
containment (`resolveInside`); a path outside the project is refused.

`.design-pipeline/taste/rules.json` (`design-pipeline.taste-rules.v1`): `{ rules: [{ id: tr-<12 hex>,
when: { command?, component?, tags? }, prefer, over, because, quote, cites[], count, lastAt, createdAt,
digest }], deleted: [{ id, at }] }`. The id hashes `when`, `prefer` and `over`, so the same rule
proposed again merges its cites. Components keep the owner's casing in the stored words but are
lowercased for the id and the reversal check, as matching compares them, so `card` and `Card` are one
rule: it merges, its reversal is refused, and a deleted one cannot return under another casing. `count` and `lastAt` are derived from the cites on every load.
`validated` keeps the words (`when`, `prefer`, `over`, `because`, `quote`) as the CLI last validated
them; a rule whose words differ was edited by hand, is marked `edited`, and `taste check` lists the
diff field by field.

`.design-pipeline/taste/TASTE.md` is rendered from `rules.json` on every write.

## Travelling with the project

`.design-pipeline/` is ignored by default, but the taste folder is meant to be committed: verdict
reasons are redacted, and rules lost on a fresh clone would send the owner the same questions again.
The repository's `.gitignore` re-includes `/.design-pipeline/taste/`. For a project, each write and
`taste check` run `git check-ignore` on `rules.json` and report `sharing: ignored` with the three lines
to append (`!.design-pipeline/`, `.design-pipeline/*`, `!.design-pipeline/taste/`); the CLI does not
edit a project's `.gitignore`.

Each write also renders the rules into the project `DESIGN.md` between `taste-rules:start` and
`taste-rules:end` markers under `## Do's and Don'ts` (Google DESIGN.md's last official section), as a
`### Owner taste rules` list. Only the marked block is rewritten. A missing section is inserted before
Product Context or Source Decisions, else at the end; with no `DESIGN.md` the step is skipped and the
result says so. `rules.json` stays the source of truth.

## Workflow decisions

After `decide` writes the state, an owner record also goes to the taste store with source `decide`:
the verdict with its answer (a reject without words is skipped), each anti-goal as a stated reject, each
`--taste` statement as stated, and a `--scope project` answer as stated. Context: the deliverable as
command, the stage as tag, `section <id>` as component for a section review. The workflow's own
`state.rules` are unchanged. A failure in the taste store is returned as `taste.error` and never undoes
or blocks the decision.

## Which commands carry the step

`build-commands.cjs` adds the Owner taste step to commands whose `kind` is not `computed` and whose
`stage` is `make`, `stress` or `review`: those judge a surface. `think` and `finish` commands judge
words, concepts or the session.

## Distill is the agent's

The code cannot judge whether two reasons say the same thing. The agent reads the open verdicts and
writes proposals by `references/taste-rules.md`; the code checks what it can: at least two cited
verdicts or one stated, every cite exists and falls inside `when`, the quote is a substring of a cited
reason, no reversal of an existing rule with the same `when`, no return of a deleted rule without
verdicts newer than its deletion, and `when` is never empty. Refused proposals are listed with reasons
and the call exits 2; valid ones in the same file are applied.

Rules are written without a separate approval round: they come only from the owner's own verdicts, they
are listed to the owner after writing, and deleting one is a single command. This follows the owner's
preference against repeated confirmation of reversible steps; `learn-taste`'s propose-then-stop is kept
for rules with an inferred reason, which this store refuses outright.

## Matching

A rule matches a query when every dimension it names agrees: the command is in its list, the component
equals one of its components (case-insensitive), its tags are all in the query's tags. A dimension the
query omits does not exclude the rule; it is returned with `pending` naming what the agent checks per
item.

## Deletion

Deleting a rule records its id and time in `deleted`. The rule is removed from `rules.json` before the
remaining rules are validated, so a rule that fails validation (a hand edit citing a missing verdict,
an empty `when`) can be deleted as the error advises; if another rule is still broken, the deletion is
kept and the command fails naming that rule. Deleting a verdict removes it from every rule's
cites and drops a rule left below its support (an edited rule is kept while it cites anything).

## Multi-model critique

Guidance only, in `anti-slop-review.md` where the review lives: reviewer independence order, the blind
reviewer prompt, merge rules (agreed, one reviewer, contradiction, unseen) and the link to verdicts. No
code reads critique output, so no schema is added.
