# Taste rules

The owner is the only visual reviewer. Every judged item that waits for them is a queue. This guide
learns from what the owner takes and turns down in ordinary work, so that the next piece starts closer
to them and only new questions reach them.

Taste is choosing the better of several workable versions for an occasion and being able to say why. A
rule holds a piece of that and is never the whole of it: it opens the thinking and does not end it. What
is right on a trading desk can be wrong on a landing page, and a page that breaks no rule can still be
flat. It follows Emil Kowalski's `learn-taste`
(`vendor/emil-skills/upstream/skills/learn-taste/UPSTREAM-SKILL.md`): only the owner's taste, never
an invented why, the narrowest level that would have prevented the mistake.

Measured results come first and are not rules: a value a check computes is decided by the check.
Rules cover only judged items. A rule never grants Visual Acceptance; it narrows what the owner is
asked.

There are two stores with the same files. The project's, in `.design-pipeline/taste/`, holds what the
owner said here. The user's, in `~/.design-pipeline/taste/`, holds the rules the owner confirmed for every
project; it stays on their machine and is never written to a project's files or `DESIGN.md`. Each has:

- `verdicts.json`: every verdict the owner gave, with its context.
- `rules.json`: the rules, each citing the verdicts it came from, with a count and the last date.
- `TASTE.md`: the same rules for people, rewritten on every change.
- `samples/`: judged work kept to look at, under its SHA-256.

`rules.json` is the source of truth. On every change the project's active rules are also written into the project's
`DESIGN.md`, under `## Do's and Don'ts`, between the `taste-rules:start` and `taste-rules:end`
markers; nothing outside the markers is touched. A missing section is created after the official
sections, before Product Context and Source Decisions. Without a `DESIGN.md` this step is skipped and
the result says so.

The project folder is meant to be committed, so the rules travel with the project. When the project's
`.gitignore` hides it, the result's `sharing` says so with the lines to append:

```gitignore
!.design-pipeline/
.design-pipeline/*
!.design-pipeline/taste/
```

## Verdicts

Record each answer the owner gives on a judged item, accept or reject, right after they give it, and each
choice, praise or correction they make in passing ("the left one", "this is calm", "smaller"), in the same
turn. Most choices are made in conversation, not at a workflow step:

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
- `--over` is a version the owner passed over, one per option, when they chose between versions; `--about`
  then describes the one they took. Describe each so an agent that never saw them can tell them apart.
  A choice teaches more than a yes: it says what was better than what.
- `--occasion` says in a sentence what the work is for and who uses it when. The same owner can want
  opposite things on two occasions; without this the rule cannot tell them apart.
- `--surface` is the deliverable (`web`, `ui`, `film`, `edit`). It defaults to the project's own.
- `--artifact` stores the path and SHA-256 of a file inside the project at the time of the verdict
  (a path outside the project is refused); `--measured name=value`
  stores the measured values the owner saw, so a later rule can name a number.
- `--stated` when the owner said it as a rule ("from now on", "always", "never"). One stated verdict
  is enough for a rule; otherwise a rule needs two.
- `--keep-sample` with `--artifact` also copies the file into `samples/`, so a later step can look at the
  work as it was judged. Images, HTML, SVG, CSS and source files up to 5 MB. Keep what the owner clearly
  liked, and the one they rejected most clearly; not every screenshot.
  When they praise something in conversation, take the picture then and keep it: words alone do not show
  the next agent what good looked like. The workflow keeps the picture of the direction they take and of the
  work they accept by itself. Those show the project, so they stay in it; only a picture kept with
  `--keep-sample` goes along with a rule confirmed for every project.
- `--source edit` when the owner changed or reverted a value without a word: put the old and new value in
  `--reason`. `--source notes` for a preference read from notes the owner pointed you to, quoted. Neither
  is the owner's own explanation, so neither can be `--stated`.
- `--rule <tr-…> --outcome broken` when the work made the mistake an active rule is about;
  `--outcome overruled` when the owner decided against the rule.
- `--source critique --finding <id>` when the item came from a multi-model critique
  (`anti-slop-review` section `multi-model-critique`).

Reasons are redacted like feedback observations (paths, tokens). Recording the same verdict twice
returns the first one.

The workflow's `decide` records the owner's answers itself, with source `decide`: the verdict and
answer, each anti-goal and each `--taste` statement as stated, and a `--scope project` "no" as stated.
The surface is the deliverable (`web`, `ui` ...), the command is `decide`, the tag is the stage, and a
section review names the section as the component. Scope a rule from them by surface or component, not by
`decide` or the stage tag: neither names the work the rule should reach.
An owner's direction pick is recorded too, as an accept with their reason, the version they took, each
version they passed over (`recommended: true` on the one the director wanted) and the occasion from the
confirmed playback. Turning all of them down records what all of them were. Add `--tag` to `decide` with
the kind of work (`trading,chart`), so a rule can be scoped by it.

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
   For a pick with `over`, ask what the taken version does for that `occasion` that the others do not;
   the difference is the evidence, not everything the taken version happened to have.
