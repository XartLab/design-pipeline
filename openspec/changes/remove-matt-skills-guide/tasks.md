## 1. Remove the guide

- [x] 1.1 Delete `docs/agents/matt-skills.md`; drop its links from `docs/README.md` and `docs/agents/domain.md`.
- [x] 1.2 Remove the two review requirements from `matt-skills-guidance` (delta in this change).

## 2. Verify

- [x] 2.1 `npm run specs:check` passes.
- [x] 2.2 `grep -rn matt-skills.md` finds no maintained consumer outside archived changes and CHANGELOG.
