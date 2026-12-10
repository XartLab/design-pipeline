# TerminalLog

Timestamped events: time, a three-letter source and one sentence.

## Provide

Events with `t`, `src` (`ERR`, `SYS`, `OPS`) and text.

## When to use

The run center's log; histories.

## States

- `ERR` time and source in `alert`; `SYS` source in `caution`; `OPS` in `ink-dim`.

## Don'ts

- No full stops at the end, no exclamation marks; the sentence says what happened and how far.
