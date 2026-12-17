# taste-canvas-route: record the taste-canvas route and its worked example

## Why

A taste canvas built from footage was used once and its lessons lived only in chat. The vendored
`ibelick-skills` bundle already ships `extract-taste` and `refine-taste` (route row in
`references/ibelick-skills.md`), so no new upstream is needed. What is missing is this project's rules
for the route and a worked example.

## What Changes

- `references/taste-canvas.md`: when to use the route; Chinese report; the canvas is a study artifact
  and the reusable output becomes components in the target library; copyrighted reference frames stay
  private, only measurements and URLs are committed. Linked from the `SKILL.md` route table and packaged.
- `examples/monitor-taste-canvas/`: an original 35-piece canvas with README (measured values, URL-only
  sources). `canvas.js` and `annotate.js` are byte copies of the packaged files (the canvas loads
  `annotate.js` relative to the page); `tests/monitor-taste-canvas.test.cjs` checks the identity.

Reuses the existing `ibelick-skills` bundle, route table and replicate extract flow; no new gate, receipt or upstream.
