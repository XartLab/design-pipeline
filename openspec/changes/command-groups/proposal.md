## Why

`commands.json` carried a five-value `stage` that nothing but the router's output read, while the docs page (`docs/skills/commands.js`) grouped the same commands into eight user-facing groups. Two classifications of one command set drifted apart, and `research` had no place in either.

## What Changes

- `stage` is replaced by `group` in `commands.json`, taking the docs page's eight groups as the single classification. The router's result reports `group`.
- A test requires every command to have a group and the docs page to list each command under that same group.
- `research` is listed on the docs page under the first group.
- No command name, step or output changes.

## Capabilities

- `design-pipeline`: ADDED `Commands have one classification`.

## Impact

- Consumers of the router's `stage` field read `group`. The generated command pages are unchanged apart from `research`.
