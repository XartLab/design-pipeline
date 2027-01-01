## Why

The taste store lives in one project, so nothing the owner taught carries to the next one, and the
skill entry never mentioned recording verdicts. No project on the owner's machine held a verdict ten
days after the feature shipped.

## What Changes

- Every verdict is also kept in a personal store under the user's home; temp-directory projects are skipped.
- `taste match` also returns personal rules; the project's rules and deletions win.
- `taste distill|delete|check --personal` work on the personal store.
- `SKILL.md` routes a taste accept or reject to `taste verdict`.
