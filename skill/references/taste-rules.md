# Taste rules

The owner is the only visual reviewer. Every judged item that waits for them is a queue. This guide
turns the owner's past answers into rules that decide the same kind of item next time, so only new
questions reach the owner. It follows Emil Kowalski's `learn-taste`
(`vendor/emil-skills/upstream/skills/learn-taste/UPSTREAM-SKILL.md`): only the owner's taste, never
an invented why, the narrowest level that would have prevented the mistake.

Measured results come first and are not rules: a value a check computes is decided by the check.
Rules cover only judged items. A rule never grants Visual Acceptance; it narrows what the owner is
asked.

Store, per project, in `.design-pipeline/taste/`:

- `verdicts.json`: every verdict the owner gave, with its context.
- `rules.json`: the rules, each citing the verdicts it came from, with a count and the last date.
- `TASTE.md`: the same rules for people, rewritten on every change.

`rules.json` is the source of truth. On every change the rules are also written into the project's
`DESIGN.md`, under `## Do's and Don'ts`, between the `taste-rules:start` and `taste-rules:end`
markers; nothing outside the markers is touched. A missing section is created after the official
sections, before Product Context and Source Decisions. Without a `DESIGN.md` this step is skipped and
the result says so.

The folder is meant to be committed, so the rules travel with the project. When the project's
`.gitignore` hides it, the result's `sharing` says so with the lines to append:

```gitignore
!.design-pipeline/
.design-pipeline/*
!.design-pipeline/taste/
```

## Across projects

Every verdict is also kept in the owner's personal store, `~/.design-pipeline/taste/`
(`DESIGN_PIPELINE_TASTE_HOME` moves it), without the artifact path. Projects under the system temp
directory are skipped. `taste match` adds the personal rules, marked `scope: personal`, after the
project's own; the project's rules, deletions and `DESIGN.md` win.

Personal rules are distilled from that store, so two projects that met the same rejection can support
one rule: `designer-pipeline taste distill --personal --json`, then `--input` as for a project.
`taste delete --personal` and `taste check --personal` work the same way. `taste delete --project-root`
on an inherited rule excludes it from that project only.

## Verdicts

Record each answer the owner gives on a judged item, accept or reject, right after they give it:

```bash
designer-pipeline taste verdict --project-root <project> --verdict reject \
  --about "1px solid border around the pricing card" \
  --reason "<the owner's words>" \
  --command review --component Card --tag elevation \
  --artifact src/PricingCard.css --measured borderWidth=1 --measured shadowOpacity=0
```

- `--about` names the item judged: the finding, the choice or the element, so an agent that was not
  here understands it.
- `--reason` is the owner's words, not a paraphrase. A reject without a reason is refused; ask once
  why, and if they will not say, do not record it.
- `--command` is the command whose judged step produced the item (`review`, `polish`, `type` ...).
  Add `--component` and `--tag` (comma-separated, such as `elevation,motion`) when they apply.
- `--artifact` stores the path and SHA-256 of a file inside the project at the time of the verdict
  (a path outside the project is refused); `--measured name=value`
  stores the measured values the owner saw, so a later rule can name a number.
- `--stated` when the owner said it as a rule ("from now on", "always", "never"). One stated verdict
  is enough for a rule; otherwise a rule needs two.
- `--source critique --finding <id>` when the item came from a multi-model critique
  (`anti-slop-review` section `multi-model-critique`).

Reasons are redacted like feedback observations (paths, tokens). Recording the same verdict twice
returns the first one.

The workflow's `decide` records the owner's answers itself, with source `decide`: the verdict and
answer, each anti-goal and each `--taste` statement as stated, and a `--scope project` "no" as stated.
The command is the deliverable (`web`, `ui` ...), the tag is the stage, and a section review names the
section as the component.

## Distill

Distilling is your step: the CLI gives you the verdicts and checks what you propose; the words are
yours, the reasons are the owner's.

