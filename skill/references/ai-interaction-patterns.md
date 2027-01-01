---
sourceMeta:
  id: awesome-ux-ai-interaction
  kind: github
  url: https://github.com/tommyjepsen/awesome-ux-skills/tree/4e5d0925e1a0d34894734611b225205aa10e5a2f
  reviewedRevision: 4e5d0925e1a0d34894734611b225205aa10e5a2f
  reviewedContentHash: a9733a2e6b2f1dd11fa00216ebd2e5e66cced4c98d9dcb980c6ceb778bb93808
  contentHashScope: ordered UTF-8 sourceFiles with path-and-newline separators
  sourceFiles: ai-inputs.md, ai-wayfinders.md, ai-trust-builders.md
  reviewedAt: 2026-11-04T00:00:00.000Z
  freshnessDays: 365
  license: unverified
  useBoundary: reference-only; distilled guidance; do not install or execute upstream content
---

# AI Interaction Patterns

This is a pipeline-owned, reference-only interaction guide distilled from public AI UX pattern
material in `tommyjepsen/awesome-ux-skills`, with trust and provenance rules aligned to this
pipeline's evidence contracts. Do not install, import, copy, or execute upstream content.
Sources:
- https://github.com/tommyjepsen/awesome-ux-skills/blob/4e5d0925e1a0d34894734611b225205aa10e5a2f/ai-inputs.md
- https://github.com/tommyjepsen/awesome-ux-skills/blob/4e5d0925e1a0d34894734611b225205aa10e5a2f/ai-wayfinders.md
- https://github.com/tommyjepsen/awesome-ux-skills/blob/4e5d0925e1a0d34894734611b225205aa10e5a2f/ai-trust-builders.md

## Choose the interaction pattern

| User need | Primary pattern | Required behavior |
| --- | --- | --- |
| Explore or state intent | open input | expose scope, context, limits, and recovery |
| Repeat a structured task | template / madlibs | distinguish required from optional fields and keep source context visible |
| Edit selected content | inline action / inpainting | preview the bounded result before replacement |
| Try another result | regenerate / branch | make overwrite vs. variant explicit and preserve recovery |
| Change form without changing meaning | restructure | show diff and preserve factual content and voice |
| Change surface style | restyle | keep structure and meaning separate from aesthetic controls |
| Connect multiple steps | chained action | show inputs, outputs, cost, failure step, and testable checkpoints |
| Understand a result | summary / synthesis / describe | distinguish compression, inference, and reverse-engineered detail |

## Remove blank-slate friction

Use wayfinders only when context supports them:

- initial CTA beside the data or content the AI can act on;
- 3–5 contextual suggestions, not a catalogue of every capability;
- templates for repeatable or high-precision tasks;
- nudges when a relevant threshold is reached;
- follow-ups anchored in the last result;
- prompt and parameter details when reproduction or learning matters;
- galleries or randomize only for exploratory creative surfaces.

Prefer contextual scaffolding over a generic empty prompt. Do not surface an AI box on an empty
state when there is no useful action to take.

## Trust and control contract

Any AI surface that affects user content or decisions must make these states legible:

- **Disclosure:** what was generated, edited, summarized, or executed by AI;
- **Caveat:** the relevant limitation at the decision point, not only in onboarding;
- **Consent:** separate recording, analysis, training, and sharing decisions;
- **Ownership:** retention and training controls are distinct;
- **Footprint:** source, model, parameters, approvals, cost, latency, and action history when
  verification or replay matters;
- **Recovery:** preview, accept/reject, undo, version history, or branch before destructive writes;
- **Private mode:** if promised, prompts, files, outputs, and integrations must actually be excluded
  from the promised persistence scope.

Do not use a disclaimer as a substitute for verification. Do not claim privacy or reversibility
that the implementation does not provide.

## Attention and anticipatory anxiety

