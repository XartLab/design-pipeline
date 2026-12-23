# StatusLamp

The state of a unit: a 6px lamp and a fixed word, with an optional note.

## Provide

A state id: `run`, `pause`, `alert`, `idle`, `off`; optional note.

## When to use

Wherever a state is shown. The words are fixed: 运行 / 暂停 / 越限 / 待命 / 离线.

## States

- `run` lamp in `ok`; `pause` lamp in `ink-dim`; `alert` lamp and word in `alert`; `idle` and `off` are a hollow ring in `rule-strong`.
- `caution` lamp marks a stale source in `SourceLine`.

## Don'ts

- Never colour alone: the word always shows.
- Never a new word for an old state.
