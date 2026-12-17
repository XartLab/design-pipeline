# Product principles

The questions `/design-pipeline:product` puts to an idea before anything is designed. Each principle is
a question with a test someone could carry out, and names where it comes from. They are ways of
judging, not roles to play: nothing here asks the agent to speak as a named person. Pick the few that
bear on the idea; a principle that changes nothing in the brief is left out of it.

Read one section at a time: `designer-pipeline skill --reference product-principles --section <id>`.

## Index

| Id | Question | Source |
| --- | --- | --- |
| [P1](#p1-the-job) | What job does the user hire this for? | Christensen, *Competing Against Luck* (2016) |
| [P2](#p2-the-moment) | In which situation, under what pressure? | Christensen; Stage 1 intake |
| [P3](#p3-observable-success) | What would we see if it worked? | Seiden, *Outcomes Over Output* (2019); Google HEART (Rodden et al., 2010) |
| [P4](#p4-four-risks) | Is it valuable, usable, feasible and viable? | Cagan, *Inspired*, 2nd ed. (2017) |
| [P5](#p5-riskiest-assumption) | Which assumption, if wrong, sinks it, and what is the cheapest test? | Ries, *The Lean Startup* (2011) |
| [P6](#p6-more-than-one-answer) | What are two other ways to serve the same need? | Torres, *Continuous Discovery Habits* (2021) |
| [P7](#p7-appetite) | How much time is this worth, before the scope? | Singer, *Shape Up* (2019) |
| [P8](#p8-non-goals) | What must it not become? | Stage 1 intake (Non-goals) |
| [P9](#p9-better-user) | Does the user get better at their work, or only busier with ours? | Sierra, *Badass* (2015) |
| [P10](#p10-one-primary-action) | What is the one thing to do on this screen? | `audit.primary-count`; attention as the scarce resource |
| [P11](#p11-each-step-earns-its-place) | What decision does each step change? | Local practice (`product-thinking` route) |
| [P12](#p12-defaults) | What happens if the user changes nothing? | Thaler and Sunstein, *Nudge* (2008) |
| [P13](#p13-undo-over-warning) | Can it be undone instead of confirmed? | Raskin, "Never Use a Warning When You Mean Undo" (A List Apart, 2007) |
| [P14](#p14-status-and-feedback) | Does the user always know what the system is doing? | Nielsen, ten usability heuristics (1994); Norman, *The Design of Everyday Things* |
| [P15](#p15-recognition) | Can the user see the options instead of remembering them? | Nielsen, ten usability heuristics (1994) |
| [P16](#p16-response-time) | Does it answer within the time attention holds? | Doherty and Thadani, IBM (1982): 400 ms |
| [P17](#p17-frequency) | How often will a person meet this? | Emil Kowalski, public `emil-design-eng` skill (frequency of use) |
| [P18](#p18-do-it-by-hand-first) | Could we do it by hand for the first users? | Graham, "Do Things That Don't Scale" (2013) |
| [P19](#p19-less-but-better) | What can be removed without losing the job? | Rams, ten principles of good design |
| [P20](#p20-anticipate-instead-of-asking) | Could the system already know the answer, so the user never has to give it? | Emil Kowalski, X post of 2026-12-16 ("the best interface is no interface") |

## P1 The job

Write the job as "when ___, I want to ___, so I can ___", in the user's words, with no product noun in
it. Test: the sentence still makes sense if our product did not exist. If the only verb is "use our
feature", the job is not found yet.

## P2 The moment

Name the situation: where the user is, what just happened, what is at stake, how much time they have.
Test: two people reading the brief picture the same scene. A trader during the open and a trader
reviewing at night are different users of the same screen.

## P3 Observable success

Success is a change someone could see: a task finished faster, fewer abandoned attempts, a question no
longer asked. Pick one HEART signal (happiness, engagement, adoption, retention, task success) and the
number that shows it. Test: you could tell from logs or a session recording whether it worked.
"Users like it" is not observable.

## P4 Four risks

Value (will they choose it), usability (can they work it), feasibility (can we build it with what we
have), viability (does it fit the business and the rest of the product). Mark each high, medium or
low with the reason. The highest one goes to P5.

## P5 Riskiest assumption

The one belief that, if false, makes the rest pointless. Name the cheapest test that could prove it
false: an interview, a fake door, a prototype, a measured trial (see `ux-research-methods`). Test: the
test has a result that would make you stop.

## P6 More than one answer

Before committing, list at least two other ways to serve the same job: a setting, a change to an
existing screen, a document, doing nothing. Test: the chosen answer is better than the others for a
reason the brief states.

## P7 Appetite

Decide how much time the problem is worth before shaping the solution, then cut scope to fit the time.
Test: the brief says what gets dropped if the time runs out.

## P8 Non-goals

List what it must not become and which nearby requests it will refuse. Test: a reviewer could reject a
later addition by pointing at this list.

## P9 Better user

The product succeeds when the user is better at the thing they came to do, not when they spend more
time in the product. Test: the success signal in P3 would still rise if the user spent less time here.

## P10 One primary action

Each screen or state has one thing the user most likely does next; everything else is secondary.
Attention is the scarce resource, so a second primary action divides it. Test: one control carries
the primary style per zone (`audit.primary-count` measures it once built).

## P11 Each step earns its place

For every step, confirmation and field, name the decision it changes or the constraint it protects.
Remove it on paper and say what is lost. Test: walk one success case and one recovery case; a step
that changes neither goes.

## P12 Defaults

Most people keep the default, so the default is the design. Choose it for the common case and make
the result of changing nothing safe. Test: the brief names each default and why.

## P13 Undo over warning

A warning that appears every time is clicked through without reading. Where the action can be
reversed, do it at once and offer undo; confirm only what cannot be undone. Test: each confirmation
in the flow guards something irreversible.

## P14 Status and feedback

The user always knows what the system is doing: received, working, done, failed and what to do next.
Test: every action in the flow has a visible response, and every wait longer than a moment shows
progress.

## P15 Recognition

Show the options, recent items and current values; do not make the user remember codes, names or
earlier screens. Test: a first-time user can finish the main job without leaving the screen to look
something up.

## P16 Response time

Answers within about 400 ms keep a person in their flow; past that, attention drifts and progress must
show. Test: the brief names the slowest step and whether it is under that, or how it reports progress.
Once built, `verify shift --inp auto` measures it as INP on the page's own controls.

## P17 Frequency

A thing seen a hundred times a day must be fast and quiet; a thing seen once may take a moment to
explain itself. Test: each motion, confirmation or onboarding step is matched to how often a person
meets it.

## P18 Do it by hand first

For a new kind of work, serve the first users manually or with a rough tool before automating. Test:
the brief says what is learned from the manual version that the automated one needs.

## P19 Less but better

Remove what does not serve the job; what stays is done thoroughly. Test: the brief names at least one
thing taken out and the job still holds.

## P20 Anticipate instead of asking

The best step is the one the user never takes because the system already knew the outcome: unlock by
face instead of a code, pair the earbuds on opening the case, save as you type, offer the code the
text message just delivered. For each input, confirmation and button, ask whether the system could
know the answer already: from the device (location, the code just received, a passkey), from the
last time (the previous value as the default), or from what is on screen. Test: every field in the
flow is one the system could not fill; where the browser can fill it, the field says what it is
(`autocomplete` with the right token, such as `one-time-code`, `email`, `tel`,
`current-password`, `new-password`), and a document that saves itself has no Save button. Keep a
way to see and undo what was done for the user (P13, P14).