Use this section for background work, notifications, waiting, and progress or status surfaces,
whether or not a model does the work. A person who cannot tell what is happening keeps checking.
Anticipatory anxiety comes from that uncertainty more than from bad news. These six rules apply
together. For how a single toast looks and behaves, see [toast.md](toast.md).

1. **Every running item closes.** It reaches a terminal state (done, failed, cancelled) or states
   when the person will next hear about it.
   - Pass: "Import running. Next update at 14:00, or sooner if it finishes or fails."
   - Fail: a spinner labelled "Running" with no end time and no next update.
2. **Silence means healthy, and the product keeps that promise.** Anything that breaks is surfaced.
   Something other than the product watches that the product is still alive.
   - Pass: an external monitor sees the scheduler's heartbeat stop and alerts the person.
   - Fail: the scheduler is also the only thing that would report that the scheduler stopped.
3. **Interruptions have a budget.** Rank messages by the cost of not saying them now, merge repeats
   about the same item, and hold the rest for a digest at a fixed time. Incidents (harm that grows
   while nobody acts) bypass the budget.
   - Pass: twelve retries of one job become one digest line; a leaked key is reported at once.
   - Fail: each retry sends its own notification.
4. **State expectations, not only status.** Give the expected time and what happens if it is missed.
   Then keep that promise. If there is no estimate, say so and give the next check time.
   - Pass: "About 20 minutes. If it is not done by 10:40, I will tell you."
   - Fail: "Still running."
5. **On return, show only what changed** since the person last looked, grouped as needs you, done,
   and safe to ignore.
   - Pass: "Needs you: approve 1 release. Done: 4. Safe to ignore: 2 retries that succeeded."
   - Fail: the full log in time order, including lines the person has already seen.
6. **Keep the list of open work for the person.** At any time they can ask "what is still open?" and
   get every open item with its state and next update, including blocked and deferred ones.
   - Pass: the answer lists 3 running, 1 blocked on the person, and 2 held for the digest.
   - Fail: the answer lists only what is running, so the person has to remember the blocked item.

Why, and where each source stops (the six rules are this pipeline's, not quotations):

- Weiser and Brown, [Designing Calm Technology](https://calmtech.com/papers/designing-calm-technology)
  (1995; read 2027-01-02): calm technology engages both the center and the periphery of attention
  and moves between them. This supports quiet status that the person can bring into focus.
- Mark, Gudith and Klocke,
  [The Cost of Interrupted Work: More Speed and Stress](https://ics.uci.edu/~gmark/chi08-mark.pdf)
  (CHI 2008; read 2027-01-02): in an experiment, interrupted people finished faster with no loss of
  quality, but reported more stress, frustration, time pressure and effort. This supports rule 3.
- The Zeigarnik effect is the claim that unfinished tasks are remembered better than finished ones.
  A [2025 meta-analysis by Ghibellini and Meier](https://www.nature.com/articles/s41599-025-05000-w)
  (abstract read 2027-01-02) found no such memory advantage, only a tendency to resume interrupted
  tasks. Do not justify a design with the memory claim.
- Masicampo and Baumeister,
  [Consider It Done!](https://users.wfu.edu/masicaej/MasicampoBaumeister2011JPSP.pdf)
  (2011; abstract read 2027-01-02): making a specific plan removed the intrusive thoughts caused by
  unfinished goals in their studies. It supports, by inference, rules 1, 4 and 6.

## Pipeline output contract

For every proposed AI interaction, record:

1. the user action and content scope;
2. the chosen input and wayfinding pattern;
3. the generated artifact and whether it replaces or branches;
4. the visible trust signal and the system footprint required;
5. the acceptance, rejection, undo, and error paths;
6. the accessibility and reduced-motion behavior;
7. the evidence required to prove the flow works on the real surface.

Treat inferred output as lower-confidence than source-backed output. Expose conflicts and missing
context instead of smoothing them into confident copy.
