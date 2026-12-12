# Design: counterparts, our way

## Conventions every module follows
1. **One job, one command.** A counterpart is an entry in `skill/commands/commands.json`; `node scripts/build-commands.cjs` generates its file. Fill `output`, `hint`, `steps`, `kind`; remove `"status": "planned"`; keep `counterparts` and `ablation`.
2. **Steps call what exists.** Name guides as `designer-pipeline skill --reference <name>` (optionally `--section`), tools by their real CLI. Read the guide before citing it; a step that names a missing reference fails `tests/commands.test.cjs`.
3. **Math first.** If the rule is geometry, timing, contrast, size, count or performance, the step measures it (`verify interaction --page`, `verify interrupt`, `verify shift`, `effect-runtime.cjs`, `check-component-states.cjs`, a computed check). What cannot be measured is labelled judgment. Report the two apart; a passing check is not visual acceptance.
4. **A visible result.** The `output` is something the user looks at or acts on: a fix list with measured values, a before/after, a switcher of versions, a slowed recording, a single next command.
5. **New knowledge only from primary public sources**, in our own words, cited in the guide (Apple HIG and WWDC sessions, MDN, web.dev, W3C). No text from Emil's paid course; for course skills only the name is known, so the scope comes from the name and our own needs (KatanaUI, KATANAview).
6. **No parallel structures.** New guidance goes into an existing guide when one owns the topic; a new guide gets a `package-resources.json` line and a capability-routing row.
7. **Light first.** A command's first step is the lightest that answers; heavier tools only when the light one cannot.
8. **Ablation** stays `not yet` until task 6 measures it.
9. **Taste from his own docs.** The 22 public skills and two cheatsheets ship in `skill/vendor/emil-skills/` (MIT, tracked upstream). A counterpart's judged items are judged against its own skill (or the UI or performance cheatsheet for course skills); a measured result still wins, and a disagreement is reported. Course skills with no public text and no cheatsheet are discussed with the owner rather than guessed.
