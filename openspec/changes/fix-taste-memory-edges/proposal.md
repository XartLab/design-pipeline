## Why

The review of PR #580 reproduced four rare faults in taste memory (#585): a confirmation from a second project could write a user store that no longer loads, an older copy could silently remove a confirmed exception, redaction damaged ordinary words, and processes with different `TEMP` folders did not see each other's write lock.

## What Changes

- `taste confirm --scope user` validates the resulting store before writing, and refuses a copy that would drop a confirmed `unless` or `check`, listing the difference.
- The error for an invalid user store names `--scope user` in its fix.
- Taste text keeps a short plain word after a `password:`-style label; other values after such a key are still redacted. Feedback reports are unchanged.
- The write lock is a file beside the user store.

## Capabilities

### Modified Capabilities

- `design-pipeline`: taste memory confirmation, redaction and locking.
