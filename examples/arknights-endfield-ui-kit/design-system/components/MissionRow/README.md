# MissionRow

A task with drawn progress, rewards and one action.

## Provide

Id, name, done and total, rewards, state (`claim`, `progress`, `locked`).

## When to use

The task panel.

## States

- Claimable: accent progress bar and a primary 领取.
- In progress: ghost 前往.
- Locked: disabled 未解锁, name in `ink-muted`.

## Don'ts

- One primary per row, only when it can be claimed.