4. Write `prefer` and `over` as concrete alternatives with this project's values or tokens where the
   verdicts' measured values give them (`200ms or less` over `400ms`, `shadow-raised` over `1px
   solid border`).
5. `quote` is copied from a cited verdict's reason, verbatim. `because` restates it for an agent that
   was not here, adding nothing the owner did not say. No reason in the verdicts means no rule.
6. Try the rule on the other picks in the store. Where it would have taken a version the owner passed
   over, the occasion differs: narrow `when` by tags, name the case in `unless`, or drop the rule.
   Add `unless` also when the owner named a case the rule does not cover, or a convention it would break ("red
   and green for buy and sell stay as the market uses them"). Add `check` when an audit or design-lint
   code already measures it, such as `audit.target-size`; then the check decides and the rule explains.
7. Cite at least two verdicts, or one with `stated: true`. Verdicts that point both ways are a
   conflict: do not propose a rule; ask the owner and record the answer as a new verdict.
8. Write the proposals file and apply it:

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

## Confirming

Two things need the owner's yes. Ask once, as one list, at delivery or when they ask to learn:

- **Candidates.** A rule cited only by `edit` or `notes` verdicts rests on your reading. It is stored as a
  candidate and applies to nothing until they agree.
- **Every project.** A project rule stays in its project. Ask which ones hold everywhere.

```bash
designer-pipeline taste confirm --project-root <project> --id tr-… --answer "<the owner's words>"
designer-pipeline taste confirm --project-root <project> --id tr-… --scope user --answer "<the owner's words>"
```

`--answer` is what they said, recorded as a stated verdict the rule cites. Never confirm for them. When they
decline, delete the candidate: it stays out until newer verdicts support it. With `--scope user` the rule is
copied with its verdicts, without project paths; the\nuser store keeps the owner's words, the context and the rule, never what was shown, passed over or built for. After you change its exception, check or words, confirm it
again: the newly confirmed words replace the ones every project reads. A copy that lacks a confirmed
exception or check, or still holds an older one, is refused with the difference; show it to the owner.

To start from preferences the owner already wrote down, read the notes they point to, record each as a
`--source notes` verdict, distill, and show the candidates as one list.

## Using rules in a judged step

Before the first step of a command, and again before handing its judged items to the owner:

```bash
designer-pipeline taste match --project-root <project> --command <command> [--component <name>] [--tag a,b] --json
```

Commands that make, stress or review a surface carry this step; think and finish commands do not.

- While making, say first what this work is for and what it must do; then take from the rules what
  serves that. Each rule has a `basis`. `said`: the owner's own word; when the work needs something
  else, show them the place and let them decide. `learned`: read out of `count` of their answers; leave
  it when this occasion calls for something else. Do not add a thing only because a rule names it.
- Say which rule you left and why when you show the work, and record the owner's answer with `--rule` and
  `--outcome overruled` (they agreed with leaving it) or `broken` (they wanted it kept). The next distill
  turns that into an `unless` or a narrower `when`.
- Look at `samples` (up to three accepted and one rejected, with the
  owner's reasons). Open the pictures: see what leads, what was
  left out and how much space it took. They show what was liked; do not copy them.
- Rules come from the project and, marked `scope: user`, from every project. A project rule that says the
  reverse for the same `when` wins; the user rule is listed under `overridden`. The project's `DESIGN.md`
  tokens win over a user rule. At most 20 rules are returned, the narrowest first; `omitted` counts the rest.
- Leave the case named in `unless` alone. Where a rule's `check` measured the item, the check decides.
- Rules under `contested` were overruled twice: hand their items to the owner.
- A rule decides a judged item only when the item is the same kind of thing, for the same kind of use, as
  the answers behind the rule. A rule with `pending` names what you still check
  per item (its component or its tags).
- In the report, mark each item a rule decided as `decided by tr-… (n verdicts, last <date>)` and keep
  those items apart from the ones for the owner.
- Hand the owner only the uncovered items, and any item where you doubt a rule fits. Record each
  answer with `taste verdict`.
- When the owner overrules a rule, record the verdict with `--rule` and `--outcome overruled`; the next distill will refuse the old rule's
  reversal, so show both and let the owner delete one.

No rules means nothing is decided yet: every judged item goes to the owner.

In the workflow, `next` carries the same rules and samples as `taste` for every stage that makes something,
and at review and delivery the candidates and the number of verdicts no rule cites (`open`).

## Forecasts

Whether the owner's taste is being learned shows in choices not seen yet. Before the owner is asked which
direction to take, `next` asks you to settle which one they will take and why, and to lock it:

```bash
designer-pipeline next --project-root <project> --forecast b --because "<why this owner takes it here>"
```

Most choices are made in conversation, where no workflow asks. Before you show the owner two or more versions
there, lock the guess yourself, and record their answer against its id:

```bash
designer-pipeline taste forecast --project-root <project> --shown "one large number with a line" --shown "six equal cards" \
  --expect 1 --because "<why this owner takes it here>" --occasion "<who it is for and when>" --command review --surface ui