1. Run `designer-pipeline taste distill --project-root <project> --json`. It returns `open` (verdicts
   no rule cites, grouped by command, component and tags), the current `rules`, the `deleted` rule
   ids with their dates, and the proposal `contract`.
2. For each group, and across groups with the same command, look for verdicts that point the same
   way: rejects of one thing and accepts of its alternative. Skip one-offs (this page's headline,
   this campaign's colour) and anything that is a bug rather than taste.
3. Pick the narrowest `when` that would have prevented each mistake on a different component: name
   the component when every verdict is about it, use tags when the verdicts span components of one
   kind, and never leave `when` empty. Every cited verdict must fall inside the `when`.
4. Write `prefer` and `over` as concrete alternatives with this project's values or tokens where the
   verdicts' measured values give them (`200ms or less` over `400ms`, `shadow-raised` over `1px
   solid border`).
5. `quote` is copied from a cited verdict's reason, verbatim. `because` restates it for an agent that
   was not here, adding nothing the owner did not say. No reason in the verdicts means no rule.
6. Cite at least two verdicts, or one with `stated: true`. Verdicts that point both ways are a
   conflict: do not propose a rule; ask the owner and record the answer as a new verdict.
7. Write the proposals file and apply it:

```json
{
  "schema": "design-pipeline.taste-proposals.v1",
  "rules": [
    {
      "when": { "command": "review", "component": "Card", "tags": ["elevation"] },
      "prefer": "a soft shadow (shadow-raised)",
      "over": "a 1px solid border",
      "because": "a border makes a raised card look flat and heavy",
      "quote": "the border makes the card look flat and heavy",
      "cites": ["tv-…", "tv-…"]
    }
  ]
}
```

```bash
designer-pipeline taste distill --project-root <project> --input proposals.json --json
```

The CLI refuses a proposal with fewer than two cited verdicts (unless one is stated), a cite outside
its `when` or unknown, a `quote` that is not in a cited reason, a reversal of an existing rule, or a
rule the owner deleted unless newer verdicts support it. A proposal that matches an existing rule
merges its cites; component names compare case-insensitively here, so `card` is the same rule as
`Card`. It exits 2 when any proposal is refused; fix or drop those and rerun.

Then tell the owner, in one short list, each new rule with its id and the verdicts it came from. They
delete what they disagree with; you do not wait for approval.

## Using rules in a judged step

Before handing a command's judged items to the owner:

```bash
designer-pipeline taste match --project-root <project> --command <command> [--component <name>] [--tag a,b] --json
```

Commands that make, stress or review a surface carry this step; think and finish commands do not.

- Apply each returned rule to the items it covers. A rule with `pending` names what you still check
  per item (its component or its tags).
- In the report, mark each item a rule decided as `decided by tr-… (n verdicts, last <date>)` and keep
  those items apart from the ones for the owner.
- Hand the owner only the uncovered items, and any item where you doubt a rule fits. Record each
  answer with `taste verdict`.
- When the owner overrules a rule, record the verdict; the next distill will refuse the old rule's
  reversal, so show both and let the owner delete one.

No rules file means nothing is decided yet: every judged item goes to the owner.

## Editing and deleting

- `designer-pipeline taste delete --project-root <project> --id tr-…` removes a rule. It stays out
  until verdicts recorded after the deletion support it again. A rule that fails validation can be
  deleted the same way.
- `--id tv-…` removes a verdict and every rule it leaves without support.
- The owner may edit a rule's words in `rules.json`. Each rule keeps the words last validated
  (`validated`); an edited rule is kept, must still cite existing verdicts, and `taste check` lists it
  with the diff against those words. `taste match` returns it with `edited: true`: say "owner-edited
  rule" when you apply it. Agents do not edit `rules.json` by hand.
- `designer-pipeline taste check --project-root <project>` validates both files. A broken file fails
  closed with the fix; it is never reset.
