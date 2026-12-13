## Why
GitHub blocked the previous label trigger on this public repository. The organization policy must stay in place.

## What Changes
Use the default branch workflow when CI is requested for a pull request. Match the current head through the GitHub API and run the pinned labeler using repository rules.

## Impact
Labeling depends on a new CI request. Reruns and pushes to main do not relabel pull requests. Contributors have no extra steps.
