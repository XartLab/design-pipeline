# Dialog

A modal confirmation for a takeover: an alert top edge, a `//` kicker, a bracketed title, the facts, and two actions.

## Provide

Title, sentence, key values, the two actions.

## When to use

Before an action that stops or overrides a running unit.

## States

- Opens with an 8px rise over `dur-toast`; closes with a hard cut.
- Backdrop: `scrim` at 60%.
- Escape and 取消 close it.

## Don'ts

- Never more than two actions; never a dialog for information.
