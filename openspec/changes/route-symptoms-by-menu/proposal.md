# Hand an undecided request to the agent as a command menu

## Why

Agents that opened the skill for an ordinary complaint often got nothing from it. On 40 blind user messages `route --commands` named an acceptable command for 7; for most others it matched no keyword and told the agent to ask the user. Adding 1250 symptom phrases raised the set they were written from to 38 of 40 but the blind set only to 12, so more keywords do not fix it. An agent choosing from a menu with one example per command was right on 39 of 40.

The skill description also listed subject nouns only, so a small interface fix did not read as a match.

## What Changes

- When no keyword matches, `route --commands` returns `menu`: every built command with one example ask. The agent chooses by symptom and routes again with the command name.
- When a single topic word is the only evidence, the ready result adds `confidence: low` and the same menu.
- The skill description states when to use it, including vague complaints and small fixes. `SKILL.md` opens with the lookup for a visible problem.

## Impact

The command-route result gains two optional fields. The keyword catalog, public CLI entry, statuses and exit codes do not change.