designer-pipeline taste verdict --project-root <project> --forecast <tf-...> --took 2 --reason "<their words>"
```

The pick, what was passed over and the occasion come from the lock, so the answer needs only the number (`1,3`
for a mix, `none` for a refusal of all). Both ways share one count. Lock before you show: a guess made after
the answer tests nothing. In both ways the first guess stands: the same versions for the same occasion are
guessed once, and a lock cannot be changed. If you have
already told them which one you would take, skip the forecast and record the pick with `--over`.

- Decide from the rules, the samples and the occasion, as they would, not as you would. `none` says you
  expect them to turn all of them down; then ask yourself why you are showing these.
- Never tell or hint it to the owner before they answer. A guess they have heard is no longer a test, and
  it pulls their choice.
- `decide` returns `forecast`: whether you were right, your reason beside theirs, and the running count.
  When it was wrong, tell the owner in one line what you expected and why, and distill the difference
  between the two reasons. When it was right, compare the reasons all the same.
- The count is kept for every project in the user's store, without words: date, number of versions, right or
  wrong. `taste check` prints it: `made`, `right`, `byChance` (what guessing would have earned), and, past ten,
  `before` and `latest`. `openForecasts` lists the questions still unanswered, without the guess; drop one the
  owner never answered with `taste delete --id <tf-...>`, and never one you got wrong. Taste is being learned when `latest` beats both. When it falls after a round of
  distilling or an update of this skill, that change made things worse; look there first.
- A mix counts neither way. Versions changed after the lock need a new forecast. A forecast is no gate:
  without one the pick is recorded as before, and with an art director there is none, because the owner has
  already heard a recommendation.

## Testing the rules

A rule store that only grows proves nothing. Test it after a round of distilling, and before relying on
it to spare the owner questions:

1. `designer-pipeline taste test --project-root <project> --json` returns the owner's past verdicts
   without their answers and reasons, each with the rules that match it. A pick comes back as its
   `versions`, numbered in an order that says nothing, with the `occasion`. Nothing has to be prepared:
   the questions are the choices the owner makes in ordinary work, and grow with them. Verdicts that only
   confirm a rule, mixes, picks the owner later changed, and steps recorded without saying what was judged
   ("web section hero") are left out and counted in `leftOut`.
2. Give the cases to an agent that has not read `verdicts.json`, `TASTE.md` or this conversation. It
   answers `accept`, `reject` or `unsure`, or for a pick the number of the version the owner took, and
   names the rule that decided it. Answering them
   yourself after reading the verdicts tests your memory, not the rules.
3. `designer-pipeline taste test --project-root <project> --input <answers.json> --json` compares the
   answers with the owner's. Read `unseen` first: verdicts no rule cites. A rule agreeing with the
   verdicts it was made from says little. `alwaysOneAnswer` is what giving one answer every time would
   have earned, and `byChance` under `picks` is what guessing would; rules that do no better decide nothing. `oneSided` appears when every verdict is the same; record
   what the owner liked as well as what they turned down.
4. For each line in `disagreed`, narrow the rule, add its `unless`, or distill the owner's reason.
5. To see whether the rules help at all, repeat with `--without-rules` and another fresh agent, and
   compare the two results.

`--scope user` tests the preferences kept for all projects. Those verdicts were copied there by the rules
they made, so `unseen` is usually empty; compare with `--without-rules`, or test a project's own verdicts.

The test reads the stores and writes nothing. A good result lets rules decide more repeated items; it
never accepts the work.

## Editing and deleting

- `designer-pipeline taste delete --project-root <project> --id tr-…` removes a rule. It stays out
  until verdicts recorded after the deletion support it again. A rule that fails validation can be
  deleted the same way. Add `--scope user` for a rule that holds in every project.
- `--id tv-…` removes a verdict and every rule it leaves without support.
- The owner may edit a rule's words in `rules.json`. Each rule keeps the words last validated
  (`validated`); an edited rule is kept, must still cite existing verdicts, and `taste check` lists it
  with the diff against those words. `taste match` returns it with `edited: true`: say "owner-edited
  rule" when you apply it. Agents do not edit `rules.json` by hand.
- `designer-pipeline taste check --project-root <project>` validates both stores. A broken file fails
  closed with the fix; it is never reset. A broken user store does not stop a project: `match` and `next`
  report it as `userError` and the project's rules apply.
- `taste check` also counts, per rule, how often it was `broken` and `overruled`. Show the owner a rule that
  is broken again and again (it needs a check or clearer words) or overruled (it may be wrong).
